import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react";
import { useSearchParams } from "react-router-dom";
import { fetchKinerjaMonitoringAssignments, fetchKinerjaMonitoringLogbooks } from "@/features/kinerja/api/kinerjaApi";
import { KinerjaMonitoringAssignmentPage } from "@/features/kinerja/pages/KinerjaMonitoringAssignmentPage";
import { KinerjaMonitoringProgramAchievementPage } from "@/features/kinerja/pages/KinerjaMonitoringProgramAchievementPage";
import { KinerjaMonitoringPerformanceRealizationPage } from "@/features/kinerja/pages/KinerjaMonitoringPerformanceRealizationPage";
import { KinerjaMonitoringEvidencePage } from "@/features/kinerja/pages/KinerjaMonitoringEvidencePage";
import { KinerjaMonitoringLogbookPage } from "@/features/kinerja/pages/KinerjaMonitoringLogbookPage";
import { KinerjaMonitoringAttendanceActivityPage } from "@/features/kinerja/pages/KinerjaMonitoringAttendanceActivityPage";
import { MonitoringEmptyState, MonitoringKpiCard } from "@/features/kinerja/components/monitoring/MonitoringShared";
import {
  mapAssignmentsToMonitoringDashboardSummary,
  mapAssignmentsToMonitoringKpiSummary
} from "@/features/kinerja/utils/monitoringMappers";
import {
  createMonitoringPeriodDefaults,
  getMonitoringPeriodHelperText,
  getMonitoringPeriodRange,
  monitoringPeriodTabs,
  type MonitoringPeriodFilterFields,
  type MonitoringPeriodType
} from "@/features/kinerja/utils/monitoringPeriod";
import type { KinerjaAssignmentRecord, KinerjaLogbookRecord } from "@/shared/types";
import "@/features/kinerja/styles/kinerja.css";

type MonitoringTerpaduTab =
  | "overview"
  | "penugasan"
  | "capaian"
  | "realisasi"
  | "bukti"
  | "logbook"
  | "kehadiran";

type MonitoringTone = "blue" | "green" | "red" | "orange" | "purple" | "slate";

type MonitoringStatusKey = "berjalan" | "selesai" | "lewatDeadline" | "jeda" | "belumDimulai" | "kegiatanKosong";

type MonitoringTabItem = {
  key: MonitoringTerpaduTab;
  label: string;
  description: string;
  icon: string;
  tone: MonitoringTone;
};

type MonitoringStatusConfig = {
  key: MonitoringStatusKey;
  label: string;
  tone: MonitoringTone;
  cssVar: string;
};

type MonitoringKpiSummary = {
  totalPenugasan: number;
  berjalan: number;
  selesai: number;
  lewatDeadline: number;
  jeda: number;
  kegiatanKosong?: number;
};

type MonitoringStatusCounts = Record<MonitoringStatusKey, number>;

type MonitoringOverdueAssignment = {
  id: number;
  title: string;
  owner: string;
  deadline: string | null;
  daysLate: number;
  progress: number;
  statusLabel: string;
};

type MonitoringLateActivity = {
  id: number;
  activity: string;
  assignmentTitle: string;
  owner: string;
  rangeEndDate: string | null;
  finishedAt: string | null;
  daysLate: number;
  statusLabel: string;
};

type MonitoringTopEmployee = {
  name: string;
  averageProgress: number;
  totalAssignments: number;
};

type MonitoringDashboardSummary = {
  statusCounts: MonitoringStatusCounts;
  averageProgress: number;
  totalTarget: number;
  totalRealisasi: number;
  realizationPercentage: number;
  sparklineValues: number[];
  overdueAssignments: MonitoringOverdueAssignment[];
  lateActivities: MonitoringLateActivity[];
  lateActivityTotal: number;
  topEmployees: MonitoringTopEmployee[];
};

const monitoringTabs: MonitoringTabItem[] = [
  {
    key: "overview",
    label: "Ringkasan",
    description: "Kembali ke dashboard utama Monitoring Terpadu.",
    icon: "⌂",
    tone: "blue"
  },
  {
    key: "penugasan",
    label: "Penugasan",
    description: "Pantau seluruh penugasan dan status pelaksanaan.",
    icon: "▣",
    tone: "blue"
  },
  {
    key: "logbook",
    label: "Aktivitas",
    description: "Pantau logbook aktivitas harian pegawai.",
    icon: "◷",
    tone: "purple"
  },
  {
    key: "capaian",
    label: "Capaian Program",
    description: "Pantau capaian program dan indikator kinerja.",
    icon: "✓",
    tone: "green"
  },
  {
    key: "realisasi",
    label: "Realisasi Kinerja",
    description: "Pantau realisasi kinerja pegawai dan tim.",
    icon: "↗",
    tone: "purple"
  },
  {
    key: "bukti",
    label: "Bukti Dukung",
    description: "Pantau bukti dukung dan validasi dokumen.",
    icon: "□",
    tone: "green"
  },
  {
    key: "kehadiran",
    label: "Kehadiran & Aktivitas",
    description: "Pantau kehadiran dan aktivitas pegawai.",
    icon: "◫",
    tone: "orange"
  }
];

