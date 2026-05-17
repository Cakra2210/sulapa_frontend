import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
} from "react";
import { useNavigate } from "react-router-dom";
import {
  fetchKinerjaIkiPegawai,
  fetchKinerjaLookups,
  fetchKinerjaRealizations,
  fetchKinerjaTeams,
} from "@/features/kinerja/api/kinerjaApi";
import { MonitoringEmptyState, MonitoringIconButton, MonitoringKpiCard, MonitoringLoadingState, MonitoringStatusBadge } from "@/features/kinerja/components/monitoring/MonitoringShared";
import { FormModal } from "@/shared/components/FormModal";
import {
  getMonthDateRange,
  getMonitoringPeriodRange,
  isDateInMonitoringRange,
  type MonitoringIntegratedPeriodProps,
  type MonitoringPeriodRange
} from "@/features/kinerja/utils/monitoringPeriod";
import { PageState } from "@/shared/components/PageState";
import { useToast } from "@/shared/components/ToastProvider";
import type {
  KinerjaIkiPegawaiRecord,
  KinerjaLookups,
  KinerjaRealizationRecord,
  KinerjaTeamRecord,
} from "@/shared/types";
import "@/features/kinerja/styles/kinerja.css";

const openNativeDateInputPicker = (event: { currentTarget: HTMLInputElement & { showPicker?: () => void } }) => {
  const input = event.currentTarget;

  if (typeof input.showPicker !== "function") return;

  try {
    input.showPicker();
  } catch {
    // Browser can ignore this when the picker is already open.
  }
};

type RealizationCategory = "sangat_baik" | "baik" | "cukup" | "kurang";
type RealizationTone = "green" | "blue" | "orange" | "red";
type RealizationSortKey = "percentage_desc" | "percentage_asc" | "employee_name" | "team_name";

type RealizationMonitoringFilters = {
  period: string;
  employeeId: number;
  teamId: number;
  category: "semua" | RealizationCategory;
  keyword: string;
  sortBy: RealizationSortKey;
};

type RealizationMonitoringRow = {
  id: string;
  employeeId: number;
  employeeName: string;
  teamId: number | null;
  teamName: string;
  target: number;
  realization: number;
  percentage: number;
  category: RealizationCategory;
  categoryLabel: string;
  tone: RealizationTone;
  recordCount: number;
  indicatorCount: number;
  lastReportDate: string | null;
  records: KinerjaRealizationRecord[];
};

const pageSize = 8;
const currentYear = new Date().getFullYear();

const defaultLookups: KinerjaLookups = {
  employees: [],
  workUnits: [],
  teams: [],
  teamStatuses: ["aktif", "arsip"],
  assignmentStatuses: ["draft", "berjalan", "selesai", "tertunda"],
  logbookStatuses: ["draft", "dikirim", "disetujui", "revisi"],
  recommendationStatuses: [
    "draf",
    "ditinjau",
    "direkomendasikan",
    "ditindaklanjuti",
    "ditolak",
  ],
  years: [],
  months: [],
};

const padDatePart = (value: number) => String(value).padStart(2, "0");

const getCurrentMonthValue = () => {
  const now = new Date();
  return `${now.getFullYear()}-${padDatePart(now.getMonth() + 1)}`;
};

const defaultFilters = (): RealizationMonitoringFilters => ({
  period: getCurrentMonthValue(),
  employeeId: 0,
  teamId: 0,
  category: "semua",
  keyword: "",
  sortBy: "percentage_desc",
});

const clampPercentage = (value: number | null | undefined) => {
  const numericValue = Number(value ?? 0);

  if (!Number.isFinite(numericValue)) return 0;
  if (numericValue < 0) return 0;
  if (numericValue > 100) return 100;

  return numericValue;
};

const formatPercent = (value: number) =>
  `${new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: Number.isInteger(value) ? 0 : 1,
  }).format(value)}%`;

const formatCompactNumber = (value: number | null | undefined) => {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return "-";

  return new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: Number.isInteger(Number(value)) ? 0 : 2,
  }).format(Number(value));
};

const getReportMonthValue = (value: string | null | undefined) => {
  if (!value) return "";

  const date = new Date(value.includes("T") ? value : `${value}T00:00:00`);
  const timestamp = date.getTime();

  if (!Number.isFinite(timestamp)) return "";

  return `${date.getFullYear()}-${padDatePart(date.getMonth() + 1)}`;
};

