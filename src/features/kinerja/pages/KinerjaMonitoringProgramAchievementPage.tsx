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

type ProgramAchievementStatus = "on_track" | "at_risk" | "off_track" | "selesai";

type ProgramAchievementFilters = {
  period: string;
  program: string;
  status: "semua" | ProgramAchievementStatus;
  workUnitId: number;
  keyword: string;
};

type ProgramAchievementRow = {
  id: string;
  ikiPegawaiId: number;
  program: string;
  indicator: string;
  target: number | null;
  realization: number | null;
  achievement: number;
  status: ProgramAchievementStatus;
  statusLabel: string;
  tone: "blue" | "green" | "orange" | "red";
  employeeName: string;
  teamId: number | null;
  teamName: string;
  workUnitId: number | null;
  workUnitName: string;
  realizationCount: number;
  lastReportDate: string | null;
};

type ProgramEmployeeDashboardRow = {
  employeeKey: string;
  employeeName: string;
  teamName: string;
  workUnitName: string;
  totalPrograms: number;
  onTrackCount: number;
  atRiskCount: number;
  offTrackCount: number;
  completedCount: number;
  averageAchievement: number;
  status: ProgramAchievementStatus;
  statusLabel: string;
  tone: "blue" | "green" | "orange" | "red";
  records: ProgramAchievementRow[];
};

const currentYear = new Date().getFullYear();
const pageSize = 8;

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

const defaultFilters = (): ProgramAchievementFilters => ({
  period: getCurrentMonthValue(),
  program: "semua",
  status: "semua",
  workUnitId: 0,
  keyword: "",
});

