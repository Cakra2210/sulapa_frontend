import { useEffect, useMemo, useState } from "react";
import { fetchKinerjaLookups, fetchKinerjaRiskMonitoringDirect } from "@/features/kinerja/api/kinerjaApi";
import { Badge } from "@/shared/components/Badge";
import { DataTable } from "@/shared/components/DataTable";
import { PageState } from "@/shared/components/PageState";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { StatsCard } from "@/shared/components/StatsCard";
import { KinerjaLookups, KinerjaRiskMonitoring } from "@/shared/types";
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

const defaultData: KinerjaRiskMonitoring = {
  summary: { totalRecords: 0, highRisk: 0, mediumRisk: 0, lowRisk: 0 },
  records: []
};

const toNumber = (value: unknown, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const formatNumber = (value: number | null | undefined) =>
  new Intl.NumberFormat("id-ID").format(toNumber(value));

const formatPercent = (value: number | null | undefined) =>
  `${toNumber(value).toLocaleString("id-ID", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}%`;

const riskTone = (riskLevel: string) => {
  if (riskLevel === "tinggi") return "danger";
  if (riskLevel === "sedang") return "warning";
  if (riskLevel === "rendah") return "success";
  return "neutral";
};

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
        .map((item) => ({ value: toNumber(item?.value), label: typeof item?.label === "string" ? item.label : "" }))
        .filter((item) => item.value && item.label)
    : []
});

const getRiskMainFactor = (item: KinerjaRiskMonitoring["records"][number]) => {
  if (item.pendingTargetChanges > 0) return "Perubahan target menunggu keputusan";
  if (item.achievementPercentage < 50) return "Realisasi jauh dari target";
  if (item.unreadFeedback >= 2) return "Banyak umpan balik belum dibaca";
  if (item.achievementPercentage < 80) return "Capaian belum aman";
  if (item.unreadFeedback > 0) return "Ada umpan balik belum dibaca";
  return "Kinerja relatif terkendali";
};

const getRiskClass = (riskLevel: string) => {
  if (riskLevel === "tinggi") return "danger";
  if (riskLevel === "sedang") return "warning";
  return "success";
};