const formatDisplayDate = (value: string | null | undefined) => {
  if (!value) return "-";

  const date = new Date(value.includes("T") ? value : `${value}T00:00:00`);
  const timestamp = date.getTime();

  if (!Number.isFinite(timestamp)) return "-";

  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
};

const getAchievementPercentage = (target: number, realization: number, fallbackPercentages: number[]) => {
  if (target > 0) return (realization / target) * 100;

  if (!fallbackPercentages.length) return 0;

  return fallbackPercentages.reduce((total, value) => total + Number(value || 0), 0) / fallbackPercentages.length;
};

const getRealizationCategory = (
  percentage: number,
): Pick<RealizationMonitoringRow, "category" | "categoryLabel" | "tone"> => {
  if (percentage >= 100) {
    return { category: "sangat_baik", categoryLabel: "Sangat Baik", tone: "green" };
  }

  if (percentage >= 80) {
    return { category: "baik", categoryLabel: "Baik", tone: "blue" };
  }

  if (percentage >= 60) {
    return { category: "cukup", categoryLabel: "Cukup", tone: "orange" };
  }

  return { category: "kurang", categoryLabel: "Kurang", tone: "red" };
};

const normalizeText = (value: string | null | undefined) =>
  String(value || "")
    .trim()
    .toLowerCase();

const resolveTeamForRealization = (
  realization: KinerjaRealizationRecord,
  ikiMap: Map<number, KinerjaIkiPegawaiRecord>,
  teams: KinerjaTeamRecord[],
) => {
  const ikiRecord = ikiMap.get(realization.ikiPegawaiId) || null;
  const directTeamId = ikiRecord?.timKerjaId || null;
  const directTeamName = ikiRecord?.timKerjaNama || "";

  if (directTeamId || directTeamName) {
    return {
      teamId: directTeamId,
      teamName: directTeamName || "Tim belum tersedia",
    };
  }

  const memberTeam = teams.find((team) => team.memberIds.includes(realization.pegawaiId));

  return {
    teamId: memberTeam?.id ?? null,
    teamName: memberTeam?.teamName || "Tim belum tersedia",
  };
};

const buildRealizationRows = (
  realizations: KinerjaRealizationRecord[],
  ikiRecords: KinerjaIkiPegawaiRecord[],
  teams: KinerjaTeamRecord[],
  period: string,
  periodRange?: MonitoringPeriodRange,
): RealizationMonitoringRow[] => {
  const ikiMap = new Map(ikiRecords.map((item) => [item.id, item]));
  const groupedRows = new Map<
    string,
    {
      employeeId: number;
      employeeName: string;
      teamId: number | null;
      teamName: string;
      target: number;
      realization: number;
      percentages: number[];
      recordCount: number;
      indicatorIds: Set<number>;
      lastReportDate: string | null;
      records: KinerjaRealizationRecord[];
    }
  >();

  realizations.forEach((item) => {
    if (periodRange) {
      if (!isDateInMonitoringRange(item.reportDate, periodRange)) return;
    } else if (period && getReportMonthValue(item.reportDate) !== period) {
      return;
    }

    const teamView = resolveTeamForRealization(item, ikiMap, teams);
    const groupKey = `${item.pegawaiId || 0}-${teamView.teamId || 0}-${teamView.teamName}`;
    const existing = groupedRows.get(groupKey) || {
      employeeId: item.pegawaiId,
      employeeName: item.pegawaiName || "Pegawai belum tersedia",
      teamId: teamView.teamId,
      teamName: teamView.teamName,
      target: 0,
      realization: 0,
      percentages: [],
      recordCount: 0,
      indicatorIds: new Set<number>(),
      lastReportDate: null,
      records: [],
    };

    existing.target += Number(item.target ?? 0);
    existing.realization += Number(item.realization ?? 0);
    existing.percentages.push(Number(item.achievementPercentage ?? 0));
    existing.recordCount += 1;
    existing.indicatorIds.add(item.ikiPegawaiId);

    if (item.reportDate && (!existing.lastReportDate || item.reportDate > existing.lastReportDate)) {
      existing.lastReportDate = item.reportDate;
    }

    existing.records.push(item);
    groupedRows.set(groupKey, existing);
  });

  return Array.from(groupedRows.entries()).map(([id, item]) => {
    const percentage = getAchievementPercentage(item.target, item.realization, item.percentages);
    const categoryView = getRealizationCategory(percentage);

    return {
      id,
      employeeId: item.employeeId,
      employeeName: item.employeeName,
      teamId: item.teamId,
      teamName: item.teamName,
      target: item.target,
      realization: item.realization,
      percentage,
      ...categoryView,
      recordCount: item.recordCount,
      indicatorCount: item.indicatorIds.size,
      lastReportDate: item.lastReportDate,
      records: [...item.records].sort((first, second) => String(second.reportDate || "").localeCompare(String(first.reportDate || ""))),
    } satisfies RealizationMonitoringRow;
  });
};

