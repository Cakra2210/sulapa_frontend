import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
} from "react";
import { useNavigate } from "react-router-dom";
import {
  fetchKinerjaLookups,
  fetchKinerjaMonitoringAssignments,
} from "@/features/kinerja/api/kinerjaApi";
import { useAuth } from "@/features/auth/context/AuthContext";
import {
  MonitoringEmptyState,
  MonitoringIconButton,
  MonitoringLoadingState,
  MonitoringStatusBadge,
} from "@/features/kinerja/components/monitoring/MonitoringShared";
import { canEditMonitoringAssignment, isMonitoringEmployeeRole } from "@/features/kinerja/utils/monitoringAccess";
import {
  getMonitoringPeriodHelperText,
  getMonitoringPeriodRange,
  type MonitoringIntegratedPeriodProps,
  type MonitoringPeriodRange,
} from "@/features/kinerja/utils/monitoringPeriod";
import {
  clampMonitoringProgress,
  formatMonitoringPercent,
  getMonitoringAssignmentFinishedTimestamp,
  getMonitoringAssignmentLateDays,
  getMonitoringAssignmentProgressTone,
  getMonitoringAssignmentStatusView,
  getMonitoringEndOfDayTimestamp,
  getMonitoringOwnerName,
  getMonitoringStartOfDayTimestamp,
  isEmptyActivityMonitoringAssignment,
  type MonitoringStatusLabel,
} from "@/features/kinerja/utils/monitoringStatus";
import { PageState } from "@/shared/components/PageState";
import { useToast } from "@/shared/components/ToastProvider";
import {
  KinerjaAssignmentRecord,
  KinerjaLookups,
  KinerjaMonitoringAssignment,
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

const currentYear = new Date().getFullYear();

type AssignmentPeriodType = "daily" | "weekly" | "monthly" | "yearly";
type AssignmentStatusFilter = "semua" | MonitoringStatusLabel;
type AssignmentDeadlineFilter =
  | "semua"
  | "lewat_deadline"
  | "tujuh_hari"
  | "tanpa_deadline";
type EmptyActivityFilter = "semua" | "kosong" | "terisi";

type AssignmentClientFilters = {
  deadline: AssignmentDeadlineFilter;
  keyword: string;
  priority: string;
  indicatorId: number;
  activityId: number;
  emptyActivity: EmptyActivityFilter;
  deadlineStartDate: string;
  deadlineEndDate: string;
  finishedStartDate: string;
  finishedEndDate: string;
};

type AssignmentMonitoringFilters = {
  date: string;
  week: string;
  month: string;
  year: number;
  teamId: number;
  employeeId: number;
  status: AssignmentStatusFilter;
};

type AssignmentOption = {
  id: number;
  name: string;
};

type EmployeeAssignmentSummary = {
  key: string;
  employeeId: number | null;
  employeeName: string;
  teamNames: string[];
  records: KinerjaAssignmentRecord[];
  total: number;
  belumDimulai: number;
  berjalan: number;
  selesai: number;
  terlambat: number;
  jeda: number;
  kegiatanKosong: number;
  progressTotal: number;
  averageProgress: number;
};

const assignmentPeriodTabs: Array<{
  key: AssignmentPeriodType;
  label: string;
  description: string;
}> = [
  {
    key: "daily",
    label: "Penugasan Harian",
    description: "Pantau penugasan yang aktif pada tanggal tertentu.",
  },
  {
    key: "weekly",
    label: "Penugasan Mingguan",
    description: "Pantau penugasan yang masuk dalam rentang minggu terpilih.",
  },
  {
    key: "monthly",
    label: "Penugasan Bulanan",
    description: "Pantau penugasan yang masuk dalam satu bulan kalender.",
  },
  {
    key: "yearly",
    label: "Penugasan Tahunan",
    description: "Pantau penugasan yang masuk dalam satu tahun kalender.",
  },
];

const statusFilterOptions: AssignmentStatusFilter[] = [
  "semua",
  "Belum Dimulai",
  "Berjalan",
  "Selesai",
  "Terlambat",
  "Jeda",
];

const pageSize = 8;

const deadlineFilterOptions: Array<{
  value: AssignmentDeadlineFilter;
  label: string;
}> = [
  { value: "semua", label: "Semua Deadline" },
  { value: "lewat_deadline", label: "Lewat Deadline" },
  { value: "tujuh_hari", label: "7 Hari ke Depan" },
  { value: "tanpa_deadline", label: "Tanpa Deadline" },
];

const padDatePart = (value: number) => String(value).padStart(2, "0");

const formatDateValue = (date: Date) =>
  `${date.getFullYear()}-${padDatePart(date.getMonth() + 1)}-${padDatePart(date.getDate())}`;

const formatUtcDateValue = (date: Date) =>
  `${date.getUTCFullYear()}-${padDatePart(date.getUTCMonth() + 1)}-${padDatePart(date.getUTCDate())}`;

const getTodayDateString = () => formatDateValue(new Date());

const getCurrentMonthString = () => {
  const now = new Date();
  return `${now.getFullYear()}-${padDatePart(now.getMonth() + 1)}`;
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
      endDate: formatDateValue(end),
    };
  }

  const start = new Date(year, month - 1, day);
  start.setDate(start.getDate() - start.getDay());

  const end = new Date(start);
  end.setDate(start.getDate() + 6);

  return {
    startDate: formatDateValue(start),
    endDate: formatDateValue(end),
  };
};

