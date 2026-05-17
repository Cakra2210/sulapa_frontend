import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchKinerjaLogbookHistory, fetchKinerjaLookups, fetchKinerjaMonitoringLogbooks } from "@/features/kinerja/api/kinerjaApi";
import { useAuth } from "@/features/auth/context/AuthContext";
import { MonitoringEmptyState, MonitoringIconButton, MonitoringKpiCard, MonitoringStatusBadge } from "@/features/kinerja/components/monitoring/MonitoringShared";
import { FormModal } from "@/shared/components/FormModal";
import { PageState } from "@/shared/components/PageState";
import { KinerjaActivityHistoryDetail, KinerjaActivityHistoryRecord, KinerjaLogbookRecord, KinerjaLookups } from "@/shared/types";
import { calculateActivityDurationSeconds, formatActivityDuration, getActivityDurationTone } from "@/features/kinerja/utils/activityDuration";
import { isMonitoringEmployeeRole } from "@/features/kinerja/utils/monitoringAccess";
import {
  getMonitoringPeriodHelperText,
  getMonitoringPeriodRange,
  type MonitoringIntegratedPeriodProps,
  type MonitoringPeriodRange
} from "@/features/kinerja/utils/monitoringPeriod";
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

const monitoredStatuses = ["berjalan", "jeda", "selesai"] as const;
type MonitoringPeriodType = "daily" | "weekly" | "monthly" | "yearly";
type LogbookCompletenessStatus = "semua" | "lengkap" | "tidak_lengkap" | "terlambat";
type LogbookStatusTone = "green" | "orange" | "red";

type MonitoringFilters = {
  date: string;
  week: string;
  month: string;
  year: number;
  teamId: number;
  employeeId: number;
  status: LogbookCompletenessStatus;
  keyword: string;
};

type LogbookDashboardRow = {
  employeeId: number;
  employeeName: string;
  teamName: string;
  totalActivities: number;
  completedActivities: number;
  runningActivities: number;
  pausedActivities: number;
  lateActivities: number;
  completionPercentage: number;
  latePercentage: number;
  status: Exclude<LogbookCompletenessStatus, "semua">;
  records: KinerjaLogbookRecord[];
  latestRecord: KinerjaLogbookRecord | null;
};

const periodTabs: Array<{ key: MonitoringPeriodType; label: string; description: string }> = [
  { key: "daily", label: "Harian", description: "Pantau kelengkapan logbook pada tanggal tertentu." },
  { key: "weekly", label: "Mingguan", description: "Pantau kelengkapan logbook dalam satu minggu." },
  { key: "monthly", label: "Bulanan", description: "Pantau kelengkapan logbook dalam satu bulan." },
  { key: "yearly", label: "Tahunan", description: "Pantau kelengkapan logbook dalam satu tahun." }
];

const pageSize = 8;
const padTime = (value: number) => String(value).padStart(2, "0");

const formatDateValue = (date: Date) => {
  return `${date.getFullYear()}-${padTime(date.getMonth() + 1)}-${padTime(date.getDate())}`;
};

const formatUtcDateValue = (date: Date) => {
  return `${date.getUTCFullYear()}-${padTime(date.getUTCMonth() + 1)}-${padTime(date.getUTCDate())}`;
};

const getTodayDateString = () => formatDateValue(new Date());

const getCurrentMonthString = () => {
  const now = new Date();
  return `${now.getFullYear()}-${padTime(now.getMonth() + 1)}`;
};

const getSundayWeekStartValue = (date = new Date()) => {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  start.setDate(start.getDate() - start.getDay());
  return formatDateValue(start);
};

const getDateRangeFromSundayWeek = (value: string) => {
  const [year, month, day] = String(value || "").split("-").map(Number);

  if (!year || !month || !day) {
    const startDate = getSundayWeekStartValue();
    const [startYear, startMonth, startDay] = startDate.split("-").map(Number);
    const end = new Date(startYear, startMonth - 1, startDay);
    end.setDate(end.getDate() + 6);

    return {
      startDate,
      endDate: formatDateValue(end)
    };
  }

  const start = new Date(year, month - 1, day);
  start.setDate(start.getDate() - start.getDay());

  const end = new Date(start);
  end.setDate(start.getDate() + 6);

  return {
    startDate: formatDateValue(start),
    endDate: formatDateValue(end)
  };
};

const formatDisplayDate = (value: string) => {
  if (!value) return "-";
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return value;

  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).format(new Date(year, month - 1, day));
};

const parseDateValue = (value: string | null | undefined) => {
  if (!value) return null;

  const date = new Date(value.includes("T") ? value : `${value}T00:00:00`);
  return Number.isFinite(date.getTime()) ? date : null;
};

const formatMonthLabel = (value: string) => {
  const [year, month] = value.split("-").map(Number);
  const date = new Date(year || new Date().getFullYear(), (month || 1) - 1, 1);

  return new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" }).format(date);
};

const todayDate = getTodayDateString();
const currentMonth = getCurrentMonthString();
const currentYear = new Date().getFullYear();

const createDefaultFilters = (): MonitoringFilters => ({
  date: todayDate,
  week: getSundayWeekStartValue(),
  month: currentMonth,
  year: currentYear,
  teamId: 0,
  employeeId: 0,
  status: "semua",
  keyword: ""
});