const sortRealizationRows = (rows: RealizationMonitoringRow[], sortBy: RealizationSortKey) => {
  const sortedRows = [...rows];

  if (sortBy === "percentage_desc") {
    return sortedRows.sort((first, second) => second.percentage - first.percentage || first.employeeName.localeCompare(second.employeeName, "id-ID"));
  }

  if (sortBy === "percentage_asc") {
    return sortedRows.sort((first, second) => first.percentage - second.percentage || first.employeeName.localeCompare(second.employeeName, "id-ID"));
  }

  if (sortBy === "team_name") {
    return sortedRows.sort((first, second) => first.teamName.localeCompare(second.teamName, "id-ID") || first.employeeName.localeCompare(second.employeeName, "id-ID"));
  }

  return sortedRows.sort((first, second) => first.employeeName.localeCompare(second.employeeName, "id-ID") || first.teamName.localeCompare(second.teamName, "id-ID"));
};

export const KinerjaMonitoringPerformanceRealizationPage = ({
  externalPeriodType,
  externalPeriodFilters,
  hidePeriodControls = false,
}: MonitoringIntegratedPeriodProps = {}) => {
  const navigate = useNavigate();
  const toast = useToast();
  const [lookups, setLookups] = useState<KinerjaLookups>(defaultLookups);
  const [teams, setTeams] = useState<KinerjaTeamRecord[]>([]);
  const [ikiRecords, setIkiRecords] = useState<KinerjaIkiPegawaiRecord[]>([]);
  const [realizationRecords, setRealizationRecords] = useState<KinerjaRealizationRecord[]>([]);
  const [filters, setFilters] = useState<RealizationMonitoringFilters>(() => defaultFilters());
  const [appliedFilters, setAppliedFilters] = useState<RealizationMonitoringFilters>(() => defaultFilters());
  const [selectedRow, setSelectedRow] = useState<RealizationMonitoringRow | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  

  const effectivePeriodRange = useMemo(
    () => externalPeriodType && externalPeriodFilters
      ? getMonitoringPeriodRange(externalPeriodType, externalPeriodFilters)
      : getMonthDateRange(appliedFilters.period),
    [appliedFilters.period, externalPeriodFilters, externalPeriodType]
  );

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");

    try {
      const [lookupData, teamData, ikiData, realizationData] = await Promise.all([
        fetchKinerjaLookups(),
        fetchKinerjaTeams(),
        fetchKinerjaIkiPegawai(),
        fetchKinerjaRealizations({}),
      ]);

      setLookups(lookupData || defaultLookups);
      setTeams(teamData);
      setIkiRecords(ikiData);
      setRealizationRecords(realizationData);
    } catch (error: any) {
      setErrorMessage(
        error?.response?.data?.message ||
          error?.message ||
          "Monitoring realisasi kinerja belum dapat dimuat.",
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    setAppliedFilters({
      ...filters,
      keyword: filters.keyword.trim(),
    });
    setCurrentPage(1);
  }, [filters]);

  const realizationRows = useMemo(
    () => buildRealizationRows(
      realizationRecords,
      ikiRecords,
      teams,
      externalPeriodType ? "" : appliedFilters.period,
      effectivePeriodRange
    ),
    [appliedFilters.period, effectivePeriodRange, externalPeriodType, ikiRecords, realizationRecords, teams],
  );

  const filteredRows = useMemo(() => {
    const keyword = normalizeText(appliedFilters.keyword);

    const visibleRows = realizationRows.filter((item) => {
      if (appliedFilters.employeeId && item.employeeId !== appliedFilters.employeeId) return false;
      if (appliedFilters.teamId && item.teamId !== appliedFilters.teamId) return false;
      if (appliedFilters.category !== "semua" && item.category !== appliedFilters.category) return false;

      if (!keyword) return true;

      return [item.employeeName, item.teamName, item.categoryLabel]
        .join(" ")
        .toLowerCase()
        .includes(keyword);
    });

    return sortRealizationRows(visibleRows, appliedFilters.sortBy);
  }, [appliedFilters, realizationRows]);

  const realizationKpi = useMemo(() => {
    const averageRealization = filteredRows.length
      ? filteredRows.reduce((total, item) => total + item.percentage, 0) / filteredRows.length
      : 0;
    const targetThisMonth = filteredRows.reduce((total, item) => total + item.target, 0);
    const realizationThisMonth = filteredRows.reduce((total, item) => total + item.realization, 0);

    return {
      averageRealization,
      targetThisMonth,
      realizationThisMonth,
      cukup: filteredRows.filter((item) => item.category === "cukup").length,
      kurang: filteredRows.filter((item) => item.category === "kurang").length,
    };
  }, [filteredRows]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));

  const paginatedRows = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return filteredRows.slice(startIndex, startIndex + pageSize);
  }, [currentPage, filteredRows]);

  useEffect(() => {
    setCurrentPage(1);
  }, [appliedFilters, realizationRows.length]);


  const handleResetFilter = () => {
    const resetFilters = defaultFilters();

    setFilters(resetFilters);
    setAppliedFilters(resetFilters);
    setSelectedRow(null);
    setCurrentPage(1);
  };

  const handleOpenRealizationModule = (item?: RealizationMonitoringRow) => {
    if (item) {
      toast.info(
        "Buka realisasi kinerja",
        `${item.employeeName} dapat ditindaklanjuti melalui modul operasional dan realisasi existing.`,
      );
    }

    navigate("/kinerja/operasional");
  };

  const isInitialLoading = isLoading && !realizationRecords.length && !ikiRecords.length;

  if (isInitialLoading) {
    return (
      <PageState
        variant="loading"
        title="Memuat Monitoring Realisasi Kinerja"
        description="Sedang menyiapkan data realisasi, pegawai, IKI, dan tim kerja."
      />
    );
  }

  return (
    <div className="page-stack kinerja-page monitoring-realization-page monitoring-realization-dashboard">
      <header className="monitoring-realization-hero">
        <div>
          <nav className="monitoring-realization-breadcrumb" aria-label="Breadcrumb realisasi kinerja">
            <span>Monitoring Terpadu</span>
            <span>›</span>
            <strong>Realisasi Kinerja</strong>
          </nav>
          <h3>Monitoring Realisasi Kinerja</h3>
          <p>
            Pantau realisasi pegawai dan tim berdasarkan target, capaian, kategori, dan status capaian pada periode aktif.
          </p>
        </div>
        <span className="monitoring-scope-badge">Tahun {currentYear}</span>
      </header>

      <section className="panel monitoring-realization-filter-card" aria-label="Filter monitoring realisasi kinerja">
        <div className="monitoring-realization-filter-grid">
          {!hidePeriodControls ? (
          <label>
            <span>Periode</span>
            <input
              type="month"
                onClick={openNativeDateInputPicker}
              value={filters.period}
              onChange={(event) => setFilters((current) => ({ ...current, period: event.target.value }))}
            />
          </label>
          ) : null}

          <label>
            <span>Pegawai</span>
            <select
              value={filters.employeeId}
              onChange={(event) => setFilters((current) => ({ ...current, employeeId: Number(event.target.value) }))}
            >
              <option value={0}>Seluruh Pegawai</option>
              {lookups.employees.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span>Tim</span>
            <select
              value={filters.teamId}
              onChange={(event) => setFilters((current) => ({ ...current, teamId: Number(event.target.value) }))}
            >
              <option value={0}>Seluruh Tim</option>
              {teams.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.teamName}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span>Status capaian</span>
            <select
              value={filters.category}
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  category: event.target.value as RealizationMonitoringFilters["category"],
                }))
              }
            >
              <option value="semua">Semua Kategori</option>
              <option value="sangat_baik">Sangat Baik</option>
              <option value="baik">Baik</option>
              <option value="cukup">Cukup</option>
              <option value="kurang">Kurang</option>
            </select>
          </label>

          <label>
            <span>Sort</span>
            <select
              value={filters.sortBy}
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  sortBy: event.target.value as RealizationSortKey,
                }))
              }
            >
              <option value="percentage_desc">Persentase tertinggi</option>
              <option value="percentage_asc">Persentase terendah</option>
              <option value="employee_name">Nama pegawai</option>
              <option value="team_name">Tim</option>
            </select>
          </label>

          <label className="monitoring-realization-search-field">
            <span>Search</span>
            <input
              type="search"
              value={filters.keyword}
              placeholder="Cari pegawai, tim, atau kategori"
              onChange={(event) => setFilters((current) => ({ ...current, keyword: event.target.value }))}
            />
          </label>
        </div>
      </section>

      <section className="monitoring-realization-kpi-grid" aria-label="KPI monitoring realisasi kinerja">
        {[
          { key: "average", label: "Rata-rata Realisasi", value: formatPercent(realizationKpi.averageRealization), tone: "green" as const, icon: "%" },
          { key: "target", label: "Target Periode Ini", value: formatCompactNumber(realizationKpi.targetThisMonth), tone: "blue" as const, icon: "◎" },
          { key: "realization", label: "Realisasi Periode Ini", value: formatCompactNumber(realizationKpi.realizationThisMonth), tone: "green" as const, icon: "✓" },
          { key: "cukup", label: "Cukup", value: realizationKpi.cukup, tone: "orange" as const, icon: "!" },
          { key: "kurang", label: "Kurang", value: realizationKpi.kurang, tone: "red" as const, icon: "×" }
        ].map((item) => (
          <MonitoringKpiCard
            key={item.key}
            className="monitoring-realization-kpi-card"
            tone={item.tone}
            icon={item.icon}
            label={item.label}
            value={item.value}
          />
        ))}
      </section>

      <section className="monitoring-logbook-table-card monitoring-realization-table-card">
        <div className="monitoring-logbook-table-head monitoring-realization-table-head">
          <div>
            <h3>Tabel Realisasi Kinerja</h3>
            <p>
              Menampilkan rekap realisasi kinerja per pegawai dan tim. Detail indikator dibuka dari tombol rincian.
            </p>
          </div>
          <div className="monitoring-summary-pills" aria-label="Ringkasan kategori realisasi kinerja">
            <span>
              Sangat Baik: <strong>{filteredRows.filter((item) => item.category === "sangat_baik").length}</strong>
            </span>
            <span>
              Baik: <strong>{filteredRows.filter((item) => item.category === "baik").length}</strong>
            </span>
            <span>
              Cukup: <strong>{realizationKpi.cukup}</strong>
            </span>
            <span>
              Kurang: <strong>{realizationKpi.kurang}</strong>
            </span>
          </div>
        </div>

        {errorMessage ? (
          <div className="monitoring-logbook-alert monitoring-realization-alert">
            <span>!</span>
            <div>
              <strong>Data realisasi kinerja gagal dimuat.</strong>
              <p>{errorMessage}</p>
              <button type="button" className="button-secondary" onClick={() => void loadData()}>
                Coba Lagi
              </button>
            </div>
          </div>
        ) : null}

        <div className="monitoring-logbook-table-wrap monitoring-realization-table-wrap">
          <table className="monitoring-logbook-modern-table monitoring-realization-modern-table">
            <thead>
              <tr>
                <th>Pegawai</th>
                <th>Target</th>
                <th>Realisasi</th>
                <th>Indikator</th>
                <th>Persentase</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {paginatedRows.length ? (
                paginatedRows.map((item) => {
                  const progressStyle = {
                    "--realization-progress-width": `${clampPercentage(item.percentage)}%`,
                  } as CSSProperties;

                  return (
                    <tr key={item.id} className={item.category === "kurang" || item.category === "cukup" ? "is-incomplete" : undefined}>
                      <td>
                        <div className="monitoring-logbook-employee-cell">
                          <strong>{item.employeeName}</strong>
                          <span>{item.teamName} · Update terakhir {formatDisplayDate(item.lastReportDate)}</span>
                          <MonitoringStatusBadge className="monitoring-realization-status-badge" tone={item.tone}>
                            {item.categoryLabel}
                          </MonitoringStatusBadge>
                        </div>
                      </td>
                      <td>{formatCompactNumber(item.target)}</td>
                      <td>{formatCompactNumber(item.realization)}</td>
                      <td>{item.indicatorCount} indikator · {item.recordCount} realisasi</td>
                      <td>
                        <div className={`monitoring-realization-progress ${item.tone}`} style={progressStyle}>
                          <div>
                            <strong>{formatPercent(item.percentage)}</strong>
                          </div>
                          <span>
                            <i />
                          </span>
                        </div>
                      </td>
                      <td>
                        <div className="monitoring-logbook-actions monitoring-realization-actions">
                          <MonitoringIconButton icon="⌕" label={`Lihat detail realisasi ${item.employeeName}`} title="Lihat rincian" onClick={() => setSelectedRow(item)} />
                          <MonitoringIconButton icon="↗" label={`Monitoring realisasi ${item.employeeName}`} title="Monitoring" onClick={() => handleOpenRealizationModule(item)} />
                          <MonitoringIconButton icon="✎" label={`Edit realisasi ${item.employeeName}`} title="Edit" onClick={() => handleOpenRealizationModule(item)} />
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6}>
                    {isLoading ? (
                      <MonitoringLoadingState
                        title="Memuat realisasi kinerja"
                        message="Sedang mengambil data target, realisasi, pegawai, dan tim."
                      />
                    ) : (
                      <MonitoringEmptyState
                        icon="↗"
                        title="Realisasi kinerja tidak ditemukan"
                        message="Tidak ada data realisasi kinerja pada filter aktif."
                      />
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="monitoring-logbook-pagination monitoring-realization-pagination" aria-label="Pagination realisasi kinerja">
          <span>
            Halaman <strong>{currentPage}</strong> dari <strong>{totalPages}</strong> · {filteredRows.length} pegawai/tim
          </span>
          <div>
            <button
              type="button"
              className="button-secondary"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
            >
              Sebelumnya
            </button>
            <button
              type="button"
              className="button-secondary"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
            >
              Berikutnya
            </button>
          </div>
        </div>
      </section>

      <FormModal
        open={Boolean(selectedRow)}
        title="Rincian Realisasi Kinerja Pegawai"
        description="Daftar realisasi indikator pada pegawai dan tim yang dipilih."
        onClose={() => setSelectedRow(null)}
        size="lg"
        actions={<button type="button" className="button-primary" onClick={() => setSelectedRow(null)}>Tutup</button>}
      >
        {selectedRow ? (
          <div className="monitoring-detail-content">
            <div className="monitoring-logbook-daily-summary">
              <strong>{selectedRow.employeeName}</strong>
              <span>{selectedRow.indicatorCount} indikator · {selectedRow.recordCount} catatan realisasi · {formatPercent(selectedRow.percentage)}.</span>
            </div>
            <div className="monitoring-realization-detail-grid">
              <span>Pegawai</span>
              <strong>{selectedRow.employeeName}</strong>
              <span>Tim</span>
              <strong>{selectedRow.teamName}</strong>
              <span>Target</span>
              <strong>{formatCompactNumber(selectedRow.target)}</strong>
              <span>Realisasi</span>
              <strong>{formatCompactNumber(selectedRow.realization)}</strong>
              <span>Persentase</span>
              <strong>{formatPercent(selectedRow.percentage)}</strong>
              <span>Kategori</span>
              <strong>{selectedRow.categoryLabel}</strong>
            </div>
            <div className="monitoring-realization-table-wrap">
              <table className="monitoring-realization-modern-table">
                <thead>
                  <tr>
                    <th>Indikator</th>
                    <th>Tanggal Lapor</th>
                    <th>Target</th>
                    <th>Realisasi</th>
                    <th>Capaian</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedRow.records.map((item) => {
                    const achievement = Number(item.achievementPercentage ?? 0);
                    const statusView = getRealizationCategory(achievement);
                    const progressStyle = {
                      "--realization-progress-width": `${clampPercentage(achievement)}%`,
                    } as CSSProperties;

                    return (
                      <tr key={item.id}>
                        <td className="monitoring-realization-title-cell">
                          <strong>{item.ikiName || "Indikator belum tersedia"}</strong>
                          <span>{item.pegawaiName || selectedRow.employeeName}</span>
                        </td>
                        <td>{formatDisplayDate(item.reportDate)}</td>
                        <td>{formatCompactNumber(item.target)}</td>
                        <td>{formatCompactNumber(item.realization)}</td>
                        <td>
                          <div className={`monitoring-realization-progress ${statusView.tone}`} style={progressStyle}>
                            <div><strong>{formatPercent(achievement)}</strong></div>
                            <span><i /></span>
                          </div>
                        </td>
                        <td>
                          <MonitoringStatusBadge className="monitoring-realization-status-badge" tone={statusView.tone}>{statusView.categoryLabel}</MonitoringStatusBadge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
      </FormModal>
    </div>
  );
};
