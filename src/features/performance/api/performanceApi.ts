import { api } from "@/shared/api/client";
import {
  ApiResponse,
  PerformanceAssignment,
  PerformanceAssignmentPayload,
  PerformanceCalendarDay,
  PerformanceLogbookEntry,
  PerformanceLogbookPayload,
  PerformanceLookupOption,
  PerformanceMonitoringAssignmentRecord,
  PerformanceMonitoringHeatmapRow
} from "@/shared/types";

const toNumber = (value: unknown, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const toText = (value: unknown) => (typeof value === "string" ? value : "");

const normalizeAssignment = (item: Partial<PerformanceAssignment> | null | undefined): PerformanceAssignment => ({
  id: toNumber(item?.id),
  employeeId: toNumber(item?.employeeId),
  assignee: toText(item?.assignee),
  activityId:
    item?.activityId === null || item?.activityId === undefined ? null : toNumber(item.activityId),
  activity: toText(item?.activity),
  description: toText(item?.description),
  priority:
    item?.priority === null || item?.priority === undefined ? null : toText(item.priority),
  month: toNumber(item?.month),
  monthLabel: toText(item?.monthLabel),
  year: toNumber(item?.year),
  date: toText(item?.date),
  startDate: toText(item?.startDate),
  endDate: toText(item?.endDate),
  target: toText(item?.target),
  targetValue: toNumber(item?.targetValue),
  targetUnit: toText(item?.targetUnit),
  realization: toText(item?.realization),
  realizationValue: toNumber(item?.realizationValue),
  proof: toText(item?.proof),
  status: (toText(item?.status) || "Belum Submit") as PerformanceAssignment["status"],
  activityType: (toText(item?.activityType) || "kegiatan") as PerformanceAssignment["activityType"],
  teamProvinsiId:
    item?.teamProvinsiId === null || item?.teamProvinsiId === undefined
      ? null
      : toNumber(item.teamProvinsiId),
  teamProvinsiName:
    item?.teamProvinsiName === null || item?.teamProvinsiName === undefined
      ? null
      : toText(item.teamProvinsiName),
  teamKabupatenId:
    item?.teamKabupatenId === null || item?.teamKabupatenId === undefined
      ? null
      : toNumber(item.teamKabupatenId),
  teamKabupatenName:
    item?.teamKabupatenName === null || item?.teamKabupatenName === undefined
      ? null
      : toText(item.teamKabupatenName),
  percentage: toNumber(item?.percentage),
  createdAt:
    item?.createdAt === null || item?.createdAt === undefined ? null : toText(item.createdAt),
  updatedAt:
    item?.updatedAt === null || item?.updatedAt === undefined ? null : toText(item.updatedAt)
});

const normalizeLogbookEntry = (
  item: Partial<PerformanceLogbookEntry> | null | undefined
): PerformanceLogbookEntry => ({
  id: toNumber(item?.id),
  assignmentId:
    item?.assignmentId === null || item?.assignmentId === undefined
      ? null
      : toNumber(item.assignmentId),
  entryDate: toText(item?.entryDate),
  workHours: toNumber(item?.workHours),
  dayStatus: toText(item?.dayStatus) || "kerja",
  summary: toText(item?.summary),
  activityName:
    item?.activityName === null || item?.activityName === undefined
      ? null
      : toText(item.activityName),
  assignmentStatus:
    item?.assignmentStatus === null || item?.assignmentStatus === undefined
      ? null
      : toText(item.assignmentStatus)
});

export type PerformanceLookups = {
  teams: {
    provinsi: PerformanceLookupOption[];
    kabupaten: PerformanceLookupOption[];
  };
  activities: PerformanceLookupOption[];
  employees: PerformanceLookupOption[];
  years: number[];
  months: Array<{ value: number; label: string }>;
};

export const fetchPerformanceLookups = async () => {
  const response = await api.get<ApiResponse<PerformanceLookups>>("/performance/lookups");
  const data = response.data.data;

  return {
    teams: {
      provinsi: Array.isArray(data?.teams?.provinsi)
        ? data.teams.provinsi.map((item) => ({ id: toNumber(item.id), name: toText(item.name) }))
        : [],
      kabupaten: Array.isArray(data?.teams?.kabupaten)
        ? data.teams.kabupaten.map((item) => ({ id: toNumber(item.id), name: toText(item.name) }))
        : []
    },
    activities: Array.isArray(data?.activities)
      ? data.activities.map((item) => ({
          id: toNumber(item.id),
          name: toText(item.name),
          activityType: toText(item.activityType)
        }))
      : [],
    employees: Array.isArray(data?.employees)
      ? data.employees.map((item) => ({
          id: toNumber(item.id),
          name: toText(item.name),
          fullName: toText(item.fullName || item.name),
          nip: toText(item.nip),
          position: toText(item.position)
        }))
      : [],
    years: Array.isArray(data?.years) ? data.years.map((item) => toNumber(item)) : [],
    months: Array.isArray(data?.months)
      ? data.months.map((item) => ({ value: toNumber(item.value), label: toText(item.label) }))
      : []
  };
};

export const fetchAssignments = async (params: Record<string, unknown>) => {
  const response = await api.get<ApiResponse<{ records?: PerformanceAssignment[] }>>("/performance/assignments", {
    params
  });

  const rows = Array.isArray(response.data.data?.records) ? response.data.data.records : [];
  return rows.map((item) => normalizeAssignment(item));
};

export const createAssignment = async (payload: PerformanceAssignmentPayload) => {
  const response = await api.post<ApiResponse<{ id: number }>>("/performance/assignments", payload);
  return response.data;
};

export const updateAssignment = async (id: number, payload: PerformanceAssignmentPayload) => {
  const response = await api.put<ApiResponse<null>>(`/performance/assignments/${id}`, payload);
  return response.data;
};

export const deleteAssignment = async (id: number) => {
  const response = await api.delete<ApiResponse<null>>(`/performance/assignments/${id}`);
  return response.data;
};

export const updateAssignmentStatuses = async (ids: number[], status: PerformanceAssignment["status"]) => {
  const response = await api.post<ApiResponse<{ ids: number[]; status: string }>>(
    "/performance/assignments/status",
    { ids, status }
  );
  return response.data;
};

export const fetchLogbookCalendar = async (params: { month?: number; year?: number; employeeId?: number }) => {
  const response = await api.get<
    ApiResponse<{
      employeeId: number;
      employeeName: string;
      month: number;
      year: number;
      monthLabel: string;
      weeks: PerformanceCalendarDay[][];
      entries: PerformanceLogbookEntry[];
    }>
  >("/performance/logbook", { params });

  const data = response.data.data;
  return {
    employeeId: toNumber(data?.employeeId),
    employeeName: toText(data?.employeeName),
    month: toNumber(data?.month),
    year: toNumber(data?.year),
    monthLabel: toText(data?.monthLabel),
    weeks: Array.isArray(data?.weeks)
      ? data.weeks.map((week) =>
          Array.isArray(week)
            ? week.map((day) => ({
                date: toText(day?.date),
                day: toNumber(day?.day),
                muted: Boolean(day?.muted),
                weekend: Boolean(day?.weekend),
                current: Boolean(day?.current),
                entries: Array.isArray(day?.entries)
                  ? day.entries.map((entry) => normalizeLogbookEntry(entry))
                  : []
              }))
            : []
        )
      : [],
    entries: Array.isArray(data?.entries)
      ? data.entries.map((item) => normalizeLogbookEntry(item))
      : []
  };
};

export const createLogbookEntry = async (payload: PerformanceLogbookPayload) => {
  const response = await api.post<ApiResponse<{ id: number }>>("/performance/logbook", payload);
  return response.data;
};

export const updateLogbookEntry = async (id: number, payload: PerformanceLogbookPayload) => {
  const response = await api.put<ApiResponse<null>>(`/performance/logbook/${id}`, payload);
  return response.data;
};

export const deleteLogbookEntry = async (id: number) => {
  const response = await api.delete<ApiResponse<null>>(`/performance/logbook/${id}`);
  return response.data;
};

export const fetchMonitoringLogbook = async (params: { mode: "logbook" | "assignment"; month: number; year: number }) => {
  const response = await api.get<
    ApiResponse<{
      mode: string;
      month: number;
      year: number;
      monthLabel: string;
      dayLabels: string[];
      employees: PerformanceMonitoringHeatmapRow[];
    }>
  >("/performance/monitoring-logbook", { params });

  const data = response.data.data;
  return {
    mode: toText(data?.mode),
    month: toNumber(data?.month),
    year: toNumber(data?.year),
    monthLabel: toText(data?.monthLabel),
    dayLabels: Array.isArray(data?.dayLabels) ? data.dayLabels.map((item) => toText(item)) : [],
    employees: Array.isArray(data?.employees)
      ? data.employees.map((item) => ({
          employeeId: toNumber(item.employeeId),
          name: toText(item.name),
          days: Array.isArray(item.days) ? item.days.map((day) => toText(day)) : []
        }))
      : []
  };
};

export const fetchMonitoringAssignments = async (params: Record<string, unknown>) => {
  const response = await api.get<ApiResponse<{ records?: PerformanceMonitoringAssignmentRecord[] }>>(
    "/performance/monitoring-assignment",
    { params }
  );

  const rows = Array.isArray(response.data.data?.records) ? response.data.data.records : [];
  return rows.map((item) => ({
    id: toNumber(item.id),
    assignee: toText(item.assignee),
    activity: toText(item.activity),
    activityType: toText(item.activityType),
    deadline: toText(item.deadline),
    target: toNumber(item.target),
    realization: toNumber(item.realization),
    percentage: toNumber(item.percentage)
  }));
};
