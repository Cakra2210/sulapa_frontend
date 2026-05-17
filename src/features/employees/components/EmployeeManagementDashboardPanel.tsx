import { useEffect, useMemo, useState } from "react";
import {
  EmployeeDashboardChartItem,
  EmployeeManagementDashboardParams,
  EmployeeManagementDashboardResponse,
  fetchEmployeeManagementDashboard
} from "@/features/employees/api/employeeApi";
import { Badge } from "@/shared/components/Badge";
import { InlineNotice } from "@/shared/components/InlineNotice";
import { ACCOUNT_ROLE_LABELS } from "@/shared/accountRoles";
import "@/features/employees/styles/employee-management-dashboard.css";

type EmployeeManagementDashboardPanelProps = {
  refreshSignal: number;
};

type ActiveBreakdownKey = "unit" | "position" | "gender" | "status" | "role" | "year";

const DEFAULT_FILTERS: Required<EmployeeManagementDashboardParams> = {
  unitId: "",
  positionId: "",
  status: "semua",
  role: "semua",
  year: "",
  search: ""
};

const formatDateTime = (value?: string | null) => {
  if (!value) return "-";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(parsed);
};

const getRoleLabel = (role: string) => ACCOUNT_ROLE_LABELS[role as keyof typeof ACCOUNT_ROLE_LABELS] || role;

const toneFromValidation = (tone: string): "danger" | "warning" | "neutral" => {
  if (tone === "danger" || tone === "warning") return tone;
  return "neutral";
};

const ChartList = ({ title, items }: { title: string; items: EmployeeDashboardChartItem[] }) => {
  const maxValue = useMemo(() => Math.max(1, ...items.map((item) => item.total)), [items]);

  return (
    <div className="employee-dashboard-chart-card">
      <h4>{title}</h4>
      {items.length ? (
        <div className="employee-dashboard-bars">
          {items.map((item) => (
            <div className="employee-dashboard-bar-row" key={`${title}-${item.label}`}>
              <div className="employee-dashboard-bar-label" title={item.label}>{item.label}</div>
              <div className="employee-dashboard-bar-track" aria-hidden="true">
                <span style={{ width: `${Math.max(6, (item.total / maxValue) * 100)}%` }} />
              </div>
              <strong>{item.total}</strong>
            </div>
          ))}
        </div>
      ) : (
        <p className="employee-dashboard-empty">Belum ada data untuk grafik ini.</p>
      )}
    </div>
  );
};

