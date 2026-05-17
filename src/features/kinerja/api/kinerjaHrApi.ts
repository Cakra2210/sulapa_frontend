import { api } from "@/shared/api/client";
import { ApiResponse } from "@/shared/types";
import {
  KinerjaCoachingRecommendationPayload,
  KinerjaCoachingRecommendationRecord,
  KinerjaRewardRecommendationPayload,
  KinerjaRewardRecommendationRecord,
  KinerjaTalentPoolPayload,
  KinerjaTalentPoolRecord,
  KinerjaTrainingRecommendationPayload,
  KinerjaTrainingRecommendationRecord
} from "@/shared/types/kinerjaHr";

const toNumber = (value: unknown) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const toNullableNumber = (value: unknown) => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const toText = (value: unknown) => String(value || "");

const normalizeReward = (item: any): KinerjaRewardRecommendationRecord => ({
  id: toNumber(item?.id),
  periodeId: toNumber(item?.periodeId),
  periodeName: toText(item?.periodeName),
  employeeId: toNumber(item?.employeeId),
  employeeName: toText(item?.employeeName),
  finalEvaluationId: toNullableNumber(item?.finalEvaluationId),
  rewardType: toText(item?.rewardType),
  reason: toText(item?.reason),
  priority: toText(item?.priority),
  status: toText(item?.status),
  followUpNote: toText(item?.followUpNote),
  note: toText(item?.note),
  finalScore: toNullableNumber(item?.finalScore),
  predicate: toText(item?.predicate),
  createdAt: item?.createdAt == null ? null : toText(item?.createdAt),
  updatedAt: item?.updatedAt == null ? null : toText(item?.updatedAt)
});

const normalizeCoaching = (item: any): KinerjaCoachingRecommendationRecord => ({
  id: toNumber(item?.id),
  periodeId: toNumber(item?.periodeId),
  periodeName: toText(item?.periodeName),
  employeeId: toNumber(item?.employeeId),
  employeeName: toText(item?.employeeName),
  finalEvaluationId: toNullableNumber(item?.finalEvaluationId),
  coachingFocus: toText(item?.coachingFocus),
  reason: toText(item?.reason),
  improvementTarget: toText(item?.improvementTarget),
  followUpRecommendation: toText(item?.followUpRecommendation),
  priority: toText(item?.priority),
  status: toText(item?.status),
  note: toText(item?.note),
  finalScore: toNullableNumber(item?.finalScore),
  predicate: toText(item?.predicate),
  createdAt: item?.createdAt == null ? null : toText(item?.createdAt),
  updatedAt: item?.updatedAt == null ? null : toText(item?.updatedAt)
});

const normalizeTraining = (item: any): KinerjaTrainingRecommendationRecord => ({
  id: toNumber(item?.id),
  periodeId: toNumber(item?.periodeId),
  periodeName: toText(item?.periodeName),
  employeeId: toNumber(item?.employeeId),
  employeeName: toText(item?.employeeName),
  finalEvaluationId: toNullableNumber(item?.finalEvaluationId),
  trainingTheme: toText(item?.trainingTheme),
  targetCompetency: toText(item?.targetCompetency),
  reason: toText(item?.reason),
  priority: toText(item?.priority),
  status: toText(item?.status),
  note: toText(item?.note),
  finalScore: toNullableNumber(item?.finalScore),
  predicate: toText(item?.predicate),
  createdAt: item?.createdAt == null ? null : toText(item?.createdAt),
  updatedAt: item?.updatedAt == null ? null : toText(item?.updatedAt)
});

