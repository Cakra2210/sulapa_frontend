import { useEffect, useMemo, useState } from "react";
import { fetchMonitoringAssignments, fetchPerformanceLookups, type PerformanceLookups } from "@/features/performance/api/performanceApi";
import "@/features/performance/styles/performance-work.css";

const emptyLookups: PerformanceLookups = {
  teams: { provinsi: [], kabupaten: [] },
  activities: [],
  employees: [],
  years: [],
  months: []
};

export const MonitoringAssignmentPage = () => {
  const currentDate = new Date();
  const [lookups, setLookups] = useState<PerformanceLookups>(emptyLookups);
  const [records, setRecords] = useState<any[]>([]);
  const [filterActivityId, setFilterActivityId] = useState<number | "all">("all");
  const [filterMonth, setFilterMonth] = useState<number | "all">(currentDate.getMonth() + 1);
  const [filterYear, setFilterYear] = useState(currentDate.getFullYear());
  const [filterEmployeeId, setFilterEmployeeId] = useState<number | "all">("all");
  const [search, setSearch] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    void loadLookups();
  }, []);

  useEffect(() => {
    void loadRecords();
  }, [filterActivityId, filterMonth, filterYear, filterEmployeeId, search]);

  const loadLookups = async () => {
    try {
      const data = await fetchPerformanceLookups();
      setLookups(data);
    } catch (_error) {
      setLookups(emptyLookups);
    }
  };

  const loadRecords = async () => {
    try {
      setErrorMessage("");
      const data = await fetchMonitoringAssignments({
        activityId: filterActivityId === "all" ? undefined : filterActivityId,
        month: filterMonth === "all" ? "all" : filterMonth,
        year: filterYear,
        employeeId: filterEmployeeId === "all" ? undefined : filterEmployeeId,
        search
      });
      setRecords(data);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || "Rekap monitoring penugasan belum dapat dimuat.");
      setRecords([]);
    }
  };

  const summaryRanges = useMemo(() => ({
    low: records.filter((item) => item.percentage < 25).length,
    mid: records.filter((item) => item.percentage >= 25 && item.percentage <= 75).length,
    high: records.filter((item) => item.percentage > 75).length
  }), [records]);

  return (
    <div className="page-stack performance-page">
      <section className="performance-hero">
        <div className="performance-hero-body">
          <div className="performance-hero-title">
            <div>
              <h1>Monitoring Penugasan</h1>
              <p>Rekap perkembangan penugasan pegawai berdasarkan aktivitas, periode, dan persentase capaian.</p>
            </div>
          </div>

          <section className="performance-card performance-filter-card">
            <h2 className="performance-section-title">Filter</h2>
            <div className="performance-filter-grid">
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
                <select value={filterMonth} onChange={(event) => setFilterMonth(event.target.value === "all" ? "all" : Number(event.target.value))}>
                  <option value="all">Seluruh Bulan</option>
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
                <label>Pegawai</label>
                <select value={filterEmployeeId} onChange={(event) => setFilterEmployeeId(event.target.value === "all" ? "all" : Number(event.target.value))}>
                  <option value="all">Semua Pegawai</option>
                  {lookups.employees.map((item) => (
                    <option key={item.id} value={item.id}>{item.fullName}</option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {errorMessage ? <div className="performance-inline-error">{errorMessage}</div> : null}

          <section className="performance-card performance-monitoring-panel">
            <div className="performance-toolbar">
              <div>
                <div className="performance-section-title" style={{ marginBottom: 10 }}>Keterangan Warna Persentase</div>
                <div className="performance-inline-actions">
                  <span className="performance-range-chip low">&lt;25% · {summaryRanges.low}</span>
                  <span className="performance-range-chip mid">25% - 75% · {summaryRanges.mid}</span>
                  <span className="performance-range-chip high">&gt;75% · {summaryRanges.high}</span>
                </div>
              </div>
              <div className="performance-search">
                <span>⌕</span>
                <input type="search" placeholder="Cari..." value={search} onChange={(event) => setSearch(event.target.value)} />
              </div>
            </div>

            <div className="performance-table-wrap">
              <table className="performance-table">
                <thead>
                  <tr>
                    <th>Assign kepada</th>
                    <th>Nama Aktivitas</th>
                    <th>Deadline</th>
                    <th>Target</th>
                    <th>Realisasi</th>
                    <th>Persentase</th>
                  </tr>
                </thead>
                <tbody>
                  {records.length ? (
                    records.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <div className="performance-heatmap-name" style={{ paddingInline: 0, minHeight: "unset", border: 0 }}>
                            <span className="performance-avatar">{item.assignee.slice(0, 1)}</span>
                            <div className="performance-employee-name">
                              <strong>{item.assignee}</strong>
                            </div>
                          </div>
                        </td>
                        <td>
                          <div className="performance-activity-name">
                            <strong>{item.activity}</strong>
                            <span>{item.activityType}</span>
                          </div>
                        </td>
                        <td>{item.deadline}</td>
                        <td>{item.target}</td>
                        <td>{item.realization}</td>
                        <td className={`performance-percentage-cell ${item.percentage < 25 ? "low" : item.percentage <= 75 ? "mid" : "high"}`}>{item.percentage}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} className="performance-empty-cell">Belum ada data monitoring penugasan pada filter yang dipilih.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </section>
    </div>
  );
};
