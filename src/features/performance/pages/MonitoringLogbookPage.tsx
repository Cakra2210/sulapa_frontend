import { useEffect, useState } from "react";
import { fetchMonitoringLogbook, fetchPerformanceLookups, type PerformanceLookups } from "@/features/performance/api/performanceApi";
import "@/features/performance/styles/performance-work.css";

const emptyLookups: PerformanceLookups = {
  teams: { provinsi: [], kabupaten: [] },
  activities: [],
  employees: [],
  years: [],
  months: []
};

type MonitoringMode = "logbook" | "assignment";

export const MonitoringLogbookPage = () => {
  const currentDate = new Date();
  const [mode, setMode] = useState<MonitoringMode>("logbook");
  const [month, setMonth] = useState(currentDate.getMonth() + 1);
  const [year, setYear] = useState(currentDate.getFullYear());
  const [lookups, setLookups] = useState<PerformanceLookups>(emptyLookups);
  const [dayLabels, setDayLabels] = useState<string[]>([]);
  const [employees, setEmployees] = useState<Array<{ employeeId: number; name: string; days: string[] }>>([]);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    void loadLookups();
  }, []);

  useEffect(() => {
    void loadMonitoring();
  }, [mode, month, year]);

  const loadLookups = async () => {
    try {
      const data = await fetchPerformanceLookups();
      setLookups(data);
    } catch (_error) {
      setLookups(emptyLookups);
    }
  };

  const loadMonitoring = async () => {
    try {
      setErrorMessage("");
      const data = await fetchMonitoringLogbook({ mode, month, year });
      setDayLabels(data.dayLabels);
      setEmployees(data.employees);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || "Data monitoring belum dapat dimuat.");
      setEmployees([]);
      setDayLabels([]);
    }
  };

  return (
    <div className="page-stack performance-page">
      <section className="performance-hero">
        <div className="performance-hero-body">
          <div className="performance-hero-title">
            <div>
              <h1>Monitoring Aktivitas dan Penugasan</h1>
              <p>Pantau aktivitas harian, kepatuhan pencatatan, dan sebaran penugasan pegawai dalam satu tampilan.</p>
            </div>
          </div>

          <section className="performance-card performance-filter-card">
            <div className="performance-filter-grid performance-filter-grid-compact">
              <div className="performance-field">
                <label>Jenis Monitoring</label>
                <div className="performance-segmented">
                  <button type="button" className={mode === "logbook" ? "active logbook" : ""} onClick={() => setMode("logbook")}>📘 Logbook</button>
                  <button type="button" className={mode === "assignment" ? "active assignment" : ""} onClick={() => setMode("assignment")}>🗂 Penugasan</button>
                </div>
              </div>
              <div className="performance-field">
                <label>Target Monitoring</label>
                <div className="performance-target-chip">👥 Pegawai Aktif</div>
              </div>
              <div className="performance-field">
                <label>Pilih Bulan</label>
                <select value={month} onChange={(event) => setMonth(Number(event.target.value))}>
                  {lookups.months.map((item) => (
                    <option key={item.value} value={item.value}>{item.label}</option>
                  ))}
                </select>
              </div>
              <div className="performance-field">
                <label>Pilih Tahun</label>
                <select value={year} onChange={(event) => setYear(Number(event.target.value))}>
                  {lookups.years.map((item) => (
                    <option key={item} value={item}>{item}</option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {errorMessage ? <div className="performance-inline-error">{errorMessage}</div> : null}

          <section className="performance-card performance-monitoring-panel">
            <h3>{mode === "logbook" ? "Monitoring Aktivitas" : "Monitoring Penugasan"}</h3>
            <div className="performance-legend">
              {mode === "logbook" ? (
                <>
                  <span className="performance-legend-item"><span className="performance-legend-swatch none" /> Tidak Ada Logbook</span>
                  <span className="performance-legend-item"><span className="performance-legend-swatch soft" /> 0–2 jam</span>
                  <span className="performance-legend-item"><span className="performance-legend-swatch mid" /> 2–4 jam</span>
                  <span className="performance-legend-item"><span className="performance-legend-swatch strong" /> 4–6 jam</span>
                  <span className="performance-legend-item"><span className="performance-legend-swatch max" /> &gt;6 jam</span>
                  <span className="performance-legend-item"><span className="performance-legend-swatch holiday" /> Hari Libur/Cuti</span>
                </>
              ) : (
                <>
                  <span className="performance-legend-item"><span className="performance-legend-swatch none" /> Tidak Ada Penugasan</span>
                  <span className="performance-legend-item"><span className="performance-legend-swatch green-1" /> 1–3 Penugasan</span>
                  <span className="performance-legend-item"><span className="performance-legend-swatch green-2" /> 4–7 Penugasan</span>
                  <span className="performance-legend-item"><span className="performance-legend-swatch green-3" /> 8–12 Penugasan</span>
                  <span className="performance-legend-item"><span className="performance-legend-swatch green-4" /> 13+ Penugasan</span>
                </>
              )}
            </div>
            {mode === "assignment" ? <div className="performance-note">Warna hijau lebih tua menunjukkan volume penugasan yang lebih tinggi.</div> : null}

            <div className="performance-heatmap-wrap">
              <div className="performance-heatmap">
                <div className="performance-heatmap-head">Nama</div>
                {dayLabels.map((day) => (
                  <div key={day} className="performance-heatmap-head">{day}</div>
                ))}

                {employees.length ? (
                  employees.map((employee) => (
                    <div key={employee.employeeId} style={{ display: "contents" }}>
                      <div className="performance-heatmap-name">
                        <span className="performance-avatar">{employee.name.slice(0, 1)}</span>
                        <div className="performance-employee-name">
                          <strong>{employee.name}</strong>
                        </div>
                      </div>
                      {employee.days.map((tone, index) => (
                        <div key={`${employee.employeeId}-${index}`} className="performance-heatmap-cell">
                          <span className={`performance-cell-box ${tone}`} />
                        </div>
                      ))}
                    </div>
                  ))
                ) : (
                  <div className="performance-empty-cell" style={{ gridColumn: `1 / span ${dayLabels.length + 1}` }}>
                    Belum ada data monitoring untuk periode ini.
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>
      </section>
    </div>
  );
};
