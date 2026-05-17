import { api } from "@/shared/api/client";
import { ApiResponse } from "@/shared/types";
import {
  KinerjaCalibrationItemPayload,
  KinerjaCalibrationPayload,
  KinerjaCalibrationRecord,
  KinerjaFinalEvaluationPayload,
  KinerjaFinalEvaluationRecord,
  KinerjaMidyearEvaluationPayload,
  KinerjaMidyearEvaluationRecord,
  KinerjaPolicyFormulaPayload,
  KinerjaPolicyFormulaRecord,
  KinerjaPolicyPayload,
  KinerjaPolicyRecord,
  KinerjaPredicatePayload,
  KinerjaPredicateRecord
} from "@/shared/types/kinerjaEvaluation";

const toNumber = (value: unknown) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const toText = (value: unknown) => String(value || "");

const normalizePolicy = (item: any): KinerjaPolicyRecord => ({
  id: toNumber(item?.id),
  periodeId: item?.periodeId == null ? null : toNumber(item?.periodeId),
  periodeName: toText(item?.periodeName),
  policyName: toText(item?.policyName),
  version: toText(item?.version),
  effectiveDate: toText(item?.effectiveDate),
  status: toText(item?.status),
  note: toText(item?.note),
  createdAt: item?.createdAt == null ? null : toText(item?.createdAt),
  updatedAt: item?.updatedAt == null ? null : toText(item?.updatedAt)
});

const normalizeFormula = (item: any): KinerjaPolicyFormulaRecord => ({
  id: toNumber(item?.id),
  policyId: toNumber(item?.policyId),
  policyName: toText(item?.policyName),
  component: toText(item?.component),
  jobType: toText(item?.jobType),
  weight: item?.weight == null ? null : toNumber(item?.weight),
  formula: toText(item?.formula),
  minScore: item?.minScore == null ? null : toNumber(item?.minScore),
  maxScore: item?.maxScore == null ? null : toNumber(item?.maxScore),
  roundingType: toText(item?.roundingType),
  penalty: item?.penalty == null ? null : toNumber(item?.penalty),
  bonus: item?.bonus == null ? null : toNumber(item?.bonus),
  status: toText(item?.status)
});

const normalizePredicate = (item: any): KinerjaPredicateRecord => ({
  id: toNumber(item?.id),
  policyId: toNumber(item?.policyId),
  policyName: toText(item?.policyName),
  minScore: toNumber(item?.minScore),
  maxScore: toNumber(item?.maxScore),
  predicateName: toText(item?.predicateName),
  recommendation: toText(item?.recommendation),
  status: toText(item?.status)
});

const normalizeMidyear = (item: any): KinerjaMidyearEvaluationRecord => ({
  id: toNumber(item?.id),
  periodeId: toNumber(item?.periodeId),
  periodeName: toText(item?.periodeName),
  employeeId: toNumber(item?.employeeId),
  employeeName: toText(item?.employeeName),
  evaluatorId: toNumber(item?.evaluatorId),
  evaluatorName: toText(item?.evaluatorName),
  policyId: item?.policyId == null ? null : toNumber(item?.policyId),
  policyName: toText(item?.policyName),
  achievementSummary: toText(item?.achievementSummary),
  obstacles: toText(item?.obstacles),
  improvementPlan: toText(item?.improvementPlan),
  temporaryScore: item?.temporaryScore == null ? null : toNumber(item?.temporaryScore),
  evaluatorNote: toText(item?.evaluatorNote),
  evaluationDate: toText(item?.evaluationDate),
  status: toText(item?.status)
});

