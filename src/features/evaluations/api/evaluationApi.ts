import { api } from "@/shared/api/client";
import {
  ApiResponse,
  Evaluation,
  EvaluationPayload,
  RankingItem
} from "@/shared/types";

const toNumber = (value: unknown, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const toText = (value: unknown) => (typeof value === "string" ? value : "");

const inferEvaluationYear = (item: Partial<Evaluation> | null | undefined) => {
  const direct = toNumber((item as { evaluationYear?: unknown } | null | undefined)?.evaluationYear);
  if (direct > 0) return direct;

  const createdAt = toText(item?.createdAt);
  if (createdAt) {
    const parsed = new Date(createdAt);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.getFullYear();
    }
  }

  return new Date().getFullYear();
};

const inferEvaluationMonth = (item: Partial<Evaluation> | null | undefined) => {
  const direct = toNumber((item as { evaluationMonth?: unknown } | null | undefined)?.evaluationMonth);
  if (direct >= 1 && direct <= 12) return direct;

  const createdAt = toText(item?.createdAt);
  if (createdAt) {
    const parsed = new Date(createdAt);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.getMonth() + 1;
    }
  }

  return new Date().getMonth() + 1;
};

const normalizeEvaluation = (item: Partial<Evaluation> | null | undefined): Evaluation => ({
  id: toNumber(item?.id),
  employeeId: toNumber(item?.employeeId),
  employeeName: toText(item?.employeeName),
  nip: toText(item?.nip),
  departmentName: toText(item?.departmentName),
  periodId: toNumber(item?.periodId),
  periodName: toText(item?.periodName),
  evaluatorName: toText(item?.evaluatorName),
  teamwork: toNumber(item?.teamwork),
  discipline: toNumber(item?.discipline),
  productivity: toNumber(item?.productivity),
  initiative: toNumber(item?.initiative),
  communication: toNumber(item?.communication),
  finalScore: toNumber(item?.finalScore),
  performanceAchievement: toNumber(
    (item as { performanceAchievement?: unknown } | null | undefined)?.performanceAchievement,
    toNumber(item?.finalScore)
  ),
  evaluationYear: inferEvaluationYear(item),
  evaluationMonth: inferEvaluationMonth(item),
  note: toText(item?.note),
  createdAt: toText(item?.createdAt)
});

const normalizeRanking = (item: Partial<RankingItem> | null | undefined): RankingItem => ({
  rank: toNumber(item?.rank),
  id: toNumber(item?.id),
  nip: toText(item?.nip),
  fullName: toText(item?.fullName),
  position: toText(item?.position),
  departmentName: toText(item?.departmentName),
  performanceScore: toNumber((item as { performanceScore?: unknown } | null | undefined)?.performanceScore),
  berakhlakScore: toNumber((item as { berakhlakScore?: unknown } | null | undefined)?.berakhlakScore),
  attendanceScore: toNumber((item as { attendanceScore?: unknown } | null | undefined)?.attendanceScore),
  competencyScore: toNumber((item as { competencyScore?: unknown } | null | undefined)?.competencyScore),
  performanceRecords: toNumber((item as { performanceRecords?: unknown } | null | undefined)?.performanceRecords),
  berakhlakRecords: toNumber((item as { berakhlakRecords?: unknown } | null | undefined)?.berakhlakRecords),
  attendanceRecords: toNumber((item as { attendanceRecords?: unknown } | null | undefined)?.attendanceRecords),
  competencyRecords: toNumber((item as { competencyRecords?: unknown } | null | undefined)?.competencyRecords),
  sourceCoverage: toNumber((item as { sourceCoverage?: unknown } | null | undefined)?.sourceCoverage),
  averageScore: toNumber(item?.averageScore),
  totalEvaluations: toNumber(item?.totalEvaluations, toNumber((item as { sourceCoverage?: unknown } | null | undefined)?.sourceCoverage))
});

export type RankingQuery = {
  year?: number;
  month?: number;
};

export const fetchEvaluations = async () => {
  const response = await api.get<
    ApiResponse<Evaluation[] | { records?: Evaluation[] }>
  >("/evaluations");

  const payload = response.data.data;
  const rows = Array.isArray(payload) ? payload : payload?.records || [];

  return rows.map((item) => normalizeEvaluation(item));
};

export const createEvaluation = async (payload: EvaluationPayload) => {
  const response = await api.post<ApiResponse<Evaluation>>("/evaluations", payload);
  return response.data;
};

export const updateEvaluation = async (id: number, payload: EvaluationPayload) => {
  const response = await api.put<ApiResponse<Evaluation>>(`/evaluations/${id}`, payload);
  return response.data;
};

export const fetchRankings = async (query: RankingQuery = {}) => {
  const response = await api.get<
    ApiResponse<RankingItem[] | { records?: RankingItem[] }>
  >("/rankings", {
    params: query
  });

  const payload = response.data.data;
  const rows = Array.isArray(payload) ? payload : payload?.records || [];

  return rows.map((item) => normalizeRanking(item));
};
