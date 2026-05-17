import { FormEvent, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/features/auth/context/AuthContext";
import {
  createLogbookEntry,
  deleteLogbookEntry,
  fetchAssignments,
  fetchLogbookCalendar,
  fetchPerformanceLookups,
  updateLogbookEntry,
  type PerformanceLookups
} from "@/features/performance/api/performanceApi";
import type { PerformanceLogbookEntry, PerformanceLogbookPayload } from "@/shared/types";
import "@/features/performance/styles/performance-work.css";

const weekdayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const defaultForm = (employeeId: number, entryDate = ""): PerformanceLogbookPayload => ({
  employeeId,
  assignmentId: null,
  entryDate,
  workHours: 0,
  dayStatus: "kerja",
  summary: ""
});

const emptyLookups: PerformanceLookups = {
  teams: { provinsi: [], kabupaten: [] },
  activities: [],
  employees: [],
  years: [],
  months: []
};

export const LogBookPage = () => {
  const { user } = useAuth();
  const currentDate = new Date();
  const [lookups, setLookups] = useState<PerformanceLookups>(emptyLookups);
  const [month, setMonth] = useState(currentDate.getMonth() + 1);
  const [year, setYear] = useState(currentDate.getFullYear());
  const [calendarWeeks, setCalendarWeeks] = useState<any[][]>([]);
  const [entries, setEntries] = useState<PerformanceLogbookEntry[]>([]);
  const [assignments, setAssignments] = useState<any[]>([]);
  const [employeeId, setEmployeeId] = useState(0);
  const [employeeName, setEmployeeName] = useState("");
  const [monthLabel, setMonthLabel] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<PerformanceLogbookEntry | null>(null);
  const [formState, setFormState] = useState<PerformanceLogbookPayload>(defaultForm(0));

  useEffect(() => {
    void loadLookups();
  }, []);

  useEffect(() => {
    if (!employeeId) return;
    void loadCalendar();
    void loadAssignments();
  }, [month, year, employeeId]);

  const loadLookups = async () => {
    try {
      const data = await fetchPerformanceLookups();
      setLookups(data);
      const sessionEmployeeId = user?.employeeId || data.employees[0]?.id || 0;
      setEmployeeId(sessionEmployeeId);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || "Referensi logbook belum dapat dimuat.");
    }
  };

  const loadCalendar = async () => {
    try {
      setIsLoading(true);
      setErrorMessage("");
      const data = await fetchLogbookCalendar({ month, year, employeeId });
      setCalendarWeeks(data.weeks);
      setEntries(data.entries);
      setEmployeeName(data.employeeName);
      setMonthLabel(data.monthLabel);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || "Kalender logbook belum dapat dimuat.");
    } finally {
      setIsLoading(false);
    }
  };

  const loadAssignments = async () => {
    try {
      const data = await fetchAssignments({ month, year, employeeId });
      setAssignments(data);
    } catch (_error) {
      setAssignments([]);
    }
  };

  const openCreateModal = (entryDate: string) => {
    setEditingEntry(null);
    setFormState(defaultForm(employeeId, entryDate));
    setIsModalOpen(true);
  };

  const openEditModal = (entry: PerformanceLogbookEntry) => {
    setEditingEntry(entry);
    setFormState({
      employeeId,
      assignmentId: entry.assignmentId || null,
      entryDate: entry.entryDate,
      workHours: entry.workHours,
      dayStatus: (entry.dayStatus as PerformanceLogbookPayload["dayStatus"]) || "kerja",
      summary: entry.summary
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingEntry(null);
  };

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      if (editingEntry) {
        await updateLogbookEntry(editingEntry.id, formState);
      } else {
        await createLogbookEntry(formState);
      }
      closeModal();
      await loadCalendar();
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || "Catatan logbook belum dapat disimpan.");
    }
  };

  const handleDelete = async (entryId: number) => {
    const confirmed = window.confirm("Hapus catatan logbook ini?");
    if (!confirmed) return;

    try {
      await deleteLogbookEntry(entryId);
      await loadCalendar();
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || "Catatan logbook belum dapat dihapus.");
    }
  };

  const entryGroups = useMemo(() => {
    const grouped = new Map<string, PerformanceLogbookEntry[]>();
    entries.forEach((entry) => {
      const current = grouped.get(entry.entryDate) || [];
      current.push(entry);
      grouped.set(entry.entryDate, current);
    });
    return grouped;
  }, [entries]);

  return (
    <div className="page-stack performance-page">
      <section className="performance-hero">
        <div className="performance-hero-body">
          <div className="performance-card performance-filter-card">
            <div className="performance-hero-title">
              <div>
                <h2>Daftar Penugasan {monthLabel} {year}</h2>
                <p>Kalender penugasan dan logbook pegawai untuk periode aktif yang dipilih.</p>
              </div>
              <div className="performance-hero-actions">
                <button type="button" className="performance-ghost-button" disabled>
                  Connect with KipApp
                </button>
                <button type="button" className="performance-secondary-button" onClick={() => openCreateModal(`${year}-${String(month).padStart(2, "0")}-01`)}>
                  Tambah Logbook
                </button>
              </div>
            </div>
          </div>

          {errorMessage ? <div className="performance-inline-error">{errorMessage}</div> : null}

          <section className="performance-card performance-monitoring-panel">
            <div className="performance-calendar-toolbar">
              <div className="performance-calendar-left">
                <button type="button" className="performance-icon-button">🗓</button>
                <button type="button" className="performance-icon-button">☷</button>
                <select className="performance-calendar-view" value={employeeId} onChange={(event) => setEmployeeId(Number(event.target.value))}>
                  {lookups.employees.map((item) => (
                    <option key={item.id} value={item.id}>{item.fullName}</option>
                  ))}
                </select>
              </div>

              <div className="performance-calendar-nav">
                <button type="button" className="performance-icon-button" onClick={() => {
                  if (month > 1) {
                    setMonth(month - 1);
                  } else {
                    setMonth(12);
                    setYear((current) => current - 1);
                  }
                }}>←</button>
                <div className="performance-calendar-title">{monthLabel} {year} · {employeeName}</div>
                <button type="button" className="performance-icon-button" onClick={() => {
                  if (month < 12) {
                    setMonth(month + 1);
                  } else {
                    setMonth(1);
                    setYear((current) => current + 1);
                  }
                }}>→</button>
              </div>

              <div className="performance-calendar-right">
                <select value={month} onChange={(event) => setMonth(Number(event.target.value))}>
                  {lookups.months.map((item) => (
                    <option key={item.value} value={item.value}>{item.label}</option>
                  ))}
                </select>
                <select value={year} onChange={(event) => setYear(Number(event.target.value))}>
                  {lookups.years.map((item) => (
                    <option key={item} value={item}>{item}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="performance-calendar-wrap">
              <table className="performance-calendar">
                <thead>
                  <tr>
                    {weekdayLabels.map((label) => (
                      <th key={label}>{label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {calendarWeeks.map((week, index) => (
                    <tr key={index}>
                      {week.map((cell) => (
                        <td key={cell.date} className={cell.current ? "performance-calendar-cell current" : "performance-calendar-cell"} onDoubleClick={() => openCreateModal(cell.date)}>
                          <div className={`performance-calendar-day ${cell.weekend ? "weekend" : ""} ${cell.muted ? "muted" : ""}`}>
                            {String(cell.day).padStart(2, "0")}
                          </div>
                          {Array.isArray(cell.entries) && cell.entries.length ? (
                            <div className="performance-calendar-list">
                              {cell.entries.map((entry: PerformanceLogbookEntry) => (
                                <button type="button" key={entry.id} className="performance-calendar-event success" onClick={() => openEditModal(entry)}>
                                  {entry.summary}
                                </button>
                              ))}
                            </div>
                          ) : (
                            <button type="button" className="performance-calendar-add" onClick={() => openCreateModal(cell.date)} disabled={cell.muted}>
                              + Catat
                            </button>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="performance-card performance-monitoring-panel">
            <div className="performance-toolbar">
              <div>
                <h3>Riwayat Logbook</h3>
                <p className="performance-helper-text">Klik dua kali pada tanggal kalender atau tombol catat untuk menambah logbook baru.</p>
              </div>
            </div>
            <div className="performance-table-wrap">
              <table className="performance-table">
                <thead>
                  <tr>
                    <th>Tanggal</th>
                    <th>Penugasan</th>
                    <th>Jam Kerja</th>
                    <th>Status Hari</th>
                    <th>Ringkasan</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoading ? (
                    <tr><td colSpan={6} className="performance-empty-cell">Memuat logbook…</td></tr>
                  ) : entries.length ? (
                    Array.from(entryGroups.entries()).map(([entryDate, dateEntries]) =>
                      dateEntries.map((entry, index) => (
                        <tr key={entry.id}>
                          <td>{index === 0 ? entryDate : ""}</td>
                          <td>{entry.activityName || "Logbook umum"}</td>
                          <td>{entry.workHours}</td>
                          <td>{entry.dayStatus}</td>
                          <td>{entry.summary}</td>
                          <td>
                            <div className="performance-table-actions">
                              <span className="performance-action" onClick={() => openEditModal(entry)}>✎</span>
                              <span className="performance-action danger" onClick={() => void handleDelete(entry.id)}>🗑</span>
                            </div>
                          </td>
                        </tr>
                      ))
                    )
                  ) : (
                    <tr><td colSpan={6} className="performance-empty-cell">Belum ada catatan logbook pada periode ini.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </section>

      {isModalOpen ? (
        <div className="performance-modal-backdrop" onClick={closeModal}>
          <div className="performance-modal-card" onClick={(event) => event.stopPropagation()}>
            <div className="performance-modal-head">
              <div>
                <h3>{editingEntry ? "Ubah Catatan Logbook" : "Tambah Catatan Logbook"}</h3>
                <p>Catatan logbook akan otomatis masuk ke kalender dan monitoring logbook.</p>
              </div>
              <button type="button" className="performance-icon-button" onClick={closeModal}>✕</button>
            </div>
            <form className="performance-modal-form" onSubmit={handleSave}>
              <div className="performance-filter-grid performance-filter-grid-compact">
                <div className="performance-field">
                  <label>Tanggal</label>
                  <input type="date" value={formState.entryDate} onChange={(event) => setFormState((current) => ({ ...current, entryDate: event.target.value }))} required />
                </div>
                <div className="performance-field">
                  <label>Jam Kerja</label>
                  <input type="number" min="0" step="0.5" value={formState.workHours} onChange={(event) => setFormState((current) => ({ ...current, workHours: Number(event.target.value) }))} required />
                </div>
                <div className="performance-field">
                  <label>Status Hari</label>
                  <select value={formState.dayStatus} onChange={(event) => setFormState((current) => ({ ...current, dayStatus: event.target.value as PerformanceLogbookPayload["dayStatus"] }))}>
                    <option value="kerja">Kerja</option>
                    <option value="libur">Libur</option>
                    <option value="cuti">Cuti</option>
                  </select>
                </div>
                <div className="performance-field performance-field-span-2">
                  <label>Penugasan Terkait</label>
                  <select value={formState.assignmentId || ""} onChange={(event) => setFormState((current) => ({ ...current, assignmentId: event.target.value ? Number(event.target.value) : null }))}>
                    <option value="">Logbook umum</option>
                    {assignments.map((item) => (
                      <option key={item.id} value={item.id}>{item.activity}</option>
                    ))}
                  </select>
                </div>
                <div className="performance-field performance-field-span-2">
                  <label>Ringkasan</label>
                  <textarea rows={4} value={formState.summary} onChange={(event) => setFormState((current) => ({ ...current, summary: event.target.value }))} required />
                </div>
              </div>
              <div className="performance-modal-actions">
                <button type="button" className="performance-ghost-button" onClick={closeModal}>Batal</button>
                <button type="submit" className="performance-primary-button">Simpan Logbook</button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
};