const monitoringStatusCatalog: MonitoringStatusConfig[] = [
  {
    key: "berjalan",
    label: "Berjalan",
    tone: "blue",
    cssVar: "--monitoring-status-berjalan"
  },
  {
    key: "selesai",
    label: "Selesai",
    tone: "green",
    cssVar: "--monitoring-status-selesai"
  },
  {
    key: "lewatDeadline",
    label: "Aktivitas Terlambat",
    tone: "red",
    cssVar: "--monitoring-status-lewat-deadline"
  },
  {
    key: "jeda",
    label: "Jeda",
    tone: "orange",
    cssVar: "--monitoring-status-jeda"
  },
  {
    key: "belumDimulai",
    label: "Belum Dimulai",
    tone: "slate",
    cssVar: "--monitoring-status-belum-dimulai"
  },
  {
    key: "kegiatanKosong",
    label: "Kegiatan Kosong",
    tone: "orange",
    cssVar: "--monitoring-status-kegiatan-kosong"
  }
];

const emptyStatusCounts: MonitoringStatusCounts = {
  berjalan: 0,
  selesai: 0,
  lewatDeadline: 0,
  jeda: 0,
  belumDimulai: 0,
  kegiatanKosong: 0
};

const kpiFallback: MonitoringKpiSummary = {
  totalPenugasan: 0,
  berjalan: 0,
  selesai: 0,
  lewatDeadline: 0,
  jeda: 0,
  kegiatanKosong: 0
};

const dashboardFallback: MonitoringDashboardSummary = {
  statusCounts: emptyStatusCounts,
  averageProgress: 0,
  totalTarget: 0,
  totalRealisasi: 0,
  realizationPercentage: 0,
  sparklineValues: [],
  overdueAssignments: [],
  lateActivities: [],
  lateActivityTotal: 0,
  topEmployees: []
};

const normalizeTab = (value: string | null): MonitoringTerpaduTab => {
  if (!value || value === "overview" || value === "ringkasan" || value === "dashboard") return "overview";
  if (value === "penugasan" || value === "assignment") return "penugasan";
  if (value === "capaian") return "capaian";
  if (value === "realisasi") return "realisasi";
  if (value === "bukti") return "bukti";
  if (value === "logbook") return "logbook";
  if (value === "kehadiran") return "kehadiran";
  return "overview";
};

const padDatePart = (value: number) => String(value).padStart(2, "0");


const getComparableDate = (value: string | null | undefined) => {
  if (!value) return null;

  const dateValue = value.includes("T") ? value : `${value}T23:59:59`;
  const date = new Date(dateValue);
  const timestamp = date.getTime();

  return Number.isFinite(timestamp) ? timestamp : null;
};

const clampProgress = (value: number | null | undefined) => {
  const numericValue = Number(value ?? 0);

  if (!Number.isFinite(numericValue)) return 0;
  if (numericValue < 0) return 0;
  if (numericValue > 100) return 100;

  return numericValue;
};

const getAssignmentStatusText = (value: string | null | undefined) => String(value || "").trim().toLowerCase();

const isCompletedAssignment = (item: KinerjaAssignmentRecord) => {
  const status = getAssignmentStatusText(item.status);
  return status === "selesai" || status === "completed" || status === "done" || clampProgress(item.progress) >= 100;
};

const isPausedAssignment = (item: KinerjaAssignmentRecord) => {
  const status = getAssignmentStatusText(item.status);
  return status === "tertunda" || status === "jeda" || status === "dijeda" || status === "paused" || status.includes("tunda");
};

const isNotStartedAssignment = (item: KinerjaAssignmentRecord) => {
  const status = getAssignmentStatusText(item.status);
  return status === "draft" || status === "belum_mulai" || status === "belum dimulai" || clampProgress(item.progress) <= 0;
};

const isAssignmentOverdue = (item: KinerjaAssignmentRecord, todayTimestamp: number) => {
  const deadlineTimestamp = getComparableDate(item.endDate);

  return Boolean(deadlineTimestamp && deadlineTimestamp < todayTimestamp && !isCompletedAssignment(item));
};

const getDaysLate = (value: string | null | undefined, todayTimestamp: number) => {
  const deadlineTimestamp = getComparableDate(value);
  if (!deadlineTimestamp) return 0;

  const dayMs = 24 * 60 * 60 * 1000;
  return Math.max(0, Math.ceil((todayTimestamp - deadlineTimestamp) / dayMs));
};

const getAssignmentOwner = (item: KinerjaAssignmentRecord) => {
  const employeeName = item.employeeName?.trim();
  const teamName = item.teamName?.trim();

  if (employeeName && teamName) return `${employeeName} / ${teamName}`;
  if (teamName) return teamName;
  if (employeeName) return employeeName;

  return "Tidak tersedia";
};

const getLogbookOwner = (employeeName: string | null | undefined, teamName: string | null | undefined) => {
  const employee = employeeName?.trim();
  const team = teamName?.trim();

  if (employee && team) return `${employee} / ${team}`;
  if (team) return team;
  if (employee) return employee;

  return "Tidak tersedia";
};