const clampProgress = (value: number | null | undefined) => {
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

const normalizeText = (value: string | null | undefined) =>
  String(value || "")
    .trim()
    .toLowerCase();

const getAchievementStatus = (
  achievement: number,
  realizations: KinerjaRealizationRecord[],
): Pick<ProgramAchievementRow, "status" | "statusLabel" | "tone"> => {
  const hasFinalStatus = realizations.some((item) => {
    const status = normalizeText(item.status);
    return status === "finalized";
  });

  if (achievement >= 100 || hasFinalStatus) {
    return { status: "selesai", statusLabel: "Selesai", tone: "green" };
  }

  if (achievement >= 90) {
    return { status: "on_track", statusLabel: "On Track", tone: "green" };
  }

  if (achievement >= 70) {
    return { status: "at_risk", statusLabel: "At Risk", tone: "orange" };
  }

  return { status: "off_track", statusLabel: "Off Track", tone: "red" };
};

const buildProgramRows = (
  ikiRecords: KinerjaIkiPegawaiRecord[],
  realizationRecords: KinerjaRealizationRecord[],
  teams: KinerjaTeamRecord[],
  period: string,
  periodRange?: MonitoringPeriodRange,
): ProgramAchievementRow[] => {
  const teamMap = new Map(teams.map((item) => [item.id, item]));
  const realizationByIki = new Map<number, KinerjaRealizationRecord[]>();

  realizationRecords.forEach((item) => {
    if (periodRange) {
      if (!isDateInMonitoringRange(item.reportDate, periodRange)) return;
    } else if (period && getReportMonthValue(item.reportDate) !== period) {
      return;
    }

    const current = realizationByIki.get(item.ikiPegawaiId) || [];
    current.push(item);
    realizationByIki.set(item.ikiPegawaiId, current);
  });

  const ikiRows = ikiRecords.map((iki) => {
    const relatedRealizations = realizationByIki.get(iki.id) || [];
    const targetTotal = relatedRealizations.length
      ? relatedRealizations.reduce((total, item) => total + Number(item.target ?? 0), 0)
      : Number(iki.target ?? 0);
    const realizationTotal = relatedRealizations.reduce(
      (total, item) => total + Number(item.realization ?? 0),
      0,
    );
    const achievement = targetTotal > 0
      ? (realizationTotal / targetTotal) * 100
      : relatedRealizations.length
        ? relatedRealizations.reduce((total, item) => total + Number(item.achievementPercentage ?? 0), 0) / relatedRealizations.length
        : 0;
    const statusView = getAchievementStatus(achievement, relatedRealizations);
    const team = iki.timKerjaId ? teamMap.get(iki.timKerjaId) : null;
    const reportDates = relatedRealizations
      .map((item) => item.reportDate)
      .filter(Boolean)
      .sort();
    const lastReportDate = reportDates.length ? reportDates[reportDates.length - 1] : null;

    return {
      id: `iki-${iki.id}`,
      ikiPegawaiId: iki.id,
      program: iki.namaIki || "Program tanpa nama",
      indicator: iki.indikatorKinerjaNama || "Indikator belum tersedia",
      target: targetTotal || null,
      realization: realizationTotal || null,
      achievement,
      ...statusView,
      employeeName: iki.pegawaiNama || "Pegawai belum tersedia",
      teamId: iki.timKerjaId,
      teamName: iki.timKerjaNama || team?.teamName || "Tim belum tersedia",
      workUnitId: team?.workUnitId ?? null,
      workUnitName: team?.workUnitName || "Unit kerja belum tersedia",
      realizationCount: relatedRealizations.length,
      lastReportDate,
    } satisfies ProgramAchievementRow;
  });

  const existingIkiIds = new Set(ikiRecords.map((item) => item.id));
  const orphanRows = realizationRecords
    .filter((item) => !existingIkiIds.has(item.ikiPegawaiId))
    .filter((item) => periodRange ? isDateInMonitoringRange(item.reportDate, periodRange) : !period || getReportMonthValue(item.reportDate) === period)
    .map((item) => {
      const achievement = Number(item.achievementPercentage ?? 0);
      const statusView = getAchievementStatus(achievement, [item]);

      return {
        id: `realization-${item.id}`,
        ikiPegawaiId: item.ikiPegawaiId,
        program: item.ikiName || "Program tanpa nama",
        indicator: item.ikiName || "Indikator belum tersedia",
        target: item.target,
        realization: item.realization,
        achievement,
        ...statusView,
        employeeName: item.pegawaiName || "Pegawai belum tersedia",
        teamId: null,
        teamName: "Tim belum tersedia",
        workUnitId: null,
        workUnitName: "Unit kerja belum tersedia",
        realizationCount: 1,
        lastReportDate: item.reportDate || null,
      } satisfies ProgramAchievementRow;
    });

  return [...ikiRows, ...orphanRows].sort((first, second) =>
    first.program.localeCompare(second.program, "id-ID"),
  );
};

const getProgramRecapStatus = (records: ProgramAchievementRow[]): Pick<ProgramEmployeeDashboardRow, "status" | "statusLabel" | "tone"> => {
  const offTrackCount = records.filter((item) => item.status === "off_track").length;
  const atRiskCount = records.filter((item) => item.status === "at_risk").length;
  const onTrackCount = records.filter((item) => item.status === "on_track").length;
  const completedCount = records.filter((item) => item.status === "selesai").length;

  if (offTrackCount > 0) return { status: "off_track", statusLabel: "Off Track", tone: "red" };
  if (atRiskCount > 0) return { status: "at_risk", statusLabel: "At Risk", tone: "orange" };
  if (onTrackCount > 0) return { status: "on_track", statusLabel: "On Track", tone: "green" };
  if (completedCount > 0) return { status: "selesai", statusLabel: "Selesai", tone: "green" };
  return { status: "off_track", statusLabel: "Belum Ada Capaian", tone: "red" };
};

const getProgramEmployeeKey = (item: ProgramAchievementRow) => {
  const normalizedEmployee = normalizeText(item.employeeName) || "pegawai";
  return `${normalizedEmployee}-${item.teamId || 0}-${item.workUnitId || 0}`;
};

const sanitizeFileName = (value: string) =>
  normalizeText(value)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "capaian-program";

const escapeCsvValue = (value: unknown) => {
  const text = String(value ?? "").replace(/"/g, '""');
  return `"${text}"`;
};

export const KinerjaMonitoringProgramAchievementPage = ({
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
  const [filters, setFilters] = useState<ProgramAchievementFilters>(() => defaultFilters());
  const [appliedFilters, setAppliedFilters] = useState<ProgramAchievementFilters>(() => defaultFilters());
  const [selectedProgram, setSelectedProgram] = useState<ProgramEmployeeDashboardRow | null>(null);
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
          "Monitoring capaian program belum dapat dimuat.",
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

  const programRows = useMemo(
    () => buildProgramRows(
      ikiRecords,
      realizationRecords,
      teams,
      externalPeriodType ? "" : appliedFilters.period,
      effectivePeriodRange
    ),
    [appliedFilters.period, effectivePeriodRange, externalPeriodType, ikiRecords, realizationRecords, teams],
  );

  const programOptions = useMemo(() => {
    const names = Array.from(new Set(programRows.map((item) => item.program).filter(Boolean)));
    return names.sort((first, second) => first.localeCompare(second, "id-ID"));
  }, [programRows]);

  const filteredRows = useMemo(() => {
    const keyword = appliedFilters.keyword.trim().toLowerCase();

    return programRows.filter((item) => {
      if (appliedFilters.program !== "semua" && item.program !== appliedFilters.program) return false;
      if (appliedFilters.status !== "semua" && item.status !== appliedFilters.status) return false;
      if (appliedFilters.workUnitId && item.workUnitId !== appliedFilters.workUnitId) return false;

      if (!keyword) return true;

      return [
        item.program,
        item.indicator,
        item.employeeName,
        item.teamName,
        item.workUnitName,
      ]
        .join(" ")
        .toLowerCase()
        .includes(keyword);
    });
  }, [appliedFilters, programRows]);

  const programKpi = useMemo(
    () => ({
      total: filteredRows.length,
      onTrack: filteredRows.filter((item) => item.status === "on_track").length,
      atRisk: filteredRows.filter((item) => item.status === "at_risk").length,
      offTrack: filteredRows.filter((item) => item.status === "off_track").length,
      selesai: filteredRows.filter((item) => item.status === "selesai").length,
    }),
    [filteredRows],
  );

  const insights = useMemo(() => {
    const averageAchievement = filteredRows.length
      ? filteredRows.reduce((total, item) => total + item.achievement, 0) / filteredRows.length
      : 0;
    const highestProgram = [...filteredRows].sort((first, second) => second.achievement - first.achievement)[0] || null;
    const attentionProgram = [...filteredRows]
      .filter((item) => item.status === "off_track" || item.status === "at_risk")
      .sort((first, second) => first.achievement - second.achievement)[0] || null;

    return {
      averageAchievement,
      highestProgram,
      attentionProgram,
    };
  }, [filteredRows]);

  const dashboardRows = useMemo<ProgramEmployeeDashboardRow[]>(() => {
    const grouped = new Map<string, ProgramAchievementRow[]>();

    filteredRows.forEach((item) => {
      const employeeKey = getProgramEmployeeKey(item);
      const records = grouped.get(employeeKey) || [];
      records.push(item);
      grouped.set(employeeKey, records);
    });

    return Array.from(grouped.entries())
      .map(([employeeKey, records]) => {
        const sortedRecords = [...records].sort((a, b) => a.program.localeCompare(b.program, "id-ID"));
        const statusView = getProgramRecapStatus(sortedRecords);
        const averageAchievement = sortedRecords.length
          ? sortedRecords.reduce((total, item) => total + item.achievement, 0) / sortedRecords.length
          : 0;
        const teamNames = Array.from(new Set(sortedRecords.map((item) => item.teamName).filter(Boolean)));
        const workUnitNames = Array.from(new Set(sortedRecords.map((item) => item.workUnitName).filter(Boolean)));

        return {
          employeeKey,
          employeeName: sortedRecords[0]?.employeeName || "Pegawai belum tersedia",
          teamName: teamNames.length ? teamNames.slice(0, 2).join(", ") : "Tim belum tersedia",
          workUnitName: workUnitNames.length ? workUnitNames.slice(0, 2).join(", ") : "Unit kerja belum tersedia",
          totalPrograms: sortedRecords.length,
          onTrackCount: sortedRecords.filter((item) => item.status === "on_track").length,
          atRiskCount: sortedRecords.filter((item) => item.status === "at_risk").length,
          offTrackCount: sortedRecords.filter((item) => item.status === "off_track").length,
          completedCount: sortedRecords.filter((item) => item.status === "selesai").length,
          averageAchievement,
          ...statusView,
          records: sortedRecords,
        } satisfies ProgramEmployeeDashboardRow;
      })
      .sort((a, b) => {
        if (a.status !== b.status) {
          const order: Record<ProgramAchievementStatus, number> = { off_track: 1, at_risk: 2, on_track: 3, selesai: 4 };
          return order[a.status] - order[b.status];
        }
        return a.employeeName.localeCompare(b.employeeName, "id-ID");
      });
  }, [filteredRows]);

  const totalPages = Math.max(1, Math.ceil(dashboardRows.length / pageSize));

  const paginatedRows = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return dashboardRows.slice(startIndex, startIndex + pageSize);
  }, [currentPage, dashboardRows]);

  useEffect(() => {
    setCurrentPage(1);
  }, [appliedFilters, programRows.length]);


  const handleResetFilter = () => {
    const resetFilters = defaultFilters();

    setFilters(resetFilters);
    setAppliedFilters(resetFilters);
    setSelectedProgram(null);
    setCurrentPage(1);
  };

  const handleViewDetail = (item: ProgramEmployeeDashboardRow) => {
    setSelectedProgram(item);
  };

  const handleOpenRealization = (item: ProgramAchievementRow) => {
    toast.info(
      "Monitoring realisasi",
      `${item.program} dapat ditindaklanjuti melalui modul operasional dan realisasi kinerja existing.`,
    );
    navigate("/kinerja/operasional");
  };

  const handleOpenPlanning = () => {
    navigate("/kinerja/planning/iki");
  };

  const handleExportProgramRecap = (row: ProgramEmployeeDashboardRow) => {
    if (!row.records.length) return;

    const header = ["Pegawai", "Tim", "Unit Kerja", "Program", "Indikator", "Target", "Realisasi", "Capaian", "Status", "Update Terakhir"];
    const body = row.records.map((item) => [
      row.employeeName,
      item.teamName || row.teamName,
      item.workUnitName || row.workUnitName,
      item.program,
      item.indicator,
      item.target ?? "",
      item.realization ?? "",
      formatPercent(item.achievement),
      item.statusLabel,
      item.lastReportDate || "",
    ]);
    const csv = [header, ...body].map((line) => line.map(escapeCsvValue).join(",")).join("\n");
    const blob = new Blob([`﻿${csv}`], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `rekap-capaian-program-${sanitizeFileName(row.employeeName)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const isInitialLoading = isLoading && !ikiRecords.length && !realizationRecords.length;

  if (isInitialLoading) {
    return (
      <PageState
        variant="loading"
        title="Memuat Monitoring Capaian Program"
        description="Sedang menyiapkan data IKI, realisasi, dan unit kerja."
      />
    );
  }

  return (
    <div className="page-stack kinerja-page monitoring-program-page monitoring-program-dashboard">
      <header className="monitoring-program-hero">
        <div>
          <nav className="monitoring-program-breadcrumb" aria-label="Breadcrumb capaian program">
            <span>Monitoring Terpadu</span>
            <span>›</span>
            <strong>Capaian Program</strong>
          </nav>
          <h3>Monitoring Capaian Program</h3>
          <p>
            Pantau capaian program, indikator kinerja, target, realisasi, dan status risiko capaian dalam satu dashboard.
          </p>
        </div>
        <span className="monitoring-scope-badge">Tahun {currentYear}</span>
      </header>
    
      <section className="panel monitoring-program-filter-card" aria-label="Filter monitoring capaian program">
        <div className="monitoring-program-filter-grid">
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
            <span>Program</span>
            <select
              value={filters.program}
              onChange={(event) => setFilters((current) => ({ ...current, program: event.target.value }))}
            >
              <option value="semua">Seluruh Program</option>
              {programOptions.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span>Status</span>
            <select
              value={filters.status}
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  status: event.target.value as ProgramAchievementFilters["status"],
                }))
              }
            >
              <option value="semua">Semua Status</option>
              <option value="on_track">On Track</option>
              <option value="at_risk">At Risk</option>
              <option value="off_track">Off Track</option>
              <option value="selesai">Selesai</option>
            </select>
          </label>

          <label>
            <span>Unit kerja</span>
            <select
              value={filters.workUnitId}
              onChange={(event) => setFilters((current) => ({ ...current, workUnitId: Number(event.target.value) }))}
            >
              <option value={0}>Seluruh Unit Kerja</option>
              {lookups.workUnits.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>

          <label className="monitoring-program-search-field">
            <span>Search</span>
            <input
              type="search"
              value={filters.keyword}
              placeholder="Cari program, indikator, pegawai, atau tim"
              onChange={(event) => setFilters((current) => ({ ...current, keyword: event.target.value }))}
            />
          </label>
        </div>
        
      </section>
      
      <section className="monitoring-program-kpi-grid" aria-label="KPI monitoring capaian program">
        {[
          { key: "total", label: "Total Program", value: programKpi.total, tone: "blue" as const, icon: "▣" },
          { key: "onTrack", label: "On Track", value: programKpi.onTrack, tone: "green" as const, icon: "✓" },
          { key: "atRisk", label: "At Risk", value: programKpi.atRisk, tone: "orange" as const, icon: "!" },
          { key: "offTrack", label: "Off Track", value: programKpi.offTrack, tone: "red" as const, icon: "×" },
          { key: "selesai", label: "Selesai", value: programKpi.selesai, tone: "green" as const, icon: "★" }
        ].map((item) => (
          <MonitoringKpiCard
            key={item.key}
            className="monitoring-program-kpi-card"
            tone={item.tone}
            icon={item.icon}
            label={item.label}
            value={item.value}
          />
        ))}
      </section>

      <section className="monitoring-logbook-table-card monitoring-program-table-card">
        <div className="monitoring-logbook-table-head monitoring-program-table-head">
          <div>
            <h3>Tabel Capaian Program</h3>
            <p>
              Menampilkan rekap capaian program per pegawai. Detail program dan indikator dibuka dari tombol rincian.
            </p>
          </div>
          <div className="monitoring-summary-pills" aria-label="Ringkasan status capaian program">
            <span>
              On Track: <strong>{programKpi.onTrack}</strong>
            </span>
            <span>
              At Risk: <strong>{programKpi.atRisk}</strong>
            </span>
            <span>
              Off Track: <strong>{programKpi.offTrack}</strong>
            </span>
            <span>
              Selesai: <strong>{programKpi.selesai}</strong>
            </span>
          </div>
        </div>

        {errorMessage ? (
          <div className="monitoring-logbook-alert monitoring-program-alert">
            <span>!</span>
            <div>
              <strong>Data capaian program gagal dimuat.</strong>
              <p>{errorMessage}</p>
              <button type="button" className="button-secondary" onClick={() => void loadData()}>
                Coba Lagi
              </button>
            </div>
          </div>
        ) : null}

        <div className="monitoring-logbook-table-wrap monitoring-program-table-wrap">
          <table className="monitoring-logbook-modern-table monitoring-program-modern-table">
            <thead>
              <tr>
                <th>Pegawai</th>
                <th>Total Program</th>
                <th>On Track</th>
                <th>At Risk</th>
                <th>Off Track</th>
                <th>Rata-rata Capaian</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {paginatedRows.length ? (
                paginatedRows.map((item) => {
                  const progressStyle = {
                    "--program-progress-width": `${clampProgress(item.averageAchievement)}%`,
                  } as CSSProperties;

                  return (
                    <tr key={item.employeeKey} className={item.status === "selesai" || item.status === "on_track" ? undefined : "is-incomplete"}>
                      <td>
                        <div className="monitoring-logbook-employee-cell">
                          <strong>{item.employeeName}</strong>
                          <span>{item.teamName} · {item.workUnitName}</span>
                          <MonitoringStatusBadge className="monitoring-program-status-badge" tone={item.tone}>
                            {item.statusLabel}
                          </MonitoringStatusBadge>
                        </div>
                      </td>
                      <td>{item.totalPrograms}</td>
                      <td>{item.onTrackCount}</td>
                      <td>
                        <span className={item.atRiskCount > 0 ? "monitoring-logbook-late-pill" : "monitoring-logbook-muted-pill"}>{item.atRiskCount}</span>
                      </td>
                      <td>
                        <span className={item.offTrackCount > 0 ? "monitoring-logbook-late-pill" : "monitoring-logbook-muted-pill"}>{item.offTrackCount}</span>
                      </td>
                      <td>
                        <div className={`monitoring-program-progress ${item.tone}`} style={progressStyle}>
                          <div>
                            <strong>{formatPercent(item.averageAchievement)}</strong>
                          </div>
                          <span>
                            <i />
                          </span>
                        </div>
                      </td>
                      <td>
                        <div className="monitoring-logbook-actions monitoring-program-actions">
                          <MonitoringIconButton icon="⌕" label={`Lihat rincian capaian ${item.employeeName}`} title="Lihat rincian" onClick={() => handleViewDetail(item)} />
                          <MonitoringIconButton icon="↗" label={`Monitoring realisasi ${item.employeeName}`} title="Monitoring realisasi" onClick={() => item.records[0] ? handleOpenRealization(item.records[0]) : undefined} />
                          <MonitoringIconButton icon="✎" label={`Buka perencanaan ${item.employeeName}`} title="Buka perencanaan" onClick={handleOpenPlanning} />
                          {item.records.length ? <MonitoringIconButton icon="⇩" label={`Export capaian program ${item.employeeName}`} title="Export rekap" onClick={() => handleExportProgramRecap(item)} /> : null}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7}>
                    {isLoading ? (
                      <MonitoringLoadingState
                        title="Memuat capaian program"
                        message="Sedang mengambil data IKI, program, dan realisasi dari database."
                      />
                    ) : (
                      <MonitoringEmptyState
                        icon="✓"
                        title="Capaian program tidak ditemukan"
                        message="Tidak ada capaian program pada filter aktif."
                      />
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="monitoring-logbook-pagination monitoring-program-pagination" aria-label="Pagination capaian program">
          <span>
            Halaman <strong>{currentPage}</strong> dari <strong>{totalPages}</strong> · {dashboardRows.length} pegawai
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
        open={Boolean(selectedProgram)}
        title="Rincian Capaian Program Pegawai"
        description="Daftar program, indikator, target, realisasi, dan status capaian pegawai pada periode aktif."
        onClose={() => setSelectedProgram(null)}
        size="lg"
        actions={<button type="button" className="button-primary" onClick={() => setSelectedProgram(null)}>Tutup</button>}
      >
        {selectedProgram ? (
          <div className="monitoring-detail-content">
            <div className="monitoring-logbook-daily-summary">
              <strong>{selectedProgram.employeeName}</strong>
              <span>{selectedProgram.totalPrograms} program · rata-rata capaian {formatPercent(selectedProgram.averageAchievement)} · {selectedProgram.statusLabel}.</span>
            </div>
            <div className="monitoring-program-table-wrap">
              <table className="monitoring-program-modern-table">
                <thead>
                  <tr>
                    <th>Program</th>
                    <th>Indikator</th>
                    <th>Target</th>
                    <th>Realisasi</th>
                    <th>Capaian</th>
                    <th>Status</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedProgram.records.map((item) => {
                    const progressStyle = {
                      "--program-progress-width": `${clampProgress(item.achievement)}%`,
                    } as CSSProperties;

                    return (
                      <tr key={item.id}>
                        <td className="monitoring-program-title-cell">
                          <strong>{item.program}</strong>
                          <span>{item.employeeName}</span>
                        </td>
                        <td>
                          <strong>{item.indicator}</strong>
                          <span className="monitoring-program-muted">{item.teamName} · {item.workUnitName}</span>
                        </td>
                        <td>{formatCompactNumber(item.target)}</td>
                        <td>
                          <strong>{formatCompactNumber(item.realization)}</strong>
                          <span className="monitoring-program-muted">Update terakhir {formatDisplayDate(item.lastReportDate)}</span>
                        </td>
                        <td>
                          <div className={`monitoring-program-progress ${item.tone}`} style={progressStyle}>
                            <div><strong>{formatPercent(item.achievement)}</strong></div>
                            <span><i /></span>
                          </div>
                        </td>
                        <td>
                          <MonitoringStatusBadge className="monitoring-program-status-badge" tone={item.tone}>{item.statusLabel}</MonitoringStatusBadge>
                        </td>
                        <td>
                          <div className="monitoring-program-actions">
                            <MonitoringIconButton icon="↗" label={`Monitoring realisasi ${item.program}`} title="Monitoring realisasi" onClick={() => handleOpenRealization(item)} />
                            <MonitoringIconButton icon="✎" label={`Buka perencanaan ${item.program}`} title="Buka perencanaan" onClick={handleOpenPlanning} />
                          </div>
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