const getMonthDateRange = (value: string) => {
  const [yearValue, monthValue] = (value || getCurrentMonthString())
    .split("-")
    .map(Number);
  const year = Number.isFinite(yearValue) ? yearValue : currentYear;
  const month = Number.isFinite(monthValue)
    ? monthValue
    : new Date().getMonth() + 1;
  const startDate = new Date(Date.UTC(year, month - 1, 1));
  const endDate = new Date(Date.UTC(year, month, 0));

  return {
    startDate: formatUtcDateValue(startDate),
    endDate: formatUtcDateValue(endDate),
  };
};

const getYearDateRange = (yearValue: number) => {
  const year = Number.isFinite(yearValue) ? yearValue : currentYear;
  return {
    startDate: `${year}-01-01`,
    endDate: `${year}-12-31`,
  };
};

const formatDisplayDate = (value: string | null | undefined) => {
  if (!value) return "-";
  const cleanValue = value.includes("T") ? value.slice(0, 10) : value;
  const [year, month, day] = cleanValue.split("-").map(Number);
  if (!year || !month || !day) return value;

  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(year, month - 1, day));
};

const formatDisplayDateTime = (value: string | null | undefined) => {
  if (!value) return "-";
  const normalized = value.includes("T") ? value : value.length <= 10 ? `${value}T23:59:59` : value.replace(" ", "T");
  const timestamp = new Date(normalized).getTime();
  if (!Number.isFinite(timestamp)) return formatDisplayDate(value);

  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: value.length <= 10 ? undefined : "short",
  }).format(new Date(timestamp));
};

const getDatePart = (value: string | null | undefined) => {
  if (!value) return "";
  return value.includes("T") ? value.slice(0, 10) : value.slice(0, 10);
};

const formatStatusLabel = (value: AssignmentStatusFilter) => {
  if (value === "semua") return "Semua Status";
  return value;
};

const formatPriorityLabel = (value: string | null | undefined) => {
  const priority = String(value || "").trim();
  if (!priority) return "-";

  return priority
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
};

const todayDate = getTodayDateString();
const currentMonth = getCurrentMonthString();

const createDefaultFilters = (): AssignmentMonitoringFilters => ({
  date: todayDate,
  week: getSundayWeekStartValue(),
  month: currentMonth,
  year: currentYear,
  teamId: 0,
  employeeId: 0,
  status: "semua",
});

const buildMonitoringParams = (
  periodType: AssignmentPeriodType,
  filters: AssignmentMonitoringFilters,
  isEmployeeRole: boolean,
  externalRange?: MonitoringPeriodRange | null,
) => {
  const params: Record<string, unknown> = {};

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
    const range = getMonthDateRange(filters.month);
    params.startDate = range.startDate;
    params.endDate = range.endDate;
  } else if (periodType === "yearly") {
    const range = getYearDateRange(filters.year);
    params.startDate = range.startDate;
    params.endDate = range.endDate;
  }

  return params;
};

const getPeriodHelperText = (
  periodType: AssignmentPeriodType,
  filters: AssignmentMonitoringFilters,
) => {
  if (periodType === "daily") {
    return `Periode aktif: ${formatDisplayDate(filters.date || todayDate)}`;
  }

  if (periodType === "weekly") {
    const range = getDateRangeFromSundayWeek(filters.week);
    return `Periode aktif: ${formatDisplayDate(range.startDate)} - ${formatDisplayDate(range.endDate)}`;
  }

  if (periodType === "monthly") {
    const [year, month] = (filters.month || currentMonth)
      .split("-")
      .map(Number);
    const date = new Date(year || currentYear, (month || 1) - 1, 1);
    return `Periode aktif: ${new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" }).format(date)}`;
  }

  return `Periode aktif: Tahun ${filters.year || currentYear}`;
};

const isAssignmentDueSoon = (
  item: KinerjaAssignmentRecord,
  todayTimestamp: number,
) => {
  const deadlineTimestamp = getMonitoringEndOfDayTimestamp(item.endDate);
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

  return Boolean(
    deadlineTimestamp &&
    deadlineTimestamp >= todayTimestamp &&
    deadlineTimestamp <= todayTimestamp + sevenDaysMs,
  );
};

const getAssignmentOwner = (item: KinerjaAssignmentRecord) => getMonitoringOwnerName(item.employeeName, item.teamName);

const getAssignmentFinishedValue = (item: KinerjaAssignmentRecord) => item.lastActivityAt || item.lastActivityDate || null;

const getAssignmentFinishedLabel = (item: KinerjaAssignmentRecord) => {
  const finishedValue = getAssignmentFinishedValue(item);
  return finishedValue ? formatDisplayDateTime(finishedValue) : "Belum ada aktivitas selesai";
};

const isDateInRange = (dateValue: string | null | undefined, startDate: string, endDate: string) => {
  if (!startDate && !endDate) return true;
  const datePart = getDatePart(dateValue);
  if (!datePart) return false;
  if (startDate && datePart < startDate) return false;
  if (endDate && datePart > endDate) return false;
  return true;
};

