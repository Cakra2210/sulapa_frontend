import { api } from "@/shared/api/client";
import { normalizeRoleMatrix } from "@/shared/accountRoles";
import { ApiResponse, Employee, EmployeePayload } from "@/shared/types";

const toNumber = (value: unknown, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const toText = (value: unknown) => (typeof value === "string" ? value : "");

const toNullableNumber = (value: unknown) => {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const resolveProfilePhotoUrl = (value?: string | null) => {
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) {
    return value;
  }

  const apiBaseUrl = String(import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api");
  const apiOrigin = apiBaseUrl.replace(/\/api\/?$/, "");
  return `${apiOrigin}${value.startsWith("/") ? value : `/${value}`}`;
};

const normalizeEmployee = (item: Partial<Employee> | null | undefined): Employee => {
  const profilePhotoPath =
    item?.profilePhotoPath === null || item?.profilePhotoPath === undefined
      ? null
      : toText(item.profilePhotoPath);

  return {
    id: toNumber(item?.id),
    nip: toText(item?.nip),
    fullName: toText(item?.fullName),
    oldNip: item?.oldNip === null || item?.oldNip === undefined ? null : toText(item.oldNip),
    placeOfBirth:
      item?.placeOfBirth === null || item?.placeOfBirth === undefined
        ? null
        : toText(item.placeOfBirth),
    birthDate:
      item?.birthDate === null || item?.birthDate === undefined ? null : toText(item.birthDate),
    gender: item?.gender === null || item?.gender === undefined ? null : toText(item.gender),
    rankGroup:
      item?.rankGroup === null || item?.rankGroup === undefined ? null : toText(item.rankGroup),
    rankStartDate:
      item?.rankStartDate === null || item?.rankStartDate === undefined ? null : toText(item.rankStartDate),
    email: item?.email === null || item?.email === undefined ? null : toText(item.email),
    education:
      item?.education === null || item?.education === undefined
        ? null
        : (toText(item.education) as Employee["education"]),
    diplomaDate:
      item?.diplomaDate === null || item?.diplomaDate === undefined ? null : toText(item.diplomaDate),
    positionId: toNullableNumber(item?.positionId),
    positionName:
      item?.positionName === null || item?.positionName === undefined
        ? null
        : toText(item.positionName),
    position: toText(item?.position),
    employmentStatus: toText(item?.employmentStatus),
    activeStatus: toText(item?.activeStatus),
    joinDate:
      item?.joinDate === null || item?.joinDate === undefined ? null : toText(item.joinDate),
    exitDate:
      item?.exitDate === null || item?.exitDate === undefined ? null : toText(item.exitDate),
    effectiveDate:
      item?.effectiveDate === null || item?.effectiveDate === undefined
        ? null
        : toText(item.effectiveDate),
    departmentId: toNullableNumber(item?.departmentId),
    departmentName:
      item?.departmentName === null || item?.departmentName === undefined
        ? null
        : toText(item.departmentName),
    accountRole:
      item?.accountRole === null || item?.accountRole === undefined
        ? null
        : (item.accountRole as Employee["accountRole"]),
    accountRoleMatrix: normalizeRoleMatrix(
      Array.isArray(item?.accountRoleMatrix)
        ? (item?.accountRoleMatrix as string[])
        : String(item?.accountRoleMatrix || item?.accountRole || "").split(",").filter(Boolean)
    ),
    accountUsername:
      item?.accountUsername === null || item?.accountUsername === undefined
        ? null
        : toText(item.accountUsername),
    accountActive:
      item?.accountActive === null || item?.accountActive === undefined
        ? null
        : item.accountActive,
    profilePhotoPath,
    profilePhotoUrl: resolveProfilePhotoUrl(
      item?.profilePhotoUrl === null || item?.profilePhotoUrl === undefined
        ? profilePhotoPath
        : toText(item.profilePhotoUrl)
    )
  };
};

const buildEmployeeFormData = (payload: EmployeePayload) => {
  const formData = new FormData();

  formData.append("fullName", payload.fullName);
  formData.append("nip", payload.nip);
  formData.append("oldNip", payload.oldNip);
  formData.append("placeOfBirth", payload.placeOfBirth);
  formData.append("birthDate", payload.birthDate);
  formData.append("gender", payload.gender);
  formData.append("rankGroup", payload.rankGroup);
  formData.append("rankStartDate", payload.rankStartDate);
  formData.append("email", payload.email);
  formData.append("education", payload.education);
  formData.append("diplomaDate", payload.diplomaDate);
  formData.append("positionId", String(payload.positionId));
  formData.append("employmentStatus", payload.employmentStatus);
  formData.append("activeStatus", payload.activeStatus);
  formData.append("effectiveDate", payload.effectiveDate);
  formData.append("username", payload.username);
  formData.append("password", payload.password);
  payload.roleMatrix.forEach((role) => formData.append("roleMatrix[]", role));
  formData.append("removeProfilePhoto", payload.removeProfilePhoto ? "1" : "0");

  if (payload.profilePhotoFile) {
    formData.append("profilePhoto", payload.profilePhotoFile);
  }

  return formData;
};

export const fetchEmployees = async () => {
  const response = await api.get<ApiResponse<Employee[] | { records?: Employee[] }>>("/employees");

  const payload = response.data.data;
  const rows = Array.isArray(payload) ? payload : payload?.records || [];

  return rows.map((item) => normalizeEmployee(item));
};

export const createEmployee = async (payload: EmployeePayload) => {
  const response = await api.post<ApiResponse<Employee>>("/employees", buildEmployeeFormData(payload));
  return response.data;
};

export const updateEmployee = async (id: number, payload: EmployeePayload) => {
  const response = await api.put<ApiResponse<null>>(`/employees/${id}`, buildEmployeeFormData(payload));
  return response.data;
};

export const deleteEmployee = async (id: number) => {
  const response = await api.delete<ApiResponse<null>>(`/employees/${id}`);
  return response.data;
};


export type DynamicDatabaseTableInfo = {
  tableName: string;
  estimatedRows: number;
  createdAt: string | null;
  updatedAt: string | null;
};

export type DynamicDatabaseColumnInfo = {
  columnName: string;
  dataType: string;
  columnType: string;
  isNullable: boolean;
  columnKey: string;
  ordinalPosition: number;
};

export type DynamicDatabaseTableData = {
  tableName: string;
  columns: DynamicDatabaseColumnInfo[];
  rows: Record<string, unknown>[];
  pagination: {
    page: number;
    limit: number;
    totalRows: number;
    totalPages: number;
  };
  search: string;
  sortBy: string;
  sortDirection: string;
};

export const fetchDynamicDatabaseTables = async () => {
  const response = await api.get<ApiResponse<DynamicDatabaseTableInfo[]>>("/employees/dynamic-tables");
  return Array.isArray(response.data.data) ? response.data.data : [];
};

export const fetchDynamicDatabaseTableData = async (
  tableName: string,
  params: Record<string, unknown> = {}
) => {
  const response = await api.get<ApiResponse<DynamicDatabaseTableData>>(
    `/employees/dynamic-tables/${encodeURIComponent(tableName)}`,
    { params }
  );

  return response.data.data;
};


export type DynamicEmployeeRecapVariable = {
  key: string;
  label: string;
  description?: string;
};

export type DynamicEmployeeRecapRow = {
  xValue: string;
  values: Record<string, number>;
  rowTotal: number;
};

export type DynamicEmployeeRecapZGroup = {
  zValue: string;
  rows: DynamicEmployeeRecapRow[];
  columnTotals: Record<string, number>;
  totalEmployees: number;
};

export type DynamicEmployeeRecapResponse = {
  variables: DynamicEmployeeRecapVariable[];
  selected: {
    x: DynamicEmployeeRecapVariable;
    y: DynamicEmployeeRecapVariable;
    z?: DynamicEmployeeRecapVariable | null;
  };
  summary: {
    totalEmployees: number;
    totalXCategories: number;
    totalYCategories: number;
    totalZCategories?: number;
    activeOnly: boolean;
  };
  xCategories: string[];
  yCategories: string[];
  zCategories?: string[];
  zGroups?: DynamicEmployeeRecapZGroup[];
  rows: DynamicEmployeeRecapRow[];
  columnTotals: Record<string, number>;
  search: string;
};

export type DynamicEmployeeRecapDetailEmployee = {
  id: number;
  nip: string;
  fullName: string;
  positionName: string;
  departmentName: string;
  employmentStatus: string;
  activeStatus: string;
  xValue: string;
  yValue: string;
  zValue?: string;
};

export type DynamicEmployeeRecapDetailResponse = {
  selected: {
    x: DynamicEmployeeRecapVariable & { value?: string | null };
    y: DynamicEmployeeRecapVariable & { value?: string | null };
    z?: (DynamicEmployeeRecapVariable & { value?: string | null }) | null;
  };
  summary: {
    totalEmployees: number;
    activeOnly: boolean;
  };
  search: string;
  employees: DynamicEmployeeRecapDetailEmployee[];
};

export const fetchDynamicEmployeeRecapVariables = async () => {
  const response = await api.get<ApiResponse<DynamicEmployeeRecapVariable[]>>("/employees/dynamic-recap/variables");
  return Array.isArray(response.data.data) ? response.data.data : [];
};

export const fetchDynamicEmployeeRecap = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<DynamicEmployeeRecapResponse>>("/employees/dynamic-recap", { params });
  return response.data.data;
};

export const fetchDynamicEmployeeRecapDetail = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<DynamicEmployeeRecapDetailResponse>>(
    "/employees/dynamic-recap/detail",
    { params }
  );
  return response.data.data;
};

