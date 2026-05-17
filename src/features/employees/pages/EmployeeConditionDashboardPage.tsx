import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  EmployeeConditionDashboardEmployee,
  EmployeeConditionDashboardResponse,
  fetchEmployeeConditionDashboard
} from "@/features/employees/api/employeeApi";
import { AutoRefreshControls } from "@/shared/components/AutoRefreshControls";
import { ActionDropdown } from "@/shared/components/ActionDropdown";
import { useAutoRefresh } from "@/shared/hooks/useAutoRefresh";
import "@/features/employees/styles/employee-condition-dashboard.css";

const todayText = () => new Date().toISOString().slice(0, 10);

const formatDuration = (seconds: number) => {
  const safeSeconds = Math.max(0, Math.floor(Number(seconds) || 0));
  const hours = Math.floor(safeSeconds / 3600).toString().padStart(2, "0");
  const minutes = Math.floor((safeSeconds % 3600) / 60).toString().padStart(2, "0");
  const remainingSeconds = Math.floor(safeSeconds % 60).toString().padStart(2, "0");
  return `${hours}:${minutes}:${remainingSeconds}`;
};

const formatDate = (value?: string | null) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric" }).format(date);
};

const formatDateTime = (value?: string | null) => {
  if (!value) return "-";
  const date = new Date(value.replace(" ", "T"));
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
};

const statusLabel = (status: string) => {
  if (status === "berjalan") return "Sedang Berjalan";
  if (status === "jeda") return "Jeda";
  if (status === "selesai") return "Selesai";
  return "Belum Mulai";
};

const toStatusTone = (value: string) => {
  const normalized = value.toLowerCase();
  if (normalized.includes("terlambat") || normalized.includes("perhatian")) return "danger";
  if (normalized.includes("beban")) return "purple";
  if (normalized.includes("jeda")) return "warning";
  if (normalized.includes("selesai") || normalized.includes("normal") || normalized.includes("aktif")) return "success";
  if (normalized.includes("berjalan") || normalized.includes("bekerja")) return "primary";
  return "muted";
};

const emptyDashboard: EmployeeConditionDashboardResponse = {
  period: { startDate: todayText(), endDate: todayText() },
  serverNow: new Date().toISOString(),
  summary: {
    totalEmployees: 0,
    activeToday: 0,
    running: 0,
    paused: 0,
    notStarted: 0,
    finishedToday: 0,
    overdue: 0,
    highWorkload: 0,
    activeTeams: 0
  },
  teams: [],
  attentionItems: [],
  employees: [],
  filters: {
    teams: [],
    positions: [],
    employees: [],
    jobTypes: [],
    activityStatuses: [],
    assignmentStatuses: [],
    conditions: [],
    deadlines: [],
    activityTypes: []
  }
};

