import { useEffect, useMemo, useState } from "react";
import { fetchKinerjaAnalyticsFollowUpDirect, fetchKinerjaLookups } from "@/features/kinerja/api/kinerjaApi";
import { Badge } from "@/shared/components/Badge";
import { DataTable } from "@/shared/components/DataTable";
import { PageState } from "@/shared/components/PageState";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { StatsCard } from "@/shared/components/StatsCard";
import { KinerjaLookups } from "@/shared/types";
import "@/features/kinerja/styles/kinerja.css";

type AnalyticsMode =
  | "executive"
  | "team-rankings"
  | "score-distribution"
  | "workload"
  | "contributions"
  | "reward"
  | "coaching"
  | "training"
  | "talent";

type Props = {
  mode: AnalyticsMode;
};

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

const defaultData = {
  summary: {
    totalIki: 0,
    totalEmployees: 0,
    totalTeams: 0,
    totalRealization: 0,
    averageAchievement: 0,
    highRisk: 0,
    mediumRisk: 0,
    lowRisk: 0,
    totalRewardRecommendations: 0,
    totalCoachingRecommendations: 0,
    totalTrainingRecommendations: 0,
    totalTalentPool: 0
  },
  records: [],
  topTeams: [],
  topEmployees: [],
  scoreDistribution: [],
  workloads: [],
  contributions: [],
  rewardRecommendations: [],
  coachingRecommendations: [],
  trainingRecommendations: [],
  talentPool: []
};

const modeContent: Record<AnalyticsMode, { title: string; description: string; badge: string }> = {
  executive: {
    title: "Analitik Pimpinan",
    description: "Ringkasan eksekutif kinerja berdasarkan IKI, realisasi, risiko, dan tindak lanjut.",
    badge: "Analitik"
  },
  "team-rankings": {
    title: "Peringkat Tim",
    description: "Perbandingan capaian tim kerja berdasarkan rata-rata capaian, jumlah IKI, dan risiko.",
    badge: "Analitik Tim"
  },
  "score-distribution": {
    title: "Sebaran Nilai",
    description: "Distribusi capaian IKI berdasarkan rentang persentase realisasi terhadap target.",
    badge: "Sebaran"
  },
  workload: {
    title: "Analisis Beban Kerja",
    description: "Analisis beban kerja pegawai berdasarkan jumlah IKI, risiko, umpan balik, dan perubahan target.",
    badge: "Beban Kerja"
  },
  contributions: {
    title: "Peta Kontribusi IKU",
    description: "Peta kontribusi indikator terhadap total realisasi dan capaian kinerja.",
    badge: "Kontribusi"
  },
  reward: {
    title: "Rekomendasi Penghargaan",
    description: "Daftar pegawai yang layak mendapat apresiasi berdasarkan capaian kinerja dan stabilitas risiko.",
    badge: "Tindak Lanjut"
  },
  coaching: {
    title: "Rekomendasi Pembinaan",
    description: "Daftar pegawai yang membutuhkan pembinaan berdasarkan risiko, capaian, dan perubahan target.",
    badge: "Tindak Lanjut"
  },
  training: {
    title: "Rekomendasi Pelatihan",
    description: "Rekomendasi pelatihan berdasarkan capaian, risiko sedang, dan umpan balik yang belum ditindaklanjuti.",
    badge: "Tindak Lanjut"
  },
  talent: {
    title: "Talent Pool",
    description: "Identifikasi talenta berdasarkan capaian IKI dan konsistensi kinerja.",
    badge: "Tindak Lanjut"
  }
};