const getStatusLabel = (value: string | null | undefined) => {
  const status = getAssignmentStatusText(value);
  const labels: Record<string, string> = {
    draft: "Belum Dimulai",
    berjalan: "Berjalan",
    selesai: "Selesai",
    completed: "Selesai",
    done: "Selesai",
    tertunda: "Tertunda",
    jeda: "Jeda",
    dijeda: "Jeda",
    paused: "Jeda"
  };

  if (labels[status]) return labels[status];

  return status
    ? status
        .split(/[_\s-]+/)
        .filter(Boolean)
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ")
    : "Belum tersedia";
};

const formatNumber = (value: number) => new Intl.NumberFormat("id-ID").format(value);

const formatDecimalNumber = (value: number) =>
  new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: Number.isInteger(value) ? 0 : 1,
    maximumFractionDigits: 1
  }).format(value);

const formatPercent = (value: number) =>
  `${new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 0
  }).format(clampProgress(value))}%`;

const formatDateShort = (value: string | null | undefined) => {
  const timestamp = getComparableDate(value);
  if (!timestamp) return "-";

  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).format(new Date(timestamp));
};

const parseServerDateTime = (value: string | null | undefined) => {
  if (!value) return null;

  const normalized = String(value).includes("T") ? String(value) : String(value).replace(" ", "T");
  const timestamp = new Date(normalized).getTime();

  return Number.isFinite(timestamp) ? timestamp : null;
};

const formatDateTimeShort = (value: string | null | undefined) => {
  const timestamp = parseServerDateTime(value);
  if (!timestamp) return "-";

  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(timestamp));
};

const getLogbookStatusText = (value: string | null | undefined) => String(value || "").trim().toLowerCase();

const getNormalizedLogbookActivityStatus = (item: KinerjaLogbookRecord) => {
  const status = getLogbookStatusText(item.activityStatus || item.status);
  return status === "dijeda" ? "jeda" : status;
};

const isCompletedLogbookActivity = (item: KinerjaLogbookRecord) => getNormalizedLogbookActivityStatus(item) === "selesai";

const getActivityRangeEndDate = (item: KinerjaLogbookRecord) => item.assignmentEndDate || item.activityDate || null;

const getActivityRangeEndTimestamp = (item: KinerjaLogbookRecord) => {
  const rangeEndDate = getActivityRangeEndDate(item);
  if (!rangeEndDate) return null;

  const date = new Date(rangeEndDate.includes("T") ? rangeEndDate : `${rangeEndDate}T23:59:59`);
  const timestamp = date.getTime();

  return Number.isFinite(timestamp) ? timestamp : null;
};

const getActivityFinishedTimestamp = (item: KinerjaLogbookRecord) => {
  if (item.finishedAt) return parseServerDateTime(item.finishedAt);
  if (!isCompletedLogbookActivity(item)) return null;

  return parseServerDateTime(item.lastActivityAt || item.updatedAt || item.createdAt);
};

const getActivityReferenceTimestamp = (item: KinerjaLogbookRecord) => parseServerDateTime(item.serverNow) || Date.now();

const isLateLogbookActivity = (item: KinerjaLogbookRecord) => {
  const rangeEndTimestamp = getActivityRangeEndTimestamp(item);
  if (!rangeEndTimestamp) return false;

  if (isCompletedLogbookActivity(item)) {
    const finishedTimestamp = getActivityFinishedTimestamp(item);
    return Boolean(finishedTimestamp && finishedTimestamp > rangeEndTimestamp);
  }

  return getActivityReferenceTimestamp(item) > rangeEndTimestamp;
};

const getLateLogbookActivityDays = (item: KinerjaLogbookRecord) => {
  const rangeEndTimestamp = getActivityRangeEndTimestamp(item);
  if (!rangeEndTimestamp) return 0;

  const comparisonTimestamp = isCompletedLogbookActivity(item)
    ? getActivityFinishedTimestamp(item)
    : getActivityReferenceTimestamp(item);
  if (!comparisonTimestamp || comparisonTimestamp <= rangeEndTimestamp) return 0;

  const dayMs = 24 * 60 * 60 * 1000;
  return Math.max(1, Math.ceil((comparisonTimestamp - rangeEndTimestamp) / dayMs));
};

const getLogbookActivityStatusLabel = (item: KinerjaLogbookRecord) => {
  const status = getNormalizedLogbookActivityStatus(item);
  if (status === "berjalan") return "Berjalan";
  if (status === "jeda") return "Jeda";
  if (status === "selesai") return "Selesai";

  return status
    ? status
        .split(/[_\s-]+/)
        .filter(Boolean)
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ")
    : "Belum tersedia";
};

const buildLateActivityRows = (records: KinerjaLogbookRecord[]) => {
  const allLateActivities = records
    .filter(isLateLogbookActivity)
    .map((item) => ({
      id: item.id,
      activity: item.activity || item.activityName || "Aktivitas tanpa uraian",
      assignmentTitle: item.assignmentTitle || "Penugasan belum tersedia",
      owner: getLogbookOwner(item.employeeName, item.teamName),
      rangeEndDate: getActivityRangeEndDate(item),
      finishedAt: item.finishedAt || item.lastActivityAt || item.updatedAt || null,
      daysLate: getLateLogbookActivityDays(item),
      statusLabel: getLogbookActivityStatusLabel(item)
    }))
    .sort((first, second) => second.daysLate - first.daysLate || first.activity.localeCompare(second.activity, "id-ID"));

  return {
    lateActivityTotal: allLateActivities.length,
    lateActivities: allLateActivities.slice(0, 5)
  };
};

