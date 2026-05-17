import { api } from "@/shared/api/client";
import { ApiResponse } from "@/shared/types";
import {
  KinerjaAutomationLogRecord,
  KinerjaAutomationResult,
  KinerjaEvaluatorMappingPayload,
  KinerjaEvaluatorMappingRecord,
  KinerjaGenerateIkiBulkPayload,
  KinerjaGenerateOverdueNotificationPayload,
  KinerjaGeneratePeriodicTargetBulkPayload,
  KinerjaSyncEvaluatorPayload
} from "@/shared/types/kinerjaAutomation";

const toNumber = (value: unknown, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const toText = (value: unknown) => String(value || "");

const normalizeMapping = (item: any): KinerjaEvaluatorMappingRecord => ({
  id: toNumber(item?.id),
  periodeId: toNumber(item?.periodeId),
  periodeName: toText(item?.periodeName),
  pegawaiId: toNumber(item?.pegawaiId),
  pegawaiName: toText(item?.pegawaiName),
  timKerjaId: item?.timKerjaId == null ? null : toNumber(item?.timKerjaId),
  timKerjaName: toText(item?.timKerjaName),
  penilaiPegawaiId: item?.penilaiPegawaiId == null ? null : toNumber(item?.penilaiPegawaiId),
  penilaiPegawaiName: toText(item?.penilaiPegawaiName),
  reviewerPegawaiId: item?.reviewerPegawaiId == null ? null : toNumber(item?.reviewerPegawaiId),
  reviewerPegawaiName: toText(item?.reviewerPegawaiName),
  sourceType: toText(item?.sourceType),
  note: toText(item?.note),
  status: toText(item?.status),
  createdAt: item?.createdAt == null ? null : toText(item?.createdAt),
  updatedAt: item?.updatedAt == null ? null : toText(item?.updatedAt)
});

const normalizeLog = (item: any): KinerjaAutomationLogRecord => ({
  id: toNumber(item?.id),
  periodeId: item?.periodeId == null ? null : toNumber(item?.periodeId),
  periodeName: toText(item?.periodeName),
  processCode: toText(item?.processCode),
  processName: toText(item?.processName),
  parameterJson: item?.parameterJson ?? null,
  resultJson: item?.resultJson ?? null,
  processedBy: item?.processedBy == null ? null : toNumber(item?.processedBy),
  processedByName: toText(item?.processedByName),
  processedAt: item?.processedAt == null ? null : toText(item?.processedAt)
});

const normalizeResult = (item: any): KinerjaAutomationResult => ({
  totalCandidates: item?.totalCandidates == null ? undefined : toNumber(item?.totalCandidates),
  totalMappings: item?.totalMappings == null ? undefined : toNumber(item?.totalMappings),
  affectedEmployees: item?.affectedEmployees == null ? undefined : toNumber(item?.affectedEmployees),
  totalIki: item?.totalIki == null ? undefined : toNumber(item?.totalIki),
  generated: item?.generated == null ? undefined : toNumber(item?.generated),
  updated: item?.updated == null ? undefined : toNumber(item?.updated),
  skipped: item?.skipped == null ? undefined : toNumber(item?.skipped),
  generatedForIki: item?.generatedForIki == null ? undefined : toNumber(item?.generatedForIki),
  skippedIki: item?.skippedIki == null ? undefined : toNumber(item?.skippedIki),
  generatedTargets: item?.generatedTargets == null ? undefined : toNumber(item?.generatedTargets),
  overdueAssignments: item?.overdueAssignments == null ? undefined : toNumber(item?.overdueAssignments),
  overdueTargets: item?.overdueTargets == null ? undefined : toNumber(item?.overdueTargets),
  createdNotifications: item?.createdNotifications == null ? undefined : toNumber(item?.createdNotifications),
  targetType: item?.targetType == null ? undefined : toText(item?.targetType),
  replaceExisting: item?.replaceExisting == null ? undefined : Boolean(item?.replaceExisting),
  replaceManual: item?.replaceManual == null ? undefined : Boolean(item?.replaceManual),
  processed: item?.processed == null ? undefined : toNumber(item?.processed)
});

export const fetchKinerjaEvaluatorMappings = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<KinerjaEvaluatorMappingRecord[]>>("/kinerja/automation/evaluator-mappings", { params });
  return Array.isArray(response.data.data) ? response.data.data.map(normalizeMapping) : [];
};

export const createKinerjaEvaluatorMapping = async (payload: KinerjaEvaluatorMappingPayload) => {
  const response = await api.post<ApiResponse<{ id: number }>>("/kinerja/automation/evaluator-mappings", payload);
  return response.data;
};

export const updateKinerjaEvaluatorMapping = async (id: number, payload: KinerjaEvaluatorMappingPayload) => {
  const response = await api.put<ApiResponse<null>>(`/kinerja/automation/evaluator-mappings/${id}`, payload);
  return response.data;
};

export const deleteKinerjaEvaluatorMapping = async (id: number) => {
  const response = await api.delete<ApiResponse<null>>(`/kinerja/automation/evaluator-mappings/${id}`);
  return response.data;
};

export const syncKinerjaEvaluatorMappings = async (payload: KinerjaSyncEvaluatorPayload) => {
  const response = await api.post<ApiResponse<KinerjaAutomationResult>>("/kinerja/automation/evaluator-mappings/sync", payload);
  return normalizeResult(response.data.data || {});
};

export const generateKinerjaIkiBulk = async (payload: KinerjaGenerateIkiBulkPayload) => {
  const response = await api.post<ApiResponse<KinerjaAutomationResult>>("/kinerja/automation/generate-iki", payload);
  return normalizeResult(response.data.data || {});
};

export const generateKinerjaPeriodicTargetsBulk = async (payload: KinerjaGeneratePeriodicTargetBulkPayload) => {
  const response = await api.post<ApiResponse<KinerjaAutomationResult>>("/kinerja/automation/generate-periodic-targets", payload);
  return normalizeResult(response.data.data || {});
};

export const generateKinerjaOverdueNotifications = async (payload: KinerjaGenerateOverdueNotificationPayload) => {
  const response = await api.post<ApiResponse<KinerjaAutomationResult>>("/kinerja/automation/generate-overdue-notifications", payload);
  return normalizeResult(response.data.data || {});
};

export const fetchKinerjaAutomationLogs = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<KinerjaAutomationLogRecord[]>>("/kinerja/automation/logs", { params });
  return Array.isArray(response.data.data) ? response.data.data.map(normalizeLog) : [];
};
