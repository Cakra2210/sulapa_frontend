import { useEffect, useMemo, useState } from "react";
import { fetchKinerjaDashboardDiagnostics, fetchKinerjaDashboardOverview, fetchKinerjaLookups } from "@/features/kinerja/api/kinerjaApi";
import { Badge } from "@/shared/components/Badge";
import { DataTable } from "@/shared/components/DataTable";
import { PageState } from "@/shared/components/PageState";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { StatsCard } from "@/shared/components/StatsCard";
import { KinerjaDashboardOverview, KinerjaLookups } from "@/shared/types";
import "@/features/kinerja/styles/kinerja.css";

const defaultLookups: KinerjaLookups = {
  employees: [],
  workUnits: [],
  teams: [],
  teamStatuses: ["aktif", "arsip"],
  assignmentStatuses: ["draft", "berjalan", "selesai", "tertunda"],
  logbookStatuses: ["draft", "dikirim", "disetujui", "revisi"],
  recommendationStatuses: ["draf", "ditinjau", "direkomendasikan", "ditindaklanjuti", "ditolak"],
  years: [],
  months: []
};

const defaultData: KinerjaDashboardOverview = {
  summary: {
    totalIki: 0,
    approvedIki: 0,
    totalEmployees: 0,
    totalTeams: 0,
    totalRealization: 0,
    averageAchievement: 0,
    totalFeedback: 0,
    unreadFeedback: 0,
    totalTargetChanges: 0,
    pendingTargetChanges: 0,
    unreadNotifications: 0
  },
  riskSummary: { total: 0, high: 0, medium: 0, low: 0 },
  topTeams: [],
  latestNotifications: []
};