const normalizeFilterPayload = (filters: MonitoringFilters, isEmployeeRole: boolean): MonitoringFilters => ({
  ...filters,
  keyword: filters.keyword.trim(),
  teamId: isEmployeeRole ? 0 : filters.teamId,
  employeeId: isEmployeeRole ? 0 : filters.employeeId
});

const getPeriodDateRange = (periodType: MonitoringPeriodType, filters: MonitoringFilters) => {
  if (periodType === "daily") {
    const date = filters.date || todayDate;
    return { startDate: date, endDate: date };
  }

  if (periodType === "weekly") {
    return getDateRangeFromSundayWeek(filters.week);
  }

  if (periodType === "monthly") {
    const [yearValue, monthValue] = (filters.month || currentMonth).split("-").map(Number);
    const year = yearValue || currentYear;
    const month = monthValue || 1;
    const startDate = `${year}-${padTime(month)}-01`;
    const endDate = formatDateValue(new Date(year, month, 0));
    return { startDate, endDate };
  }

  const year = filters.year || currentYear;
  return { startDate: `${year}-01-01`, endDate: `${year}-12-31` };
};

const buildMonitoringParams = (
  periodType: MonitoringPeriodType,
  filters: MonitoringFilters,
  isEmployeeRole: boolean,
  externalRange?: MonitoringPeriodRange | null
) => {
  const params: Record<string, unknown> = {
    keyword: filters.keyword.trim() || undefined
  };

  if (!isEmployeeRole) {
    params.teamId = filters.teamId || undefined;
    params.employeeId = filters.employeeId || undefined;
  }

  if (externalRange) {
    if (externalRange.startDate === externalRange.endDate) {
      params.date = externalRange.startDate;
    } else {
      params.startDate = externalRange.startDate;
      params.endDate = externalRange.endDate;
    }
    return params;
  }

  if (periodType === "daily") {
    params.date = filters.date || todayDate;
  } else if (periodType === "weekly") {
    const range = getDateRangeFromSundayWeek(filters.week);
    params.startDate = range.startDate;
    params.endDate = range.endDate;
  } else if (periodType === "monthly") {
    const [year, month] = (filters.month || currentMonth).split("-");
    params.month = Number(month) || undefined;
    params.year = Number(year) || currentYear;
  } else if (periodType === "yearly") {
    params.year = filters.year || currentYear;
  }

  return params;
};

const getPeriodHelperText = (periodType: MonitoringPeriodType, filters: MonitoringFilters) => {
  if (periodType === "daily") {
    return `Periode aktif: ${formatDisplayDate(filters.date || todayDate)}`;
  }

  if (periodType === "weekly") {
    const range = getDateRangeFromSundayWeek(filters.week);
    return `Periode aktif: ${formatDisplayDate(range.startDate)} - ${formatDisplayDate(range.endDate)}`;
  }

  if (periodType === "monthly") {
    return `Periode aktif: ${formatMonthLabel(filters.month || currentMonth)}`;
  }

  return `Periode aktif: Tahun ${filters.year || currentYear}`;
};

const getTotalDaysInPeriod = (periodType: MonitoringPeriodType, filters: MonitoringFilters) => {
  const range = getPeriodDateRange(periodType, filters);
  const start = parseDateValue(range.startDate);
  const end = parseDateValue(range.endDate);
  const today = parseDateValue(todayDate);

  if (!start || !end || !today) return 0;

  const effectiveEnd = end.getTime() > today.getTime() ? today : end;
  if (start.getTime() > effectiveEnd.getTime()) return 0;

  const millisecondsPerDay = 86_400_000;
  return Math.floor((effectiveEnd.getTime() - start.getTime()) / millisecondsPerDay) + 1;
};

const getTotalDaysInDateRange = (range: MonitoringPeriodRange) => {
  const start = parseDateValue(range.startDate);
  const end = parseDateValue(range.endDate);
  const today = parseDateValue(todayDate);

  if (!start || !end || !today) return 0;

  const effectiveEnd = end.getTime() > today.getTime() ? today : end;
  if (start.getTime() > effectiveEnd.getTime()) return 0;

  const millisecondsPerDay = 86_400_000;
  return Math.floor((effectiveEnd.getTime() - start.getTime()) / millisecondsPerDay) + 1;
};

const parseActivityDateTime = (activityDate: string, time: string | null | undefined) => {
  if (!activityDate || !time) return null;

  const normalizedTime = String(time).slice(0, 8);
  const timestamp = new Date(`${activityDate}T${normalizedTime}`).getTime();

  return Number.isFinite(timestamp) ? timestamp : null;
};

const parseServerDateTime = (value: string | null | undefined) => {
  if (!value) return null;

  const normalized = String(value).includes("T") ? String(value) : String(value).replace(" ", "T");
  const timestamp = new Date(normalized).getTime();

  return Number.isFinite(timestamp) ? timestamp : null;
};

const formatDateTime = (value: string | null | undefined) => {
  const timestamp = parseServerDateTime(value);
  if (!timestamp) return "-";

  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(timestamp));
};

