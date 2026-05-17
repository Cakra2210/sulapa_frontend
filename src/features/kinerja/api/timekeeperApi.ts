import { api } from "@/shared/api/client";

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

export type TimekeeperStatus = "belum_mulai" | "berjalan" | "jeda" | "selesai" | "dibatalkan";

export type TimekeeperAssignmentOption = {
  id: number;
  employeeId: number;
  employeeName: string;
  periodeId: number | null;
  periodeName: string;
  teamId: number | null;
  teamName: string;
  indicatorId: number | null;
  indicatorName: string;
  activityId: number | null;
  activityName: string;
  title: string;
  startDate: string | null;
  endDate: string | null;
  outputTarget: string;
  progress: number;
  status: string;
};

export type TimekeeperLookup = {
  id: number;
  name: string;
  startDate?: string | null;
  endDate?: string | null;
  status?: string;
};

export type TimekeeperActivity = {
  id: number;
  employeeId: number;
  employeeName: string;
  periodeId: number | null;
  periodeName: string;
  assignmentId: number | null;
  assignmentTitle: string;
  teamId: number | null;
  teamName: string;
  indicatorId: number | null;
  indicatorName: string;
  activityId: number | null;
  activityName: string;
  categoryId: number | null;
  categoryName: string;
  unitId: number | null;
  unitName: string;
  activityDate: string;
  startTime: string | null;
  endTime: string | null;
  activity: string;
  volume: number | null;
  durationMinutes: number | null;
  startedAt: string | null;
  pausedAt: string | null;
  resumedAt: string | null;
  finishedAt: string | null;
  totalPausedSeconds: number;
  activeDurationSeconds: number;
  serverNow: string | null;
  output: string;
  evidenceCount: number;
  activityStatus: TimekeeperStatus | string;
  administrativeStatus: string;
  status: string;
  lastActivityAt: string | null;
  createdAt: string | null;
  updatedAt: string | null;
};

export type TimekeeperSummary = {
  total: number;
  running: number;
  paused: number;
  finished: number;
  totalDurationSeconds: number;
  totalPausedSeconds: number;
};

export type TimekeeperMonitoringItem = {
  employeeId: number;
  employeeName: string;
  nip: string;
  positionName: string;
  teamName: string;
  logbookId: number | null;
  activity: string;
  activityStatus: TimekeeperStatus | string;
  durationSeconds: number;
  pausedSeconds: number;
  startedAt: string | null;
  pausedAt: string | null;
  lastActivityAt: string | null;
  assignmentId: number | null;
  assignmentTitle: string;
  assignmentProgress: number;
  assignmentDeadline: string | null;
  warningCode: string;
};

export type TimekeeperMonitoringSummary = {
  totalEmployees: number;
  running: number;
  paused: number;
  finished: number;
  notStarted: number;
  warnings: number;
};

export type OperationalWorkspaceState = {
  current: TimekeeperActivity | null;
  assignments: TimekeeperAssignmentOption[];
  allAssignments: TimekeeperAssignmentOption[];
  units: TimekeeperLookup[];
  todayActivities: TimekeeperActivity[];
  timesheetSummary: {
    totalActivities: number;
    finishedActivities: number;
    runningActivities: number;
    pausedActivities: number;
    totalDurationSeconds: number;
    totalPausedSeconds: number;
  };
  monitoringSummary: TimekeeperMonitoringSummary;
  canViewTeamMonitoring: boolean;
  serverTime: string;
  updatedAt: string;
};

const unwrap = <T,>(response: { data: ApiResponse<T> }): T => response.data.data;

export const fetchOperationalWorkspaceState = async (date?: string) => unwrap(await api.get<ApiResponse<OperationalWorkspaceState>>("/kinerja/operasional/state", {
  params: date ? { date } : undefined
}));

export const fetchTimekeeperOptions = async () => unwrap(await api.get<ApiResponse<{
  assignments: TimekeeperAssignmentOption[];
  units: TimekeeperLookup[];
  categories: TimekeeperLookup[];
  periods: TimekeeperLookup[];
  serverTime: string;
}>>("/kinerja/timekeeper/options"));

export const fetchCurrentTimekeeper = async () => unwrap(await api.get<ApiResponse<{
  current: TimekeeperActivity | null;
  serverTime: string;
}>>("/kinerja/timekeeper/current"));

export const fetchTodayTimekeeperActivities = async (date?: string) => unwrap(await api.get<ApiResponse<{
  items: TimekeeperActivity[];
  summary: TimekeeperSummary;
  date: string;
  serverTime: string;
}>>("/kinerja/timekeeper/today", { params: date ? { date } : undefined }));

export const startTimekeeper = async (payload: {
  assignmentId?: number | null;
  periodeId?: number | null;
  teamId?: number | null;
  indicatorId?: number | null;
  activityId?: number | null;
  categoryId?: number | null;
  unitId?: number | null;
  activityDate?: string;
  activity: string;
  volume?: number | null;
  output?: string;
  requestKey?: string;
}) => unwrap(await api.post<ApiResponse<{ id: number }>>("/kinerja/timekeeper/start", payload));

export const pauseTimekeeper = async (payload: { logbookId?: number | null; pauseReason?: string }) =>
  unwrap(await api.post<ApiResponse<{ id: number }>>("/kinerja/timekeeper/pause", payload));

export const resumeTimekeeper = async (payload: { logbookId?: number | null }) =>
  unwrap(await api.post<ApiResponse<{ id: number }>>("/kinerja/timekeeper/resume", payload));

export const finishTimekeeper = async (payload: {
  logbookId?: number | null;
  activity?: string | null;
  output: string;
  volume?: number | null;
  unitId?: number | null;
  note?: string;
}) => unwrap(await api.post<ApiResponse<{ id: number }>>("/kinerja/timekeeper/finish", payload));

export const fetchTimekeeperMonitoring = async (params?: {
  date?: string;
  teamId?: number | null;
  status?: string;
  keyword?: string;
}) => unwrap(await api.get<ApiResponse<{
  items: TimekeeperMonitoringItem[];
  summary: TimekeeperMonitoringSummary;
  date: string;
  serverTime: string;
}>>("/kinerja/timekeeper/monitoring", { params }));

export const fetchTimekeeperTimesheet = async (params: { startDate: string; endDate: string; employeeId?: number | null }) =>
  unwrap(await api.get<ApiResponse<{
    items: TimekeeperActivity[];
    daily: Array<{ date: string; totalActivities: number; finishedActivities: number; totalDurationSeconds: number; totalPausedSeconds: number }>;
    summary: {
      totalActivities: number;
      finishedActivities: number;
      runningActivities: number;
      pausedActivities: number;
      totalDurationSeconds: number;
      totalPausedSeconds: number;
    };
    startDate: string;
    endDate: string;
    serverTime: string;
  }>>("/kinerja/timekeeper/timesheet", { params }));
