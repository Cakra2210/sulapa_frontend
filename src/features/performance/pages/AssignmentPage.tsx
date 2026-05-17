import { FormEvent, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/features/auth/context/AuthContext";
import {
  createAssignment,
  deleteAssignment,
  fetchAssignments,
  fetchPerformanceLookups,
  updateAssignment,
  updateAssignmentStatuses,
  type PerformanceLookups
} from "@/features/performance/api/performanceApi";
import { fetchKinerjaUnits } from "@/features/references/api/referenceApi";
import type {
  KinerjaUnit,
  PerformanceActivityType,
  PerformanceAssignment,
  PerformanceAssignmentPayload,
  PerformanceAssignmentStatus
} from "@/shared/types";
import "@/features/performance/styles/performance-work.css";

const emptyLookups: PerformanceLookups = {
  teams: { provinsi: [], kabupaten: [] },
  activities: [],
  employees: [],
  years: [],
  months: []
};

const defaultForm = (month: number, year: number): PerformanceAssignmentPayload => ({
  employeeId: 0,
  activityId: null,
  activityName: "",
  description: "",
  priorityLabel: "",
  month,
  year,
  startDate: `${year}-${String(month).padStart(2, "0")}-01`,
  endDate: `${year}-${String(month).padStart(2, "0")}-28`,
  activityType: "kegiatan",
  targetUnit: "kegiatan",
  targetValue: 1,
  realizationValue: 0,
  proof: "",
  status: "Belum Submit",
  teamProvinsiId: null,
  teamKabupatenId: null,
  active: true
});

const statusOptions: PerformanceAssignmentStatus[] = ["Belum Submit", "Siap Submit", "Selesai"];
const activityTypeOptions: PerformanceActivityType[] = ["kegiatan", "persentase", "file", "dokumen", "laporan"];

const normalizeDateInput = (value: string) => value || "";

export const AssignmentPage = () => {
  const { user } = useAuth();
  const currentDate = new Date();
  const [lookups, setLookups] = useState<PerformanceLookups>(emptyLookups);
  const [units, setUnits] = useState<KinerjaUnit[]>([]);
  const [records, setRecords] = useState<PerformanceAssignment[]>([]);
  const [filterMonth, setFilterMonth] = useState(currentDate.getMonth() + 1);
  const [filterYear, setFilterYear] = useState(currentDate.getFullYear());
  const [filterEmployeeId, setFilterEmployeeId] = useState<number | "all">("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterActivityType, setFilterActivityType] = useState<string>("all");
  const [filterActivityId, setFilterActivityId] = useState<number | "all">("all");
  const [filterTeamProvinsiId, setFilterTeamProvinsiId] = useState<number | "all">("all");
  const [filterTeamKabupatenId, setFilterTeamKabupatenId] = useState<number | "all">("all");
  const [search, setSearch] = useState("");
  const [showInactive, setShowInactive] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [editingRecord, setEditingRecord] = useState<PerformanceAssignment | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formState, setFormState] = useState<PerformanceAssignmentPayload>(defaultForm(filterMonth, filterYear));

  useEffect(() => {
    void loadLookups();
  }, []);

  useEffect(() => {
    void loadAssignments();
  }, [
    filterMonth,
    filterYear,
    filterEmployeeId,
    filterStatus,
    filterActivityType,
    filterActivityId,
    filterTeamProvinsiId,
    filterTeamKabupatenId,
    search,
    showInactive
  ]);

  const loadLookups = async () => {
    try {
      const [data, unitRows] = await Promise.all([
        fetchPerformanceLookups(),
        fetchKinerjaUnits()
      ]);
      setLookups(data);
      setUnits(unitRows.filter((item) => item.status !== "arsip"));
      if (data.years.length && !data.years.includes(filterYear)) {
        setFilterYear(data.years[0]);
      }
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || "Data referensi modul Kinerja belum dapat dimuat.");
    }
  };

  const loadAssignments = async () => {
    try {
      setIsLoading(true);
      setErrorMessage("");
      const data = await fetchAssignments({
        month: filterMonth,
        year: filterYear,
        employeeId: filterEmployeeId === "all" ? undefined : filterEmployeeId,
        status: filterStatus,
        activityType: filterActivityType,
        activityId: filterActivityId === "all" ? undefined : filterActivityId,
        teamProvinsiId: filterTeamProvinsiId === "all" ? undefined : filterTeamProvinsiId,
        teamKabupatenId: filterTeamKabupatenId === "all" ? undefined : filterTeamKabupatenId,
        search,
        includeInactive: showInactive
      });
      setRecords(data);
      setSelectedIds([]);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || "Data penugasan belum dapat dimuat.");
    } finally {
      setIsLoading(false);
    }
  };

  const getDefaultUnitName = () => units[0]?.namaSatuan || "kegiatan";

  const openCreateModal = () => {
    setEditingRecord(null);
    setFormState({ ...defaultForm(filterMonth, filterYear), targetUnit: getDefaultUnitName() });
    setIsModalOpen(true);
  };

  const openEditModal = (record: PerformanceAssignment) => {
    setEditingRecord(record);
    setFormState({
      employeeId: record.employeeId,
      activityId: record.activityId || null,
      activityName: record.activity,
      description: record.description,
      priorityLabel: record.priority || "",
      month: record.month,
      year: record.year,
      startDate: record.startDate,
      endDate: record.endDate,
      activityType: record.activityType,
      targetUnit: record.targetUnit,
      targetValue: record.targetValue,
      realizationValue: record.realizationValue,
      proof: record.proof === "Belum ada bukti" ? "" : record.proof,
      status: record.status,
      teamProvinsiId: record.teamProvinsiId || null,
      teamKabupatenId: record.teamKabupatenId || null,
      active: true
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingRecord(null);
  };

  const toggleSelected = (assignmentId: number) => {
    setSelectedIds((current) =>
      current.includes(assignmentId)
        ? current.filter((item) => item !== assignmentId)
        : [...current, assignmentId]
    );
  };

  const toggleAllSelected = () => {
    if (selectedIds.length === records.length) {
      setSelectedIds([]);
      return;
    }
    setSelectedIds(records.map((item) => item.id));
  };

  const handleBulkStatus = async (status: PerformanceAssignmentStatus) => {
    if (!selectedIds.length) return;
    try {
      await updateAssignmentStatuses(selectedIds, status);
      await loadAssignments();
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || "Status penugasan belum dapat diperbarui.");
    }
  };



  const handleSingleStatus = async (assignmentId: number, status: PerformanceAssignmentStatus) => {
    try {
      await updateAssignmentStatuses([assignmentId], status);
      await loadAssignments();
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || "Status penugasan belum dapat diperbarui.");
    }
  };

  const handleDelete = async (record: PerformanceAssignment) => {
    const confirmed = window.confirm(`Hapus assignment ${record.activity} untuk ${record.assignee}?`);
    if (!confirmed) return;

    try {
      await deleteAssignment(record.id);
      await loadAssignments();
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || "Penugasan belum dapat dihapus.");
    }
  };

  const handleFormSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      setIsSaving(true);
      if (editingRecord) {
        await updateAssignment(editingRecord.id, formState);
      } else {
        await createAssignment(formState);
      }
      closeModal();
      await loadAssignments();
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || "Penugasan belum dapat disimpan.");
    } finally {
      setIsSaving(false);
    }
  };

  const employeeName = useMemo(() => {
    if (!user) return "";
    return user.fullName || user.username;
  }, [user]);

  const selectedCountLabel = selectedIds.length ? `${selectedIds.length} penugasan dipilih` : "Belum ada penugasan yang dipilih";

  return (
    <div className="page-stack performance-page">
      <section className="performance-hero">
        <div className="performance-hero-body">
          <div className="performance-hero-title">
            <div>
              <h1>Penugasan</h1>
              <p>Kelola aktivitas, target, realisasi, dan status submit kinerja pegawai secara dinamis.</p>
            </div>
          </div>

          <div className="performance-card performance-filter-card">
            <div className="performance-toggle-row">
              <div>
                <h2 className="performance-section-title">Filter</h2>
                <span className="performance-helper-text">Data aktif untuk {employeeName || "pengguna"} dapat diperbarui langsung dari halaman ini.</span>
              </div>
              <label className="performance-switch">
                <input type="checkbox" checked={showInactive} onChange={(event) => setShowInactive(event.target.checked)} />
                <span>Tampilkan penugasan nonaktif</span>
              </label>
            </div>

            <div className="performance-filter-grid">
              <div className="performance-field">
                <label>Tim Provinsi</label>
                <select value={filterTeamProvinsiId} onChange={(event) => setFilterTeamProvinsiId(event.target.value === "all" ? "all" : Number(event.target.value))}>
                  <option value="all">Semua Tim Provinsi</option>
                  {lookups.teams.provinsi.map((item) => (
                    <option key={item.id} value={item.id}>{item.name}</option>
                  ))}
                </select>
              </div>
              <div className="performance-field">
                <label>Tim Kabupaten</label>
                <select value={filterTeamKabupatenId} onChange={(event) => setFilterTeamKabupatenId(event.target.value === "all" ? "all" : Number(event.target.value))}>
                  <option value="all">Semua Tim Kabupaten</option>
                  {lookups.teams.kabupaten.map((item) => (
                    <option key={item.id} value={item.id}>{item.name}</option>
                  ))}
                </select>
              </div>
              <div className="performance-field">
                <label>Aktivitas</label>
                <select value={filterActivityId} onChange={(event) => setFilterActivityId(event.target.value === "all" ? "all" : Number(event.target.value))}>
                  <option value="all">Semua Aktivitas</option>
                  {lookups.activities.map((item) => (
                    <option key={item.id} value={item.id}>{item.name}</option>
                  ))}
                </select>
              </div>
              <div className="performance-field">
                <label>Bulan</label>
                <select value={filterMonth} onChange={(event) => setFilterMonth(Number(event.target.value))}>
                  {lookups.months.map((item) => (
                    <option key={item.value} value={item.value}>{item.label}</option>
                  ))}
                </select>
              </div>
              <div className="performance-field">
                <label>Tahun</label>
                <select value={filterYear} onChange={(event) => setFilterYear(Number(event.target.value))}>
                  {lookups.years.map((item) => (
                    <option key={item} value={item}>{item}</option>
                  ))}
                </select>
              </div>
              <div className="performance-field">
                <label>Status</label>
                <select value={filterStatus} onChange={(event) => setFilterStatus(event.target.value)}>
                  <option value="all">Semua Status</option>
                  {statusOptions.map((item) => (
                    <option key={item} value={item}>{item}</option>
                  ))}
                </select>
              </div>
              <div className="performance-field">
                <label>Tipe Aktivitas</label>
                <select value={filterActivityType} onChange={(event) => setFilterActivityType(event.target.value)}>
                  <option value="all">Semua Tipe</option>
                  {activityTypeOptions.map((item) => (
                    <option key={item} value={item}>{item}</option>
                  ))}
                </select>
              </div>
              <div className="performance-field">
                <label>Pegawai</label>
                <select value={filterEmployeeId} onChange={(event) => setFilterEmployeeId(event.target.value === "all" ? "all" : Number(event.target.value))}>
                  <option value="all">Semua Pegawai</option>
                  {lookups.employees.map((item) => (
                    <option key={item.id} value={item.id}>{item.fullName}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>
      </section>

      {errorMessage ? <div className="performance-inline-error">{errorMessage}</div> : null}

      <section className="performance-card performance-toolbar-card">
        <div className="performance-toolbar">
          <div className="performance-inline-actions">
            <button type="button" className="performance-primary-button" onClick={openCreateModal}>
              ＋ Tambah Aktivitas
            </button>
            <button type="button" className="performance-ghost-button" disabled={!selectedIds.length} onClick={() => void handleBulkStatus("Selesai")}>
              ▷ Submit
            </button>
            <button type="button" className="performance-ghost-button" disabled={!selectedIds.length} onClick={() => void handleBulkStatus("Belum Submit")}>
              ⊘ Batal Submit
            </button>
          </div>

          <div className="performance-inline-actions">
            <button type="button" className="performance-toolbar-button" aria-label="Segarkan data" onClick={() => void loadAssignments()}>
              ↻
            </button>
            <button type="button" className="performance-toolbar-button">
              {selectedCountLabel}
            </button>
            <div className="performance-search">
              <span>⌕</span>
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Cari aktivitas"
              />
            </div>
          </div>
        </div>

        <div className="performance-table-wrap">
          <table className="performance-table">
            <thead>
              <tr>
                <th style={{ width: 46 }}>
                  <input type="checkbox" aria-label="Pilih semua" checked={Boolean(records.length && selectedIds.length === records.length)} onChange={toggleAllSelected} />
                </th>
                <th>Nama Aktivitas</th>
                <th>Bulan</th>
                <th>Tanggal</th>
                <th>Target</th>
                <th>Realisasi</th>
                <th>Bukti Realisasi</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="performance-empty-cell">Memuat data penugasan…</td>
                </tr>
              ) : records.length ? (
                records.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <input type="checkbox" aria-label={`Pilih ${item.activity}`} checked={selectedIds.includes(item.id)} onChange={() => toggleSelected(item.id)} />
                    </td>
                    <td>
                      <div className="performance-activity-name">
                        {item.priority ? <span className="performance-priority">{item.priority}</span> : null}
                        <strong>{item.activity}</strong>
                        <span>{item.description || `${item.assignee} · ${item.activityType}`}</span>
                      </div>
                    </td>
                    <td>{item.month}</td>
                    <td>{item.date}</td>
                    <td>{item.target}</td>
                    <td>{item.realizationValue}</td>
                    <td>{item.proof}</td>
                    <td>
                      <span className={`performance-status-pill ${item.status === "Selesai" ? "success" : item.status === "Siap Submit" ? "warning" : "neutral"}`}>
                        {item.status}
                      </span>
                    </td>
                    <td>
                      <div className="performance-table-actions">
                        <span className="performance-action primary" title="Tandai selesai" onClick={() => void handleSingleStatus(item.id, item.status === "Selesai" ? "Belum Submit" : "Selesai")}>✓</span>
                        <span className="performance-action" title="Ubah" onClick={() => openEditModal(item)}>✎</span>
                        <span className="performance-action danger" title="Hapus" onClick={() => void handleDelete(item)}>🗑</span>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={9} className="performance-empty-cell">Belum ada penugasan pada filter yang dipilih.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {isModalOpen ? (
        <div className="performance-modal-backdrop" onClick={closeModal}>
          <div className="performance-modal-card" onClick={(event) => event.stopPropagation()}>
            <div className="performance-modal-head">
              <div>
                <h3>{editingRecord ? "Ubah Penugasan" : "Tambah Penugasan"}</h3>
                <p>Simpan aktivitas kinerja agar langsung masuk ke Penugasan, Aktivitas, dan Monitoring.</p>
              </div>
              <button type="button" className="performance-icon-button" onClick={closeModal}>✕</button>
            </div>
            <form className="performance-modal-form" onSubmit={handleFormSubmit}>
              <div className="performance-filter-grid">
                <div className="performance-field">
                  <label>Pegawai</label>
                  <select value={formState.employeeId || ""} onChange={(event) => setFormState((current) => ({ ...current, employeeId: Number(event.target.value) }))} required>
                    <option value="">Pilih pegawai</option>
                    {lookups.employees.map((item) => (
                      <option key={item.id} value={item.id}>{item.fullName}</option>
                    ))}
                  </select>
                </div>
                <div className="performance-field">
                  <label>Aktivitas</label>
                  <select value={formState.activityId || ""} onChange={(event) => {
                    const nextActivityId = event.target.value ? Number(event.target.value) : null;
                    const activity = lookups.activities.find((item) => item.id === nextActivityId);
                    setFormState((current) => ({
                      ...current,
                      activityId: nextActivityId,
                      activityName: activity?.name || current.activityName,
                      activityType: (activity?.activityType as PerformanceActivityType) || current.activityType
                    }));
                  }}>
                    <option value="">Pilih aktivitas referensi</option>
                    {lookups.activities.map((item) => (
                      <option key={item.id} value={item.id}>{item.name}</option>
                    ))}
                  </select>
                </div>
                <div className="performance-field">
                  <label>Nama Aktivitas</label>
                  <input value={formState.activityName} onChange={(event) => setFormState((current) => ({ ...current, activityName: event.target.value }))} required />
                </div>
                <div className="performance-field">
                  <label>Tipe Aktivitas</label>
                  <select value={formState.activityType} onChange={(event) => setFormState((current) => ({ ...current, activityType: event.target.value as PerformanceActivityType }))}>
                    {activityTypeOptions.map((item) => (
                      <option key={item} value={item}>{item}</option>
                    ))}
                  </select>
                </div>
                <div className="performance-field">
                  <label>Tim Provinsi</label>
                  <select value={formState.teamProvinsiId || ""} onChange={(event) => setFormState((current) => ({ ...current, teamProvinsiId: event.target.value ? Number(event.target.value) : null }))}>
                    <option value="">Pilih tim provinsi</option>
                    {lookups.teams.provinsi.map((item) => (
                      <option key={item.id} value={item.id}>{item.name}</option>
                    ))}
                  </select>
                </div>
                <div className="performance-field">
                  <label>Tim Kabupaten</label>
                  <select value={formState.teamKabupatenId || ""} onChange={(event) => setFormState((current) => ({ ...current, teamKabupatenId: event.target.value ? Number(event.target.value) : null }))}>
                    <option value="">Pilih tim kabupaten</option>
                    {lookups.teams.kabupaten.map((item) => (
                      <option key={item.id} value={item.id}>{item.name}</option>
                    ))}
                  </select>
                </div>
                <div className="performance-field">
                  <label>Bulan</label>
                  <select value={formState.month} onChange={(event) => setFormState((current) => ({ ...current, month: Number(event.target.value) }))}>
                    {lookups.months.map((item) => (
                      <option key={item.value} value={item.value}>{item.label}</option>
                    ))}
                  </select>
                </div>
                <div className="performance-field">
                  <label>Tahun</label>
                  <select value={formState.year} onChange={(event) => setFormState((current) => ({ ...current, year: Number(event.target.value) }))}>
                    {lookups.years.map((item) => (
                      <option key={item} value={item}>{item}</option>
                    ))}
                  </select>
                </div>
                <div className="performance-field">
                  <label>Tanggal Mulai</label>
                  <input type="date" value={normalizeDateInput(formState.startDate)} onChange={(event) => setFormState((current) => ({ ...current, startDate: event.target.value }))} required />
                </div>
                <div className="performance-field">
                  <label>Tanggal Selesai</label>
                  <input type="date" value={normalizeDateInput(formState.endDate)} onChange={(event) => setFormState((current) => ({ ...current, endDate: event.target.value }))} required />
                </div>
                <div className="performance-field">
                  <label>Prioritas</label>
                  <input value={formState.priorityLabel} onChange={(event) => setFormState((current) => ({ ...current, priorityLabel: event.target.value }))} placeholder="Misal: Prioritas" />
                </div>
                <div className="performance-field">
                  <label>Satuan Target</label>
                  <select
                    value={formState.targetUnit}
                    onChange={(event) => setFormState((current) => ({ ...current, targetUnit: event.target.value }))}
                    required
                  >
                    <option value="">Pilih satuan target</option>
                    {units.map((item) => (
                      <option key={item.id} value={item.namaSatuan}>{item.namaSatuan}</option>
                    ))}
                  </select>
                </div>
                <div className="performance-field">
                  <label>Target</label>
                  <input type="number" min="0.01" step="0.01" value={formState.targetValue} onChange={(event) => setFormState((current) => ({ ...current, targetValue: Number(event.target.value) }))} required />
                </div>
                <div className="performance-field">
                  <label>Realisasi</label>
                  <input type="number" min="0" step="0.01" value={formState.realizationValue} onChange={(event) => setFormState((current) => ({ ...current, realizationValue: Number(event.target.value) }))} />
                </div>
                <div className="performance-field">
                  <label>Status</label>
                  <select value={formState.status} onChange={(event) => setFormState((current) => ({ ...current, status: event.target.value as PerformanceAssignmentStatus }))}>
                    {statusOptions.map((item) => (
                      <option key={item} value={item}>{item}</option>
                    ))}
                  </select>
                </div>
                <div className="performance-field performance-field-span-2">
                  <label>Deskripsi</label>
                  <textarea value={formState.description} onChange={(event) => setFormState((current) => ({ ...current, description: event.target.value }))} rows={3} />
                </div>
                <div className="performance-field performance-field-span-2">
                  <label>Bukti Realisasi</label>
                  <textarea value={formState.proof} onChange={(event) => setFormState((current) => ({ ...current, proof: event.target.value }))} rows={2} placeholder="Ringkasan bukti realisasi atau lokasi file" />
                </div>
              </div>
              <div className="performance-modal-actions">
                <button type="button" className="performance-ghost-button" onClick={closeModal}>Batal</button>
                <button type="submit" className="performance-primary-button" disabled={isSaving}>{isSaving ? "Menyimpan…" : "Simpan Penugasan"}</button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
};