const getDeadlineMeta = (item: KinerjaAssignmentRecord, todayTimestamp: number) => {
  const deadlineTimestamp = getMonitoringEndOfDayTimestamp(item.endDate);
  const statusView = getMonitoringAssignmentStatusView(item, todayTimestamp);

  if (!deadlineTimestamp) return { label: "Tanpa deadline", tone: "slate" };

  if (statusView.label === "Terlambat") {
    const lateDays = getMonitoringAssignmentLateDays(item, todayTimestamp);
    return { label: `Lewat ${lateDays} hari`, tone: "red" };
  }

  if (statusView.label === "Selesai") return { label: "Selesai tepat waktu", tone: "green" };

  const todayStart = getMonitoringStartOfDayTimestamp(todayDate) || todayTimestamp;
  const deadlineStart = getMonitoringStartOfDayTimestamp(item.endDate) || deadlineTimestamp;
  const remainingDays = Math.max(0, Math.ceil((deadlineStart - todayStart) / 86400000));

  if (remainingDays === 0) return { label: "Hari ini", tone: "orange" };
  return { label: `Sisa ${remainingDays} hari`, tone: "blue" };
};

const normalizeText = (value: string | null | undefined) => String(value || "").trim().toLowerCase();

const getEmployeeSummaryKey = (item: KinerjaAssignmentRecord) => {
  const employeeId = Number(item.employeeId || 0);
  if (employeeId) return `employee-${employeeId}`;

  const employeeName = normalizeText(item.employeeName) || "tanpa-pegawai";
  return `employee-name-${employeeName}`;
};

const buildUniqueOptions = (records: KinerjaAssignmentRecord[], idKey: "indicatorId" | "activityId", nameKey: "indicatorName" | "activityName") => {
  const options = new Map<number, AssignmentOption>();

  records.forEach((item) => {
    const id = item[idKey];
    const name = String(item[nameKey] || "").trim();
    if (!id || !name || name === "-") return;
    options.set(Number(id), { id: Number(id), name });
  });

  return Array.from(options.values()).sort((first, second) => first.name.localeCompare(second.name, "id-ID"));
};

const defaultClientFilters: AssignmentClientFilters = {
  deadline: "semua",
  keyword: "",
  priority: "semua",
  indicatorId: 0,
  activityId: 0,
  emptyActivity: "semua",
  deadlineStartDate: "",
  deadlineEndDate: "",
  finishedStartDate: "",
  finishedEndDate: "",
};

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

const defaultData: KinerjaMonitoringAssignment = {
  summary: {
    totalRecords: 0,
    completedRecords: 0,
    runningRecords: 0,
    averageProgress: 0,
  },
  records: [],
};