export const KinerjaMonitoringRiskPage = () => {
  const [lookups, setLookups] = useState<KinerjaLookups>(defaultLookups);
  const [data, setData] = useState<KinerjaRiskMonitoring>(defaultData);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [yearFilter, setYearFilter] = useState(0);
  const [monthFilter, setMonthFilter] = useState(0);
  const [teamId, setTeamId] = useState(0);
  const [employeeId, setEmployeeId] = useState(0);
  const [riskLevel, setRiskLevel] = useState("semua");
  const [search, setSearch] = useState("");

  const yearOptions = useMemo(() => {
    const years = Array.isArray(lookups.years) ? lookups.years.filter((item) => Number.isFinite(item)) : [];
    return years.length ? years : [new Date().getFullYear()];
  }, [lookups.years]);

  const highRiskRatio = useMemo(() => {
    if (!data.summary.totalRecords) return 0;
    return Math.round((data.summary.highRisk / data.summary.totalRecords) * 100);
  }, [data.summary.highRisk, data.summary.totalRecords]);

  const averageAchievement = useMemo(() => {
    if (!data.records.length) return 0;
    const total = data.records.reduce((sum, item) => sum + toNumber(item.achievementPercentage), 0);
    return total / data.records.length;
  }, [data.records]);

  const loadLookups = async () => {
    try {
      const lookupData = normalizeLookups(await fetchKinerjaLookups());
      setLookups(lookupData);
    } catch {
      setLookups(defaultLookups);
    }
  };

  const loadData = async () => {
    setIsLoading(true);
    setErrorMessage("");

    try {
      const monitoringData = await fetchKinerjaRiskMonitoringDirect({
        year: yearFilter || undefined,
        month: monthFilter || undefined,
        teamId: teamId || undefined,
        employeeId: employeeId || undefined,
        riskLevel: riskLevel === "semua" ? undefined : riskLevel,
        search: search || undefined
      });
      setData(monitoringData);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || error?.message || "Monitoring risiko belum dapat dimuat");
      setData(defaultData);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadLookups();
  }, []);

  useEffect(() => {
    void loadData();
  }, [yearFilter, monthFilter, teamId, employeeId, riskLevel]);

  if (isLoading && !data.records.length) {
    return <PageState variant="loading" title="Memuat Monitoring Risiko" description="Sedang membaca data IKI, realisasi, perubahan target, dan umpan balik dari database." />;
  }

  return (
    <div className="page-stack kinerja-page kinerja-risk-direct-page">
      <SectionHeader
        title="Monitoring Risiko"
        description="Pantau IKI yang berisiko tidak tercapai dengan mempertimbangkan realisasi, perubahan target, dan umpan balik yang belum dibaca."
        badge="Monitoring"
        meta="Halaman ini membaca langsung relasi data IKI, realisasi, perubahan target, dan umpan balik."
      />

      {errorMessage ? (
        <div className="kinerja-dashboard-alert">
          <strong>Monitoring risiko belum dapat dimuat.</strong>
          <span>{errorMessage}</span>
        </div>
      ) : null}

      <div className="stats-grid stats-grid-four">
        <StatsCard title="Total IKI Dipantau" value={formatNumber(data.summary.totalRecords)} caption="Seluruh IKI sesuai filter aktif" />
        <StatsCard title="Risiko Tinggi" value={formatNumber(data.summary.highRisk)} caption={`${highRiskRatio}% dari IKI yang dipantau`} />
        <StatsCard title="Risiko Sedang" value={formatNumber(data.summary.mediumRisk)} caption="Butuh monitoring lebih rapat" />
        <StatsCard title="Risiko Rendah" value={formatNumber(data.summary.lowRisk)} caption="Masih sesuai jalur kerja" />
      </div>

      <div className="kinerja-risk-overview-grid">
        <div className="panel">
          <div className="panel-heading compact">
            <h3>Komposisi Risiko</h3>
            <p>Distribusi level risiko dari seluruh IKI yang terbaca pada filter aktif.</p>
          </div>
          <div className="kinerja-risk-summary-grid">
            <div className="kinerja-risk-summary danger">
              <strong>{formatNumber(data.summary.highRisk)}</strong>
              <span>Risiko tinggi</span>
            </div>
            <div className="kinerja-risk-summary warning">
              <strong>{formatNumber(data.summary.mediumRisk)}</strong>
              <span>Risiko sedang</span>
            </div>
            <div className="kinerja-risk-summary success">
              <strong>{formatNumber(data.summary.lowRisk)}</strong>
              <span>Risiko rendah</span>
            </div>
          </div>
        </div>

        <div className="panel">
          <div className="panel-heading compact">
            <h3>Rata-rata Capaian</h3>
            <p>Nilai rata-rata capaian dari IKI yang dipantau.</p>
          </div>
          <div className="kinerja-risk-achievement">
            <strong>{formatPercent(averageAchievement)}</strong>
            <div className="kinerja-progress-track">
              <div className="kinerja-progress-fill" style={{ width: `${Math.min(Math.max(averageAchievement, 0), 100)}%` }} />
            </div>
            <span>{formatNumber(data.records.length)} IKI terbaca dari database</span>
          </div>
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <h3>Filter Monitoring Risiko</h3>
          <p>Gunakan filter untuk melihat risiko berdasarkan tahun, bulan, tim kerja, pegawai, level risiko, atau kata kunci IKI.</p>
        </div>
        <div className="kinerja-toolbar kinerja-toolbar-wide">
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
            <select value={teamId} onChange={(event) => setTeamId(Number(event.target.value))}>
              <option value={0}>Seluruh Tim Kerja</option>
              {lookups.teams.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label>
            <span>Nama Pegawai</span>
            <select value={employeeId} onChange={(event) => setEmployeeId(Number(event.target.value))}>
              <option value={0}>Seluruh Pegawai</option>
              {lookups.employees.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label>
            <span>Level Risiko</span>
            <select value={riskLevel} onChange={(event) => setRiskLevel(event.target.value)}>
              <option value="semua">Semua Level</option>
              <option value="tinggi">Tinggi</option>
              <option value="sedang">Sedang</option>
              <option value="rendah">Rendah</option>
            </select>
          </label>
          <label>
            <span>Pencarian</span>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") void loadData();
              }}
              placeholder="Cari pegawai, tim, atau IKI"
            />
          </label>
          <div className="action-buttons">
            <button type="button" className="button-secondary" onClick={() => void loadData()}>Terapkan</button>
          </div>
        </div>

        <div className="kinerja-risk-note">
          <strong>Rumus baca risiko:</strong>
          <span> Tinggi jika capaian di bawah 50%, ada perubahan target berstatus diajukan, atau minimal 2 umpan balik belum dibaca. Sedang jika capaian di bawah 80% atau masih ada umpan balik belum dibaca.</span>
        </div>

        <DataTable
          headers={["Pegawai / Tim", "IKI", "Realisasi vs Target", "Pemicu Risiko", "Level", "Rekomendasi"]}
          errorMessage={errorMessage}
          onRetry={() => void loadData()}
        >
          {data.records.map((item) => (
            <tr key={item.id} className={`kinerja-risk-row-${getRiskClass(item.riskLevel)}`}>
              <td>
                <strong>{item.pegawaiName}</strong>
                <div className="muted-text">{item.timKerjaName}</div>
                <div className="muted-text">{item.periodeName}</div>
              </td>
              <td>
                <strong>{item.ikiName}</strong>
                <div className="muted-text">Laporan terakhir: {item.latestReportDate || "-"}</div>
              </td>
              <td>
                <strong>{formatNumber(item.realization)} / {item.target == null ? "-" : formatNumber(item.target)}</strong>
                <div className="kinerja-progress-track">
                  <div className="kinerja-progress-fill" style={{ width: `${Math.min(Math.max(item.achievementPercentage, 0), 100)}%` }} />
                </div>
                <div className="muted-text">{formatPercent(item.achievementPercentage)}</div>
              </td>
              <td>
                <strong>{getRiskMainFactor(item)}</strong>
                <div className="muted-text">Feedback belum dibaca: {item.unreadFeedback} dari {item.totalFeedback}</div>
                <div className="muted-text">Perubahan target diajukan: {item.pendingTargetChanges} dari {item.totalTargetChanges}</div>
              </td>
              <td><Badge text={item.riskLevel} tone={riskTone(item.riskLevel)} /></td>
              <td>{item.recommendation}</td>
            </tr>
          ))}
        </DataTable>
      </div>
    </div>
  );
};