const normalizeFinal = (item: any): KinerjaFinalEvaluationRecord => ({
  id: toNumber(item?.id),
  periodeId: toNumber(item?.periodeId),
  periodeName: toText(item?.periodeName),
  employeeId: toNumber(item?.employeeId),
  employeeName: toText(item?.employeeName),
  evaluatorId: toNumber(item?.evaluatorId),
  evaluatorName: toText(item?.evaluatorName),
  policyId: item?.policyId == null ? null : toNumber(item?.policyId),
  policyName: toText(item?.policyName),
  ikuScore: item?.ikuScore == null ? null : toNumber(item?.ikuScore),
  ikiScore: item?.ikiScore == null ? null : toNumber(item?.ikiScore),
  assignmentScore: item?.assignmentScore == null ? null : toNumber(item?.assignmentScore),
  activityScore: item?.activityScore == null ? null : toNumber(item?.activityScore),
  behaviorScore: item?.behaviorScore == null ? null : toNumber(item?.behaviorScore),
  finalScore: item?.finalScore == null ? null : toNumber(item?.finalScore),
  predicate: toText(item?.predicate),
  evaluatorNote: toText(item?.evaluatorNote),
  evaluationDate: toText(item?.evaluationDate),
  status: toText(item?.status)
});

const normalizeCalibration = (item: any): KinerjaCalibrationRecord => ({
  id: toNumber(item?.id),
  periodeId: toNumber(item?.periodeId),
  periodeName: toText(item?.periodeName),
  sessionName: toText(item?.sessionName),
  calibrationDate: toText(item?.calibrationDate),
  chairpersonId: toNumber(item?.chairpersonId),
  chairpersonName: toText(item?.chairpersonName),
  note: toText(item?.note),
  status: toText(item?.status),
  totalItems: toNumber(item?.totalItems),
  items: Array.isArray(item?.items)
    ? item.items.map((row: any) => ({
        id: toNumber(row?.id),
        evaluationId: toNumber(row?.evaluationId),
        employeeId: toNumber(row?.employeeId),
        employeeName: toText(row?.employeeName),
        previousScore: row?.previousScore == null ? null : toNumber(row?.previousScore),
        adjustedScore: row?.adjustedScore == null ? null : toNumber(row?.adjustedScore),
        reason: toText(row?.reason),
        reviewerId: row?.reviewerId == null ? null : toNumber(row?.reviewerId),
        reviewerName: toText(row?.reviewerName),
        predicate: toText(row?.predicate)
      }))
    : []
});

export const fetchKinerjaPolicies = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<KinerjaPolicyRecord[]>>("/kinerja/evaluation/policies", { params });
  return Array.isArray(response.data.data) ? response.data.data.map(normalizePolicy) : [];
};

export const createKinerjaPolicy = async (payload: KinerjaPolicyPayload) => {
  const response = await api.post<ApiResponse<{ id: number }>>("/kinerja/evaluation/policies", payload);
  return response.data;
};

export const updateKinerjaPolicy = async (id: number, payload: KinerjaPolicyPayload) => {
  const response = await api.put<ApiResponse<null>>(`/kinerja/evaluation/policies/${id}`, payload);
  return response.data;
};

export const activateKinerjaPolicy = async (id: number) => {
  const response = await api.post<ApiResponse<null>>(`/kinerja/evaluation/policies/${id}/activate`);
  return response.data;
};

export const fetchKinerjaPolicyFormulas = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<KinerjaPolicyFormulaRecord[]>>("/kinerja/evaluation/formulas", { params });
  return Array.isArray(response.data.data) ? response.data.data.map(normalizeFormula) : [];
};

export const createKinerjaPolicyFormula = async (payload: KinerjaPolicyFormulaPayload) => {
  const response = await api.post<ApiResponse<{ id: number }>>("/kinerja/evaluation/formulas", payload);
  return response.data;
};

export const updateKinerjaPolicyFormula = async (id: number, payload: KinerjaPolicyFormulaPayload) => {
  const response = await api.put<ApiResponse<null>>(`/kinerja/evaluation/formulas/${id}`, payload);
  return response.data;
};

export const fetchKinerjaPredicates = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<KinerjaPredicateRecord[]>>("/kinerja/evaluation/predicates", { params });
  return Array.isArray(response.data.data) ? response.data.data.map(normalizePredicate) : [];
};

