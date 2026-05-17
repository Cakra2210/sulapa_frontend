import { api } from "@/shared/api/client";
import { ApiResponse } from "@/shared/types";

export type HomeDashboardSummary = {
  totalEmployees: number;
  activeEmployees: number;
  maleEmployees: number;
  femaleEmployees: number;
  unspecifiedGenderEmployees: number;
  inactiveEmployees: number;
  incompleteEmployees: number;
  inactiveAccounts: number;
  defaultPasswordAccounts: number;
  employeesWithoutRole: number;
  employeesWithoutUnit: number;
  employeesWithoutPosition: number;
  averageAge: number;
  averageAgeYears: number;
  averageAgeDays: number;
  youngestAgeYears: number;
  oldestAgeYears: number;
  validBirthdateCount: number;
  averageTenureYears: number;
  averageTenureMonths: number;
  shortestTenureYears: number;
  shortestTenureMonths: number;
  longestTenureYears: number;
  longestTenureMonths: number;
  validJoinDateCount: number;
  positionFormationNeed: number;
  positionFulfillmentPercentage: number;
  positionFulfillmentGap: number;
  activeAssignments: number;
  overdueAssignments: number;
  dueSoonAssignments: number;
  logbookToday: number;
  running: number;
  paused: number;
  finishedToday: number;
  feedbackUnread: number;
  activeTeams: number;
  targetCompletionPercentage: number;
  totalIki: number;
  activeIki: number;
};

export type HomeDashboardPriority = {
  type: "primary" | "warning" | "danger" | "success" | string;
  title: string;
  description: string;
  path: string;
};

export type HomeDashboardAssignment = {
  id: number;
  employeeId: number;
  employeeName: string;
  title: string;
  status: string;
  priority: string;
  progress: number;
  startDate?: string | null;
  dueDate?: string | null;
  completedAt?: string | null;
  outputTarget?: string | null;
  isOverdue: boolean;
  isDueSoon: boolean;
  deadlineDays?: number | null;
  deadlineLabel?: string | null;
  deadlineTone?: "danger" | "warning" | "success" | "neutral" | string | null;
  deadlineStatus?: "overdue" | "today" | "soon" | "safe" | "done" | "no_deadline" | string | null;
  hasOpenActivity?: boolean;
  openActivityStatus?: string | null;
};

export type HomeDashboardLogbook = {
  id: number;
  employeeId: number;
  employeeName: string;
  employeePhotoPath?: string | null;
  employeePhotoUrl?: string | null;
  activity: string;
  assignment: string;
  status: string;
  date: string;
  startTime?: string | null;
  endTime?: string | null;
  output?: string | null;
  assignmentStartDate?: string | null;
  assignmentDueDate?: string | null;
  isLateWorked?: boolean;
  lateDays?: number;
  lateLabel?: string | null;
};

export type HomeDashboardTeam = {
  id: number;
  teamName: string;
  leaderName: string;
  memberCount: number;
  activeAssignments: number;
  overdueAssignments: number;
};

export type HomeDashboardWeeklyActivity = {
  date: string;
  totalActivities: number;
  totalMinutes: number;
  finishedCount: number;
};

export type HomeDashboardActivitySummaryMode = "daily" | "weekly" | "monthly" | "yearly";

export type HomeDashboardActivitySummaryItem = {
  key: string;
  label: string;
  date?: string | null;
  totalActivities: number;
  totalMinutes: number;
  finishedCount: number;
  averageRealization: number;
  targetMinutes: number;
  targetWorkdays: number;
  isWorkday: boolean;
  isHoliday?: boolean;
  outsideWorkdayActivity: boolean;
};

export type HomeDashboardActivitySummary = {
  mode: HomeDashboardActivitySummaryMode;
  title: string;
  subtitle: string;
  comparisonLabel: string;
  startDate: string;
  endDate: string;
  previousStartDate: string;
  previousEndDate: string;
  current: {
    totalActivities: number;
    totalMinutes: number;
    finishedCount: number;
    averageRealization: number;
  };
  previous: {
    totalActivities: number;
    totalMinutes: number;
    finishedCount: number;
    averageRealization: number;
  };
  targetMinutes: number;
  targetWorkdays: number;
  previousTargetMinutes: number;
  previousTargetWorkdays: number;
  targetDailyMinutes: number;
  changePercentage: number;
  trend: "up" | "down" | "flat" | string;
  series: HomeDashboardActivitySummaryItem[];
};

export type HomeDashboardScopedEmployee = {
  id: number;
  name: string;
  nip?: string | null;
  profilePhotoPath?: string | null;
  profilePhotoUrl?: string | null;
  positionName?: string | null;
  departmentName?: string | null;
};

export type HomeDashboardEmployeeActivityDuration = {
  date: string;
  employeeId: number;
  employeeName: string;
  employeePhotoPath?: string | null;
  employeePhotoUrl?: string | null;
  totalActivities: number;
  totalMinutes: number;
  finishedCount: number;
  runningCount: number;
  pausedCount: number;
  lateActivities: number;
};

export type HomeDashboardWorkdayCalendarItem = {
  date: string;
  targetMinutes: number;
  targetWorkdays: number;
  isWorkday: boolean;
  isHoliday: boolean;
  holidayNames: string[];
  holidayTypes: string[];
};

export type HomeDashboardFeedback = {
  unread: number;
  latest: Array<{
    id: number;
    employeeId: number;
    employeeName: string;
    type: string;
    text: string;
    date: string;
    readStatus: string;
  }>;
};