export const EmployeeManagementDashboardPanel = ({ refreshSignal }: EmployeeManagementDashboardPanelProps) => {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [debouncedFilters, setDebouncedFilters] = useState(DEFAULT_FILTERS);
  const [dashboard, setDashboard] = useState<EmployeeManagementDashboardResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [activeBreakdown, setActiveBreakdown] = useState<ActiveBreakdownKey>("unit");

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedFilters(filters), 350);
    return () => window.clearTimeout(timer);
  }, [filters]);

  const loadDashboard = async (silent = false) => {
    try {
      if (silent) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setErrorMessage("");
      const data = await fetchEmployeeManagementDashboard(debouncedFilters);
      setDashboard(data || null);
    } catch (error: any) {
      console.error(error);
      setErrorMessage(error?.response?.data?.message || "Dashboard pegawai belum dapat dimuat.");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    void loadDashboard(Boolean(dashboard));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedFilters, refreshSignal]);

  const options = dashboard?.options;
  const summary = dashboard?.summary;
  const hasValidation = Boolean(dashboard?.validation?.length);
  const activeBreakdownOptions: Array<{
    key: ActiveBreakdownKey;
    label: string;
    title: string;
    items: EmployeeDashboardChartItem[];
  }> = [
    { key: "unit", label: "Unit kerja", title: "Pegawai aktif berdasarkan unit kerja", items: dashboard?.charts.byUnit || [] },
    { key: "position", label: "Jabatan", title: "Pegawai aktif berdasarkan jabatan", items: dashboard?.charts.byPosition || [] },
    { key: "gender", label: "Jenis kelamin", title: "Pegawai aktif berdasarkan jenis kelamin", items: dashboard?.charts.byGender || [] },
    { key: "status", label: "Status kepegawaian", title: "Pegawai aktif berdasarkan status kepegawaian", items: dashboard?.charts.byStatus || [] },
    { key: "role", label: "Role akun", title: "Pegawai aktif berdasarkan role akun", items: dashboard?.charts.byRole || [] },
    { key: "year", label: "Tahun masuk", title: "Pegawai aktif berdasarkan tahun masuk", items: dashboard?.charts.byYear || [] }
  ];
  const selectedActiveBreakdown =
    activeBreakdownOptions.find((item) => item.key === activeBreakdown) || activeBreakdownOptions[0];
  const mainStats = [
    {
      key: "aktif",
      title: "Pegawai Aktif",
      value: summary?.activeEmployees ?? (isLoading ? "..." : 0),
      caption: "Data utama dashboard"
    },
    {
      key: "belum-lengkap",
      title: "Belum Lengkap",
      value: summary?.incompleteEmployees ?? (isLoading ? "..." : 0),
      caption: "Data perlu dilengkapi"
    },
    {
      key: "password-default",
      title: "Password Default",
      value: summary?.defaultPasswordAccounts ?? (isLoading ? "..." : 0),
      caption: "Wajib ganti password"
    },
    {
      key: "akun-nonaktif",
      title: "Akun Nonaktif",
      value: summary?.inactiveAccounts ?? (isLoading ? "..." : 0),
      caption: "Akun pegawai aktif yang nonaktif"
    }
  ];

  return (
    <section className="employee-dashboard-panel" aria-label="Dashboard manajemen pegawai">
      <div className="employee-dashboard-header">
        <div>
          <span className="employee-dashboard-kicker">Dashboard Manajemen Pegawai</span>
          <h3>Kontrol kualitas data pegawai aktif dan akses</h3>
          <p>Statistik, validasi, monitoring akun, dan komposisi hanya menghitung pegawai aktif agar data nonaktif tetap menjadi arsip riwayat.</p>
        </div>
        <div className="employee-dashboard-meta">
          <span>Terakhir diperbarui: {formatDateTime(dashboard?.serverTime)}</span>
          {isRefreshing ? <Badge text="Memperbarui" tone="warning" /> : <Badge text="Siap" tone="success" />}
          <button className="button-secondary" type="button" onClick={() => void loadDashboard(true)} disabled={isRefreshing || isLoading}>
            Perbarui Analisis
          </button>
        </div>
      </div>

      {errorMessage ? (
        <InlineNotice tone="danger" title="Dashboard pegawai gagal dimuat" actionLabel="Coba lagi" onAction={() => void loadDashboard(false)}>
          {errorMessage}
        </InlineNotice>
      ) : null}

      <div className="employee-dashboard-filters">
        <label>
          <span>Cari</span>
          <input
            type="search"
            value={filters.search}
            onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))}
            placeholder="Nama, NIP, username, jabatan"
          />
        </label>
        <label>
          <span>Unit kerja</span>
          <select
            value={filters.unitId}
            onChange={(event) => setFilters((current) => ({ ...current, unitId: event.target.value ? Number(event.target.value) : "" }))}
          >
            <option value="">Semua unit</option>
            {options?.units.map((unit) => <option key={unit.id} value={unit.id}>{unit.name}</option>)}
          </select>
        </label>
        <label>
          <span>Jabatan</span>
          <select
            value={filters.positionId}
            onChange={(event) => setFilters((current) => ({ ...current, positionId: event.target.value ? Number(event.target.value) : "" }))}
          >
            <option value="">Semua jabatan</option>
            {options?.positions.map((position) => <option key={position.id} value={position.id}>{position.name}</option>)}
          </select>
        </label>
        <label>
          <span>Role</span>
          <select value={filters.role} onChange={(event) => setFilters((current) => ({ ...current, role: event.target.value }))}>
            <option value="semua">Semua role</option>
            {options?.roles.map((role) => <option key={role} value={role}>{getRoleLabel(role)}</option>)}
          </select>
        </label>
        <label>
          <span>Tahun masuk</span>
          <select
            value={filters.year}
            onChange={(event) => setFilters((current) => ({ ...current, year: event.target.value ? Number(event.target.value) : "" }))}
          >
            <option value="">Semua tahun</option>
            {options?.years.map((year) => <option key={year} value={year}>{year}</option>)}
          </select>
        </label>
      </div>

      <div className="employee-dashboard-stats employee-dashboard-stats-main" aria-label="Statistik utama pegawai">
        {mainStats.map((item) => (
          <div className="employee-summary-card" key={item.key}>
            <span>{item.title}</span>
            <strong>{item.value}</strong>
            <small>{item.caption}</small>
          </div>
        ))}
      </div>

      <div className="employee-active-breakdown-card">
        <div className="employee-active-breakdown-heading">
          <div>
            <span>Spesifikasi Pegawai Aktif</span>
            <h4>{selectedActiveBreakdown.title}</h4>
          </div>
          <label>
            <span>Aktif berdasarkan</span>
            <select
              value={activeBreakdown}
              onChange={(event) => setActiveBreakdown(event.target.value as ActiveBreakdownKey)}
            >
              {activeBreakdownOptions.map((item) => (
                <option key={item.key} value={item.key}>{item.label}</option>
              ))}
            </select>
          </label>
        </div>
        <ChartList title={selectedActiveBreakdown.title} items={selectedActiveBreakdown.items} />
      </div>

      <div className="employee-dashboard-bottom-grid">
        <div className="employee-dashboard-card">
          <div className="employee-dashboard-card-heading">
            <h4>Perlu Ditindaklanjuti</h4>
            <span>{dashboard?.validation.length || 0} jenis temuan</span>
          </div>
          {hasValidation ? (
            <div className="employee-validation-list employee-scroll-list" aria-label="Daftar temuan validasi pegawai">
              {dashboard?.validation.map((item) => (
                <div className="employee-validation-item" key={item.key}>
                  <div>
                    <Badge text={item.title} tone={toneFromValidation(item.tone)} />
                    <p>{item.samples?.slice(0, 3).map((sample) => sample.name).join(", ") || "Periksa data terkait di database."}</p>
                  </div>
                  <strong>{item.total}</strong>
                </div>
              ))}
            </div>
          ) : (
            <p className="employee-dashboard-empty">Belum ada temuan validasi utama.</p>
          )}
        </div>

        <div className="employee-dashboard-card">
          <div className="employee-dashboard-card-heading">
            <h4>Aktivitas Terbaru</h4>
            <span>Audit pegawai dan akses</span>
          </div>
          {dashboard?.activity?.length ? (
            <div className="employee-activity-list employee-scroll-list" aria-label="Daftar aktivitas terbaru pegawai">
              {dashboard.activity.map((item) => (
                <div className="employee-activity-item" key={item.id}>
                  <div>
                    <strong>{item.action.replace(/_/g, " ")}</strong>
                    <p>{item.actorName || "Sistem"} · {item.referenceType || item.module}</p>
                  </div>
                  <time>{formatDateTime(item.createdAt)}</time>
                </div>
              ))}
            </div>
          ) : (
            <p className="employee-dashboard-empty">Belum ada audit aktivitas pegawai.</p>
          )}
        </div>
      </div>
    </section>
  );
};
