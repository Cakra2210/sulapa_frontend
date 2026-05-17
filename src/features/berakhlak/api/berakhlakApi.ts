import { api } from "@/shared/api/client";

export type BerakhlakEvaluation = {
  id: number;
  employeeId: number;
  employeeName: string;
  employeeNip: string;
  evaluatorEmployeeId: number;
  evaluatorName: string;
  evaluatorNip: string;
  evaluationYear: number;
  evaluationMonth: number;
  pelayananResponsif: number;
  pelayananRamah: number;
  pelayananSolutif: number;
  akuntabelProsedur: number;
  akuntabelTransparansi: number;
  akuntabelTanggungJawab: number;
  kompetenPenguasaan: number;
  kompetenPenyelesaian: number;
  kompetenPengembangan: number;
  harmonisTim: number;
  harmonisRelasi: number;
  harmonisLingkungan: number;
  loyalKomitmen: number;
  loyalAturan: number;
  loyalDedikasi: number;
  adaptifPerubahan: number;
  adaptifFleksibilitas: number;
  adaptifBelajar: number;
  kolaboratifKerjaSama: number;
  kolaboratifDiskusi: number;
  kolaboratifKoordinasi: number;
  pelayananAvg: number;
  akuntabelAvg: number;
  kompetenAvg: number;
  harmonisAvg: number;
  loyalAvg: number;
  adaptifAvg: number;
  kolaboratifAvg: number;
  finalScore: number;
  note: string;
  createdAt: string;
  updatedAt: string;
};

export type BerakhlakAssessableEmployee = {
  employeeId: number;
  employeeName: string;
  nip: string;
  workUnitName: string;
  alreadyAssessed: boolean;
  evaluationId: number | null;
  lastEvaluatedAt: string | null;
};

export type BerakhlakEmployeeScore = {
  employeeId: number;
  fullName: string;
  nip: string;
  evaluationYear?: number;
  evaluationMonth?: number;
  periodLabel?: string;
  averageScore: number;
  totalEvaluations: number;
  lastEvaluatedAt: string | null;
};

export type BerakhlakDimensionAverage = {
  key: string;
  label: string;
  value: number;
};

export type BerakhlakMonthlySummary = {
  label: string;
  totalEvaluations: number;
  averageScore: number;
};

export type BerakhlakDashboard = {
  selectedYear?: number | null;
  selectedMonth?: number | null;
  selectedEmployeeId?: number | null;
  totalEvaluations: number;
  totalEmployeesEvaluated: number;
  averageScore: number;
  activeMonthCount: number;
  dimensionAverages: BerakhlakDimensionAverage[];
  employeeScores: BerakhlakEmployeeScore[];
  monthlySummary: BerakhlakMonthlySummary[];
  latestEvaluations: BerakhlakEvaluation[];
};

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

