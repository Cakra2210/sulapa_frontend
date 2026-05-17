import { api } from "@/shared/api/client";
import { ApiResponse, DashboardResponse } from "@/shared/types";

const DEFAULT_DASHBOARD: DashboardResponse = {
  totals: {
    totalEmployees: 0,
    totalEvaluations: 0,
    averageScore: 0
  },
  topEmployees: [],
  departmentSummary: []
};

const toNumber = (value: unknown, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const toText = (value: unknown) => (typeof value === "string" ? value : "");

const isDashboardWrapper = (
  value: DashboardResponse | { dashboard?: DashboardResponse } | null | undefined
): value is { dashboard?: DashboardResponse } => {
  return typeof value === "object" && value !== null && "dashboard" in value;
};

const normalizeDashboard = (
  value: Partial<DashboardResponse> | null | undefined
): DashboardResponse => ({
  totals: {
    totalEmployees: toNumber(value?.totals?.totalEmployees),
    totalEvaluations: toNumber(value?.totals?.totalEvaluations),
    averageScore: toNumber(value?.totals?.averageScore)
  },
  topEmployees: Array.isArray(value?.topEmployees)
    ? value.topEmployees.map((item) => ({
        id: toNumber(item?.id),
        nip: toText(item?.nip),
        full_name: toText(item?.full_name),
        position: toText(item?.position),
        department: toText(item?.department),
        average_score: toNumber(item?.average_score)
      }))
    : [],
  departmentSummary: Array.isArray(value?.departmentSummary)
    ? value.departmentSummary.map((item) => ({
        department: toText(item?.department),
        total_employees: toNumber(item?.total_employees),
        average_score: toNumber(item?.average_score)
      }))
    : []
});

export const fetchDashboard = async () => {
  const response = await api.get<
    ApiResponse<DashboardResponse | { dashboard?: DashboardResponse }>
  >("/dashboard");

  const payload = response.data.data;
  const dashboardPayload = Array.isArray(payload)
    ? DEFAULT_DASHBOARD
    : isDashboardWrapper(payload)
      ? payload.dashboard || DEFAULT_DASHBOARD
      : payload || DEFAULT_DASHBOARD;

  return normalizeDashboard(dashboardPayload);
};