export const EmployeeConditionDashboardPage = () => {
  const [filters, setFilters] = useState({
    startDate: todayText(),
    endDate: todayText(),
    position: "",
    jobType: "",
    teamId: "",
    leaderId: "",
    employeeId: "",
    activityStatus: "semua",
    assignmentStatus: "semua",
    condition: "",
    deadline: "semua",
    activityType: "semua",
    keyword: ""
  });
  const [appliedFilters, setAppliedFilters] = useState(filters);
  const [data, setData] = useState<EmployeeConditionDashboardResponse>(emptyDashboard);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeConditionDashboardEmployee | null>(null);
  const [selectedTeamId, setSelectedTeamId] = useState<number | null>(null);
  const [tick, setTick] = useState(() => Date.now());
  const hasLoadedRef = useRef(false);

  const loadDashboard = useCallback(async (silent = false) => {
    if (!silent || !hasLoadedRef.current) setLoading(true);
    setError("");
    try {
      const payload = await fetchEmployeeConditionDashboard({
        ...appliedFilters,
        activityStatus: appliedFilters.activityStatus === "semua" ? "" : appliedFilters.activityStatus,
        assignmentStatus: appliedFilters.assignmentStatus === "semua" ? "" : appliedFilters.assignmentStatus,
        deadline: appliedFilters.deadline === "semua" ? "" : appliedFilters.deadline,
        activityType: appliedFilters.activityType === "semua" ? "" : appliedFilters.activityType,
        limit: 100
      });
      setData(payload || emptyDashboard);
      hasLoadedRef.current = true;
    } catch (nextError: any) {
      setError(nextError?.response?.data?.message || nextError?.message || "Dashboard kondisi pegawai belum dapat dimuat. Periksa koneksi atau hak akses Anda.");
      throw nextError;
    } finally {
      setLoading(false);
    }
  }, [appliedFilters]);

  const { lastUpdated, isRefreshing, error: refreshError, refresh } = useAutoRefresh(
    () => loadDashboard(true),
    15000,
    { deps: [appliedFilters] }
  );

  useEffect(() => {
    const timerId = window.setInterval(() => setTick(Date.now()), 1000);
    return () => window.clearInterval(timerId);
  }, []);

  const serverBaseTime = useMemo(() => {
    const parsed = new Date(data.serverNow).getTime();
    return Number.isFinite(parsed) ? parsed : Date.now();
  }, [data.serverNow]);

  const getLiveDuration = (employee: EmployeeConditionDashboardEmployee) => {
    if (employee.activityStatus !== "berjalan") {
      return employee.durationSeconds;
    }

    const elapsed = Math.max(0, Math.floor((tick - serverBaseTime) / 1000));
    return employee.durationSeconds + elapsed;
  };

  const selectedTeam = useMemo(() => data.teams.find((team) => team.id === selectedTeamId) || null, [data.teams, selectedTeamId]);

  const teamMembers = useMemo(() => {
    if (!selectedTeamId) return [];
    return data.employees.filter((employee) => employee.teamIds.includes(selectedTeamId));
  }, [data.employees, selectedTeamId]);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setAppliedFilters(filters);
  };

  const handleReset = () => {
    const nextFilters = {
      startDate: todayText(),
      endDate: todayText(),
      position: "",
      jobType: "",
      teamId: "",
      leaderId: "",
      employeeId: "",
      activityStatus: "semua",
      assignmentStatus: "semua",
      condition: "",
      deadline: "semua",
      activityType: "semua",
      keyword: ""
    };
    setFilters(nextFilters);
    setAppliedFilters(nextFilters);
  };

  const summaryCards = [
    ["Total Pegawai", data.summary.totalEmployees, "muted"],
    ["Aktif Hari Ini", data.summary.activeToday, "success"],
    ["Sedang Berjalan", data.summary.running, "primary"],
    ["Jeda", data.summary.paused, "warning"],
    ["Belum Mulai", data.summary.notStarted, "muted"],
    ["Selesai Hari Ini", data.summary.finishedToday, "success"],
    ["Terlambat", data.summary.overdue, "danger"],
    ["Beban Tinggi", data.summary.highWorkload, "purple"],
    ["Tim Aktif", data.summary.activeTeams, "primary"]
  ] as const;

  return (
    <main className="employee-condition-page">
      <section className="employee-condition-hero">
        <div>
          <p className="employee-condition-eyebrow">Manajemen Pegawai</p>
          <h1>Dashboard Kondisi Pegawai BPS Kabupaten Luwu</h1>
          <p>
            Pantau kondisi pegawai berdasarkan jabatan, tim kerja, aktivitas, penugasan,
            deadline, durasi, dan beban kerja.
          </p>
        </div>
        <div className="employee-condition-date">
          <span>Periode</span>
          <strong>{formatDate(data.period.startDate)} – {formatDate(data.period.endDate)}</strong>
          <small>Server: {formatDateTime(data.serverNow)}</small>
        </div>
      </section>

      <AutoRefreshControls
        lastUpdated={lastUpdated}
        isRefreshing={isRefreshing}
        error={refreshError || error}
        onRefresh={() => void refresh()}
        intervalLabel="Sinkron otomatis tiap 15 detik saat tab aktif"
      />

      <form className="employee-condition-filter" onSubmit={handleSubmit}>
        <label>
          Tanggal Mulai
          <input type="date" value={filters.startDate} onChange={(event) => setFilters((prev) => ({ ...prev, startDate: event.target.value }))} />
        </label>
        <label>
          Tanggal Akhir
          <input type="date" value={filters.endDate} onChange={(event) => setFilters((prev) => ({ ...prev, endDate: event.target.value }))} />
        </label>
        <label>
          Jabatan
          <input value={filters.position} placeholder="Cari jabatan" onChange={(event) => setFilters((prev) => ({ ...prev, position: event.target.value }))} />
        </label>
        <label>
          Jenis Jabatan
          <select value={filters.jobType} onChange={(event) => setFilters((prev) => ({ ...prev, jobType: event.target.value }))}>
            <option value="">Semua</option>
            {data.filters.jobTypes.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label>
          Tim Kerja
          <select value={filters.teamId} onChange={(event) => setFilters((prev) => ({ ...prev, teamId: event.target.value }))}>
            <option value="">Semua Tim</option>
            {data.filters.teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
          </select>
        </label>
        <label>
          Ketua Tim
          <select value={filters.leaderId} onChange={(event) => setFilters((prev) => ({ ...prev, leaderId: event.target.value }))}>
            <option value="">Semua Ketua</option>
            {data.filters.teams
              .filter((team) => team.leaderName && team.leaderName !== "-")
              .map((team) => <option key={`${team.id}-${team.leaderName}`} value={team.leaderId || ""}>{team.leaderName}</option>)}
          </select>
        </label>
        <label>
          Pegawai
          <select value={filters.employeeId} onChange={(event) => setFilters((prev) => ({ ...prev, employeeId: event.target.value }))}>
            <option value="">Semua Pegawai</option>
            {data.filters.employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.name}</option>)}
          </select>
        </label>
        <label>
          Status Aktivitas
          <select value={filters.activityStatus} onChange={(event) => setFilters((prev) => ({ ...prev, activityStatus: event.target.value }))}>
            <option value="semua">Semua</option>
            <option value="berjalan">Berjalan</option>
            <option value="jeda">Jeda</option>
            <option value="selesai">Selesai</option>
            <option value="belum_mulai">Belum Mulai</option>
          </select>
        </label>
        <label>
          Status Penugasan
          <select value={filters.assignmentStatus} onChange={(event) => setFilters((prev) => ({ ...prev, assignmentStatus: event.target.value }))}>
            <option value="semua">Semua</option>
            <option value="draft">Draft</option>
            <option value="berjalan">Berjalan</option>
            <option value="selesai">Selesai</option>
            <option value="tertunda">Tertunda</option>
          </select>
        </label>
        <label>
          Kondisi Pegawai
          <select value={filters.condition} onChange={(event) => setFilters((prev) => ({ ...prev, condition: event.target.value }))}>
            <option value="">Semua Kondisi</option>
            {data.filters.conditions.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label>
          Deadline
          <select value={filters.deadline} onChange={(event) => setFilters((prev) => ({ ...prev, deadline: event.target.value }))}>
            <option value="semua">Semua</option>
            <option value="hari_ini">Hari Ini</option>
            <option value="besok">Besok</option>
            <option value="terlambat">Terlambat</option>
          </select>
        </label>
        <label>
          Jenis Kegiatan
          <select value={filters.activityType} onChange={(event) => setFilters((prev) => ({ ...prev, activityType: event.target.value }))}>
            <option value="semua">Semua</option>
            {data.filters.activityTypes.filter((item) => item !== "semua").map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label className="employee-condition-filter-wide">
          Kata Kunci
          <input value={filters.keyword} placeholder="Cari pegawai, aktivitas, atau penugasan" onChange={(event) => setFilters((prev) => ({ ...prev, keyword: event.target.value }))} />
        </label>
        <div className="employee-condition-actions employee-filter-actions">
          <button className="employee-condition-button primary employee-filter-apply" type="submit">Terapkan Filter</button>
          <button className="employee-condition-button employee-filter-reset" type="button" onClick={handleReset}>Reset Filter</button>
        </div>
      </form>

      {error && <div className="employee-condition-alert danger">{error}</div>}

      <section className="employee-condition-summary-grid">
        {summaryCards.map(([label, value, tone]) => (
          <article className={`employee-condition-summary-card ${tone}`} key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
          </article>
        ))}
      </section>

      <section className="employee-condition-grid-two">
        <article className="employee-condition-panel">
          <div className="employee-condition-panel-header">
            <div>
              <h2>Ringkasan Per Tim</h2>
              <p>Tim kerja aktif, ketua tim, aktivitas, penugasan, dan deadline terdekat.</p>
            </div>
          </div>
          {data.teams.length === 0 ? (
            <div className="employee-condition-empty">Belum ada data tim kerja yang dapat ditampilkan.</div>
          ) : (
            <div className="employee-condition-table-wrap compact">
              <table className="employee-condition-table">
                <thead>
                  <tr>
                    <th>Tim</th>
                    <th>Ketua</th>
                    <th>Anggota</th>
                    <th>Berjalan</th>
                    <th>Jeda</th>
                    <th>Penugasan Aktif</th>
                    <th>Terlambat</th>
                    <th>Deadline</th>
                    <th>Kondisi</th>
                  </tr>
                </thead>
                <tbody>
                  {data.teams.map((team) => (
                    <tr key={team.id}>
                      <td><button className="employee-condition-link" type="button" onClick={() => setSelectedTeamId(team.id)}>{team.teamName}</button></td>
                      <td>{team.leaderName}</td>
                      <td>{team.memberCount}</td>
                      <td>{team.runningActivities}</td>
                      <td>{team.pausedActivities}</td>
                      <td>{team.activeAssignments}</td>
                      <td>{team.overdueAssignments}</td>
                      <td>{formatDate(team.nearestDeadline)}</td>
                      <td><span className={`employee-condition-badge ${toStatusTone(team.condition)}`}>{team.condition}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </article>

        <article className="employee-condition-panel">
          <div className="employee-condition-panel-header">
            <div>
              <h2>Perlu Perhatian</h2>
              <p>Pegawai atau tim dengan deadline, jeda, beban tinggi, atau aktivitas terlambat.</p>
            </div>
          </div>
          {data.attentionItems.length === 0 ? (
            <div className="employee-condition-empty positive">Tidak ada aktivitas yang memerlukan perhatian saat ini.</div>
          ) : (
            <div className="employee-condition-attention-list">
              {data.attentionItems.map((item) => (
                <div className={`employee-condition-attention-item ${toStatusTone(item.type)}`} key={`${item.id}-${item.type}`}>
                  <strong>{item.title}</strong>
                  <span>{item.description}</span>
                  <small>{item.teamName || "-"}</small>
                </div>
              ))}
            </div>
          )}
        </article>
      </section>

      <section className="employee-condition-panel">
        <div className="employee-condition-panel-header">
          <div>
            <h2>Tabel Kondisi Pegawai</h2>
            <p>Durasi berjalan diperbarui real-time tanpa request server setiap detik.</p>
          </div>
          <button className="employee-condition-button small" type="button" onClick={() => void refresh()} disabled={isRefreshing}>{isRefreshing ? "Memuat..." : "Refresh Data"}</button>
        </div>
        {loading && !hasLoadedRef.current ? (
          <div className="employee-condition-empty">Memuat dashboard kondisi pegawai...</div>
        ) : data.employees.length === 0 ? (
          <div className="employee-condition-empty">Tidak ada pegawai yang sesuai dengan filter.</div>
        ) : (
          <div className="employee-condition-table-wrap">
            <table className="employee-condition-table employee-condition-main-table">
              <thead>
                <tr>
                  <th>Nama Pegawai</th>
                  <th>NIP</th>
                  <th>Jabatan</th>
                  <th>Jenis Jabatan</th>
                  <th>Tim Kerja</th>
                  <th>Peran</th>
                  <th>Ketua Tim</th>
                  <th>Aktivitas Saat Ini</th>
                  <th>Status</th>
                  <th>Durasi</th>
                  <th>Penugasan Aktif</th>
                  <th>Deadline</th>
                  <th>Terlambat</th>
                  <th>Beban Kerja</th>
                  <th>Aktivitas Terakhir</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {data.employees.map((employee) => (
                  <tr key={employee.id} className={employee.isOverdueActivity || employee.condition === "Terlambat" ? "is-overdue" : ""}>
                    <td><strong>{employee.fullName}</strong></td>
                    <td>{employee.nip}</td>
                    <td>{employee.positionName}</td>
                    <td>{employee.jobType}</td>
                    <td>{employee.teamName}</td>
                    <td>{employee.teamRole}</td>
                    <td>{employee.leaderName}</td>
                    <td className="employee-condition-activity-cell">{employee.currentActivity}</td>
                    <td><span className={`employee-condition-badge ${toStatusTone(employee.activityStatus)}`}>{statusLabel(employee.activityStatus)}</span></td>
                    <td><strong className={`employee-condition-duration ${toStatusTone(employee.activityStatus)}`}>{formatDuration(getLiveDuration(employee))}</strong></td>
                    <td>{employee.activeAssignments}</td>
                    <td>{formatDate(employee.nearestDeadline)}</td>
                    <td>{employee.overdueAssignments}</td>
                    <td><span className={`employee-condition-badge ${toStatusTone(employee.workload)}`}>{employee.workload}</span></td>
                    <td>{formatDateTime(employee.lastActivityAt)}</td>
                    <td>
                      <ActionDropdown
                        items={[
                          {
                            label: "Lihat Detail",
                            icon: "◉",
                            tone: "primary",
                            onClick: () => setSelectedEmployee(employee)
                          }
                        ]}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selectedEmployee && (
        <div className="employee-condition-modal-backdrop" role="presentation" onClick={() => setSelectedEmployee(null)}>
          <section className="employee-condition-modal" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>
            <div className="employee-condition-modal-header">
              <div>
                <p className="employee-condition-eyebrow">Detail Pegawai</p>
                <h2>{selectedEmployee.fullName}</h2>
                <span>{selectedEmployee.nip}</span>
              </div>
              <button type="button" onClick={() => setSelectedEmployee(null)}>×</button>
            </div>
            <div className="employee-condition-detail-grid">
              <div><span>Jabatan</span><strong>{selectedEmployee.positionName}</strong></div>
              <div><span>Jenis Jabatan</span><strong>{selectedEmployee.jobType}</strong></div>
              <div><span>Unit/Bidang</span><strong>{selectedEmployee.departmentName}</strong></div>
              <div><span>Tim Kerja</span><strong>{selectedEmployee.teamName}</strong></div>
              <div><span>Peran Tim</span><strong>{selectedEmployee.teamRole}</strong></div>
              <div><span>Ketua Tim</span><strong>{selectedEmployee.leaderName}</strong></div>
              <div><span>Status Pegawai</span><strong>{selectedEmployee.condition}</strong></div>
              <div><span>Aktivitas Hari Ini</span><strong>{selectedEmployee.totalActivitiesToday}</strong></div>
              <div><span>Aktivitas Berjalan</span><strong>{selectedEmployee.activityStatus === "berjalan" ? selectedEmployee.currentActivity : "-"}</strong></div>
              <div><span>Total Durasi Aktif</span><strong>{formatDuration(selectedEmployee.totalActiveDurationSeconds)}</strong></div>
              <div><span>Total Durasi Jeda</span><strong>{formatDuration(selectedEmployee.totalPausedSeconds)}</strong></div>
              <div><span>Penugasan Aktif</span><strong>{selectedEmployee.activeAssignments}</strong></div>
              <div><span>Penugasan Selesai</span><strong>{selectedEmployee.finishedAssignments}</strong></div>
              <div><span>Penugasan Terlambat</span><strong>{selectedEmployee.overdueAssignments}</strong></div>
              <div><span>Deadline Terdekat</span><strong>{formatDate(selectedEmployee.nearestDeadline)}</strong></div>
            </div>
            <div className="employee-condition-timeline">
              <h3>Riwayat Aktivitas Terakhir</h3>
              {selectedEmployee.recentActivities.length === 0 ? (
                <div className="employee-condition-empty">Belum ada riwayat aktivitas pada periode ini.</div>
              ) : (
                selectedEmployee.recentActivities.map((item, index) => <div key={`${item}-${index}`}>{item}</div>)
              )}
            </div>
          </section>
        </div>
      )}

      {selectedTeam && (
        <div className="employee-condition-modal-backdrop" role="presentation" onClick={() => setSelectedTeamId(null)}>
          <section className="employee-condition-modal" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>
            <div className="employee-condition-modal-header">
              <div>
                <p className="employee-condition-eyebrow">Detail Tim</p>
                <h2>{selectedTeam.teamName}</h2>
                <span>Ketua: {selectedTeam.leaderName}</span>
              </div>
              <button type="button" onClick={() => setSelectedTeamId(null)}>×</button>
            </div>
            <div className="employee-condition-detail-grid">
              <div><span>Jumlah Anggota</span><strong>{selectedTeam.memberCount}</strong></div>
              <div><span>Penugasan Aktif</span><strong>{selectedTeam.activeAssignments}</strong></div>
              <div><span>Penugasan Terlambat</span><strong>{selectedTeam.overdueAssignments}</strong></div>
              <div><span>Aktivitas Berjalan</span><strong>{selectedTeam.runningActivities}</strong></div>
              <div><span>Aktivitas Jeda</span><strong>{selectedTeam.pausedActivities}</strong></div>
              <div><span>Deadline Terdekat</span><strong>{formatDate(selectedTeam.nearestDeadline)}</strong></div>
              <div><span>Kondisi Tim</span><strong>{selectedTeam.condition}</strong></div>
            </div>
            <div className="employee-condition-timeline">
              <h3>Daftar Anggota</h3>
              {teamMembers.length === 0 ? (
                <div className="employee-condition-empty">Belum ada anggota tim pada filter saat ini.</div>
              ) : (
                teamMembers.map((member) => <div key={member.id}>{member.fullName} — {member.positionName}</div>)
              )}
            </div>
          </section>
        </div>
      )}
    </main>
  );
};