const toNumber = (value: unknown, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const toText = (value: unknown, fallback = "-") => {
  if (value === null || value === undefined || value === "") return fallback;
  return String(value);
};

const formatNumber = (value: unknown) => new Intl.NumberFormat("id-ID").format(toNumber(value));
const formatDecimal = (value: unknown, digits = 2) => toNumber(value).toLocaleString("id-ID", {
  minimumFractionDigits: digits,
  maximumFractionDigits: digits
});
const formatPercent = (value: unknown) => `${formatDecimal(value)}%`;

const toneByPriority = (value: string) => {
  if (value === "tinggi") return "danger";
  if (value === "sedang") return "warning";
  if (value === "rendah") return "success";
  return "neutral";
};

const toneByRisk = (value: string) => {
  if (value === "tinggi") return "danger";
  if (value === "sedang") return "warning";
  if (value === "rendah") return "success";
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

const normalizeData = (payload: any) => ({
  summary: { ...defaultData.summary, ...(payload?.summary || {}) },
  records: Array.isArray(payload?.records) ? payload.records : [],
  topTeams: Array.isArray(payload?.topTeams) ? payload.topTeams : [],
  topEmployees: Array.isArray(payload?.topEmployees) ? payload.topEmployees : [],
  scoreDistribution: Array.isArray(payload?.scoreDistribution) ? payload.scoreDistribution : [],
  workloads: Array.isArray(payload?.workloads) ? payload.workloads : [],
  contributions: Array.isArray(payload?.contributions) ? payload.contributions : [],
  rewardRecommendations: Array.isArray(payload?.rewardRecommendations) ? payload.rewardRecommendations : [],
  coachingRecommendations: Array.isArray(payload?.coachingRecommendations) ? payload.coachingRecommendations : [],
  trainingRecommendations: Array.isArray(payload?.trainingRecommendations) ? payload.trainingRecommendations : [],
  talentPool: Array.isArray(payload?.talentPool) ? payload.talentPool : []
});

export const KinerjaAnalyticsFollowUpDirectPage = ({ mode }: Props) => {
  const content = modeContent[mode];
  const [lookups, setLookups] = useState<KinerjaLookups>(defaultLookups);
  const [data, setData] = useState(defaultData);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [yearFilter, setYearFilter] = useState(0);
  const [monthFilter, setMonthFilter] = useState(0);
  const [teamId, setTeamId] = useState(0);
  const [employeeId, setEmployeeId] = useState(0);
  const [search, setSearch] = useState("");

  const yearOptions = useMemo(() => {
    const years = Array.isArray(lookups.years) ? lookups.years.filter((item) => Number.isFinite(item)) : [];
    return years.length ? years : [new Date().getFullYear()];
  }, [lookups.years]);

  const mainRows = useMemo(() => {
    if (mode === "team-rankings") return data.topTeams;
    if (mode === "score-distribution") return data.scoreDistribution;
    if (mode === "workload") return data.workloads;
    if (mode === "contributions") return data.contributions;
    if (mode === "reward") return data.rewardRecommendations;
    if (mode === "coaching") return data.coachingRecommendations;
    if (mode === "training") return data.trainingRecommendations;
    if (mode === "talent") return data.talentPool;
    return data.records;
  }, [data, mode]);

  const loadLookups = async () => {
    try {
      setLookups(normalizeLookups(await fetchKinerjaLookups()));
    } catch {
      setLookups(defaultLookups);
    }
  };

  const loadData = async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const response = await fetchKinerjaAnalyticsFollowUpDirect({
        year: yearFilter || undefined,
        month: monthFilter || undefined,
        teamId: teamId || undefined,
        employeeId: employeeId || undefined,
        search: search || undefined
      });
      setData(normalizeData(response));
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || error?.message || `${content.title} belum dapat dimuat`);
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
  }, [yearFilter, monthFilter, teamId, employeeId]);

  if (isLoading && !mainRows.length) {
    return <PageState variant="loading" title={`Memuat ${content.title}`} description="Sedang membaca data analitik dan tindak lanjut dari database." />;
  }

  const renderExecutive = () => (
    <div className="analytics-direct-grid">
      <div className="panel">
        <div className="panel-heading compact">
          <h3>Tim Kerja Teratas</h3>
          <p>Peringkat berdasarkan rata-rata capaian IKI.</p>
        </div>
        <DataTable headers={["Tim Kerja", "Anggota", "IKI", "Capaian", "Risiko Tinggi"]}>
          {data.topTeams.slice(0, 8).map((item: any) => (
            <tr key={item.id}>
              <td><strong>{toText(item.teamName)}</strong></td>
              <td>{formatNumber(item.memberCount)}</td>
              <td>{formatNumber(item.totalIndicators)}</td>
              <td>{formatPercent(item.averageAchievement)}</td>
              <td><Badge text={formatNumber(item.highRisk)} tone={toNumber(item.highRisk) > 0 ? "danger" : "success"} /></td>
            </tr>
          ))}
        </DataTable>
      </div>
      <div className="panel">
        <div className="panel-heading compact">
          <h3>Pegawai Capaian Teratas</h3>
          <p>Pegawai dengan rata-rata capaian terbaik.</p>
        </div>
        <DataTable headers={["Pegawai", "Tim", "IKI", "Capaian"]}>
          {data.topEmployees.slice(0, 8).map((item: any) => (
            <tr key={item.employeeId}>
              <td><strong>{toText(item.employeeName)}</strong><div className="muted-text">{toText(item.positionName)}</div></td>
              <td>{toText(item.teamName)}</td>
              <td>{formatNumber(item.totalIndicators)}</td>
              <td>{formatPercent(item.averageAchievement)}</td>
            </tr>
          ))}
        </DataTable>
      </div>
    </div>
  );

  const renderModeTable = () => {
    if (mode === "executive") return renderExecutive();

    if (mode === "team-rankings") {
      return (
        <DataTable headers={["Peringkat", "Tim Kerja", "Anggota", "IKI", "Rata-rata Capaian", "Risiko"]} errorMessage={errorMessage} onRetry={() => void loadData()}>
          {data.topTeams.map((item: any, index: number) => (
            <tr key={item.id}>
              <td><strong>#{index + 1}</strong></td>
              <td><strong>{toText(item.teamName)}</strong></td>
              <td>{formatNumber(item.memberCount)}</td>
              <td>{formatNumber(item.totalIndicators)}</td>
              <td>{formatPercent(item.averageAchievement)}</td>
              <td>
                <Badge text={`Tinggi ${formatNumber(item.highRisk)}`} tone={toNumber(item.highRisk) > 0 ? "danger" : "success"} />
              </td>
            </tr>
          ))}
        </DataTable>
      );
    }

    if (mode === "score-distribution") {
      return (
        <DataTable headers={["Rentang Nilai", "Minimum", "Maksimum", "Jumlah IKI", "Proporsi"]} errorMessage={errorMessage} onRetry={() => void loadData()}>
          {data.scoreDistribution.map((item: any) => (
            <tr key={item.label}>
              <td><strong>{toText(item.label)}</strong></td>
              <td>{item.minimum == null ? "-" : formatPercent(item.minimum)}</td>
              <td>{item.maximum == null ? "-" : formatPercent(item.maximum)}</td>
              <td>{formatNumber(item.total)}</td>
              <td>{formatPercent(item.percentage)}</td>
            </tr>
          ))}
        </DataTable>
      );
    }

    if (mode === "workload") {
      return (
        <DataTable headers={["Pegawai", "Tim", "IKI", "Capaian", "Indeks Beban", "Status"]} errorMessage={errorMessage} onRetry={() => void loadData()}>
          {data.workloads.map((item: any) => (
            <tr key={item.employeeId}>
              <td><strong>{toText(item.employeeName)}</strong><div className="muted-text">{toText(item.positionName)}</div></td>
              <td>{toText(item.teamName)}</td>
              <td>{formatNumber(item.totalIndicators)}</td>
              <td>{formatPercent(item.averageAchievement)}</td>
              <td>{formatDecimal(item.workloadIndex)}</td>
              <td><Badge text={toText(item.workloadLabel)} tone={toText(item.workloadLabel) === "Prioritas tinggi" ? "danger" : toText(item.workloadLabel) === "Padat" ? "warning" : "success"} /></td>
            </tr>
          ))}
        </DataTable>
      );
    }

    if (mode === "contributions") {
      return (
        <DataTable headers={["Indikator", "Tim", "Pegawai", "Realisasi", "Capaian", "Kontribusi"]} errorMessage={errorMessage} onRetry={() => void loadData()}>
          {data.contributions.map((item: any) => (
            <tr key={item.indicatorId}>
              <td><strong>{toText(item.indicatorName)}</strong></td>
              <td>{toText(item.teamName)}</td>
              <td>{formatNumber(item.totalEmployees)}</td>
              <td>{formatNumber(item.realization)}</td>
              <td>{formatPercent(item.averageAchievement)}</td>
              <td>{formatPercent(item.contributionShare)}</td>
            </tr>
          ))}
        </DataTable>
      );
    }

    if (mode === "reward") {
      return (
        <DataTable headers={["Pegawai", "Tim", "Jenis Rekomendasi", "Alasan", "Prioritas", "Status"]} errorMessage={errorMessage} onRetry={() => void loadData()}>
          {data.rewardRecommendations.map((item: any) => (
            <tr key={item.id}>
              <td><strong>{toText(item.employeeName)}</strong><div className="muted-text">Skor {formatPercent(item.score)}</div></td>
              <td>{toText(item.teamName)}</td>
              <td>{toText(item.recommendationType)}</td>
              <td>{toText(item.reason)}</td>
              <td><Badge text={toText(item.priority)} tone={toneByPriority(toText(item.priority, ""))} /></td>
              <td>{toText(item.status)}</td>
            </tr>
          ))}
        </DataTable>
      );
    }

    if (mode === "coaching") {
      return (
        <DataTable headers={["Pegawai", "Tim", "Fokus Pembinaan", "Alasan", "Prioritas", "Status"]} errorMessage={errorMessage} onRetry={() => void loadData()}>
          {data.coachingRecommendations.map((item: any) => (
            <tr key={item.id}>
              <td><strong>{toText(item.employeeName)}</strong></td>
              <td>{toText(item.teamName)}</td>
              <td>{toText(item.focus)}</td>
              <td>{toText(item.reason)}</td>
              <td><Badge text={toText(item.priority)} tone={toneByPriority(toText(item.priority, ""))} /></td>
              <td>{toText(item.status)}</td>
            </tr>
          ))}
        </DataTable>
      );
    }

    if (mode === "training") {
      return (
        <DataTable headers={["Pegawai", "Tim", "Tema Pelatihan", "Kompetensi", "Alasan", "Prioritas"]} errorMessage={errorMessage} onRetry={() => void loadData()}>
          {data.trainingRecommendations.map((item: any) => (
            <tr key={item.id}>
              <td><strong>{toText(item.employeeName)}</strong></td>
              <td>{toText(item.teamName)}</td>
              <td>{toText(item.theme)}</td>
              <td>{toText(item.competency)}</td>
              <td>{toText(item.reason)}</td>
              <td><Badge text={toText(item.priority)} tone={toneByPriority(toText(item.priority, ""))} /></td>
            </tr>
          ))}
        </DataTable>
      );
    }

    return (
      <DataTable headers={["Pegawai", "Tim", "Kategori", "Kesiapan", "Alasan", "Status"]} errorMessage={errorMessage} onRetry={() => void loadData()}>
        {data.talentPool.map((item: any) => (
          <tr key={item.id}>
            <td><strong>{toText(item.employeeName)}</strong><div className="muted-text">Skor {formatPercent(item.score)}</div></td>
            <td>{toText(item.teamName)}</td>
            <td>{toText(item.category)}</td>
            <td><Badge text={toText(item.readiness)} tone={toText(item.readiness) === "tinggi" ? "success" : toText(item.readiness) === "menengah" ? "warning" : "neutral"} /></td>
            <td>{toText(item.reason)}</td>
            <td>{toText(item.status)}</td>
          </tr>
        ))}
      </DataTable>
    );
  };

  return (
    <div className="page-stack kinerja-page analytics-direct-page">
      <SectionHeader
        title={content.title}
        description={content.description}
        badge={content.badge}
        meta="Halaman baru ini membaca langsung data IKI, realisasi, risiko, dan tindak lanjut dari database."
      />

      {errorMessage ? (
        <div className="kinerja-dashboard-alert">
          <strong>{content.title} belum dapat dimuat.</strong>
          <span>{errorMessage}</span>
        </div>
      ) : null}

      <div className="stats-grid stats-grid-four">
        <StatsCard title="Total IKI" value={formatNumber(data.summary.totalIki)} caption={`${formatNumber(data.summary.totalEmployees)} pegawai • ${formatNumber(data.summary.totalTeams)} tim`} />
        <StatsCard title="Rata-rata Capaian" value={formatPercent(data.summary.averageAchievement)} caption={`Total realisasi ${formatNumber(data.summary.totalRealization)}`} />
        <StatsCard title="Risiko Tinggi" value={formatNumber(data.summary.highRisk)} caption={`${formatNumber(data.summary.mediumRisk)} risiko sedang`} />
        <StatsCard title="Tindak Lanjut" value={formatNumber(data.summary.totalCoachingRecommendations + data.summary.totalTrainingRecommendations + data.summary.totalRewardRecommendations)} caption={`${formatNumber(data.summary.totalTalentPool)} talent pool`} />
      </div>

      <div className="panel analytics-direct-filter-panel">
        <div className="panel-heading">
          <h3>Filter Analitik</h3>
          <p>Gunakan filter untuk melihat data berdasarkan tahun, bulan, tim, pegawai, atau kata kunci.</p>
        </div>
        <div className="kinerja-toolbar kinerja-toolbar-wide">
          <label>
            <span>Tahun</span>
            <select value={yearFilter} onChange={(event) => setYearFilter(Number(event.target.value))}>
              <option value={0}>Seluruh Tahun</option>
              {yearOptions.map((item) => <option key={item} value={item}>{item}</option>)}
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
            <span>Pencarian</span>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") void loadData();
              }}
              placeholder="Cari pegawai, tim, atau indikator"
            />
          </label>
          <div className="action-buttons">
            <button type="button" className="button-secondary" onClick={() => void loadData()}>Terapkan</button>
          </div>
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading compact">
          <h3>{content.title}</h3>
          <p>Data ditampilkan dari endpoint langsung sehingga tetap terisi selama database memiliki IKI dan realisasi.</p>
        </div>
        {renderModeTable()}
      </div>
    </div>
  );
};