const toNumber = (value: unknown, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const toText = (value: unknown) => (typeof value === "string" ? value : "");

const normalizeBerakhlakEvaluation = (
  item: Partial<BerakhlakEvaluation> | null | undefined
): BerakhlakEvaluation => ({
  id: toNumber(item?.id),
  employeeId: toNumber(item?.employeeId),
  employeeName: toText(item?.employeeName),
  employeeNip: toText(item?.employeeNip),
  evaluatorEmployeeId: toNumber(item?.evaluatorEmployeeId),
  evaluatorName: toText(item?.evaluatorName),
  evaluatorNip: toText(item?.evaluatorNip),
  evaluationYear: toNumber(item?.evaluationYear),
  evaluationMonth: toNumber(item?.evaluationMonth),
  pelayananResponsif: toNumber(item?.pelayananResponsif),
  pelayananRamah: toNumber(item?.pelayananRamah),
  pelayananSolutif: toNumber(item?.pelayananSolutif),
  akuntabelProsedur: toNumber(item?.akuntabelProsedur),
  akuntabelTransparansi: toNumber(item?.akuntabelTransparansi),
  akuntabelTanggungJawab: toNumber(item?.akuntabelTanggungJawab),
  kompetenPenguasaan: toNumber(item?.kompetenPenguasaan),
  kompetenPenyelesaian: toNumber(item?.kompetenPenyelesaian),
  kompetenPengembangan: toNumber(item?.kompetenPengembangan),
  harmonisTim: toNumber(item?.harmonisTim),
  harmonisRelasi: toNumber(item?.harmonisRelasi),
  harmonisLingkungan: toNumber(item?.harmonisLingkungan),
  loyalKomitmen: toNumber(item?.loyalKomitmen),
  loyalAturan: toNumber(item?.loyalAturan),
  loyalDedikasi: toNumber(item?.loyalDedikasi),
  adaptifPerubahan: toNumber(item?.adaptifPerubahan),
  adaptifFleksibilitas: toNumber(item?.adaptifFleksibilitas),
  adaptifBelajar: toNumber(item?.adaptifBelajar),
  kolaboratifKerjaSama: toNumber(item?.kolaboratifKerjaSama),
  kolaboratifDiskusi: toNumber(item?.kolaboratifDiskusi),
  kolaboratifKoordinasi: toNumber(item?.kolaboratifKoordinasi),
  pelayananAvg: toNumber(item?.pelayananAvg),
  akuntabelAvg: toNumber(item?.akuntabelAvg),
  kompetenAvg: toNumber(item?.kompetenAvg),
  harmonisAvg: toNumber(item?.harmonisAvg),
  loyalAvg: toNumber(item?.loyalAvg),
  adaptifAvg: toNumber(item?.adaptifAvg),
  kolaboratifAvg: toNumber(item?.kolaboratifAvg),
  finalScore: toNumber(item?.finalScore),
  note: toText(item?.note),
  createdAt: toText(item?.createdAt),
  updatedAt: toText(item?.updatedAt)
});

const DEFAULT_BERAKHLAK_DASHBOARD: BerakhlakDashboard = {
  selectedYear: null,
  selectedMonth: null,
  selectedEmployeeId: null,
  totalEvaluations: 0,
  totalEmployeesEvaluated: 0,
  averageScore: 0,
  activeMonthCount: 0,
  dimensionAverages: [],
  employeeScores: [],
  monthlySummary: [],
  latestEvaluations: []
};

const isBerakhlakDashboardWrapper = (
  value: BerakhlakDashboard | { dashboard?: BerakhlakDashboard } | null | undefined
): value is { dashboard?: BerakhlakDashboard } => {
  return typeof value === "object" && value !== null && "dashboard" in value;
};

const normalizeBerakhlakDashboard = (
  value: Partial<BerakhlakDashboard> | null | undefined
): BerakhlakDashboard => ({
  selectedYear:
    value?.selectedYear === undefined || value?.selectedYear === null
      ? null
      : toNumber(value.selectedYear),
  selectedMonth:
    value?.selectedMonth === undefined || value?.selectedMonth === null
      ? null
      : toNumber(value.selectedMonth),
  selectedEmployeeId:
    value?.selectedEmployeeId === undefined || value?.selectedEmployeeId === null
      ? null
      : toNumber(value.selectedEmployeeId),
  totalEvaluations: toNumber(value?.totalEvaluations),
  totalEmployeesEvaluated: toNumber(value?.totalEmployeesEvaluated),
  averageScore: toNumber(value?.averageScore),
  activeMonthCount: toNumber(value?.activeMonthCount),
  dimensionAverages: Array.isArray(value?.dimensionAverages)
    ? value.dimensionAverages.map((item) => ({
        key: toText(item?.key),
        label: toText(item?.label),
        value: toNumber(item?.value)
      }))
    : [],
  employeeScores: Array.isArray(value?.employeeScores)
    ? value.employeeScores.map((item) => ({
        employeeId: toNumber(item?.employeeId),
        fullName: toText(item?.fullName),
        nip: toText(item?.nip),
        evaluationYear:
          item?.evaluationYear === undefined ? undefined : toNumber(item.evaluationYear),
        evaluationMonth:
          item?.evaluationMonth === undefined ? undefined : toNumber(item.evaluationMonth),
        periodLabel: item?.periodLabel ? toText(item.periodLabel) : undefined,
        averageScore: toNumber(item?.averageScore),
        totalEvaluations: toNumber(item?.totalEvaluations),
        lastEvaluatedAt:
          item?.lastEvaluatedAt === undefined || item?.lastEvaluatedAt === null
            ? null
            : toText(item.lastEvaluatedAt)
      }))
    : [],
  monthlySummary: Array.isArray(value?.monthlySummary)
    ? value.monthlySummary.map((item) => ({
        label: toText(item?.label),
        totalEvaluations: toNumber(item?.totalEvaluations),
        averageScore: toNumber(item?.averageScore)
      }))
    : [],
  latestEvaluations: Array.isArray(value?.latestEvaluations)
    ? value.latestEvaluations.map((item) => normalizeBerakhlakEvaluation(item))
    : []
});

const normalizeAssessableEmployee = (
  item: Partial<BerakhlakAssessableEmployee> | null | undefined
): BerakhlakAssessableEmployee => ({
  employeeId: toNumber(item?.employeeId),
  employeeName: toText(item?.employeeName),
  nip: toText(item?.nip),
  workUnitName: toText(item?.workUnitName),
  alreadyAssessed: Boolean(item?.alreadyAssessed),
  evaluationId:
    item?.evaluationId === undefined || item?.evaluationId === null
      ? null
      : toNumber(item.evaluationId),
  lastEvaluatedAt:
    item?.lastEvaluatedAt === undefined || item?.lastEvaluatedAt === null
      ? null
      : toText(item.lastEvaluatedAt)
});

export type BerakhlakPayload = {
  employeeId: number;
  evaluatorEmployeeId: number;
  evaluationYear: number;
  evaluationMonth: number;
  pelayananResponsif: number;
  pelayananRamah: number;
  pelayananSolutif: number;
  akuntabelProsedur: number;
  akuntabelTransparansi: number;
  akuntabelTanggungJawab: number;
  kompetenPenguasaan: number;
  kompetenPenyelesaian: number;
  kompetenPengembangan: number;
  harmonisTim: number;
  harmonisRelasi: number;
  harmonisLingkungan: number;
  loyalKomitmen: number;
  loyalAturan: number;
  loyalDedikasi: number;
  adaptifPerubahan: number;
  adaptifFleksibilitas: number;
  adaptifBelajar: number;
  kolaboratifKerjaSama: number;
  kolaboratifDiskusi: number;
  kolaboratifKoordinasi: number;
  note: string;
};

export const fetchBerakhlakEvaluations = async () => {
  const response = await api.get<ApiResponse<BerakhlakEvaluation[] | { records?: BerakhlakEvaluation[] }>>(
    "/berakhlak-360/evaluations"
  );

  const payload = response.data.data;
  const rows = Array.isArray(payload) ? payload : payload?.records || [];

  return rows.map((item) => normalizeBerakhlakEvaluation(item));
};

export const fetchBerakhlakAssessableEmployees = async (params: {
  year: number;
  month: number;
}) => {
  const response = await api.get<
    ApiResponse<BerakhlakAssessableEmployee[] | { records?: BerakhlakAssessableEmployee[] }>
  >(
    "/berakhlak-360/assessable-employees",
    {
      params: {
        year: params.year,
        month: params.month
      }
    }
  );

  const payload = response.data.data;
  const rows = Array.isArray(payload) ? payload : payload?.records || [];

  return rows.map((item) => normalizeAssessableEmployee(item));
};

export const createBerakhlakEvaluation = async (payload: BerakhlakPayload) => {
  const response = await api.post<ApiResponse<BerakhlakEvaluation>>(
    "/berakhlak-360/evaluations",
    payload
  );
  return response.data;
};

export const updateBerakhlakEvaluation = async (
  id: number,
  payload: BerakhlakPayload
) => {
  const response = await api.put<ApiResponse<BerakhlakEvaluation>>(
    `/berakhlak-360/evaluations/${id}`,
    payload
  );
  return response.data;
};

type BerakhlakDashboardParams = {
  year?: number;
  month?: number;
  employeeId?: number;
};

export const fetchBerakhlakDashboard = async (params?: BerakhlakDashboardParams) => {
  const response = await api.get<ApiResponse<BerakhlakDashboard | { dashboard?: BerakhlakDashboard }>>(
    "/berakhlak-360/dashboard",
    {
      params: {
        year: params?.year,
        month: params?.month,
        employeeId: params?.employeeId
      }
    }
  );

  const payload = response.data.data;
  const dashboardPayload = Array.isArray(payload)
    ? DEFAULT_BERAKHLAK_DASHBOARD
    : isBerakhlakDashboardWrapper(payload)
      ? payload.dashboard || DEFAULT_BERAKHLAK_DASHBOARD
      : payload || DEFAULT_BERAKHLAK_DASHBOARD;

  return normalizeBerakhlakDashboard(dashboardPayload);
};