export type HomeDashboardEmployeeManagement = {
  summary: {
    totalEmployees: number;
    activeEmployees: number;
    maleEmployees: number;
    femaleEmployees: number;
    unspecifiedGenderEmployees: number;
    inactiveEmployees: number;
    incompleteEmployees: number;
    inactiveAccounts: number;
    defaultPasswordAccounts: number;
    employeesWithoutRole: number;
    employeesWithoutUnit: number;
    employeesWithoutPosition: number;
    averageAge: number;
    averageAgeYears: number;
    averageAgeDays: number;
    youngestAgeYears: number;
    oldestAgeYears: number;
    validBirthdateCount: number;
    averageTenureYears: number;
    averageTenureMonths: number;
    shortestTenureYears: number;
    shortestTenureMonths: number;
    longestTenureYears: number;
    longestTenureMonths: number;
    validJoinDateCount: number;
    positionFormationNeed: number;
    positionFulfillmentPercentage: number;
    positionFulfillmentGap: number;
  };
  positionFulfillment: {
    formationNeed: number;
    fulfillmentPercentage: number;
    fulfillmentGap: number;
    positionTypeCount: number;
  };
  demographics: {
    averageAge: number;
    averageAgeYears: number;
    averageAgeDays: number;
    youngestAgeYears: number;
    oldestAgeYears: number;
    validBirthdateCount: number;
  };
  tenure: {
    averageTenureYears: number;
    averageTenureMonths: number;
    shortestTenureYears: number;
    shortestTenureMonths: number;
    longestTenureYears: number;
    longestTenureMonths: number;
    validJoinDateCount: number;
  };
  validation: Array<{
    key: string;
    title: string;
    tone: string;
    total: number;
  }>;
};


export type HomeDashboardPositionFulfillmentTone = "success" | "primary" | "warning" | "danger" | "muted" | string;

export type HomeDashboardPositionFulfillmentItem = {
  positionId: number;
  positionName: string;
  activeEmployees: number;
  requiredEmployees: number;
  fulfillmentPercentage: number;
  gap: number;
  status: "belum_diatur" | "kurang" | "sesuai" | "lebih" | string;
  statusLabel: string;
  tone: HomeDashboardPositionFulfillmentTone;
};

export type HomeDashboardPositionFulfillmentResponse = {
  summary: {
    totalPositions: number;
    totalActiveEmployees: number;
    totalRequiredEmployees: number;
    fulfillmentPercentage: number;
    shortagePositions: number;
    unconfiguredPositions: number;
  };
  items: HomeDashboardPositionFulfillmentItem[];
};

export type HomeDashboardAgeGenderPyramidTone = "success" | "primary" | "warning" | "danger" | "muted" | string;

export type HomeDashboardAgeGenderPyramidItem = {
  key: string;
  label: string;
  rangeLabel: string;
  maleEmployees: number;
  femaleEmployees: number;
  unspecifiedGenderEmployees: number;
  totalEmployees: number;
  percentage: number;
  tone: HomeDashboardAgeGenderPyramidTone;
};

export type HomeDashboardAgeGenderPyramidResponse = {
  summary: {
    totalActiveEmployees: number;
    validBirthdateCount: number;
    maleEmployees: number;
    femaleEmployees: number;
    unspecifiedGenderEmployees: number;
    averageAgeYears: number;
    youngestAgeYears: number;
    oldestAgeYears: number;
    maxGroupGenderCount: number;
  };
  items: HomeDashboardAgeGenderPyramidItem[];
};

export type HomeDashboardAgeDemographicsTone = "success" | "primary" | "warning" | "danger" | "muted" | string;

export type HomeDashboardAgeDemographicsItem = {
  key: string;
  label: string;
  rangeLabel: string;
  totalEmployees: number;
  percentage: number;
  tone: HomeDashboardAgeDemographicsTone;
};

export type HomeDashboardAgeDemographicsResponse = {
  summary: {
    totalActiveEmployees: number;
    validBirthdateCount: number;
    averageAgeYears: number;
    youngestAgeYears: number;
    oldestAgeYears: number;
  };
  items: HomeDashboardAgeDemographicsItem[];
};

export type HomeDashboardTenureDistributionTone = "success" | "primary" | "warning" | "danger" | "muted" | string;

export type HomeDashboardTenureDistributionItem = {
  key: string;
  label: string;
  rangeLabel: string;
  totalEmployees: number;
  percentage: number;
  tone: HomeDashboardTenureDistributionTone;
};

export type HomeDashboardTenureDistributionResponse = {
  summary: {
    totalActiveEmployees: number;
    validJoinDateCount: number;
    averageTenureYears: number;
    averageTenureMonths: number;
    shortestTenureLabel: string;
    longestTenureLabel: string;
  };
  items: HomeDashboardTenureDistributionItem[];
};

export type HomeDashboardResponse = {
  date: string;
  serverNow: string;
  serverTime?: string;
  updatedAt?: string;
  scope: {
    role: string;
    employeeId: number;
    employeeName: string;
    totalScopedEmployees: number;
    totalEmployeeOverview: number;
  };
  scopedEmployees: HomeDashboardScopedEmployee[];
  period: {
    id: number | null;
    year: number;
    name: string;
    type: string;
    startDate: string;
    endDate: string;
    status: string;
  };
  summary: HomeDashboardSummary;
  currentActivity: {
    id: number | null;
    activity: string;
    assignment: string;
    status: string;
    durationSeconds: number;
    pausedSeconds: number;
    activityDate?: string | null;
    startedAt?: string | null;
    updatedAt?: string | null;
  };
  priorityItems: HomeDashboardPriority[];
  latestAssignments: HomeDashboardAssignment[];
  recentLogbooks: HomeDashboardLogbook[];
  latestAssignmentLogbooks: HomeDashboardLogbook[];
  weeklyActivity: HomeDashboardWeeklyActivity[];
  activitySummary: HomeDashboardActivitySummary;
  employeeActivityDurations: HomeDashboardEmployeeActivityDuration[];
  workdayCalendar: HomeDashboardWorkdayCalendarItem[];
  employeeManagement: HomeDashboardEmployeeManagement;
  feedback: HomeDashboardFeedback;
  teams: HomeDashboardTeam[];
};