export const KinerjaMonitoringAssignmentPage = ({
  externalPeriodType,
  externalPeriodFilters,
  hidePeriodControls = false,
}: MonitoringIntegratedPeriodProps = {}) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const isEmployeeRole = isMonitoringEmployeeRole(user?.role);
  const canEditAssignment = canEditMonitoringAssignment(user?.role);
  const todayTimestamp = useMemo(
    () => new Date().setHours(23, 59, 59, 999),
    [],
  );
  const [activePeriodType, setActivePeriodType] =
    useState<AssignmentPeriodType>("daily");
  const [lookups, setLookups] = useState<KinerjaLookups>(defaultLookups);
  const [data, setData] = useState<KinerjaMonitoringAssignment>(defaultData);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [filters, setFilters] = useState<AssignmentMonitoringFilters>(() =>
    createDefaultFilters(),
  );
  const [clientFilters, setClientFilters] =
    useState<AssignmentClientFilters>(defaultClientFilters);
  const [appliedClientFilters, setAppliedClientFilters] =
    useState<AssignmentClientFilters>(defaultClientFilters);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedEmployeeKey, setSelectedEmployeeKey] = useState("");
  const [selectedAssignment, setSelectedAssignment] =
    useState<KinerjaAssignmentRecord | null>(null);

  const externalPeriodRange = useMemo(
    () => (externalPeriodType && externalPeriodFilters ? getMonitoringPeriodRange(externalPeriodType, externalPeriodFilters) : null),
    [externalPeriodFilters, externalPeriodType]
  );
  const effectivePeriodType = (externalPeriodType || activePeriodType) as AssignmentPeriodType;
  const activePeriod =
    assignmentPeriodTabs.find((item) => item.key === effectivePeriodType) ||
    assignmentPeriodTabs[0];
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

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");

    try {
      const monitoringData = await fetchKinerjaMonitoringAssignments(
        buildMonitoringParams(effectivePeriodType, filters, isEmployeeRole, externalPeriodRange),
      );
      setData(monitoringData);
    } catch (error: any) {
      setErrorMessage(
        error?.response?.data?.message ||
          error?.message ||
          "Monitoring penugasan belum dapat dimuat",
      );
    } finally {
      setIsLoading(false);
    }
  }, [effectivePeriodType, externalPeriodRange, filters, isEmployeeRole]);

  useEffect(() => {
    void loadLookups();
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const indicatorOptions = useMemo(() => buildUniqueOptions(data.records, "indicatorId", "indicatorName"), [data.records]);
  const activityOptions = useMemo(() => buildUniqueOptions(data.records, "activityId", "activityName"), [data.records]);
  const priorityOptions = useMemo(() => {
    const priorities = new Set<string>();
    data.records.forEach((item) => {
      const value = String(item.priority || "").trim();
      if (value) priorities.add(value);
    });
    return Array.from(priorities).sort((first, second) => first.localeCompare(second, "id-ID"));
  }, [data.records]);

  const filteredRecords = useMemo(() => {
    const keyword = appliedClientFilters.keyword.trim().toLowerCase();

    return data.records.filter((item) => {
      const statusView = getMonitoringAssignmentStatusView(item, todayTimestamp);
      const isEmptyActivity = isEmptyActivityMonitoringAssignment(item);
      const finishedValue = getAssignmentFinishedValue(item);

      if (filters.status !== "semua" && statusView.label !== filters.status) return false;

      if (
        appliedClientFilters.deadline === "lewat_deadline" &&
        statusView.label !== "Terlambat"
      )
        return false;
      if (
        appliedClientFilters.deadline === "tujuh_hari" &&
        !isAssignmentDueSoon(item, todayTimestamp)
      )
        return false;
      if (appliedClientFilters.deadline === "tanpa_deadline" && item.endDate)
        return false;

      if (appliedClientFilters.priority !== "semua" && normalizeText(item.priority) !== normalizeText(appliedClientFilters.priority)) return false;
      if (appliedClientFilters.indicatorId && Number(item.indicatorId || 0) !== appliedClientFilters.indicatorId) return false;
      if (appliedClientFilters.activityId && Number(item.activityId || 0) !== appliedClientFilters.activityId) return false;
      if (appliedClientFilters.emptyActivity === "kosong" && !isEmptyActivity) return false;
      if (appliedClientFilters.emptyActivity === "terisi" && isEmptyActivity) return false;
      if (!isDateInRange(item.endDate, appliedClientFilters.deadlineStartDate, appliedClientFilters.deadlineEndDate)) return false;
      if (!isDateInRange(finishedValue, appliedClientFilters.finishedStartDate, appliedClientFilters.finishedEndDate)) return false;

      if (!keyword) return true;

      const searchableText = [
        item.title,
        item.employeeName,
        item.teamName,
        item.activityName,
        item.indicatorName,
        item.note,
        item.outputTarget,
        item.priority,
        statusView.label,
        isEmptyActivity ? "Kegiatan Kosong" : "",
        getAssignmentFinishedLabel(item),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return searchableText.includes(keyword);
    });
  }, [appliedClientFilters, data.records, filters.status, todayTimestamp]);

  const assignmentKpi = useMemo(() => {
    return filteredRecords.reduce(
      (summary, item) => {
        const statusView = getMonitoringAssignmentStatusView(item, todayTimestamp);

        if (statusView.label === "Selesai") summary.selesai += 1;
        else if (statusView.label === "Terlambat") summary.lewatDeadline += 1;
        else if (statusView.label === "Jeda") summary.jeda += 1;
        else if (statusView.label === "Belum Dimulai") summary.belumDimulai += 1;
        else summary.berjalan += 1;

        if (isEmptyActivityMonitoringAssignment(item)) summary.kegiatanKosong += 1;

        return summary;
      },
      {
        total: filteredRecords.length,
        berjalan: 0,
        belumDimulai: 0,
        selesai: 0,
        lewatDeadline: 0,
        jeda: 0,
        kegiatanKosong: 0,
      },
    );
  }, [filteredRecords, todayTimestamp]);

  const employeeSummaries = useMemo(() => {
    const summaryMap = new Map<string, EmployeeAssignmentSummary>();

    filteredRecords.forEach((item) => {
      const key = getEmployeeSummaryKey(item);
      const employeeName = String(item.employeeName || "").trim() || "Pegawai belum tersedia";
      const teamName = String(item.teamName || "").trim();
      const statusView = getMonitoringAssignmentStatusView(item, todayTimestamp);
      const progress = clampMonitoringProgress(item.progress);
      const existing = summaryMap.get(key);
      const summary = existing || {
        key,
        employeeId: Number(item.employeeId || 0) || null,
        employeeName,
        teamNames: [],
        records: [],
        total: 0,
        belumDimulai: 0,
        berjalan: 0,
        selesai: 0,
        terlambat: 0,
        jeda: 0,
        kegiatanKosong: 0,
        progressTotal: 0,
        averageProgress: 0,
      };

      if (teamName && teamName !== "-" && !summary.teamNames.includes(teamName)) {
        summary.teamNames.push(teamName);
      }

      summary.records.push(item);
      summary.total += 1;
      summary.progressTotal += progress;

      if (statusView.label === "Selesai") summary.selesai += 1;
      else if (statusView.label === "Terlambat") summary.terlambat += 1;
      else if (statusView.label === "Jeda") summary.jeda += 1;
      else if (statusView.label === "Belum Dimulai") summary.belumDimulai += 1;
      else summary.berjalan += 1;

      if (isEmptyActivityMonitoringAssignment(item)) summary.kegiatanKosong += 1;

      summary.averageProgress = summary.total
        ? Math.round(summary.progressTotal / summary.total)
        : 0;
      summaryMap.set(key, summary);
    });

    return Array.from(summaryMap.values()).sort((first, second) =>
      first.employeeName.localeCompare(second.employeeName, "id-ID"),
    );
  }, [filteredRecords, todayTimestamp]);

  const selectedEmployeeSummary = useMemo(
    () => employeeSummaries.find((item) => item.key === selectedEmployeeKey) || null,
    [employeeSummaries, selectedEmployeeKey],
  );

  const totalPages = Math.max(1, Math.ceil(employeeSummaries.length / pageSize));

  const paginatedEmployeeSummaries = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return employeeSummaries.slice(startIndex, startIndex + pageSize);
  }, [currentPage, employeeSummaries]);

  useEffect(() => {
    setCurrentPage(1);
  }, [effectivePeriodType, filters, appliedClientFilters, data.records.length]);

  useEffect(() => {
    if (!selectedEmployeeKey) return;
    if (employeeSummaries.some((item) => item.key === selectedEmployeeKey)) return;
    setSelectedEmployeeKey("");
    setSelectedAssignment(null);
  }, [employeeSummaries, selectedEmployeeKey]);

  const handlePeriodChange = (periodType: AssignmentPeriodType) => {
    setActivePeriodType(periodType);
    const defaultFilters = createDefaultFilters();
    setFilters((current) => ({
      ...defaultFilters,
      teamId: current.teamId,
      employeeId: current.employeeId,
      status: current.status,
    }));
  };

  const handleApplyFilter = () => {
    setAppliedClientFilters({
      ...clientFilters,
      keyword: clientFilters.keyword.trim(),
    });
    setSelectedEmployeeKey("");
    setSelectedAssignment(null);
    setCurrentPage(1);
  };

  const handleResetFilter = () => {
    const resetFilters = createDefaultFilters();

    if (!hidePeriodControls) {
      setActivePeriodType("daily");
    }
    setFilters(resetFilters);
    setClientFilters(defaultClientFilters);
    setAppliedClientFilters(defaultClientFilters);
    setSelectedEmployeeKey("");
    setSelectedAssignment(null);
    setCurrentPage(1);
  };

  const handleViewAssignmentList = (summary: EmployeeAssignmentSummary) => {
    setSelectedEmployeeKey(summary.key);
    setSelectedAssignment(null);
  };

  const handleViewDetail = (item: KinerjaAssignmentRecord) => {
    setSelectedAssignment(item);
  };

  const handleMonitoringAction = (item: KinerjaAssignmentRecord) => {
    toast.info(
      "Monitoring aktivitas",
      `${item.title} dapat dipantau pada tab Aktivitas di Monitoring Terpadu.`,
    );
    navigate(`/kinerja/monitoring?tab=logbook&assignmentId=${item.id}`);
  };

  const handleEditAction = (item: KinerjaAssignmentRecord) => {
    if (!canEditAssignment) return;

    toast.info(
      "Edit penugasan",
      "Membuka halaman kelola penugasan. Pilih data yang sama untuk memperbarui detail.",
    );
    navigate(`/kinerja/assignment?assignmentId=${item.id}`);
  };

  const handleMoreAction = (item: KinerjaAssignmentRecord) => {
    toast.info(
      "Aksi lainnya",
      `Aksi lanjutan untuk ${item.title} tetap mengikuti modul Penugasan existing.`,
    );
  };

  const isInitialLoading = isLoading && !data.records.length;

  if (isInitialLoading) {
    return (
      <PageState
        variant="loading"
        title="Memuat Monitoring Penugasan"
        description="Sedang menyiapkan monitoring penugasan pegawai."
      />
    );
  }

  return (
    <div className="page-stack kinerja-page monitoring-assignment-page monitoring-assignment-dashboard">
      <header className="monitoring-assignment-hero">
        <div>
          <nav
            className="monitoring-assignment-breadcrumb"
            aria-label="Breadcrumb monitoring penugasan"
          >
            <span>Monitoring Terpadu</span>
            <span>›</span>
            <strong>Penugasan</strong>
          </nav>
          <h3>Monitoring Penugasan</h3>
          <p>
            Pantau distribusi penugasan, deadline, selesai aktivitas, progres, dan status pegawai dalam satu tabel ringkas.
          </p>
        </div>
        {isEmployeeRole ? (
          <span className="monitoring-scope-badge">Data saya sendiri</span>
        ) : null}
      </header>

      <section
        className="panel monitoring-assignment-filter-card"
        aria-label="Filter monitoring penugasan"
      >
        <div className="monitoring-assignment-filter-grid">
          {!hidePeriodControls ? (
            <>
              <label>
                <span>Periode</span>
                <select
                  value={activePeriodType}
                  onChange={(event) =>
                    handlePeriodChange(event.target.value as AssignmentPeriodType)
                  }
                >
                  {assignmentPeriodTabs.map((tab) => (
                    <option key={tab.key} value={tab.key}>
                      {tab.label}
                    </option>
                  ))}
                </select>
              </label>

              {activePeriodType === "daily" ? (
                <label>
                  <span>Tanggal</span>
                  <input
                    type="date"
                    onClick={openNativeDateInputPicker}
                    value={filters.date}
                    onChange={(event) =>
                      setFilters((current) => ({
                        ...current,
                        date: event.target.value,
                      }))
                    }
                  />
                </label>
              ) : null}

              {activePeriodType === "weekly" ? (
                <label>
                  <span>Awal Pekan</span>
                  <input
                    type="date"
                    onClick={openNativeDateInputPicker}
                    value={filters.week}
                    onChange={(event) =>
                      setFilters((current) => ({
                        ...current,
                        week: getSundayWeekStartValue(new Date(`${event.target.value}T00:00:00`)),
                      }))
                    }
                  />
                </label>
              ) : null}

              {activePeriodType === "monthly" ? (
                <label>
                  <span>Bulan</span>
                  <input
                    type="month"
                    onClick={openNativeDateInputPicker}
                    value={filters.month}
                    onChange={(event) =>
                      setFilters((current) => ({
                        ...current,
                        month: event.target.value,
                      }))
                    }
                  />
                </label>
              ) : null}

              {activePeriodType === "yearly" ? (
                <label>
                  <span>Tahun</span>
                  <input
                    type="number"
                    min={2020}
                    max={2100}
                    value={filters.year}
                    onChange={(event) =>
                      setFilters((current) => ({
                        ...current,
                        year: Number(event.target.value) || currentYear,
                      }))
                    }
                  />
                </label>
              ) : null}
            </>
          ) : null}

          {!isEmployeeRole ? (
            <label>
              <span>Tim</span>
              <select
                value={filters.teamId}
                onChange={(event) =>
                  setFilters((current) => ({
                    ...current,
                    teamId: Number(event.target.value),
                  }))
                }
              >
                <option value={0}>Seluruh Tim</option>
                {lookups.teams.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          {!isEmployeeRole ? (
            <label>
              <span>Pegawai</span>
              <select
                value={filters.employeeId}
                onChange={(event) =>
                  setFilters((current) => ({
                    ...current,
                    employeeId: Number(event.target.value),
                  }))
                }
              >
                <option value={0}>Seluruh Pegawai</option>
                {lookups.employees.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          <label>
            <span>Status</span>
            <select
              value={filters.status}
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  status: event.target.value as AssignmentStatusFilter,
                }))
              }
            >
              {statusFilterOptions.map((item) => (
                <option key={item} value={item}>
                  {formatStatusLabel(item)}
                </option>
              ))}
            </select>
          </label>

         

          <label>
            <span>Indikator</span>
            <select
              value={clientFilters.indicatorId}
              onChange={(event) =>
                setClientFilters((current) => ({
                  ...current,
                  indicatorId: Number(event.target.value),
                }))
              }
            >
              <option value={0}>Semua Indikator</option>
              {indicatorOptions.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span>Kegiatan</span>
            <select
              value={clientFilters.activityId}
              onChange={(event) =>
                setClientFilters((current) => ({
                  ...current,
                  activityId: Number(event.target.value),
                }))
              }
            >
              <option value={0}>Semua Kegiatan</option>
              {activityOptions.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
     
         
          <label className="monitoring-assignment-search-field">
            <span>Search</span>
            <input
              type="search"
              value={clientFilters.keyword}
              placeholder="Cari pegawai, tim, kegiatan, indikator, status, atau Kegiatan Kosong"
              onChange={(event) =>
                setClientFilters((current) => ({
                  ...current,
                  keyword: event.target.value,
                }))
              }
            />
          </label>

          <div className="monitoring-assignment-filter-actions">
            <button type="button" className="button-primary monitoring-assignment-filter-button" onClick={handleApplyFilter}>
              Terapkan Filter
            </button>
            <button type="button" className="button-secondary monitoring-assignment-filter-button" onClick={handleResetFilter}>
              Reset
            </button>
          </div>
        </div>

        <p className="monitoring-assignment-filter-note">
          {activePeriod.description} {periodHelperText}
        </p>
      </section>

      <section className="assignment-summary-grid" aria-label="Ringkasan penugasan">
        {[
          { label: "Total Penugasan", value: assignmentKpi.total, hint: "Semua tugas", tone: "primary", icon: "▣" },
          { label: "Belum Mulai", value: assignmentKpi.belumDimulai, hint: "Belum masuk rentang", tone: "neutral", icon: "◷" },
          { label: "Berjalan", value: assignmentKpi.berjalan, hint: "Dalam rentang kegiatan", tone: "info", icon: "▶" },
          { label: "Selesai", value: assignmentKpi.selesai, hint: "Selesai tepat waktu", tone: "success", icon: "✓" },
          { label: "Terlambat", value: assignmentKpi.lewatDeadline, hint: "Lewat deadline", tone: "danger", icon: "!" },
          { label: "Kegiatan Kosong", value: assignmentKpi.kegiatanKosong, hint: "Belum terhubung kegiatan", tone: "warning", icon: "○" },
        ].map((item) => (
          <article key={item.label} className={`assignment-summary-card ${item.tone}`}>
            <span className="assignment-summary-icon">{item.icon}</span>
            <div>
              <p>{item.label}</p>
              <strong>{item.value}</strong>
              <small>{item.hint}</small>
            </div>
          </article>
        ))}
      </section>

      <section className="panel monitoring-assignment-table-card">
        <div className="monitoring-assignment-table-head">
          <div>
            <h3>Rekap Penugasan per Pegawai</h3>
            <p>
              {employeeSummaries.length} pegawai ditemukan dari {filteredRecords.length} penugasan pada filter aktif.
            </p>
          </div>
        
        </div>

        {errorMessage ? (
          <div className="monitoring-assignment-alert">
            <strong>Data penugasan gagal dimuat.</strong>
            <span>{errorMessage}</span>
            <button
              type="button"
              className="button-secondary"
              onClick={() => void loadData()}
            >
              Coba Lagi
            </button>
          </div>
        ) : null}

        <div className="monitoring-assignment-table-wrap">
          <table className="monitoring-assignment-modern-table monitoring-assignment-wide-table">
            <thead>
              <tr>
                <th>Pegawai</th>
                <th>Total</th>
                <th>Belum Mulai</th>
                <th>Berjalan</th>
                <th>Selesai</th>
                <th>Terlambat</th>
                <th>Jeda</th>
                <th>Kegiatan Kosong</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {paginatedEmployeeSummaries.length ? (
                paginatedEmployeeSummaries.map((summary) => {
                  const progress = clampMonitoringProgress(summary.averageProgress);
                  const progressStyle = {
                    "--assignment-progress-width": formatMonitoringPercent(progress),
                  } as CSSProperties;

                  return (
                    <tr key={summary.key}>
                      <td className="monitoring-assignment-task-cell">
                        <strong>{summary.employeeName}</strong>
                        <span>{summary.total} penugasan pada filter aktif</span>
                      </td>
                      <td>
                        <strong className="monitoring-assignment-count-cell">{summary.total}</strong>
                      </td>
                      <td>
                        <strong className="monitoring-assignment-count-cell">{summary.belumDimulai}</strong>
                      </td>
                      <td>
                        <strong className="monitoring-assignment-count-cell">{summary.berjalan}</strong>
                      </td>
                      <td>
                        <strong className="monitoring-assignment-count-cell success">{summary.selesai}</strong>
                      </td>
                      <td>
                        <strong className="monitoring-assignment-count-cell danger">{summary.terlambat}</strong>
                      </td>
                      <td>
                        <strong className="monitoring-assignment-count-cell warning">{summary.jeda}</strong>
                      </td>
                      <td>
                        <strong className="monitoring-assignment-count-cell warning">{summary.kegiatanKosong}</strong>
                      </td>
                      <td>
                        <div className="monitoring-assignment-actions">
                          <MonitoringIconButton
                            icon="☰"
                            label={`Lihat daftar penugasan ${summary.employeeName}`}
                            title="Lihat daftar penugasan"
                            onClick={() => handleViewAssignmentList(summary)}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={11}>
                    {isLoading ? (
                      <MonitoringLoadingState
                        title="Memuat rekap penugasan"
                        message="Sedang mengambil data penugasan pegawai dari database."
                      />
                    ) : (
                      <MonitoringEmptyState
                        icon="▣"
                        title="Rekap penugasan tidak ditemukan"
                        message="Tidak ada rekap pegawai pada tab dan filter aktif."
                      />
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div
          className="monitoring-assignment-pagination"
          aria-label="Pagination monitoring penugasan"
        >
          <span>
            Halaman <strong>{currentPage}</strong> dari <strong>{totalPages}</strong>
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
              onClick={() =>
                setCurrentPage((page) => Math.min(totalPages, page + 1))
              }
            >
              Berikutnya
            </button>
          </div>
        </div>
      </section>

      {selectedEmployeeSummary ? (
        <section
          className="panel monitoring-assignment-detail-card"
          aria-label="Daftar penugasan pegawai terpilih"
        >
          <div className="monitoring-assignment-detail-head">
            <div>
              <span>Daftar Penugasan</span>
              <h3>{selectedEmployeeSummary.employeeName}</h3>
              <p>
                {selectedEmployeeSummary.total} penugasan pada filter aktif.
              </p>
            </div>
            <div className="monitoring-assignment-detail-actions">
              <button
                type="button"
                className="button-secondary"
                onClick={() => {
                  setSelectedEmployeeKey("");
                  setSelectedAssignment(null);
                }}
              >
                Tutup Daftar
              </button>
            </div>
          </div>

          <div
            className="monitoring-summary-pills"
            aria-label="Ringkasan daftar penugasan pegawai"
          >
            <span>Total: <strong>{selectedEmployeeSummary.total}</strong></span>
            <span>Belum Mulai: <strong>{selectedEmployeeSummary.belumDimulai}</strong></span>
            <span>Berjalan: <strong>{selectedEmployeeSummary.berjalan}</strong></span>
            <span>Selesai: <strong>{selectedEmployeeSummary.selesai}</strong></span>
            <span>Terlambat: <strong>{selectedEmployeeSummary.terlambat}</strong></span>
            <span>Kegiatan Kosong: <strong>{selectedEmployeeSummary.kegiatanKosong}</strong></span>
          </div>

          <div className="monitoring-assignment-table-wrap">
            <table className="monitoring-assignment-modern-table monitoring-assignment-wide-table">
              <thead>
                <tr>
                  <th>Judul Penugasan</th>
                  <th>Kegiatan</th>
                  <th>Mulai</th>
                  <th>Deadline</th>
                  <th>Selesai Aktivitas</th>
                  <th>Progress</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {selectedEmployeeSummary.records.map((item) => {
                  const progress = clampMonitoringProgress(item.progress);
                  const statusView = getMonitoringAssignmentStatusView(item, todayTimestamp);
                  const progressTone = getMonitoringAssignmentProgressTone(item, todayTimestamp);
                  const progressStyle = {
                    "--assignment-progress-width": formatMonitoringPercent(progress),
                  } as CSSProperties;
                  const deadlineMeta = getDeadlineMeta(item, todayTimestamp);
                  const isEmptyActivity = isEmptyActivityMonitoringAssignment(item);
                  const finishedTimestamp = getMonitoringAssignmentFinishedTimestamp(item);

                  return (
                    <tr key={item.id}>
                      <td className="monitoring-assignment-task-cell">
                        <strong>{item.title || "Penugasan tanpa judul"}</strong>
                        <span>{item.indicatorName || "Indikator belum tersedia"}</span>
                      </td>
                      <td>
                        <strong>{isEmptyActivity ? "-" : item.activityName || "-"}</strong>
                        {isEmptyActivity ? <em className="monitoring-assignment-empty-activity-chip">Kegiatan Kosong</em> : null}
                      </td>
                      <td>
                        <strong>{formatDisplayDate(item.startDate)}</strong>
                      </td>
                      <td>
                        <strong>{formatDisplayDate(item.endDate)}</strong>
                        <span className={`monitoring-assignment-deadline-chip ${deadlineMeta.tone}`}>{deadlineMeta.label}</span>
                      </td>
                      <td>
                        <strong>{getAssignmentFinishedLabel(item)}</strong>
                        {finishedTimestamp ? <span className="monitoring-assignment-muted">Dasar status selesai</span> : null}
                      </td>
                      <td>
                        <div
                          className={`monitoring-assignment-progress ${progressTone}`}
                          style={progressStyle}
                        >
                          <div>
                            <strong>{formatMonitoringPercent(progress)}</strong>
                          </div>
                          <span>
                            <i />
                          </span>
                        </div>
                      </td>
                      <td>
                        <MonitoringStatusBadge className="monitoring-assignment-status-badge" tone={statusView.tone}>
                          {statusView.label}
                        </MonitoringStatusBadge>
                      </td>
                      <td>
                        <div className="monitoring-assignment-actions">
                          <MonitoringIconButton
                            icon="👁"
                            label={`Lihat detail ${item.title}`}
                            title="Lihat detail"
                            onClick={() => handleViewDetail(item)}
                          />
                          <MonitoringIconButton
                            icon="◷"
                            label={`Lihat aktivitas ${item.title}`}
                            title="Lihat aktivitas"
                            onClick={() => handleMonitoringAction(item)}
                          />
                          {canEditAssignment ? (
                            <MonitoringIconButton
                              icon="✎"
                              label={`Edit ${item.title}`}
                              title="Edit"
                              onClick={() => handleEditAction(item)}
                            />
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {selectedAssignment ? (
        <section
          className="panel monitoring-assignment-detail-card"
          aria-label="Detail penugasan terpilih"
        >
          <div className="monitoring-assignment-detail-head">
            <div>
              <span>Detail Penugasan</span>
              <h3>{selectedAssignment.title}</h3>
            </div>
            <div className="monitoring-assignment-detail-actions">
              <button
                type="button"
                className="button-secondary"
                onClick={() => handleMonitoringAction(selectedAssignment)}
              >
                Lihat Aktivitas
              </button>
              <button
                type="button"
                className="button-secondary"
                onClick={() => setSelectedAssignment(null)}
              >
                Tutup
              </button>
            </div>
          </div>
          <div className="monitoring-assignment-detail-grid">
            <span>Pegawai</span>
            <strong>{selectedAssignment.employeeName || "-"}</strong>
            <span>Tim Kerja</span>
            <strong>{selectedAssignment.teamName || "-"}</strong>
            <span>Indikator</span>
            <strong>{selectedAssignment.indicatorName || "-"}</strong>
            <span>Kegiatan</span>
            <strong>
              {isEmptyActivityMonitoringAssignment(selectedAssignment) ? "Kegiatan Kosong" : selectedAssignment.activityName || "-"}
            </strong>
            <span>Target Mulai</span>
            <strong>{formatDisplayDate(selectedAssignment.startDate)}</strong>
            <span>Deadline</span>
            <strong>{formatDisplayDate(selectedAssignment.endDate)}</strong>
            <span>Selesai Aktivitas</span>
            <strong>{getAssignmentFinishedLabel(selectedAssignment)}</strong>
            <span>Status</span>
            <strong>{getMonitoringAssignmentStatusView(selectedAssignment, todayTimestamp).label}</strong>
            <span>Progress</span>
            <strong>{formatMonitoringPercent(selectedAssignment.progress)}</strong>
            <span>Target Output</span>
            <strong>{selectedAssignment.outputTarget || "-"}</strong>
            <span>Catatan</span>
            <strong>{selectedAssignment.note || "Tanpa catatan"}</strong>
          </div>
        </section>
      ) : null}
    </div>
  );
};