const formatStartTime = (item: KinerjaLogbookRecord) => {
  if (item.startedAt) return formatDateTime(item.startedAt);

  const timestamp = parseActivityDateTime(item.activityDate, item.startTime);
  if (!timestamp) return "-";

  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(timestamp));
};

const formatVolume = (value: number | null | undefined) => {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return "-";

  return new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 2
  }).format(Number(value));
};

const formatPercentage = (value: number) => `${Math.round(Math.min(100, Math.max(0, value)))}%`;

const normalizeText = (value: string | null | undefined) => String(value || "").trim().toLowerCase();

const getNormalizedActivityStatus = (item: KinerjaLogbookRecord) => {
  const status = normalizeText(item.activityStatus || item.status);
  if (status === "dijeda") return "jeda";
  return status;
};

const isCompletedActivity = (item: KinerjaLogbookRecord) => getNormalizedActivityStatus(item) === "selesai";

const isRunningActivity = (item: KinerjaLogbookRecord) => getNormalizedActivityStatus(item) === "berjalan";

const isPausedActivity = (item: KinerjaLogbookRecord) => getNormalizedActivityStatus(item) === "jeda";

const sanitizeFileName = (value: string) =>
  normalizeText(value)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "logbook";

const getActivityStatusLabel = (status: string) => {
  if (status === "berjalan") return "Berjalan";
  if (status === "jeda" || status === "dijeda") return "Jeda";
  if (status === "selesai") return "Selesai";
  return status || "-";
};

const getHistoryActionLabel = (action: string) => {
  if (action === "mulai") return "Mulai";
  if (action === "jeda") return "Jeda";
  if (action === "lanjut") return "Lanjut";
  if (action === "selesai") return "Selesai";
  if (action === "ubah_uraian") return "Ubah Uraian";
  if (action === "ubah_volume") return "Ubah Volume";
  if (action === "ubah_satuan") return "Ubah Satuan";
  return action || "-";
};

const getHistoryActionTone = (action: string) => {
  if (action === "mulai" || action === "lanjut") return "running";
  if (action === "jeda") return "paused";
  if (action === "selesai") return "done";
  return "changed";
};

const formatHistoryValue = (value: string | null | undefined) => {
  if (!value) return "-";

  try {
    const parsed = JSON.parse(value);

    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      if ("value" in parsed) {
        return parsed.value === null || parsed.value === undefined || parsed.value === "" ? "-" : String(parsed.value);
      }

      return Object.entries(parsed)
        .map(([key, entryValue]) => `${key.replace(/_/g, " ")}: ${entryValue ?? "-"}`)
        .join(", ");
    }
  } catch {
    // tampilkan nilai asli jika bukan JSON
  }

  return value;
};

const describeHistoryChange = (item: KinerjaActivityHistoryRecord) => {
  if (item.oldStatus || item.newStatus) {
    return `Status: ${getActivityStatusLabel(item.oldStatus || "-")} → ${getActivityStatusLabel(item.newStatus || "-")}`;
  }

  if (item.oldValue || item.newValue) {
    return `${formatHistoryValue(item.oldValue)} → ${formatHistoryValue(item.newValue)}`;
  }

  return item.note || "Riwayat aktivitas tercatat";
};

const getLogbookStatusMeta = (status: Exclude<LogbookCompletenessStatus, "semua">): { label: string; tone: LogbookStatusTone } => {
  if (status === "lengkap") return { label: "Lengkap", tone: "green" };
  if (status === "terlambat") return { label: "Terlambat", tone: "red" };
  return { label: "Tidak Lengkap", tone: "orange" };
};

const getActivityRangeEndTimestamp = (item: KinerjaLogbookRecord) => {
  const rangeEndDate = item.activityDate || item.assignmentEndDate;
  const activityRangeEnd = parseDateValue(rangeEndDate);
  if (!activityRangeEnd) return null;

  activityRangeEnd.setHours(23, 59, 59, 999);
  return activityRangeEnd.getTime();
};

const getActivityFinishedTimestamp = (item: KinerjaLogbookRecord) => {
  if (item.finishedAt) return parseServerDateTime(item.finishedAt);
  if (!isCompletedActivity(item)) return null;

  return parseServerDateTime(item.lastActivityAt || item.updatedAt || item.createdAt);
};

const getActivityReferenceNowTimestamp = (item: KinerjaLogbookRecord) => parseServerDateTime(item.serverNow) || Date.now();

const isLateActivity = (item: KinerjaLogbookRecord) => {
  const rangeEndTimestamp = getActivityRangeEndTimestamp(item);
  if (!rangeEndTimestamp) return false;

  if (isCompletedActivity(item)) {
    const finishedTimestamp = getActivityFinishedTimestamp(item);
    return Boolean(finishedTimestamp && finishedTimestamp > rangeEndTimestamp);
  }

  return getActivityReferenceNowTimestamp(item) > rangeEndTimestamp;
};