const toNumber = (value: unknown, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const toText = (value: unknown, fallback = "") => {
  if (value === null || value === undefined) return fallback;
  return String(value);
};

const toArray = <T>(value: T[] | undefined | null): T[] => (Array.isArray(value) ? value : []);

const resolveProfilePhotoUrl = (value?: string | null) => {
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;

  const apiBaseUrl = String(import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api");
  const apiOrigin = apiBaseUrl.replace(/\/api\/?$/, "");
  return `${apiOrigin}${value.startsWith("/") ? value : `/${value}`}`;
};

export const emptyHomeDashboard: HomeDashboardResponse = {
  date: new Date().toISOString().slice(0, 10),
  serverNow: new Date().toISOString(),
  serverTime: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  scope: {
    role: "pegawai",
    employeeId: 0,
    employeeName: "",
    totalScopedEmployees: 0,
    totalEmployeeOverview: 0
  },
  scopedEmployees: [],
  period: {
    id: null,
    year: new Date().getFullYear(),
    name: "Periode aktif",
    type: "tahunan",
    startDate: `${new Date().getFullYear()}-01-01`,
    endDate: `${new Date().getFullYear()}-12-31`,
    status: "aktif"
  },
  summary: {
    totalEmployees: 0,
    activeEmployees: 0,
    maleEmployees: 0,
    femaleEmployees: 0,
    unspecifiedGenderEmployees: 0,
    inactiveEmployees: 0,
    incompleteEmployees: 0,
    inactiveAccounts: 0,
    defaultPasswordAccounts: 0,
    employeesWithoutRole: 0,
    employeesWithoutUnit: 0,
    employeesWithoutPosition: 0,
    averageAge: 0,
    averageAgeYears: 0,
    averageAgeDays: 0,
    youngestAgeYears: 0,
    oldestAgeYears: 0,
    validBirthdateCount: 0,
    averageTenureYears: 0,
    averageTenureMonths: 0,
    shortestTenureYears: 0,
    shortestTenureMonths: 0,
    longestTenureYears: 0,
    longestTenureMonths: 0,
    validJoinDateCount: 0,
    positionFormationNeed: 0,
    positionFulfillmentPercentage: 0,
    positionFulfillmentGap: 0,
    activeAssignments: 0,
    overdueAssignments: 0,
    dueSoonAssignments: 0,
    logbookToday: 0,
    running: 0,
    paused: 0,
    finishedToday: 0,
    feedbackUnread: 0,
    activeTeams: 0,
    targetCompletionPercentage: 0,
    totalIki: 0,
    activeIki: 0
  },
  currentActivity: {
    id: null,
    activity: "",
    assignment: "",
    status: "belum_mulai",
    durationSeconds: 0,
    pausedSeconds: 0,
    activityDate: null,
    startedAt: null,
    updatedAt: null
  },
  priorityItems: [],
  latestAssignments: [],
  recentLogbooks: [],
  latestAssignmentLogbooks: [],
  weeklyActivity: [],
  activitySummary: {
    mode: "weekly",
    title: "Ringkasan Mingguan",
    subtitle: "",
    comparisonLabel: "Dibandingkan minggu lalu; durasi Sabtu/Minggu/libur ikut dihitung jika ada aktivitas",
    startDate: "",
    endDate: "",
    previousStartDate: "",
    previousEndDate: "",
    current: {
      totalActivities: 0,
      totalMinutes: 0,
      finishedCount: 0,
      averageRealization: 0
    },
    previous: {
      totalActivities: 0,
      totalMinutes: 0,
      finishedCount: 0,
      averageRealization: 0
    },
    targetMinutes: 0,
    targetWorkdays: 0,
    previousTargetMinutes: 0,
    previousTargetWorkdays: 0,
    targetDailyMinutes: 450,
    changePercentage: 0,
    trend: "flat",
    series: []
  },
  employeeActivityDurations: [],
  workdayCalendar: [],
  employeeManagement: {
    summary: {
      totalEmployees: 0,
      activeEmployees: 0,
      maleEmployees: 0,
      femaleEmployees: 0,
      unspecifiedGenderEmployees: 0,
      inactiveEmployees: 0,
      incompleteEmployees: 0,
      inactiveAccounts: 0,
      defaultPasswordAccounts: 0,
      employeesWithoutRole: 0,
      employeesWithoutUnit: 0,
      employeesWithoutPosition: 0,
      averageAge: 0,
      averageAgeYears: 0,
      averageAgeDays: 0,
      youngestAgeYears: 0,
      oldestAgeYears: 0,
      validBirthdateCount: 0,
      averageTenureYears: 0,
      averageTenureMonths: 0,
      shortestTenureYears: 0,
      shortestTenureMonths: 0,
      longestTenureYears: 0,
      longestTenureMonths: 0,
      validJoinDateCount: 0,
      positionFormationNeed: 0,
      positionFulfillmentPercentage: 0,
      positionFulfillmentGap: 0
    },
    positionFulfillment: {
      formationNeed: 0,
      fulfillmentPercentage: 0,
      fulfillmentGap: 0,
      positionTypeCount: 0
    },
    demographics: {
      averageAge: 0,
      averageAgeYears: 0,
      averageAgeDays: 0,
      youngestAgeYears: 0,
      oldestAgeYears: 0,
      validBirthdateCount: 0
    },
    tenure: {
      averageTenureYears: 0,
      averageTenureMonths: 0,
      shortestTenureYears: 0,
      shortestTenureMonths: 0,
      longestTenureYears: 0,
      longestTenureMonths: 0,
      validJoinDateCount: 0
    },
    validation: []
  },
  feedback: {
    unread: 0,
    latest: []
  },
  teams: []
};

const normalizeHomeDashboard = (value: Partial<HomeDashboardResponse> | null | undefined): HomeDashboardResponse => ({
  ...emptyHomeDashboard,
  ...value,
  serverTime: value?.serverTime || value?.serverNow || emptyHomeDashboard.serverTime,
  updatedAt: value?.updatedAt || value?.serverNow || emptyHomeDashboard.updatedAt,
  scope: {
    ...emptyHomeDashboard.scope,
    ...(value?.scope || {}),
    totalScopedEmployees: toNumber(value?.scope?.totalScopedEmployees),
    totalEmployeeOverview: toNumber(value?.scope?.totalEmployeeOverview),
    employeeId: toNumber(value?.scope?.employeeId)
  },
  scopedEmployees: toArray(value?.scopedEmployees).map((employee) => ({
    id: toNumber(employee.id),
    name: toText(employee.name, "Pegawai"),
    nip: employee.nip || null,
    profilePhotoPath: employee.profilePhotoPath || null,
    profilePhotoUrl: resolveProfilePhotoUrl(employee.profilePhotoUrl || employee.profilePhotoPath || null),
    positionName: employee.positionName || null,
    departmentName: employee.departmentName || null
  })),
  period: {
    ...emptyHomeDashboard.period,
    ...(value?.period || {}),
    year: toNumber(value?.period?.year, new Date().getFullYear())
  },
  summary: {
    ...emptyHomeDashboard.summary,
    ...(value?.summary || {}),
    totalEmployees: toNumber(value?.summary?.totalEmployees),
    activeEmployees: toNumber(value?.summary?.activeEmployees),
    maleEmployees: toNumber(value?.summary?.maleEmployees),
    femaleEmployees: toNumber(value?.summary?.femaleEmployees),
    unspecifiedGenderEmployees: toNumber(value?.summary?.unspecifiedGenderEmployees),
    inactiveEmployees: toNumber(value?.summary?.inactiveEmployees),
    incompleteEmployees: toNumber(value?.summary?.incompleteEmployees),
    inactiveAccounts: toNumber(value?.summary?.inactiveAccounts),
    defaultPasswordAccounts: toNumber(value?.summary?.defaultPasswordAccounts),
    employeesWithoutRole: toNumber(value?.summary?.employeesWithoutRole),
    employeesWithoutUnit: toNumber(value?.summary?.employeesWithoutUnit),
    employeesWithoutPosition: toNumber(value?.summary?.employeesWithoutPosition),
    averageAge: toNumber(value?.summary?.averageAge),
    averageAgeYears: toNumber(value?.summary?.averageAgeYears || value?.summary?.averageAge),
    averageAgeDays: toNumber(value?.summary?.averageAgeDays),
    youngestAgeYears: toNumber(value?.summary?.youngestAgeYears),
    oldestAgeYears: toNumber(value?.summary?.oldestAgeYears),
    validBirthdateCount: toNumber(value?.summary?.validBirthdateCount),
    averageTenureYears: toNumber(value?.summary?.averageTenureYears),
    averageTenureMonths: toNumber(value?.summary?.averageTenureMonths),
    shortestTenureYears: toNumber(value?.summary?.shortestTenureYears),
    shortestTenureMonths: toNumber(value?.summary?.shortestTenureMonths),
    longestTenureYears: toNumber(value?.summary?.longestTenureYears),
    longestTenureMonths: toNumber(value?.summary?.longestTenureMonths),
    validJoinDateCount: toNumber(value?.summary?.validJoinDateCount),
    positionFormationNeed: toNumber(value?.summary?.positionFormationNeed),
    positionFulfillmentPercentage: toNumber(value?.summary?.positionFulfillmentPercentage),
    positionFulfillmentGap: toNumber(value?.summary?.positionFulfillmentGap),
    activeAssignments: toNumber(value?.summary?.activeAssignments),
    overdueAssignments: toNumber(value?.summary?.overdueAssignments),
    dueSoonAssignments: toNumber(value?.summary?.dueSoonAssignments),
    logbookToday: toNumber(value?.summary?.logbookToday),
    running: toNumber(value?.summary?.running),
    paused: toNumber(value?.summary?.paused),
    finishedToday: toNumber(value?.summary?.finishedToday),
    feedbackUnread: toNumber(value?.summary?.feedbackUnread),
    activeTeams: toNumber(value?.summary?.activeTeams),
    targetCompletionPercentage: toNumber(value?.summary?.targetCompletionPercentage),
    totalIki: toNumber(value?.summary?.totalIki),
    activeIki: toNumber(value?.summary?.activeIki)
  },
  currentActivity: {
    ...emptyHomeDashboard.currentActivity,
    ...(value?.currentActivity || {}),
    durationSeconds: toNumber(value?.currentActivity?.durationSeconds),
    pausedSeconds: toNumber(value?.currentActivity?.pausedSeconds),
    activityDate: value?.currentActivity?.activityDate || null
  },
  priorityItems: toArray(value?.priorityItems).map((item) => ({
    type: toText(item.type, "warning"),
    title: toText(item.title),
    description: toText(item.description),
    path: toText(item.path, "/dashboard")
  })),
  latestAssignments: toArray(value?.latestAssignments).map((item) => ({
    id: toNumber(item.id),
    employeeId: toNumber(item.employeeId),
    employeeName: toText(item.employeeName),
    title: toText(item.title),
    status: toText(item.status, "draft"),
    priority: toText(item.priority, "sedang"),
    progress: toNumber(item.progress),
    startDate: item.startDate || null,
    dueDate: item.dueDate || null,
    completedAt: item.completedAt || null,
    outputTarget: item.outputTarget || null,
    isOverdue: Boolean(item.isOverdue),
    isDueSoon: Boolean(item.isDueSoon),
    deadlineDays: item.deadlineDays === null || item.deadlineDays === undefined ? null : toNumber(item.deadlineDays),
    deadlineLabel: item.deadlineLabel || null,
    deadlineTone: item.deadlineTone || null,
    deadlineStatus: item.deadlineStatus || null,
    hasOpenActivity: Boolean(item.hasOpenActivity),
    openActivityStatus: item.openActivityStatus || null
  })),
  recentLogbooks: toArray(value?.recentLogbooks).map((item) => ({
    id: toNumber(item.id),
    employeeId: toNumber(item.employeeId),
    employeeName: toText(item.employeeName),
    employeePhotoPath: item.employeePhotoPath || null,
    employeePhotoUrl: resolveProfilePhotoUrl(item.employeePhotoUrl || item.employeePhotoPath || null),
    activity: toText(item.activity),
    assignment: toText(item.assignment),
    status: toText(item.status, "belum_mulai"),
    date: toText(item.date),
    startTime: item.startTime || null,
    endTime: item.endTime || null,
    output: item.output || null,
    assignmentStartDate: item.assignmentStartDate || null,
    assignmentDueDate: item.assignmentDueDate || null,
    isLateWorked: Boolean(item.isLateWorked),
    lateDays: toNumber(item.lateDays),
    lateLabel: item.lateLabel || null
  })),
  latestAssignmentLogbooks: toArray(value?.latestAssignmentLogbooks).map((item) => ({
    id: toNumber(item.id),
    employeeId: toNumber(item.employeeId),
    employeeName: toText(item.employeeName),
    employeePhotoPath: item.employeePhotoPath || null,
    employeePhotoUrl: resolveProfilePhotoUrl(item.employeePhotoUrl || item.employeePhotoPath || null),
    activity: toText(item.activity),
    assignment: toText(item.assignment),
    status: toText(item.status, "belum_mulai"),
    date: toText(item.date),
    startTime: item.startTime || null,
    endTime: item.endTime || null,
    output: item.output || null,
    assignmentStartDate: item.assignmentStartDate || null,
    assignmentDueDate: item.assignmentDueDate || null,
    isLateWorked: Boolean(item.isLateWorked),
    lateDays: toNumber(item.lateDays),
    lateLabel: item.lateLabel || null
  })),
  weeklyActivity: toArray(value?.weeklyActivity).map((item) => ({
    date: toText(item.date),
    totalActivities: toNumber(item.totalActivities),
    totalMinutes: toNumber(item.totalMinutes),
    finishedCount: toNumber(item.finishedCount)
  })),
  activitySummary: {
    ...emptyHomeDashboard.activitySummary,
    ...(value?.activitySummary || {}),
    mode: (value?.activitySummary?.mode || emptyHomeDashboard.activitySummary.mode) as HomeDashboardActivitySummaryMode,
    title: toText(value?.activitySummary?.title, emptyHomeDashboard.activitySummary.title),
    subtitle: toText(value?.activitySummary?.subtitle),
    comparisonLabel: toText(value?.activitySummary?.comparisonLabel, emptyHomeDashboard.activitySummary.comparisonLabel),
    startDate: toText(value?.activitySummary?.startDate),
    endDate: toText(value?.activitySummary?.endDate),
    previousStartDate: toText(value?.activitySummary?.previousStartDate),
    previousEndDate: toText(value?.activitySummary?.previousEndDate),
    current: {
      totalActivities: toNumber(value?.activitySummary?.current?.totalActivities),
      totalMinutes: toNumber(value?.activitySummary?.current?.totalMinutes),
      finishedCount: toNumber(value?.activitySummary?.current?.finishedCount),
      averageRealization: toNumber(value?.activitySummary?.current?.averageRealization)
    },
    previous: {
      totalActivities: toNumber(value?.activitySummary?.previous?.totalActivities),
      totalMinutes: toNumber(value?.activitySummary?.previous?.totalMinutes),
      finishedCount: toNumber(value?.activitySummary?.previous?.finishedCount),
      averageRealization: toNumber(value?.activitySummary?.previous?.averageRealization)
    },
    targetMinutes: toNumber(value?.activitySummary?.targetMinutes),
    targetWorkdays: toNumber(value?.activitySummary?.targetWorkdays),
    previousTargetMinutes: toNumber(value?.activitySummary?.previousTargetMinutes),
    previousTargetWorkdays: toNumber(value?.activitySummary?.previousTargetWorkdays),
    targetDailyMinutes: toNumber(value?.activitySummary?.targetDailyMinutes, 450),
    changePercentage: toNumber(value?.activitySummary?.changePercentage),
    trend: toText(value?.activitySummary?.trend, "flat"),
    series: toArray(value?.activitySummary?.series).map((item) => ({
      key: toText(item.key),
      label: toText(item.label),
      date: item.date || null,
      totalActivities: toNumber(item.totalActivities),
      totalMinutes: toNumber(item.totalMinutes),
      finishedCount: toNumber(item.finishedCount),
      averageRealization: toNumber(item.averageRealization),
      targetMinutes: toNumber(item.targetMinutes),
      targetWorkdays: toNumber(item.targetWorkdays),
      isWorkday: Boolean(item.isWorkday),
      isHoliday: Boolean(item.isHoliday),
      outsideWorkdayActivity: Boolean(item.outsideWorkdayActivity)
    }))
  },
  employeeActivityDurations: toArray(value?.employeeActivityDurations).map((item) => ({
    date: toText(item.date),
    employeeId: toNumber(item.employeeId),
    employeeName: toText(item.employeeName, "Pegawai"),
    employeePhotoPath: item.employeePhotoPath || null,
    employeePhotoUrl: resolveProfilePhotoUrl(item.employeePhotoUrl || item.employeePhotoPath || null),
    totalActivities: toNumber(item.totalActivities),
    totalMinutes: toNumber(item.totalMinutes),
    finishedCount: toNumber(item.finishedCount),
    runningCount: toNumber(item.runningCount),
    pausedCount: toNumber(item.pausedCount),
    lateActivities: toNumber(item.lateActivities)
  })),
  workdayCalendar: toArray(value?.workdayCalendar).map((item) => ({
    date: toText(item.date),
    targetMinutes: toNumber(item.targetMinutes),
    targetWorkdays: toNumber(item.targetWorkdays),
    isWorkday: Boolean(item.isWorkday),
    isHoliday: Boolean(item.isHoliday),
    holidayNames: toArray(item.holidayNames).map((name) => toText(name)),
    holidayTypes: toArray(item.holidayTypes).map((type) => toText(type))
  })),
  employeeManagement: {
    summary: {
      ...emptyHomeDashboard.employeeManagement.summary,
      ...(value?.employeeManagement?.summary || {}),
      totalEmployees: toNumber(value?.employeeManagement?.summary?.totalEmployees || value?.summary?.totalEmployees),
      activeEmployees: toNumber(value?.employeeManagement?.summary?.activeEmployees || value?.summary?.activeEmployees),
      maleEmployees: toNumber(value?.employeeManagement?.summary?.maleEmployees || value?.summary?.maleEmployees),
      femaleEmployees: toNumber(value?.employeeManagement?.summary?.femaleEmployees || value?.summary?.femaleEmployees),
      unspecifiedGenderEmployees: toNumber(value?.employeeManagement?.summary?.unspecifiedGenderEmployees || value?.summary?.unspecifiedGenderEmployees),
      inactiveEmployees: toNumber(value?.employeeManagement?.summary?.inactiveEmployees || value?.summary?.inactiveEmployees),
      incompleteEmployees: toNumber(value?.employeeManagement?.summary?.incompleteEmployees || value?.summary?.incompleteEmployees),
      inactiveAccounts: toNumber(value?.employeeManagement?.summary?.inactiveAccounts || value?.summary?.inactiveAccounts),
      defaultPasswordAccounts: toNumber(value?.employeeManagement?.summary?.defaultPasswordAccounts || value?.summary?.defaultPasswordAccounts),
      employeesWithoutRole: toNumber(value?.employeeManagement?.summary?.employeesWithoutRole || value?.summary?.employeesWithoutRole),
      employeesWithoutUnit: toNumber(value?.employeeManagement?.summary?.employeesWithoutUnit || value?.summary?.employeesWithoutUnit),
      employeesWithoutPosition: toNumber(value?.employeeManagement?.summary?.employeesWithoutPosition || value?.summary?.employeesWithoutPosition),
      averageAge: toNumber(value?.employeeManagement?.summary?.averageAge || value?.summary?.averageAge),
      averageAgeYears: toNumber(value?.employeeManagement?.summary?.averageAgeYears || value?.summary?.averageAgeYears || value?.employeeManagement?.summary?.averageAge || value?.summary?.averageAge),
      averageAgeDays: toNumber(value?.employeeManagement?.summary?.averageAgeDays || value?.summary?.averageAgeDays),
      youngestAgeYears: toNumber(value?.employeeManagement?.summary?.youngestAgeYears || value?.summary?.youngestAgeYears),
      oldestAgeYears: toNumber(value?.employeeManagement?.summary?.oldestAgeYears || value?.summary?.oldestAgeYears),
      validBirthdateCount: toNumber(value?.employeeManagement?.summary?.validBirthdateCount || value?.summary?.validBirthdateCount),
      averageTenureYears: toNumber(value?.employeeManagement?.summary?.averageTenureYears || value?.summary?.averageTenureYears),
      averageTenureMonths: toNumber(value?.employeeManagement?.summary?.averageTenureMonths || value?.summary?.averageTenureMonths),
      shortestTenureYears: toNumber(value?.employeeManagement?.summary?.shortestTenureYears || value?.summary?.shortestTenureYears),
      shortestTenureMonths: toNumber(value?.employeeManagement?.summary?.shortestTenureMonths || value?.summary?.shortestTenureMonths),
      longestTenureYears: toNumber(value?.employeeManagement?.summary?.longestTenureYears || value?.summary?.longestTenureYears),
      longestTenureMonths: toNumber(value?.employeeManagement?.summary?.longestTenureMonths || value?.summary?.longestTenureMonths),
      validJoinDateCount: toNumber(value?.employeeManagement?.summary?.validJoinDateCount || value?.summary?.validJoinDateCount),
      positionFormationNeed: toNumber(value?.employeeManagement?.summary?.positionFormationNeed || value?.employeeManagement?.positionFulfillment?.formationNeed || value?.summary?.positionFormationNeed),
      positionFulfillmentPercentage: toNumber(value?.employeeManagement?.summary?.positionFulfillmentPercentage || value?.employeeManagement?.positionFulfillment?.fulfillmentPercentage || value?.summary?.positionFulfillmentPercentage),
      positionFulfillmentGap: toNumber(value?.employeeManagement?.summary?.positionFulfillmentGap || value?.employeeManagement?.positionFulfillment?.fulfillmentGap || value?.summary?.positionFulfillmentGap)
    },
    positionFulfillment: {
      formationNeed: toNumber(value?.employeeManagement?.positionFulfillment?.formationNeed || value?.employeeManagement?.summary?.positionFormationNeed || value?.summary?.positionFormationNeed),
      fulfillmentPercentage: toNumber(value?.employeeManagement?.positionFulfillment?.fulfillmentPercentage || value?.employeeManagement?.summary?.positionFulfillmentPercentage || value?.summary?.positionFulfillmentPercentage),
      fulfillmentGap: toNumber(value?.employeeManagement?.positionFulfillment?.fulfillmentGap || value?.employeeManagement?.summary?.positionFulfillmentGap || value?.summary?.positionFulfillmentGap),
      positionTypeCount: toNumber(value?.employeeManagement?.positionFulfillment?.positionTypeCount)
    },
    demographics: {
      averageAge: toNumber(value?.employeeManagement?.demographics?.averageAge || value?.summary?.averageAge),
      averageAgeYears: toNumber(value?.employeeManagement?.demographics?.averageAgeYears || value?.summary?.averageAgeYears || value?.employeeManagement?.demographics?.averageAge || value?.summary?.averageAge),
      averageAgeDays: toNumber(value?.employeeManagement?.demographics?.averageAgeDays || value?.summary?.averageAgeDays),
      youngestAgeYears: toNumber(value?.employeeManagement?.demographics?.youngestAgeYears || value?.summary?.youngestAgeYears),
      oldestAgeYears: toNumber(value?.employeeManagement?.demographics?.oldestAgeYears || value?.summary?.oldestAgeYears),
      validBirthdateCount: toNumber(value?.employeeManagement?.demographics?.validBirthdateCount || value?.summary?.validBirthdateCount)
    },
    tenure: {
      averageTenureYears: toNumber(value?.employeeManagement?.tenure?.averageTenureYears || value?.summary?.averageTenureYears),
      averageTenureMonths: toNumber(value?.employeeManagement?.tenure?.averageTenureMonths || value?.summary?.averageTenureMonths),
      shortestTenureYears: toNumber(value?.employeeManagement?.tenure?.shortestTenureYears || value?.summary?.shortestTenureYears),
      shortestTenureMonths: toNumber(value?.employeeManagement?.tenure?.shortestTenureMonths || value?.summary?.shortestTenureMonths),
      longestTenureYears: toNumber(value?.employeeManagement?.tenure?.longestTenureYears || value?.summary?.longestTenureYears),
      longestTenureMonths: toNumber(value?.employeeManagement?.tenure?.longestTenureMonths || value?.summary?.longestTenureMonths),
      validJoinDateCount: toNumber(value?.employeeManagement?.tenure?.validJoinDateCount || value?.summary?.validJoinDateCount)
    },
    validation: toArray(value?.employeeManagement?.validation).map((item) => ({
      key: toText(item.key),
      title: toText(item.title),
      tone: toText(item.tone, "warning"),
      total: toNumber(item.total)
    }))
  },
  feedback: {
    unread: toNumber(value?.feedback?.unread),
    latest: toArray(value?.feedback?.latest).map((item) => ({
      id: toNumber(item.id),
      employeeId: toNumber(item.employeeId),
      employeeName: toText(item.employeeName),
      type: toText(item.type),
      text: toText(item.text),
      date: toText(item.date),
      readStatus: toText(item.readStatus)
    }))
  },
  teams: toArray(value?.teams).map((item) => ({
    id: toNumber(item.id),
    teamName: toText(item.teamName),
    leaderName: toText(item.leaderName, "-"),
    memberCount: toNumber(item.memberCount),
    activeAssignments: toNumber(item.activeAssignments),
    overdueAssignments: toNumber(item.overdueAssignments)
  }))
});


export const emptyPositionFulfillmentDashboard: HomeDashboardPositionFulfillmentResponse = {
  summary: {
    totalPositions: 0,
    totalActiveEmployees: 0,
    totalRequiredEmployees: 0,
    fulfillmentPercentage: 0,
    shortagePositions: 0,
    unconfiguredPositions: 0
  },
  items: []
};

export const emptyAgeGenderPyramidDashboard: HomeDashboardAgeGenderPyramidResponse = {
  summary: {
    totalActiveEmployees: 0,
    validBirthdateCount: 0,
    maleEmployees: 0,
    femaleEmployees: 0,
    unspecifiedGenderEmployees: 0,
    averageAgeYears: 0,
    youngestAgeYears: 0,
    oldestAgeYears: 0,
    maxGroupGenderCount: 0
  },
  items: []
};

export const emptyAgeDemographicsDashboard: HomeDashboardAgeDemographicsResponse = {
  summary: {
    totalActiveEmployees: 0,
    validBirthdateCount: 0,
    averageAgeYears: 0,
    youngestAgeYears: 0,
    oldestAgeYears: 0
  },
  items: []
};

export const emptyTenureDistributionDashboard: HomeDashboardTenureDistributionResponse = {
  summary: {
    totalActiveEmployees: 0,
    validJoinDateCount: 0,
    averageTenureYears: 0,
    averageTenureMonths: 0,
    shortestTenureLabel: "-",
    longestTenureLabel: "-"
  },
  items: []
};

const normalizePositionFulfillmentDashboard = (
  value: Partial<HomeDashboardPositionFulfillmentResponse> | null | undefined
): HomeDashboardPositionFulfillmentResponse => ({
  summary: {
    ...emptyPositionFulfillmentDashboard.summary,
    ...(value?.summary || {}),
    totalPositions: toNumber(value?.summary?.totalPositions),
    totalActiveEmployees: toNumber(value?.summary?.totalActiveEmployees),
    totalRequiredEmployees: toNumber(value?.summary?.totalRequiredEmployees),
    fulfillmentPercentage: toNumber(value?.summary?.fulfillmentPercentage),
    shortagePositions: toNumber(value?.summary?.shortagePositions),
    unconfiguredPositions: toNumber(value?.summary?.unconfiguredPositions)
  },
  items: toArray(value?.items).map((item) => ({
    positionId: toNumber(item.positionId),
    positionName: toText(item.positionName, "Tanpa jabatan"),
    activeEmployees: toNumber(item.activeEmployees),
    requiredEmployees: toNumber(item.requiredEmployees),
    fulfillmentPercentage: toNumber(item.fulfillmentPercentage),
    gap: toNumber(item.gap),
    status: toText(item.status, "belum_diatur"),
    statusLabel: toText(item.statusLabel, "Kebutuhan belum diatur"),
    tone: toText(item.tone, "muted")
  }))
});

const normalizeAgeGenderPyramidDashboard = (
  value: Partial<HomeDashboardAgeGenderPyramidResponse> | null | undefined
): HomeDashboardAgeGenderPyramidResponse => ({
  summary: {
    ...emptyAgeGenderPyramidDashboard.summary,
    ...(value?.summary || {}),
    totalActiveEmployees: toNumber(value?.summary?.totalActiveEmployees),
    validBirthdateCount: toNumber(value?.summary?.validBirthdateCount),
    maleEmployees: toNumber(value?.summary?.maleEmployees),
    femaleEmployees: toNumber(value?.summary?.femaleEmployees),
    unspecifiedGenderEmployees: toNumber(value?.summary?.unspecifiedGenderEmployees),
    averageAgeYears: toNumber(value?.summary?.averageAgeYears),
    youngestAgeYears: toNumber(value?.summary?.youngestAgeYears),
    oldestAgeYears: toNumber(value?.summary?.oldestAgeYears),
    maxGroupGenderCount: toNumber(value?.summary?.maxGroupGenderCount)
  },
  items: toArray(value?.items).map((item) => ({
    key: toText(item.key),
    label: toText(item.label, "Fase karier"),
    rangeLabel: toText(item.rangeLabel, "-"),
    maleEmployees: toNumber(item.maleEmployees),
    femaleEmployees: toNumber(item.femaleEmployees),
    unspecifiedGenderEmployees: toNumber(item.unspecifiedGenderEmployees),
    totalEmployees: toNumber(item.totalEmployees),
    percentage: toNumber(item.percentage),
    tone: toText(item.tone, "muted")
  }))
});

const normalizeAgeDemographicsDashboard = (
  value: Partial<HomeDashboardAgeDemographicsResponse> | null | undefined
): HomeDashboardAgeDemographicsResponse => ({
  summary: {
    ...emptyAgeDemographicsDashboard.summary,
    ...(value?.summary || {}),
    totalActiveEmployees: toNumber(value?.summary?.totalActiveEmployees),
    validBirthdateCount: toNumber(value?.summary?.validBirthdateCount),
    averageAgeYears: toNumber(value?.summary?.averageAgeYears),
    youngestAgeYears: toNumber(value?.summary?.youngestAgeYears),
    oldestAgeYears: toNumber(value?.summary?.oldestAgeYears)
  },
  items: toArray(value?.items).map((item) => ({
    key: toText(item.key),
    label: toText(item.label, "Fase karier"),
    rangeLabel: toText(item.rangeLabel, "-"),
    totalEmployees: toNumber(item.totalEmployees),
    percentage: toNumber(item.percentage),
    tone: toText(item.tone, "muted")
  }))
});

const normalizeTenureDistributionDashboard = (
  value: Partial<HomeDashboardTenureDistributionResponse> | null | undefined
): HomeDashboardTenureDistributionResponse => ({
  summary: {
    ...emptyTenureDistributionDashboard.summary,
    ...(value?.summary || {}),
    totalActiveEmployees: toNumber(value?.summary?.totalActiveEmployees),
    validJoinDateCount: toNumber(value?.summary?.validJoinDateCount),
    averageTenureYears: toNumber(value?.summary?.averageTenureYears),
    averageTenureMonths: toNumber(value?.summary?.averageTenureMonths),
    shortestTenureLabel: toText(value?.summary?.shortestTenureLabel, "-"),
    longestTenureLabel: toText(value?.summary?.longestTenureLabel, "-")
  },
  items: toArray(value?.items).map((item) => ({
    key: toText(item.key),
    label: toText(item.label, "Fase masa kerja"),
    rangeLabel: toText(item.rangeLabel, "-"),
    totalEmployees: toNumber(item.totalEmployees),
    percentage: toNumber(item.percentage),
    tone: toText(item.tone, "muted")
  }))
});

export const fetchDashboardPositionFulfillment = async () => {
  const response = await api.get<ApiResponse<HomeDashboardPositionFulfillmentResponse>>("/dashboard/position-fulfillment");
  return normalizePositionFulfillmentDashboard(response.data.data);
};

export const fetchDashboardAgeGenderPyramid = async () => {
  const response = await api.get<ApiResponse<HomeDashboardAgeGenderPyramidResponse>>("/dashboard/age-gender-pyramid");
  return normalizeAgeGenderPyramidDashboard(response.data.data);
};

export const fetchDashboardAgeDemographics = async () => {
  const response = await api.get<ApiResponse<HomeDashboardAgeDemographicsResponse>>("/dashboard/age-demographics");
  return normalizeAgeDemographicsDashboard(response.data.data);
};

export const fetchDashboardTenureDistribution = async () => {
  const response = await api.get<ApiResponse<HomeDashboardTenureDistributionResponse>>("/dashboard/tenure-distribution");
  return normalizeTenureDistributionDashboard(response.data.data);
};

export const fetchHomeDashboard = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<HomeDashboardResponse>>("/dashboard/command-center", {
    params
  });

  return normalizeHomeDashboard(response.data.data);
};