const applyLateActivitiesToDashboardSummary = (
  dashboardData: Omit<MonitoringDashboardSummary, "lateActivities" | "lateActivityTotal">,
  records: KinerjaLogbookRecord[]
): MonitoringDashboardSummary => {
  const lateActivitySummary = buildLateActivityRows(records);

  return {
    ...dashboardData,
    statusCounts: {
      ...dashboardData.statusCounts,
      lewatDeadline: lateActivitySummary.lateActivityTotal
    },
    lateActivities: lateActivitySummary.lateActivities,
    lateActivityTotal: lateActivitySummary.lateActivityTotal
  };
};

const buildDashboardSummary = (
  records: KinerjaAssignmentRecord[],
  averageProgressFromSummary: number,
  todayTimestamp: number,
  fallbackPausedCount: number
): MonitoringDashboardSummary => {
  const statusCounts: MonitoringStatusCounts = { ...emptyStatusCounts };
  let totalProgress = 0;

  records.forEach((item) => {
    const progress = clampProgress(item.progress);
    totalProgress += progress;

    if (isCompletedAssignment(item)) {
      statusCounts.selesai += 1;
      return;
    }

    if (isAssignmentOverdue(item, todayTimestamp)) {
      statusCounts.lewatDeadline += 1;
      return;
    }

    if (isPausedAssignment(item)) {
      statusCounts.jeda += 1;
      return;
    }

    if (isNotStartedAssignment(item)) {
      statusCounts.belumDimulai += 1;
      return;
    }

    statusCounts.berjalan += 1;
  });

  if (!records.length && fallbackPausedCount > 0) {
    statusCounts.jeda = fallbackPausedCount;
  }

  const averageProgress = records.length ? totalProgress / records.length : clampProgress(averageProgressFromSummary);
  const totalTarget = records.length;
  const totalRealisasi = records.reduce((total, item) => total + clampProgress(item.progress) / 100, 0);
  const realizationPercentage = totalTarget > 0 ? (totalRealisasi / totalTarget) * 100 : averageProgress;
  const sparklineValues = [...records]
    .sort((first, second) => {
      const firstTimestamp = getComparableDate(first.updatedAt || first.endDate || first.startDate) ?? 0;
      const secondTimestamp = getComparableDate(second.updatedAt || second.endDate || second.startDate) ?? 0;
      return firstTimestamp - secondTimestamp;
    })
    .slice(-10)
    .map((item) => clampProgress(item.progress));

  const overdueAssignments = records
    .filter((item) => isAssignmentOverdue(item, todayTimestamp))
    .map((item) => ({
      id: item.id,
      title: item.title || item.activityName || "Penugasan tanpa judul",
      owner: getAssignmentOwner(item),
      deadline: item.endDate,
      daysLate: getDaysLate(item.endDate, todayTimestamp),
      progress: clampProgress(item.progress),
      statusLabel: getStatusLabel(item.status)
    }))
    .sort((first, second) => second.daysLate - first.daysLate || first.title.localeCompare(second.title))
    .slice(0, 5);

  const employeeMap = new Map<string, { totalProgress: number; totalAssignments: number }>();
  records.forEach((item) => {
    const name = item.employeeName?.trim() || "Pegawai tidak tersedia";
    const current = employeeMap.get(name) || { totalProgress: 0, totalAssignments: 0 };
    current.totalProgress += clampProgress(item.progress);
    current.totalAssignments += 1;
    employeeMap.set(name, current);
  });

  const topEmployees = Array.from(employeeMap.entries())
    .map(([name, value]) => ({
      name,
      averageProgress: value.totalAssignments ? value.totalProgress / value.totalAssignments : 0,
      totalAssignments: value.totalAssignments
    }))
    .sort((first, second) => second.averageProgress - first.averageProgress || second.totalAssignments - first.totalAssignments)
    .slice(0, 5);

  return {
    statusCounts,
    averageProgress,
    totalTarget,
    totalRealisasi,
    realizationPercentage,
    sparklineValues,
    overdueAssignments,
    lateActivities: [],
    lateActivityTotal: 0,
    topEmployees
  };
};

const buildStatusDonutStyle = (items: Array<MonitoringStatusConfig & { value: number }>): CSSProperties => {
  const total = items.reduce((sum, item) => sum + item.value, 0);

  if (!total) {
    return { "--monitoring-status-donut": "#edf2f7" } as CSSProperties;
  }

  let cursor = 0;
  const segments = items
    .filter((item) => item.value > 0)
    .map((item) => {
      const start = cursor;
      const end = cursor + (item.value / total) * 360;
      cursor = end;
      return `var(${item.cssVar}) ${start}deg ${end}deg`;
    });

  return { "--monitoring-status-donut": `conic-gradient(${segments.join(", ")})` } as CSSProperties;
};