const escapeCsvValue = (value: unknown) => {
  const text = String(value ?? "").replace(/"/g, '""');
  return `"${text}"`;
};

const defaultLookups: KinerjaLookups = {
  employees: [],
  workUnits: [],
  teams: [],
  teamStatuses: ["aktif", "arsip"],
  assignmentStatuses: ["draft", "berjalan", "selesai", "tertunda"],
  logbookStatuses: ["berjalan", "jeda", "selesai"],
  recommendationStatuses: ["draf", "ditinjau", "direkomendasikan", "ditindaklanjuti", "ditolak"],
  years: [],
  months: []
};

const defaultData = {
  summary: { totalRecords: 0, approvedRecords: 0, sentRecords: 0, revisionRecords: 0 },
  records: [] as KinerjaLogbookRecord[]
};

export const KinerjaMonitoringLogbookPage = ({
  externalPeriodType,
  externalPeriodFilters,
  hidePeriodControls = false,
}: MonitoringIntegratedPeriodProps = {}) => {
  const { user } = useAuth();
  const isEmployeeRole = isMonitoringEmployeeRole(user?.role);
  const [activePeriodType, setActivePeriodType] = useState<MonitoringPeriodType>("daily");
  const [lookups, setLookups] = useState<KinerjaLookups>(defaultLookups);
  const [data, setData] = useState(defaultData);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [filters, setFilters] = useState<MonitoringFilters>(() => createDefaultFilters());
  const [debouncedFilters, setDebouncedFilters] = useState<MonitoringFilters>(() => createDefaultFilters());
  const [nowTick, setNowTick] = useState(Date.now());
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedRecord, setSelectedRecord] = useState<KinerjaLogbookRecord | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<KinerjaActivityHistoryDetail | null>(null);
  const [selectedActivityRow, setSelectedActivityRow] = useState<LogbookDashboardRow | null>(null);
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  const [detailErrorMessage, setDetailErrorMessage] = useState("");

  const externalPeriodRange = useMemo(
    () => (externalPeriodType && externalPeriodFilters ? getMonitoringPeriodRange(externalPeriodType, externalPeriodFilters) : null),
    [externalPeriodFilters, externalPeriodType]
  );
  const effectivePeriodType = (externalPeriodType || activePeriodType) as MonitoringPeriodType;
  const activePeriod = periodTabs.find((item) => item.key === effectivePeriodType) || periodTabs[0];
  const periodHelperText = externalPeriodType && externalPeriodFilters
    ? getMonitoringPeriodHelperText(externalPeriodType, externalPeriodFilters)
    : getPeriodHelperText(activePeriodType, filters);

  const loadLookups = async () => {
    try {
      const lookupData = await fetchKinerjaLookups();
      setLookups(lookupData);
    } catch {
      setLookups(defaultLookups);
    }
  };

  const loadData = useCallback(async (silent = false) => {
    if (!silent) {
      setIsLoading(true);
    }
    setErrorMessage("");

    try {
      const monitoringData = await fetchKinerjaMonitoringLogbooks(buildMonitoringParams(effectivePeriodType, debouncedFilters, isEmployeeRole, externalPeriodRange));
      setData(monitoringData);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || error?.message || "Monitoring logbook aktivitas belum dapat dimuat");
    } finally {
      if (!silent) {
        setIsLoading(false);
      }
    }
  }, [debouncedFilters, effectivePeriodType, externalPeriodRange, isEmployeeRole]);

  useEffect(() => {
    void loadLookups();
  }, []);

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  useEffect(() => {
    const intervalId = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    const intervalId = window.setInterval(() => void loadData(true), 10000);
    return () => window.clearInterval(intervalId);
  }, [loadData]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setDebouncedFilters(normalizeFilterPayload(filters, isEmployeeRole));
      setCurrentPage(1);
    }, 350);

    return () => window.clearTimeout(timeoutId);
  }, [filters, isEmployeeRole]);

  const realtimeRecords = useMemo(
    () =>
      data.records
        .filter((item) => monitoredStatuses.includes(getNormalizedActivityStatus(item) as typeof monitoredStatuses[number]))
        .map((item) => ({
          ...item,
          elapsedSeconds: calculateActivityDurationSeconds(item, nowTick)
        })),
    [data.records, nowTick]
  );

  const periodTotalDays = useMemo(
    () => externalPeriodRange ? getTotalDaysInDateRange(externalPeriodRange) : getTotalDaysInPeriod(activePeriodType, debouncedFilters),
    [activePeriodType, debouncedFilters, externalPeriodRange]
  );

  const dashboardRows = useMemo<LogbookDashboardRow[]>(() => {
    const grouped = new Map<number, KinerjaLogbookRecord[]>();

    realtimeRecords.forEach((item) => {
      const employeeId = Number(item.employeeId || 0);
      if (!employeeId) return;

      const records = grouped.get(employeeId) || [];
      records.push(item);
      grouped.set(employeeId, records);
    });

    if (!debouncedFilters.keyword && !debouncedFilters.teamId) {
      if (isEmployeeRole && user?.employeeId) {
        grouped.set(user.employeeId, grouped.get(user.employeeId) || []);
      } else if (!isEmployeeRole) {
        lookups.employees.forEach((item) => {
          if (!debouncedFilters.employeeId || debouncedFilters.employeeId === item.id) {
            grouped.set(item.id, grouped.get(item.id) || []);
          }
        });
      }
    }

    return Array.from(grouped.entries())
      .map(([employeeId, records]) => {
        const sortedRecords = [...records].sort((a, b) => {
          const aTime = parseServerDateTime(a.lastActivityAt || a.updatedAt || a.createdAt) || 0;
          const bTime = parseServerDateTime(b.lastActivityAt || b.updatedAt || b.createdAt) || 0;
          return bTime - aTime;
        });
        const lookupEmployee = lookups.employees.find((item) => item.id === employeeId);
        const totalActivities = sortedRecords.length;
        const completedActivities = sortedRecords.filter(isCompletedActivity).length;
        const runningActivities = sortedRecords.filter(isRunningActivity).length;
        const pausedActivities = sortedRecords.filter(isPausedActivity).length;
        const lateActivities = sortedRecords.filter(isLateActivity).length;
        const completionPercentage = totalActivities ? Math.round((completedActivities / totalActivities) * 100) : 0;
        const latePercentage = totalActivities ? Math.round((lateActivities / totalActivities) * 100) : 0;
        const status: Exclude<LogbookCompletenessStatus, "semua"> = lateActivities > 0
          ? "terlambat"
          : runningActivities > 0 || pausedActivities > 0 || totalActivities === 0
            ? "tidak_lengkap"
            : "lengkap";
        const teamNames = Array.from(new Set(sortedRecords.map((item) => item.teamName).filter((item) => item && item !== "-")));

        return {
          employeeId,
          employeeName: sortedRecords[0]?.employeeName || lookupEmployee?.name || (isEmployeeRole ? user?.fullName || "Pegawai login" : "Pegawai belum tersedia"),
          teamName: teamNames.length ? teamNames.slice(0, 2).join(", ") : "Tim belum tersedia",
          totalActivities,
          completedActivities,
          runningActivities,
          pausedActivities,
          lateActivities,
          completionPercentage,
          latePercentage,
          status,
          records: sortedRecords,
          latestRecord: sortedRecords[0] || null
        };
      })
      .filter((item) => debouncedFilters.status === "semua" || item.status === debouncedFilters.status)
      .sort((a, b) => {
        if (a.status !== b.status) {
          const order: Record<Exclude<LogbookCompletenessStatus, "semua">, number> = { terlambat: 1, tidak_lengkap: 2, lengkap: 3 };
          return order[a.status] - order[b.status];
        }
        return a.employeeName.localeCompare(b.employeeName, "id-ID");
      });
  }, [debouncedFilters, isEmployeeRole, lookups.employees, periodTotalDays, realtimeRecords, user?.employeeId, user?.fullName]);

  const summary = useMemo(() => {
    const totalActivities = dashboardRows.reduce((sum, item) => sum + item.totalActivities, 0);
    const completedActivities = dashboardRows.reduce((sum, item) => sum + item.completedActivities, 0);
    const runningActivities = dashboardRows.reduce((sum, item) => sum + item.runningActivities, 0);
    const pausedActivities = dashboardRows.reduce((sum, item) => sum + item.pausedActivities, 0);
    const lateActivities = dashboardRows.reduce((sum, item) => sum + item.lateActivities, 0);

    return {
      totalActivities,
      completedActivities,
      runningActivities,
      pausedActivities,
      lateActivities,
      completionPercentage: totalActivities ? Math.round((completedActivities / totalActivities) * 100) : 0,
      latePercentage: totalActivities ? Math.round((lateActivities / totalActivities) * 100) : 0
    };
  }, [dashboardRows]);

  const pageCount = Math.max(1, Math.ceil(dashboardRows.length / pageSize));
  const safePage = Math.min(currentPage, pageCount);
  const paginatedRows = dashboardRows.slice((safePage - 1) * pageSize, safePage * pageSize);


  const handleResetFilters = () => {
    const resetFilters = createDefaultFilters();

    if (!hidePeriodControls) {
      setActivePeriodType("daily");
    }
    setFilters(resetFilters);
    setDebouncedFilters(normalizeFilterPayload(resetFilters, isEmployeeRole));
    setSelectedActivityRow(null);
    setCurrentPage(1);
  };

  const handlePeriodChange = (periodType: MonitoringPeriodType) => {
    setActivePeriodType(periodType);
    const defaultFilters = createDefaultFilters();
    setFilters((current) => ({
      ...defaultFilters,
      teamId: current.teamId,
      employeeId: current.employeeId,
      status: current.status,
      keyword: current.keyword
    }));
    setCurrentPage(1);
  };

  const handleOpenDetail = async (record: KinerjaLogbookRecord) => {
    setSelectedRecord(record);
    setSelectedDetail(null);
    setDetailErrorMessage("");
    setIsDetailLoading(true);

    try {
      const detail = await fetchKinerjaLogbookHistory(record.id);
      setSelectedDetail(detail);
    } catch (error: any) {
      setDetailErrorMessage(error?.response?.data?.message || error?.message || "Riwayat aktivitas belum dapat dimuat");
    } finally {
      setIsDetailLoading(false);
    }
  };

  const handleCloseDetail = () => {
    setSelectedRecord(null);
    setSelectedDetail(null);
    setDetailErrorMessage("");
    setIsDetailLoading(false);
  };

  const handleExportLogbook = (row: LogbookDashboardRow) => {
    if (!row.records.length) return;

    const headers = ["Pegawai", "Tim", "Tanggal", "Penugasan", "Aktivitas", "Volume", "Satuan", "Status", "Aktivitas Terlambat", "Update Terakhir"];
    const lines = row.records.map((item) => [
      row.employeeName,
      item.teamName || row.teamName,
      item.activityDate,
      item.assignmentTitle || "-",
      item.activity || "-",
      item.volume ?? "-",
      item.unitName || "-",
      getActivityStatusLabel(String(item.status)),
      isLateActivity(item) ? "Ya" : "Tidak",
      formatDateTime(item.lastActivityAt || item.updatedAt || item.createdAt)
    ]);
    const csv = [headers, ...lines].map((line) => line.map(escapeCsvValue).join(",")).join("\n");
    const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${sanitizeFileName(row.employeeName)}-logbook-${effectivePeriodType}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const detailRecord = selectedDetail?.record || selectedRecord;
  const detailDepartmentName = (detailRecord as (KinerjaLogbookRecord & { departmentName?: string | null }) | null)?.departmentName || detailRecord?.teamName || "-";
  const detailDurationSeconds = detailRecord ? calculateActivityDurationSeconds(detailRecord, nowTick) : 0;
  const isInitialLoading = isLoading && !data.records.length;

  if (isInitialLoading) {
    return <PageState variant="loading" title="Memuat Monitoring Logbook Aktivitas" description="Sedang menyiapkan data kelengkapan catatan kerja harian." compact />;
  }

  return (
    <div className="monitoring-logbook-dashboard">
      <header className="monitoring-logbook-hero">
        <div>
          <div className="monitoring-logbook-breadcrumb">
            <span>Monitoring Terpadu</span>
            <strong>Aktivitas</strong>
          </div>
          <h3>Monitoring Aktivitas</h3>
          <p>Pantau kelengkapan catatan kerja harian, aktivitas pegawai, dan aktivitas terlambat berdasarkan tanggal rentang kegiatan.</p>
        </div>
        <div className="monitoring-logbook-hero-meta">
          <span>Aktivitas {activePeriod.label}</span>
          <strong>{periodHelperText.replace("Periode aktif: ", "")}</strong>
        </div>
      </header>

      <section className="monitoring-logbook-filter-card" aria-label="Filter monitoring logbook aktivitas">
        {!hidePeriodControls ? (
          <>
            <div className="monitoring-logbook-period-tabs" role="tablist" aria-label="Jenis periode monitoring logbook">
              {periodTabs.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={activePeriodType === tab.key}
                  className={activePeriodType === tab.key ? "active" : ""}
                  onClick={() => handlePeriodChange(tab.key)}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="monitoring-logbook-filter-helper">
              <strong>{activePeriod.description}</strong>
              <span>{periodHelperText}</span>
            </div>
          </>
        ) : null}

        <div className="monitoring-logbook-filter-grid">
          {!hidePeriodControls ? (
          <label>
            <span>Periode</span>
            {activePeriodType === "daily" ? (
              <input type="date"
                onClick={openNativeDateInputPicker} value={filters.date} onChange={(event) => setFilters((current) => ({ ...current, date: event.target.value }))} />
            ) : null}
            {activePeriodType === "weekly" ? (
              <input
                type="date"
                onClick={openNativeDateInputPicker}
                value={filters.week}
                onChange={(event) =>
                  setFilters((current) => ({
                    ...current,
                    week: getSundayWeekStartValue(new Date(`${event.target.value}T00:00:00`))
                  }))
                }
              />
            ) : null}
            {activePeriodType === "monthly" ? (
              <input type="month"
                onClick={openNativeDateInputPicker} value={filters.month} onChange={(event) => setFilters((current) => ({ ...current, month: event.target.value }))} />
            ) : null}
            {activePeriodType === "yearly" ? (
              <input type="number" min={2020} max={2100} value={filters.year} onChange={(event) => setFilters((current) => ({ ...current, year: Number(event.target.value) || currentYear }))} />
            ) : null}
          </label>
          ) : null}

          {!isEmployeeRole ? (
            <label>
              <span>Pegawai</span>
              <select value={filters.employeeId} onChange={(event) => setFilters((current) => ({ ...current, employeeId: Number(event.target.value) }))}>
                <option value={0}>Seluruh Pegawai</option>
                {lookups.employees.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>
          ) : (
            <div className="monitoring-logbook-filter-identity">
              <span>Pegawai</span>
              <strong>{user?.fullName || "Pegawai login"}</strong>
            </div>
          )}

          <label>
            <span>Status</span>
            <select value={filters.status} onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value as LogbookCompletenessStatus }))}>
              <option value="semua">Semua Status</option>
              <option value="lengkap">Lengkap</option>
              <option value="tidak_lengkap">Tidak Lengkap</option>
              <option value="terlambat">Terlambat</option>
            </select>
          </label>

          {!isEmployeeRole ? (
            <label>
              <span>Tim</span>
              <select value={filters.teamId} onChange={(event) => setFilters((current) => ({ ...current, teamId: Number(event.target.value) }))}>
                <option value={0}>Seluruh Tim</option>
                {lookups.teams.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>
          ) : (
            <div className="monitoring-logbook-filter-identity">
              <span>Tim</span>
              <strong>Data saya sendiri</strong>
            </div>
          )}

          <label className="monitoring-logbook-search-field">
            <span>Search</span>
            <input
              type="search"
              value={filters.keyword}
              placeholder="Cari pegawai, tim, penugasan, atau aktivitas"
              onChange={(event) => setFilters((current) => ({ ...current, keyword: event.target.value }))}
            />
          </label>
        </div>
      </section>

      <section className="monitoring-logbook-kpi-grid" aria-label="Ringkasan logbook aktivitas">
        {[
          { key: "total", label: "Total Aktivitas", value: summary.totalActivities, tone: "slate" as const, icon: "□" },
          { key: "complete", label: "Lengkap · Selesai", value: summary.completedActivities, tone: "green" as const, icon: "✓" },
          { key: "incomplete", label: "Tidak Lengkap · Berjalan", value: summary.runningActivities, tone: "orange" as const, icon: "◷" },
          { key: "paused", label: "Jeda Aktivitas", value: summary.pausedActivities, tone: "orange" as const, icon: "Ⅱ" },
          { key: "late", label: "Aktivitas Terlambat", value: summary.lateActivities, tone: "red" as const, icon: "!", sublabel: `${formatPercentage(summary.latePercentage)} dari total` }
        ].map((item) => (
          <MonitoringKpiCard
            key={item.key}
            className="monitoring-logbook-kpi-card"
            tone={item.tone}
            icon={item.icon}
            label={item.label}
            value={item.value}
            sublabel={"sublabel" in item ? item.sublabel : undefined}
          />
        ))}
      </section>

      <section className="monitoring-logbook-table-card">
        <div className="monitoring-logbook-table-head">
          <div>
            <h3>Tabel Logbook</h3>
            <p>Menampilkan rekap aktivitas per pegawai berdasarkan status selesai, berjalan, jeda, dan aktivitas terlambat.</p>
          </div>
          <span>{dashboardRows.length} pegawai</span>
        </div>

        {errorMessage ? (
          <div className="monitoring-logbook-alert">
            <span>!</span>
            <div>
              <strong>Data belum dapat dimuat</strong>
              <p>{errorMessage}</p>
              <button type="button" className="button-secondary" onClick={() => void loadData(false)}>Muat ulang</button>
            </div>
          </div>
        ) : null}

        <div className="monitoring-logbook-table-wrap">
          <table className="monitoring-logbook-modern-table">
            <thead>
              <tr>
                <th>Pegawai</th>
                <th>Total Aktivitas</th>
                <th>Selesai</th>
                <th>Berjalan</th>
                <th>Jeda</th>
                <th>Aktivitas Terlambat</th>
                <th>% Selesai</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {paginatedRows.length ? (
                paginatedRows.map((item) => {
                  const statusMeta = getLogbookStatusMeta(item.status);
                  return (
                    <tr key={item.employeeId} className={item.status === "lengkap" ? undefined : "is-incomplete"}>
                      <td>
                        <div className="monitoring-logbook-employee-cell">
                          <strong>{item.employeeName}</strong>
                          <span>{item.teamName}</span>
                          <MonitoringStatusBadge className="monitoring-logbook-status-badge" tone={statusMeta.tone}>{statusMeta.label}</MonitoringStatusBadge>
                        </div>
                      </td>
                      <td>{item.totalActivities}</td>
                      <td>{item.completedActivities}</td>
                      <td>{item.runningActivities}</td>
                      <td>
                        <span className={item.pausedActivities > 0 ? "monitoring-logbook-late-pill" : "monitoring-logbook-muted-pill"}>{item.pausedActivities}</span>
                      </td>
                      <td>
                        <span className={item.lateActivities > 0 ? "monitoring-logbook-late-pill" : "monitoring-logbook-muted-pill"}>{item.lateActivities}</span>
                      </td>
                      <td>
                        <div className="monitoring-logbook-progress-cell">
                          <strong>{formatPercentage(item.completionPercentage)}</strong>
                          <div className={`monitoring-logbook-progress-track ${statusMeta.tone}`}>
                            <span style={{ width: `${Math.min(100, Math.max(0, item.completionPercentage))}%` }} />
                          </div>
                        </div>
                        <small className="monitoring-logbook-late-percentage">{formatPercentage(item.latePercentage)} aktivitas terlambat</small>
                      </td>
                      <td>
                        <div className="monitoring-logbook-actions" aria-label={`Aksi logbook ${item.employeeName}`}>
                          <MonitoringIconButton icon="⌕" label={`Lihat detail logbook ${item.employeeName}`} title="Lihat detail logbook" disabled={!item.latestRecord} onClick={() => item.latestRecord ? void handleOpenDetail(item.latestRecord) : undefined} />
                          <MonitoringIconButton icon="☷" label={`Lihat aktivitas harian ${item.employeeName}`} title="Lihat aktivitas harian" onClick={() => setSelectedActivityRow(item)} />
                          {item.records.length ? <MonitoringIconButton icon="⇩" label={`Export logbook ${item.employeeName}`} title="Export logbook" onClick={() => handleExportLogbook(item)} /> : null}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={8}>
                    <MonitoringEmptyState
                      icon="◷"
                      title="Logbook tidak ditemukan"
                      message="Belum ada data logbook sesuai filter aktif."
                    />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="monitoring-logbook-pagination">
          <span>Halaman {safePage} dari {pageCount} · {dashboardRows.length} pegawai</span>
          <div>
            <button type="button" className="button-secondary" disabled={safePage <= 1} onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}>Sebelumnya</button>
            <button type="button" className="button-secondary" disabled={safePage >= pageCount} onClick={() => setCurrentPage((page) => Math.min(pageCount, page + 1))}>Berikutnya</button>
          </div>
        </div>
      </section>

      <FormModal
        open={Boolean(selectedActivityRow)}
        title="Aktivitas Harian Pegawai"
        description="Daftar aktivitas harian dari pegawai yang dipilih berdasarkan periode dan filter aktif."
        onClose={() => setSelectedActivityRow(null)}
        size="lg"
        actions={<button type="button" className="button-primary" onClick={() => setSelectedActivityRow(null)}>Tutup</button>}
      >
        {selectedActivityRow ? (
          <div className="monitoring-logbook-daily-content">
            <div className="monitoring-logbook-daily-summary">
              <strong>{selectedActivityRow.employeeName}</strong>
              <span>{selectedActivityRow.totalActivities} aktivitas tercatat · {selectedActivityRow.completedActivities} selesai · {selectedActivityRow.runningActivities} berjalan · {selectedActivityRow.pausedActivities} jeda · {selectedActivityRow.lateActivities} aktivitas terlambat.</span>
            </div>
            <div className="monitoring-logbook-daily-list">
              {selectedActivityRow.records.length ? selectedActivityRow.records.map((item) => {
                const statusTone = getActivityDurationTone(item);
                return (
                  <button key={item.id} type="button" className={`monitoring-logbook-daily-item ${statusTone}`} onClick={() => void handleOpenDetail(item)}>
                    <strong>{formatDisplayDate(item.activityDate)}</strong>
                    <span>{item.activity || "Aktivitas belum tersedia"}</span>
                    <small>{item.assignmentTitle || "Penugasan belum tersedia"} · {getActivityStatusLabel(String(item.status))}</small>
                  </button>
                );
              }) : <MonitoringEmptyState icon="☷" title="Aktivitas harian kosong" message="Belum ada aktivitas harian pada periode ini." />}
            </div>
          </div>
        ) : null}
      </FormModal>

      <FormModal
        open={Boolean(selectedRecord)}
        title="Detail Riwayat Aktivitas"
        description="Lihat identitas aktivitas, durasi, total jeda, dan timeline perubahan status pegawai."
        onClose={handleCloseDetail}
        size="lg"
        actions={<button type="button" className="button-primary" onClick={handleCloseDetail}>Tutup</button>}
      >
        {detailRecord ? (
          <div className="monitoring-detail-content">
            <div className="monitoring-detail-grid">
              <span>Nama Pegawai</span><strong>{detailRecord.employeeName}</strong>
              <span>Unit/Bidang</span><strong>{detailDepartmentName}</strong>
              <span>Tim Kerja</span><strong>{detailRecord.teamName || "-"}</strong>
              <span>Uraian Aktivitas</span><strong>{detailRecord.activity || "-"}</strong>
              <span>Volume Realisasi</span><strong>{formatVolume(detailRecord.volume)}</strong>
              <span>Satuan</span><strong>{detailRecord.unitName || "-"}</strong>
              <span>Waktu Mulai</span><strong>{formatStartTime(detailRecord)}</strong>
              <span>Waktu Selesai</span><strong>{formatDateTime(detailRecord.finishedAt)}</strong>
              <span>Total Durasi</span><strong>{formatActivityDuration(detailDurationSeconds)}</strong>
              <span>Total Waktu Jeda</span><strong>{formatActivityDuration(detailRecord.totalPausedSeconds || 0)}</strong>
              <span>Status Aktivitas</span>
              <strong>
                <span className={`activity-status-pill ${getActivityDurationTone(detailRecord)}`}>
                  {getActivityStatusLabel(String(detailRecord.status))}
                </span>
              </strong>
            </div>

            <div className="monitoring-detail-section">
              <div className="monitoring-detail-section-head">
                <h4>Timeline Riwayat</h4>
                <span>{selectedDetail?.histories.length || 0} catatan</span>
              </div>

              {isDetailLoading ? (
                <div className="activity-history-state">Memuat riwayat aktivitas...</div>
              ) : detailErrorMessage ? (
                <div className="activity-history-state error">{detailErrorMessage}</div>
              ) : selectedDetail?.histories.length ? (
                <div className="activity-history-timeline">
                  {selectedDetail.histories.map((item) => {
                    const historyTone = getHistoryActionTone(item.action);
                    return (
                      <div key={item.id} className={`activity-history-item ${historyTone}`}>
                        <div className="activity-history-marker" />
                        <div className="activity-history-body">
                          <div className="activity-history-title">
                            <strong>{getHistoryActionLabel(item.action)}</strong>
                            <span>{formatDateTime(item.createdAt)}</span>
                          </div>
                          <p>{describeHistoryChange(item)}</p>
                          {item.note ? <small>{item.note}</small> : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="activity-history-state">Belum ada riwayat yang tercatat untuk aktivitas ini.</div>
              )}
            </div>
          </div>
        ) : null}
      </FormModal>
    </div>
  );
};