const normalizeTalent = (item: any): KinerjaTalentPoolRecord => ({
  id: toNumber(item?.id),
  periodeId: toNumber(item?.periodeId),
  periodeName: toText(item?.periodeName),
  employeeId: toNumber(item?.employeeId),
  employeeName: toText(item?.employeeName),
  finalEvaluationId: toNullableNumber(item?.finalEvaluationId),
  talentCategory: toText(item?.talentCategory),
  readinessLevel: toText(item?.readinessLevel),
  reason: toText(item?.reason),
  status: toText(item?.status),
  note: toText(item?.note),
  finalScore: toNullableNumber(item?.finalScore),
  predicate: toText(item?.predicate),
  createdAt: item?.createdAt == null ? null : toText(item?.createdAt),
  updatedAt: item?.updatedAt == null ? null : toText(item?.updatedAt)
});

export const fetchKinerjaRewardRecommendations = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<KinerjaRewardRecommendationRecord[]>>("/kinerja/hr/reward-recommendations", { params });
  return Array.isArray(response.data.data) ? response.data.data.map(normalizeReward) : [];
};
export const createKinerjaRewardRecommendation = async (payload: KinerjaRewardRecommendationPayload) => api.post<ApiResponse<{ id: number }>>("/kinerja/hr/reward-recommendations", payload);
export const updateKinerjaRewardRecommendation = async (id: number, payload: KinerjaRewardRecommendationPayload) => api.put<ApiResponse<null>>(`/kinerja/hr/reward-recommendations/${id}`, payload);
export const generateKinerjaRewardRecommendations = async (periodeId: number) => api.post<ApiResponse<{ processed: number }>>("/kinerja/hr/reward-recommendations/generate", { periodeId });

export const fetchKinerjaCoachingRecommendations = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<KinerjaCoachingRecommendationRecord[]>>("/kinerja/hr/coaching-recommendations", { params });
  return Array.isArray(response.data.data) ? response.data.data.map(normalizeCoaching) : [];
};
export const createKinerjaCoachingRecommendation = async (payload: KinerjaCoachingRecommendationPayload) => api.post<ApiResponse<{ id: number }>>("/kinerja/hr/coaching-recommendations", payload);
export const updateKinerjaCoachingRecommendation = async (id: number, payload: KinerjaCoachingRecommendationPayload) => api.put<ApiResponse<null>>(`/kinerja/hr/coaching-recommendations/${id}`, payload);
export const generateKinerjaCoachingRecommendations = async (periodeId: number) => api.post<ApiResponse<{ processed: number }>>("/kinerja/hr/coaching-recommendations/generate", { periodeId });

export const fetchKinerjaTrainingRecommendations = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<KinerjaTrainingRecommendationRecord[]>>("/kinerja/hr/training-recommendations", { params });
  return Array.isArray(response.data.data) ? response.data.data.map(normalizeTraining) : [];
};
export const createKinerjaTrainingRecommendation = async (payload: KinerjaTrainingRecommendationPayload) => api.post<ApiResponse<{ id: number }>>("/kinerja/hr/training-recommendations", payload);
export const updateKinerjaTrainingRecommendation = async (id: number, payload: KinerjaTrainingRecommendationPayload) => api.put<ApiResponse<null>>(`/kinerja/hr/training-recommendations/${id}`, payload);
export const generateKinerjaTrainingRecommendations = async (periodeId: number) => api.post<ApiResponse<{ processed: number }>>("/kinerja/hr/training-recommendations/generate", { periodeId });

export const fetchKinerjaTalentPools = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<KinerjaTalentPoolRecord[]>>("/kinerja/hr/talent-pool", { params });
  return Array.isArray(response.data.data) ? response.data.data.map(normalizeTalent) : [];
};
export const createKinerjaTalentPool = async (payload: KinerjaTalentPoolPayload) => api.post<ApiResponse<{ id: number }>>("/kinerja/hr/talent-pool", payload);
export const updateKinerjaTalentPool = async (id: number, payload: KinerjaTalentPoolPayload) => api.put<ApiResponse<null>>(`/kinerja/hr/talent-pool/${id}`, payload);
export const generateKinerjaTalentPools = async (periodeId: number) => api.post<ApiResponse<{ processed: number }>>("/kinerja/hr/talent-pool/generate", { periodeId });