export const createKinerjaPredicate = async (payload: KinerjaPredicatePayload) => {
  const response = await api.post<ApiResponse<{ id: number }>>("/kinerja/evaluation/predicates", payload);
  return response.data;
};

export const updateKinerjaPredicate = async (id: number, payload: KinerjaPredicatePayload) => {
  const response = await api.put<ApiResponse<null>>(`/kinerja/evaluation/predicates/${id}`, payload);
  return response.data;
};

export const fetchKinerjaMidyearEvaluations = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<KinerjaMidyearEvaluationRecord[]>>("/kinerja/evaluation/midyear", { params });
  return Array.isArray(response.data.data) ? response.data.data.map(normalizeMidyear) : [];
};

export const createKinerjaMidyearEvaluation = async (payload: KinerjaMidyearEvaluationPayload) => {
  const response = await api.post<ApiResponse<{ id: number }>>("/kinerja/evaluation/midyear", payload);
  return response.data;
};

export const updateKinerjaMidyearEvaluation = async (id: number, payload: KinerjaMidyearEvaluationPayload) => {
  const response = await api.put<ApiResponse<null>>(`/kinerja/evaluation/midyear/${id}`, payload);
  return response.data;
};

export const finalizeKinerjaMidyearEvaluation = async (id: number) => {
  const response = await api.post<ApiResponse<null>>(`/kinerja/evaluation/midyear/${id}/finalize`);
  return response.data;
};

export const fetchKinerjaFinalEvaluations = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<KinerjaFinalEvaluationRecord[]>>("/kinerja/evaluation/final", { params });
  return Array.isArray(response.data.data) ? response.data.data.map(normalizeFinal) : [];
};

export const generateKinerjaFinalEvaluations = async (payload: { periodeId: number; policyId?: number | null; evaluatorId?: number | null; evaluationDate?: string }) => {
  const response = await api.post<ApiResponse<{ processed: number }>>("/kinerja/evaluation/final/generate", payload);
  return response.data;
};

export const updateKinerjaFinalEvaluation = async (id: number, payload: KinerjaFinalEvaluationPayload) => {
  const response = await api.put<ApiResponse<null>>(`/kinerja/evaluation/final/${id}`, payload);
  return response.data;
};

export const finalizeKinerjaFinalEvaluation = async (id: number) => {
  const response = await api.post<ApiResponse<null>>(`/kinerja/evaluation/final/${id}/finalize`);
  return response.data;
};

export const fetchKinerjaCalibrations = async () => {
  const response = await api.get<ApiResponse<KinerjaCalibrationRecord[]>>("/kinerja/evaluation/calibrations");
  return Array.isArray(response.data.data) ? response.data.data.map(normalizeCalibration) : [];
};

export const createKinerjaCalibration = async (payload: KinerjaCalibrationPayload) => {
  const response = await api.post<ApiResponse<{ id: number }>>("/kinerja/evaluation/calibrations", payload);
  return response.data;
};

export const updateKinerjaCalibration = async (id: number, payload: KinerjaCalibrationPayload) => {
  const response = await api.put<ApiResponse<null>>(`/kinerja/evaluation/calibrations/${id}`, payload);
  return response.data;
};

export const createKinerjaCalibrationItem = async (id: number, payload: KinerjaCalibrationItemPayload) => {
  const response = await api.post<ApiResponse<{ id: number }>>(`/kinerja/evaluation/calibrations/${id}/items`, payload);
  return response.data;
};

export const updateKinerjaCalibrationItem = async (id: number, itemId: number, payload: KinerjaCalibrationItemPayload) => {
  const response = await api.put<ApiResponse<null>>(`/kinerja/evaluation/calibrations/${id}/items/${itemId}`, payload);
  return response.data;
};

export const closeKinerjaCalibration = async (id: number) => {
  const response = await api.post<ApiResponse<null>>(`/kinerja/evaluation/calibrations/${id}/close`);
  return response.data;
};