export type EmployeeConditionStatus =
  | "berjalan"
  | "jeda"
  | "selesai"
  | "belum_mulai";

export type EmployeeConditionDashboardFilterOption = {
  id: number;
  name: string;
  nip?: string;
  leaderName?: string;
  leaderId?: number | null;
};

export type EmployeeConditionDashboardEmployee = {
  id: number;
  nip: string;
  fullName: string;
  positionName: string;
  jobType: string;
  departmentName: string;
  teamIds: number[];
  teamName: string;
  teamRole: string;
  leaderName: string;
  currentActivityId: number | null;
  currentActivity: string;
  currentAssignment: string;
  currentAssignmentDeadline: string | null;
  activityDate: string | null;
  activityStatus: EmployeeConditionStatus;
  durationSeconds: number;
  pausedSeconds: number;
  lastActivityAt: string | null;
  isOverdueActivity: boolean;
  activeAssignments: number;
  finishedAssignments: number;
  overdueAssignments: number;
  nearestDeadline: string | null;
  totalActivitiesToday: number;
  runningCount: number;
  pausedCount: number;
  finishedCount: number;
  totalActiveDurationSeconds: number;
  totalPausedSeconds: number;
  recentActivities: string[];
  condition: string;
  workload: string;
};

export type EmployeeConditionDashboardTeam = {
  id: number;
  teamName: string;
  leaderName: string;
  memberCount: number;
  runningActivities: number;
  pausedActivities: number;
  activeAssignments: number;
  overdueAssignments: number;
  nearestDeadline: string | null;
  condition: string;
};