const toNumber = (value: unknown, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const toText = (value: unknown, fallback = "") => (typeof value === "string" ? value : fallback);

const formatNumber = (value: unknown) => new Intl.NumberFormat("id-ID").format(toNumber(value));
const formatPercent = (value: unknown) => `${toNumber(value).toLocaleString("id-ID", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
})}%`;

const normalizeLookups = (payload: Partial<KinerjaLookups> | null | undefined): KinerjaLookups => ({
  employees: Array.isArray(payload?.employees) ? payload.employees : [],
  workUnits: Array.isArray(payload?.workUnits) ? payload.workUnits : [],
  teams: Array.isArray(payload?.teams) ? payload.teams : [],
  teamStatuses: Array.isArray(payload?.teamStatuses) && payload.teamStatuses.length ? payload.teamStatuses : defaultLookups.teamStatuses,
  assignmentStatuses: Array.isArray(payload?.assignmentStatuses) && payload.assignmentStatuses.length
    ? payload.assignmentStatuses
    : defaultLookups.assignmentStatuses,
  logbookStatuses: Array.isArray(payload?.logbookStatuses) && payload.logbookStatuses.length
    ? payload.logbookStatuses
    : defaultLookups.logbookStatuses,
  recommendationStatuses: Array.isArray(payload?.recommendationStatuses) && payload.recommendationStatuses.length
    ? payload.recommendationStatuses
    : defaultLookups.recommendationStatuses,
  years: Array.isArray(payload?.years) ? payload.years.map((item) => toNumber(item)).filter(Boolean) : [],
  months: Array.isArray(payload?.months)
    ? payload.months
        .map((item) => ({ value: toNumber(item?.value), label: toText(item?.label) }))
        .filter((item) => item.value > 0 && item.label)
    : []
});

const normalizeDashboard = (payload: Partial<KinerjaDashboardOverview> | null | undefined): KinerjaDashboardOverview => ({
  summary: {
    totalIki: toNumber(payload?.summary?.totalIki),
    approvedIki: toNumber(payload?.summary?.approvedIki),
    totalEmployees: toNumber(payload?.summary?.totalEmployees),
    totalTeams: toNumber(payload?.summary?.totalTeams),
    totalRealization: toNumber(payload?.summary?.totalRealization),
    averageAchievement: toNumber(payload?.summary?.averageAchievement),
    totalFeedback: toNumber(payload?.summary?.totalFeedback),
    unreadFeedback: toNumber(payload?.summary?.unreadFeedback),
    totalTargetChanges: toNumber(payload?.summary?.totalTargetChanges),
    pendingTargetChanges: toNumber(payload?.summary?.pendingTargetChanges),
    unreadNotifications: toNumber(payload?.summary?.unreadNotifications)
  },
  riskSummary: {
    total: toNumber(payload?.riskSummary?.total),
    high: toNumber(payload?.riskSummary?.high),
    medium: toNumber(payload?.riskSummary?.medium),
    low: toNumber(payload?.riskSummary?.low)
  },
  topTeams: Array.isArray(payload?.topTeams)
    ? payload.topTeams.map((item) => ({
        id: toNumber(item?.id),
        teamName: toText(item?.teamName, "-"),
        totalIndicators: toNumber(item?.totalIndicators),
        averageAchievement: toNumber(item?.averageAchievement),
        highRiskCount: toNumber(item?.highRiskCount)
      }))
    : [],
  latestNotifications: Array.isArray(payload?.latestNotifications) ? payload.latestNotifications : []
});

const isDashboardEmpty = (payload: KinerjaDashboardOverview) =>
  !payload.summary.totalIki &&
  !payload.summary.totalEmployees &&
  !payload.summary.totalTeams &&
  !payload.summary.totalRealization &&
  !payload.summary.totalFeedback &&
  !payload.summary.totalTargetChanges &&
  !payload.summary.unreadNotifications &&
  !payload.riskSummary.total &&
  !payload.riskSummary.high &&
  !payload.riskSummary.medium &&
  !payload.riskSummary.low &&
  payload.topTeams.length === 0 &&
  payload.latestNotifications.length === 0;

const toneByReadStatus = (value: string) => (value === "dibaca" ? "success" : "warning");
const toneByRiskCount = (value: number) => (value > 0 ? "warning" : "success");

export const KinerjaDashboardPage = () => {
  const currentYear = new Date().getFullYear();
  const [lookups, setLookups] = useState<KinerjaLookups>(defaultLookups);
  const [data, setData] = useState<KinerjaDashboardOverview>(defaultData);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [dataScopeMessage, setDataScopeMessage] = useState("");
  const [dashboardDiagnostics, setDashboardDiagnostics] = useState<Record<string, any> | null>(null);
  const [yearFilter, setYearFilter] = useState(0);
  const [monthFilter, setMonthFilter] = useState(0);
  const [teamFilter, setTeamFilter] = useState(0);
  const [employeeFilter, setEmployeeFilter] = useState(0);

  const yearOptions = useMemo(() => {
    const years = Array.isArray(lookups.years) ? lookups.years.filter((item) => Number.isFinite(item)) : [];
    return years.length ? years : [currentYear];
  }, [currentYear, lookups.years]);

  const achievementApprovalRatio = useMemo(() => {
    if (!data.summary.totalIki) return 0;
    return Math.min(100, Math.round((data.summary.approvedIki / data.summary.totalIki) * 100));
  }, [data.summary.approvedIki, data.summary.totalIki]);

  const totalRisk = data.riskSummary.total || data.riskSummary.high + data.riskSummary.medium + data.riskSummary.low;

  const loadLookups = async () => {
    try {
      const lookupData = normalizeLookups(await fetchKinerjaLookups());
      setLookups(lookupData);
      if (yearFilter && lookupData.years?.length && !lookupData.years.includes(yearFilter)) {
        setYearFilter(0);
      }
    } catch {
      setLookups(defaultLookups);
    }
  };

  const loadData = async () => {
    setIsLoading(true);
    setErrorMessage("");
    setDataScopeMessage("");
    setDashboardDiagnostics(null);

    const activeFilters = {
      year: yearFilter || undefined,
      month: monthFilter || undefined,
      teamId: teamFilter || undefined,
      employeeId: employeeFilter || undefined
    };

    const hasActiveFilter = Boolean(activeFilters.year || activeFilters.month || activeFilters.teamId || activeFilters.employeeId);

    try {
      const response = normalizeDashboard(await fetchKinerjaDashboardOverview(activeFilters));

      if (hasActiveFilter && isDashboardEmpty(response)) {
        const fallbackResponse = normalizeDashboard(await fetchKinerjaDashboardOverview({}));

        if (!isDashboardEmpty(fallbackResponse)) {
          setData(fallbackResponse);
          setDataScopeMessage("Filter aktif tidak menemukan data. Dashboard sementara menampilkan seluruh data kinerja yang tersedia.");
          return;
        }

        await loadDashboardDiagnostics();
      }

      setData(response);
      if (isDashboardEmpty(response)) {
        await loadDashboardDiagnostics();
      }
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || error?.message || "Dashboard Kinerja belum dapat dimuat");
      setData(defaultData);
      await loadDashboardDiagnostics();
    } finally {
      setIsLoading(false);
    }
  };

  const loadDashboardDiagnostics = async () => {
    try {
      const diagnostics = await fetchKinerjaDashboardDiagnostics();
      setDashboardDiagnostics(diagnostics);
    } catch {
      setDashboardDiagnostics(null);
    }
  };

  useEffect(() => {
    void loadLookups();
  }, []);

  useEffect(() => {
    void loadData();
  }, [yearFilter, monthFilter, teamFilter, employeeFilter]);

  if (isLoading && !data.summary.totalIki && !data.topTeams.length && !data.latestNotifications.length) {
    return <PageState variant="loading" title="Memuat Dashboard Kinerja" description="Sedang menyiapkan ringkasan risiko, notifikasi, dan progres kinerja." />;
  }

  return (
    <div className="page-stack kinerja-page kinerja-dashboard-clean">
      <SectionHeader
        title="Dashboard Kinerja"
        description="Ringkasan eksekutif untuk memantau progres IKI, risiko keterlambatan, umpan balik, dan notifikasi tindak lanjut."
        badge="Ringkasan"
        meta="Data menyesuaikan filter tahun, bulan, tim kerja, dan pegawai."
      />

      <div className="panel kinerja-dashboard-filter-panel">
        <div className="panel-heading">
          <h3>Filter Dashboard</h3>
          <p>Gunakan filter berikut untuk melihat ringkasan kinerja sesuai periode, tim kerja, atau pegawai tertentu.</p>
        </div>

        <div className="kinerja-toolbar kinerja-toolbar-four">
          <label>
            <span>Tahun</span>
            <select value={yearFilter} onChange={(event) => setYearFilter(Number(event.target.value))}>
              <option value={0}>Seluruh Tahun</option>
              {yearOptions.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </label>
          <label>
            <span>Bulan</span>
            <select value={monthFilter} onChange={(event) => setMonthFilter(Number(event.target.value))}>
              <option value={0}>Seluruh Bulan</option>
              {lookups.months.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </label>
          <label>
            <span>Tim Kerja</span>
            <select value={teamFilter} onChange={(event) => setTeamFilter(Number(event.target.value))}>
              <option value={0}>Seluruh Tim Kerja</option>
              {lookups.teams.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label>
            <span>Nama Pegawai</span>
            <select value={employeeFilter} onChange={(event) => setEmployeeFilter(Number(event.target.value))}>
              <option value={0}>Seluruh Pegawai</option>
              {lookups.employees.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
        </div>
      </div>

      {errorMessage ? (
        <div className="kinerja-dashboard-alert">
          <strong>Dashboard belum dapat dimuat sempurna.</strong>
          <span>{errorMessage}</span>
        </div>
      ) : null}

      {dataScopeMessage ? (
        <div className="kinerja-dashboard-scope-note">
          <strong>Catatan data:</strong>
          <span>{dataScopeMessage}</span>
        </div>
      ) : null}

      {dashboardDiagnostics ? (
        <div className="kinerja-dashboard-diagnostics">
          <strong>Diagnostik Database Backend</strong>
          <div>
            <span>DB .env: {dashboardDiagnostics.database?.configuredName || "-"}</span>
            <span>DB aktif: {dashboardDiagnostics.database?.currentName || "-"}</span>
            <span>Host: {dashboardDiagnostics.database?.host || "-"}</span>
            <span>IKI terbaca: {dashboardDiagnostics.counts?.kinerja_iki_pegawai ?? "-"}</span>
            <span>Realisasi terbaca: {dashboardDiagnostics.counts?.kinerja_realisasi_indikator ?? "-"}</span>
            <span>Ringkasan IKI: {dashboardDiagnostics.dashboardSummary?.totalIki ?? "-"}</span>
          </div>
          <p>
            Jika IKI/Realisasi terbaca 0 di sini tetapi phpMyAdmin berisi data, backend sedang membaca database berbeda.
            Jika IKI terbaca tetapi ringkasan tetap 0, query dashboard perlu disesuaikan dengan skema aktif.
          </p>
        </div>
      ) : null}

      <div className="stats-grid stats-grid-four kinerja-dashboard-stats">
        <StatsCard title="Total IKI" value={formatNumber(data.summary.totalIki)} caption={`${formatNumber(data.summary.approvedIki)} IKI sudah disetujui/dikunci`} trendLabel={`${achievementApprovalRatio}% tervalidasi`} />
        <StatsCard title="Rata-rata Capaian" value={formatPercent(data.summary.averageAchievement)} caption={`Total realisasi ${formatNumber(data.summary.totalRealization)}`} />
        <StatsCard title="Perubahan Target" value={formatNumber(data.summary.pendingTargetChanges)} caption={`${formatNumber(data.summary.totalTargetChanges)} usulan tercatat`} />
        <StatsCard title="Notifikasi Baru" value={formatNumber(data.summary.unreadNotifications)} caption={`${formatNumber(data.summary.unreadFeedback)} umpan balik belum dibaca`} />
      </div>

      <div className="kinerja-dashboard-overview-grid">
        <div className="panel kinerja-dashboard-risk-card">
          <div className="panel-heading compact">
            <h3>Monitoring Risiko IKI</h3>
            <p>Level risiko dihitung dari realisasi, perubahan target, dan umpan balik yang belum dibaca.</p>
          </div>

          <div className="kinerja-risk-summary-grid">
            <div className="kinerja-risk-summary danger">
              <strong>{formatNumber(data.riskSummary.high)}</strong>
              <span>Risiko Tinggi</span>
            </div>
            <div className="kinerja-risk-summary warning">
              <strong>{formatNumber(data.riskSummary.medium)}</strong>
              <span>Risiko Sedang</span>
            </div>
            <div className="kinerja-risk-summary success">
              <strong>{formatNumber(data.riskSummary.low)}</strong>
              <span>Risiko Rendah</span>
            </div>
          </div>

          <div className="kinerja-dashboard-progress-list">
            <div>
              <span>Risiko Tinggi</span>
              <div className="kinerja-progress-track"><div className="kinerja-progress-fill danger" style={{ width: `${totalRisk ? Math.round((data.riskSummary.high / totalRisk) * 100) : 0}%` }} /></div>
            </div>
            <div>
              <span>Risiko Sedang</span>
              <div className="kinerja-progress-track"><div className="kinerja-progress-fill warning" style={{ width: `${totalRisk ? Math.round((data.riskSummary.medium / totalRisk) * 100) : 0}%` }} /></div>
            </div>
            <div>
              <span>Risiko Rendah</span>
              <div className="kinerja-progress-track"><div className="kinerja-progress-fill success" style={{ width: `${totalRisk ? Math.round((data.riskSummary.low / totalRisk) * 100) : 0}%` }} /></div>
            </div>
          </div>
        </div>

        <div className="panel">
          <div className="panel-heading compact">
            <h3>Status Pelaksanaan</h3>
            <p>Ringkasan jumlah pegawai, tim, realisasi, dan feedback pada filter aktif.</p>
          </div>

          <div className="kinerja-dashboard-mini-grid">
            <div>
              <strong>{formatNumber(data.summary.totalEmployees)}</strong>
              <span>Pegawai Terlibat</span>
            </div>
            <div>
              <strong>{formatNumber(data.summary.totalTeams)}</strong>
              <span>Tim Aktif</span>
            </div>
            <div>
              <strong>{formatNumber(data.summary.totalFeedback)}</strong>
              <span>Total Umpan Balik</span>
            </div>
            <div>
              <strong>{formatNumber(data.summary.totalRealization)}</strong>
              <span>Total Realisasi</span>
            </div>
          </div>
        </div>
      </div>

      <div className="two-column kinerja-two-column kinerja-dashboard-table-grid">
        <div className="panel">
          <div className="panel-heading compact">
            <h3>Performa Tim Kerja</h3>
            <p>Tim dengan capaian rata-rata tertinggi ditampilkan untuk pembacaan cepat pimpinan.</p>
          </div>
          <DataTable headers={["Tim Kerja", "Indikator", "Rata-rata Capaian", "Risiko Tinggi"]} errorMessage={errorMessage} onRetry={() => void loadData()}>
            {data.topTeams.map((item) => (
              <tr key={item.id}>
                <td>{item.teamName}</td>
                <td>{formatNumber(item.totalIndicators)}</td>
                <td>{formatPercent(item.averageAchievement)}</td>
                <td><Badge text={formatNumber(item.highRiskCount)} tone={toneByRiskCount(item.highRiskCount)} /></td>
              </tr>
            ))}
          </DataTable>
        </div>

        <div className="panel">
          <div className="panel-heading compact">
            <h3>Notifikasi Terkini</h3>
            <p>Daftar tindak lanjut terbaru yang perlu dibaca atau dipantau.</p>
          </div>
          <DataTable headers={["Penerima", "Notifikasi", "Waktu", "Status"]} errorMessage={errorMessage} onRetry={() => void loadData()}>
            {data.latestNotifications.map((item) => (
              <tr key={item.id}>
                <td>{item.pegawaiName}</td>
                <td>
                  <strong>{item.title}</strong>
                  <div className="muted-text">{item.content}</div>
                </td>
                <td>{item.createdAt || "-"}</td>
                <td><Badge text={item.readStatus} tone={toneByReadStatus(item.readStatus)} /></td>
              </tr>
            ))}
          </DataTable>
        </div>
      </div>
    </div>
  );
};
