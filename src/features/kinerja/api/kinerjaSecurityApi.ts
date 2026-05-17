import { api } from "@/shared/api/client";
import { ApiResponse } from "@/shared/types";
import {
  KinerjaAccessMatrixPayload,
  KinerjaAccessMatrixRecord,
  KinerjaAuditTrailRecord,
  KinerjaBackupCompletePayload,
  KinerjaBackupLogPayload,
  KinerjaBackupLogRecord,
  KinerjaSecuritySettingPayload,
  KinerjaSecuritySettingRecord,
  KinerjaSessionLogRecord
} from "@/shared/types/kinerjaSecurity";

const toNumber = (value: unknown, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const toNullableNumber = (value: unknown) => (value === null || value === undefined || value === "" ? null : toNumber(value));
const toText = (value: unknown, fallback = "") => (typeof value === "string" ? value : fallback);

const normalizeAccess = (item: any): KinerjaAccessMatrixRecord => ({
  id: toNumber(item?.id),
  roleName: toText(item?.roleName, "pegawai"),
  moduleName: toText(item?.moduleName, "dashboard"),
  canView: Boolean(item?.canView),
  canCreate: Boolean(item?.canCreate),
  canUpdate: Boolean(item?.canUpdate),
  canDelete: Boolean(item?.canDelete),
  canApprove: Boolean(item?.canApprove),
  canExport: Boolean(item?.canExport),
  note: toText(item?.note),
  createdAt: item?.createdAt == null ? null : toText(item?.createdAt),
  updatedAt: item?.updatedAt == null ? null : toText(item?.updatedAt)
});

const normalizeSetting = (item: any): KinerjaSecuritySettingRecord => ({
  id: toNumber(item?.id),
  settingKey: toText(item?.settingKey),
  settingLabel: toText(item?.settingLabel),
  settingType: toText(item?.settingType, "string"),
  settingValue: toText(item?.settingValue),
  note: toText(item?.note),
  createdAt: item?.createdAt == null ? null : toText(item?.createdAt),
  updatedAt: item?.updatedAt == null ? null : toText(item?.updatedAt)
});

const normalizeBackup = (item: any): KinerjaBackupLogRecord => ({
  id: toNumber(item?.id),
  backupType: toText(item?.backupType, "database"),
  backupLabel: toText(item?.backupLabel),
  backupDate: toText(item?.backupDate),
  fileName: toText(item?.fileName),
  filePath: toText(item?.filePath),
  fileSizeBytes: toNullableNumber(item?.fileSizeBytes),
  status: toText(item?.status, "draft"),
  note: toText(item?.note),
  createdById: toNullableNumber(item?.createdById),
  createdByName: toText(item?.createdByName, "-"),
  restoredById: toNullableNumber(item?.restoredById),
  restoredByName: toText(item?.restoredByName, "-"),
  restoredAt: item?.restoredAt == null ? null : toText(item?.restoredAt),
  createdAt: item?.createdAt == null ? null : toText(item?.createdAt),
  updatedAt: item?.updatedAt == null ? null : toText(item?.updatedAt)
});

const normalizeAudit = (item: any): KinerjaAuditTrailRecord => ({
  id: toNumber(item?.id),
  moduleName: toText(item?.moduleName, "-"),
  actionName: toText(item?.actionName, "-"),
  referenceType: toText(item?.referenceType),
  referenceId: toNullableNumber(item?.referenceId),
  beforeJson: item?.beforeJson == null ? null : toText(item?.beforeJson),
  afterJson: item?.afterJson == null ? null : toText(item?.afterJson),
  actorEmployeeId: toNullableNumber(item?.actorEmployeeId),
  actorName: toText(item?.actorName, "-"),
  ipAddress: toText(item?.ipAddress, "-"),
  userAgent: toText(item?.userAgent, "-"),
  createdAt: item?.createdAt == null ? null : toText(item?.createdAt)
});

const normalizeSession = (item: any): KinerjaSessionLogRecord => ({
  id: toNumber(item?.id),
  accountId: toNullableNumber(item?.accountId),
  employeeId: toNullableNumber(item?.employeeId),
  actorName: toText(item?.actorName, "-"),
  roleName: toText(item?.roleName, "-"),
  eventType: toText(item?.eventType, "-"),
  targetModule: toText(item?.targetModule, "-"),
  ipAddress: toText(item?.ipAddress, "-"),
  userAgent: toText(item?.userAgent, "-"),
  metadataJson: item?.metadataJson == null ? null : toText(item?.metadataJson),
  createdAt: item?.createdAt == null ? null : toText(item?.createdAt)
});

export const fetchKinerjaAuditTrails = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<KinerjaAuditTrailRecord[]>>("/kinerja/security/audit-trails", { params });
  return Array.isArray(response.data.data) ? response.data.data.map(normalizeAudit) : [];
};

export const fetchKinerjaAccessMatrix = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<KinerjaAccessMatrixRecord[]>>("/kinerja/security/access-matrix", { params });
  return Array.isArray(response.data.data) ? response.data.data.map(normalizeAccess) : [];
};

export const createKinerjaAccessMatrix = async (payload: KinerjaAccessMatrixPayload) => {
  const response = await api.post<ApiResponse<{ id: number }>>("/kinerja/security/access-matrix", payload);
  return response.data;
};

export const updateKinerjaAccessMatrix = async (id: number, payload: KinerjaAccessMatrixPayload) => {
  const response = await api.put<ApiResponse<null>>(`/kinerja/security/access-matrix/${id}`, payload);
  return response.data;
};

export const fetchKinerjaSecuritySettings = async () => {
  const response = await api.get<ApiResponse<KinerjaSecuritySettingRecord[]>>("/kinerja/security/settings");
  return Array.isArray(response.data.data) ? response.data.data.map(normalizeSetting) : [];
};

export const updateKinerjaSecuritySetting = async (key: string, payload: KinerjaSecuritySettingPayload) => {
  const response = await api.put<ApiResponse<null>>(`/kinerja/security/settings/${key}`, payload);
  return response.data;
};

export const fetchKinerjaBackupLogs = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<KinerjaBackupLogRecord[]>>("/kinerja/security/backups", { params });
  return Array.isArray(response.data.data) ? response.data.data.map(normalizeBackup) : [];
};

export const createKinerjaBackupLog = async (payload: KinerjaBackupLogPayload) => {
  const response = await api.post<ApiResponse<{ id: number }>>("/kinerja/security/backups", payload);
  return response.data;
};

export const completeKinerjaBackupLog = async (id: number, payload: KinerjaBackupCompletePayload) => {
  const response = await api.post<ApiResponse<null>>(`/kinerja/security/backups/${id}/complete`, payload);
  return response.data;
};

export const restoreKinerjaBackupLog = async (id: number, payload: { note?: string } = {}) => {
  const response = await api.post<ApiResponse<null>>(`/kinerja/security/backups/${id}/restore`, payload);
  return response.data;
};

export const fetchKinerjaSessionLogs = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<KinerjaSessionLogRecord[]>>("/kinerja/security/session-logs", { params });
  return Array.isArray(response.data.data) ? response.data.data.map(normalizeSession) : [];
};