export type EmployeeConditionDashboardAttention = {
  id: number;
  type: string;
  title: string;
  description: string;
  employee: string;
  teamName: string;
};

export type EmployeeConditionDashboardResponse = {
  period: {
    startDate: string;
    endDate: string;
  };
  serverNow: string;
  summary: {
    totalEmployees: number;
    activeToday: number;
    running: number;
    paused: number;
    notStarted: number;
    finishedToday: number;
    overdue: number;
    highWorkload: number;
    activeTeams: number;
  };
  teams: EmployeeConditionDashboardTeam[];
  attentionItems: EmployeeConditionDashboardAttention[];
  employees: EmployeeConditionDashboardEmployee[];
  filters: {
    teams: EmployeeConditionDashboardFilterOption[];
    positions: EmployeeConditionDashboardFilterOption[];
    employees: EmployeeConditionDashboardFilterOption[];
    jobTypes: string[];
    activityStatuses: string[];
    assignmentStatuses: string[];
    conditions: string[];
    deadlines: string[];
    activityTypes: string[];
  };
};

export const fetchEmployeeConditionDashboard = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<EmployeeConditionDashboardResponse>>(
    "/employees/condition-dashboard",
    { params }
  );

  return response.data.data;
};

export type EmployeeDashboardChartItem = {
  label: string;
  total: number;
};

export type EmployeeDashboardValidationItem = {
  key: string;
  title: string;
  tone: "danger" | "warning" | "neutral" | string;
  total: number;
  samples: Array<{
    employeeId: number;
    name: string;
    nip: string;
  }>;
};

export type EmployeeDashboardActivityItem = {
  id: number;
  module: string;
  action: string;
  referenceType: string;
  referenceId: number | null;
  actorName: string;
  createdAt: string | null;
};

export type EmployeeManagementDashboardResponse = {
  serverTime: string;
  summary: {
    totalEmployees: number;
    activeEmployees: number;
    inactiveEmployees: number;
    totalAdmins: number;
    incompleteEmployees: number;
    defaultPasswordAccounts: number;
    inactiveAccounts: number;
  };
  charts: {
    byUnit: EmployeeDashboardChartItem[];
    byPosition: EmployeeDashboardChartItem[];
    byGender: EmployeeDashboardChartItem[];
    byStatus: EmployeeDashboardChartItem[];
    byRole: EmployeeDashboardChartItem[];
    byYear: EmployeeDashboardChartItem[];
  };
  validation: EmployeeDashboardValidationItem[];
  activity: EmployeeDashboardActivityItem[];
  options: {
    units: Array<{ id: number; name: string }>;
    positions: Array<{ id: number; name: string }>;
    roles: string[];
    years: number[];
    statuses: string[];
  };
};

export type EmployeeManagementDashboardParams = {
  unitId?: number | "";
  positionId?: number | "";
  status?: string;
  role?: string;
  year?: number | "";
  search?: string;
};

export const fetchEmployeeManagementDashboard = async (
  params: EmployeeManagementDashboardParams = {}
) => {
  const response = await api.get<ApiResponse<EmployeeManagementDashboardResponse>>("/employees/management-dashboard", {
    params
  });

  return response.data.data;
};