const getSparklinePoints = (values: number[], width = 168, height = 44) => {
  if (!values.length) return "";

  const safeValues = values.length === 1 ? [values[0], values[0]] : values;
  const lastIndex = safeValues.length - 1;

  return safeValues
    .map((value, index) => {
      const x = lastIndex === 0 ? 0 : (index / lastIndex) * width;
      const y = height - (clampProgress(value) / 100) * height;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
};

export const KinerjaIntegratedMonitoringPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = normalizeTab(searchParams.get("tab"));
  const activeTabInfo = monitoringTabs.find((item) => item.key === activeTab) ?? monitoringTabs[0];
  const shouldShowMonitoringDashboard = activeTab === "overview";
  const [activePeriodType, setActivePeriodType] = useState<MonitoringPeriodType>("monthly");
  const [periodFilters, setPeriodFilters] = useState<MonitoringPeriodFilterFields>(() => createMonitoringPeriodDefaults());
  const [kpiSummary, setKpiSummary] = useState<MonitoringKpiSummary>(kpiFallback);
  const [dashboardSummary, setDashboardSummary] = useState<MonitoringDashboardSummary>(dashboardFallback);
  const [isKpiLoading, setIsKpiLoading] = useState(true);
  const [kpiError, setKpiError] = useState("");

  const appliedPeriodRange = useMemo(
    () => getMonitoringPeriodRange(activePeriodType, periodFilters),
    [activePeriodType, periodFilters]
  );
  const appliedPeriodLabel = useMemo(
    () => getMonitoringPeriodHelperText(activePeriodType, periodFilters).replace("Periode aktif: ", ""),
    [activePeriodType, periodFilters]
  );
  const activePeriodInfo = useMemo(
    () => monitoringPeriodTabs.find((item) => item.key === activePeriodType) ?? monitoringPeriodTabs[0],
    [activePeriodType]
  );
  const integratedPeriodProps = useMemo(
    () => ({
      externalPeriodType: activePeriodType,
      externalPeriodFilters: periodFilters,
      hidePeriodControls: true
    }),
    [activePeriodType, periodFilters]
  );

  const kpiCards = useMemo(
    () => [
      {
        key: "total",
        label: "Total Penugasan",
        value: kpiSummary.totalPenugasan,
        sublabel: "Semua tugas",
        tone: "blue" as MonitoringTone,
        icon: "▣"
      },
      {
        key: "berjalan",
        label: "Sedang Berjalan",
        value: kpiSummary.berjalan,
        sublabel: "Dalam proses",
        tone: "blue" as MonitoringTone,
        icon: "▶"
      },
      {
        key: "selesai",
        label: "Selesai",
        value: kpiSummary.selesai,
        sublabel: "Tuntas periode ini",
        tone: "green" as MonitoringTone,
        icon: "✓"
      },
      {
        key: "deadline",
        label: "Aktivitas Terlambat",
        value: kpiSummary.lewatDeadline,
        sublabel: "Lewat rentang kegiatan",
        tone: "red" as MonitoringTone,
        icon: "!"
      },
      {
        key: "jeda",
        label: "Jeda",
        value: kpiSummary.jeda,
        sublabel: "Aktivitas tertahan",
        tone: "orange" as MonitoringTone,
        icon: "Ⅱ"
      },
      {
        key: "kegiatanKosong",
        label: "Kegiatan Kosong",
        value: kpiSummary.kegiatanKosong || 0,
        sublabel: "Belum terhubung kegiatan",
        tone: "orange" as MonitoringTone,
        icon: "○"
      }
    ],
    [kpiSummary]
  );

  const statusItems = useMemo(
    () =>
      monitoringStatusCatalog.map((item) => ({
        ...item,
        value: dashboardSummary.statusCounts[item.key]
      })),
    [dashboardSummary.statusCounts]
  );

  const statusTotal = useMemo(() => statusItems.reduce((total, item) => total + item.value, 0), [statusItems]);
  const statusDonutStyle = useMemo(() => buildStatusDonutStyle(statusItems), [statusItems]);
  const gaugeStyle = useMemo(
    () => ({ "--monitoring-gauge-angle": `${clampProgress(dashboardSummary.averageProgress) * 1.8}deg` } as CSSProperties),
    [dashboardSummary.averageProgress]
  );
  const realizationProgressStyle = useMemo(
    () => ({ "--monitoring-progress-width": formatPercent(dashboardSummary.realizationPercentage) } as CSSProperties),
    [dashboardSummary.realizationPercentage]
  );
  const sparklinePoints = useMemo(() => getSparklinePoints(dashboardSummary.sparklineValues), [dashboardSummary.sparklineValues]);

  const loadKpiSummary = useCallback(async () => {
    setIsKpiLoading(true);
    setKpiError("");

    try {
      const [assignmentData, logbookData] = await Promise.all([
        fetchKinerjaMonitoringAssignments({
          startDate: appliedPeriodRange.startDate,
          endDate: appliedPeriodRange.endDate
        }),
        fetchKinerjaMonitoringLogbooks({
          startDate: appliedPeriodRange.startDate,
          endDate: appliedPeriodRange.endDate
        })
      ]);
      const todayTimestamp = new Date().setHours(23, 59, 59, 999);
      const assignmentDashboardData = mapAssignmentsToMonitoringDashboardSummary(
        assignmentData.records,
        assignmentData.summary.averageProgress,
        todayTimestamp,
        logbookData.summary.revisionRecords
      );
      const dashboardData = applyLateActivitiesToDashboardSummary(assignmentDashboardData, logbookData.records);

      setDashboardSummary(dashboardData);
      setKpiSummary(
        mapAssignmentsToMonitoringKpiSummary(
          assignmentData.summary.totalRecords,
          assignmentData.records.length,
          assignmentData.summary.completedRecords,
          dashboardData
        )
      );
    } catch (error: any) {
      setKpiSummary(kpiFallback);
      setDashboardSummary(dashboardFallback);
      setKpiError(error?.response?.data?.message || error?.message || "Ringkasan monitoring belum dapat dimuat.");
    } finally {
      setIsKpiLoading(false);
    }
  }, [appliedPeriodRange.endDate, appliedPeriodRange.startDate]);

  useEffect(() => {
    void loadKpiSummary();
  }, [loadKpiSummary]);


  const handleTabChange = (tab: MonitoringTerpaduTab) => {
    const nextParams = new URLSearchParams(searchParams);

    if (tab === "overview") {
      nextParams.delete("tab");
    } else {
      nextParams.set("tab", tab);
    }

    setSearchParams(nextParams);
  };

  const handlePeriodTypeChange = (periodType: MonitoringPeriodType) => {
    setActivePeriodType(periodType);
  };

  const renderPeriodInput = () => {
    if (activePeriodType === "daily") {
      return (
        <>
          <label>
            <span>Tanggal Awal</span>
            <input
              type="date"
              value={periodFilters.startDate}
              onChange={(event) =>
                setPeriodFilters((current) => ({
                  ...current,
                  startDate: event.target.value,
                  endDate: event.target.value && current.endDate < event.target.value ? event.target.value : current.endDate
                }))
              }
            />
          </label>
          <label>
            <span>Tanggal Akhir</span>
            <input
              type="date"
              value={periodFilters.endDate}
              onChange={(event) =>
                setPeriodFilters((current) => ({
                  ...current,
                  endDate: event.target.value,
                  startDate: event.target.value && current.startDate > event.target.value ? event.target.value : current.startDate
                }))
              }
            />
          </label>
        </>
      );
    }

    if (activePeriodType === "weekly") {
      return (
        <label>
          <span>Minggu</span>
          <input
            type="week"
            value={periodFilters.week}
            onChange={(event) => setPeriodFilters((current) => ({ ...current, week: event.target.value }))}
          />
        </label>
      );
    }

    if (activePeriodType === "monthly") {
      return (
        <label>
          <span>Bulan</span>
          <input
            type="month"
            value={periodFilters.month}
            onChange={(event) => setPeriodFilters((current) => ({ ...current, month: event.target.value }))}
          />
        </label>
      );
    }

    return (
      <label>
        <span>Tahun</span>
        <input
          type="number"
          min={2020}
          max={2100}
          value={periodFilters.year}
          onChange={(event) =>
            setPeriodFilters((current) => ({
              ...current,
              year: Number(event.target.value) || new Date().getFullYear()
            }))
          }
        />
      </label>
    );
  };

  const handleExportSummary = () => {
    const rows = [
      ["Periode", appliedPeriodLabel],
      ["Total Penugasan", String(kpiSummary.totalPenugasan)],
      ["Sedang Berjalan", String(kpiSummary.berjalan)],
      ["Selesai", String(kpiSummary.selesai)],
      ["Aktivitas Terlambat", String(kpiSummary.lewatDeadline)],
      ["Jeda", String(kpiSummary.jeda)],
      ["Belum Dimulai", String(dashboardSummary.statusCounts.belumDimulai)],
      ["Rata-rata Realisasi", formatPercent(dashboardSummary.averageProgress)],
      ["Total Target", String(dashboardSummary.totalTarget)],
      ["Total Realisasi", formatDecimalNumber(dashboardSummary.totalRealisasi)],
      ["Persentase Realisasi", formatPercent(dashboardSummary.realizationPercentage)]
    ];
    const csvContent = rows.map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `monitoring-terpadu-${activePeriodType}-${appliedPeriodRange.startDate}-${appliedPeriodRange.endDate}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const renderActiveContent = () => {
    if (activeTab === "penugasan") return <KinerjaMonitoringAssignmentPage {...integratedPeriodProps} />;
    if (activeTab === "capaian") return <KinerjaMonitoringProgramAchievementPage {...integratedPeriodProps} />;
    if (activeTab === "realisasi") return <KinerjaMonitoringPerformanceRealizationPage {...integratedPeriodProps} />;
    if (activeTab === "bukti") return <KinerjaMonitoringEvidencePage {...integratedPeriodProps} />;
    if (activeTab === "logbook") return <KinerjaMonitoringLogbookPage {...integratedPeriodProps} />;
    if (activeTab === "kehadiran") return <KinerjaMonitoringAttendanceActivityPage {...integratedPeriodProps} />;

    return (
      <div className="panel monitoring-terpadu-stage-card">
        <span className={`monitoring-terpadu-tab-icon ${activeTabInfo.tone}`}>{activeTabInfo.icon}</span>
        <div>
          <h3>{activeTabInfo.label}</h3>
          <p>
            Struktur tab sudah disiapkan. Detail isi tab ini tetap dipertahankan untuk tahap berikutnya agar fungsi lama tidak terganggu.
          </p>
        </div>
      </div>
    );
  };

  return (
    <div className="page-stack kinerja-page monitoring-terpadu-page">
      <header className="monitoring-terpadu-header">
        <div>
          <p className="kinerja-hero-eyebrow monitoring-terpadu-eyebrow">Monitoring & Evaluasi</p>
          <h2>Monitoring Terpadu</h2>
          <p>Pantau seluruh penugasan, progres realisasi, capaian, dan aktivitas secara real-time.</p>
        </div>

        <div className="monitoring-terpadu-header-actions" aria-label="Kontrol monitoring terpadu">
          <div className="monitoring-terpadu-active-period-pill">
            <span>Periode aktif</span>
            <strong>{appliedPeriodLabel}</strong>
          </div>
          <button type="button" className="button-primary monitoring-terpadu-action monitoring-terpadu-export" onClick={handleExportSummary}>
            Export
          </button>
        </div>
      </header>

      <section className="monitoring-terpadu-tabs-shell" aria-label="Navigasi tab Monitoring Terpadu">
        <div className="monitoring-terpadu-horizontal-tabs" role="tablist" aria-label="Tab monitoring terpadu">
          {monitoringTabs.map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={activeTab === item.key}
              aria-controls={`monitoring-terpadu-${item.key}`}
              className={activeTab === item.key ? "active" : ""}
              title={item.description}
              onClick={() => handleTabChange(item.key)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </section>

      <section className="monitoring-terpadu-period-shell" aria-label="Filter periode Monitoring Terpadu">
        <div className="monitoring-terpadu-period-tabs" role="tablist" aria-label="Jenis periode Monitoring Terpadu">
          {monitoringPeriodTabs.map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={activePeriodType === item.key}
              className={activePeriodType === item.key ? "active" : ""}
              title={item.description}
              onClick={() => handlePeriodTypeChange(item.key)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="monitoring-terpadu-period-control">
          <div>
            <strong>{activePeriodInfo.description}</strong>
            <span>{getMonitoringPeriodHelperText(activePeriodType, periodFilters)}</span>
          </div>
          <div className="monitoring-terpadu-period-inputs">
            {renderPeriodInput()}
          </div>
        </div>
      </section>

      <div className="monitoring-terpadu-layout">
        <main className="monitoring-terpadu-main">
          {shouldShowMonitoringDashboard ? (
            <>
              <section className="monitoring-terpadu-kpi-grid" aria-label="Ringkasan KPI Monitoring Terpadu">
                {kpiCards.map((item) => (
                  <MonitoringKpiCard
                    key={item.key}
                    className="monitoring-terpadu-kpi-card"
                    tone={item.tone}
                    icon={item.icon}
                    iconClassName={`monitoring-terpadu-kpi-icon ${item.tone}`}
                    label={item.label}
                    labelVariant="span"
                    value={isKpiLoading ? "..." : formatNumber(item.value)}
                    sublabel={item.sublabel}
                  />
                ))}
              </section>

              {kpiError ? (
                <div className="monitoring-terpadu-kpi-alert">
                  <strong>Ringkasan monitoring gagal dimuat.</strong>
                  <span>{kpiError}</span>
                  <button type="button" className="button-secondary" onClick={() => void loadKpiSummary()}>
                    Coba Lagi
                  </button>
                </div>
              ) : null}

              <section className="monitoring-terpadu-dashboard" aria-label="Dashboard ringkasan Monitoring Terpadu">
            <div className="monitoring-terpadu-visual-grid">
              <article className="monitoring-terpadu-dashboard-card monitoring-terpadu-status-card">
                <div className="monitoring-terpadu-card-head">
                  <h3>Status Penugasan</h3>
                  <span>{formatNumber(statusTotal)} total</span>
                </div>

                <div className="monitoring-terpadu-status-body">
                  <div className="monitoring-terpadu-donut" style={statusDonutStyle} aria-label={`Total status penugasan ${statusTotal}`}>
                    <div>
                      <strong>{isKpiLoading ? "..." : formatNumber(statusTotal)}</strong>
                      <span>Total</span>
                    </div>
                  </div>

                  <div className="monitoring-terpadu-status-legend">
                    {statusItems.map((item) => {
                      const percentage = statusTotal ? (item.value / statusTotal) * 100 : 0;

                      return (
                        <div key={item.key} className="monitoring-terpadu-status-row">
                          <span className={`monitoring-terpadu-status-dot ${item.tone}`} />
                          <span>{item.label}</span>
                          <strong>{isKpiLoading ? "..." : formatNumber(item.value)}</strong>
                          <small>{formatPercent(percentage)}</small>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </article>

              <article className="monitoring-terpadu-dashboard-card monitoring-terpadu-progress-card">
                <div className="monitoring-terpadu-card-head">
                  <h3>Progres Realisasi</h3>
                  <span>{appliedPeriodLabel}</span>
                </div>

                <div className="monitoring-terpadu-gauge-wrap">
                  <div className="monitoring-terpadu-gauge" style={gaugeStyle} aria-label={`Rata-rata realisasi ${formatPercent(dashboardSummary.averageProgress)}`}>
                    <div className="monitoring-terpadu-gauge-value">
                      <strong>{isKpiLoading ? "..." : formatPercent(dashboardSummary.averageProgress)}</strong>
                      <span>Rata-rata realisasi</span>
                    </div>
                  </div>
                  <div className="monitoring-terpadu-gauge-scale">
                    <span>0%</span>
                    <span>100%</span>
                  </div>
                </div>
              </article>

              <article className="monitoring-terpadu-dashboard-card monitoring-terpadu-recap-card">
                <div className="monitoring-terpadu-card-head">
                  <h3>Rekap Realisasi</h3>
                  <span>Ringkas</span>
                </div>

                <div className="monitoring-terpadu-recap-list">
                  <div className="monitoring-terpadu-recap-row">
                    <span>Total Target</span>
                    <strong>{isKpiLoading ? "..." : `${formatNumber(dashboardSummary.totalTarget)} tugas`}</strong>
                  </div>
                  <div className="monitoring-terpadu-recap-row">
                    <span>Total Realisasi</span>
                    <strong>{isKpiLoading ? "..." : `${formatDecimalNumber(dashboardSummary.totalRealisasi)} ekivalen`}</strong>
                  </div>
                  <div className="monitoring-terpadu-recap-row">
                    <span>Persentase</span>
                    <strong>{isKpiLoading ? "..." : formatPercent(dashboardSummary.realizationPercentage)}</strong>
                  </div>
                </div>

                <div className="monitoring-terpadu-recap-progress" style={realizationProgressStyle}>
                  <span />
                </div>

                <div className="monitoring-terpadu-sparkline" aria-label="Tren realisasi ringkas">
                  {sparklinePoints ? (
                    <svg viewBox="0 0 168 44" role="img" aria-hidden="true" focusable="false">
                      <polyline points={sparklinePoints} />
                    </svg>
                  ) : (
                    <span>Belum ada tren realisasi.</span>
                  )}
                </div>
              </article>
            </div>

            <div className="monitoring-terpadu-bottom-grid">
              <article className="monitoring-terpadu-dashboard-card monitoring-terpadu-overdue-card">
                <div className="monitoring-terpadu-overdue-head">
                  <div>
                    <h3>Aktivitas Terlambat</h3>
                    <span>Aktivitas selesai atau belum selesai yang melewati tanggal rentang kegiatan</span>
                  </div>
                  <strong>{isKpiLoading ? "..." : `${formatNumber(dashboardSummary.lateActivityTotal)} aktivitas`}</strong>
                </div>

                <div className="monitoring-terpadu-table-wrap">
                  <table className="monitoring-terpadu-overdue-table">
                    <thead>
                      <tr>
                        <th>Aktivitas</th>
                        <th>Pegawai / Tim</th>
                        <th>Akhir Rentang</th>
                        <th>Terlambat</th>
                        <th>Selesai</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dashboardSummary.lateActivities.length ? (
                        dashboardSummary.lateActivities.map((item) => (
                          <tr key={item.id}>
                            <td>
                              <strong>{item.activity}</strong>
                              <small>{item.assignmentTitle}</small>
                            </td>
                            <td>{item.owner}</td>
                            <td>{formatDateShort(item.rangeEndDate)}</td>
                            <td>
                              <span className="monitoring-terpadu-late-badge">{item.daysLate} hari</span>
                            </td>
                            <td>{formatDateTimeShort(item.finishedAt)}</td>
                            <td>
                              <span className="monitoring-terpadu-status-badge red">{item.statusLabel}</span>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={6}>
                            <MonitoringEmptyState
                              compact
                              icon="!"
                              title="Tidak ada aktivitas terlambat"
                              message="Tidak ada aktivitas selesai atau belum selesai yang melewati tanggal rentang kegiatan pada periode ini."
                            />
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </article>

              <article className="monitoring-terpadu-dashboard-card monitoring-terpadu-top-card">
                <div className="monitoring-terpadu-card-head">
                  <h3>Top Pegawai Realisasi Tertinggi</h3>
                  <span>Lihat Semua</span>
                </div>

                <div className="monitoring-terpadu-top-list">
                  {dashboardSummary.topEmployees.length ? (
                    dashboardSummary.topEmployees.map((item, index) => (
                      <div key={item.name} className="monitoring-terpadu-top-row">
                        <span className="monitoring-terpadu-top-rank">{index + 1}</span>
                        <div>
                          <strong>{item.name}</strong>
                          <small>{formatNumber(item.totalAssignments)} penugasan</small>
                          <div
                            className="monitoring-terpadu-top-progress"
                            style={{ "--monitoring-progress-width": formatPercent(item.averageProgress) } as CSSProperties}
                          >
                            <span />
                          </div>
                        </div>
                        <em>{formatPercent(item.averageProgress)}</em>
                      </div>
                    ))
                  ) : (
                    <MonitoringEmptyState
                      compact
                      icon="↗"
                      title="Data realisasi kosong"
                      message="Belum ada data realisasi pegawai pada periode ini."
                    />
                  )}
                </div>
              </article>
            </div>
              </section>
            </>
          ) : null}

          {activeTab !== "overview" ? (
            <section
              id={`monitoring-terpadu-${activeTab}`}
              role="tabpanel"
              aria-label={activeTabInfo.label}
              className="monitoring-terpadu-detail-section monitoring-terpadu-detail-section-standalone"
            >
              {renderActiveContent()}
            </section>
          ) : null}
        </main>

      </div>
    </div>
  );
};
