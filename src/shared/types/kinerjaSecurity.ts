export type KinerjaAccessMatrixRecord = {
  id: number;
  roleName: string;
  moduleName: string;
  canView: boolean;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  canApprove: boolean;
  canExport: boolean;
  note: string;
  createdAt: string | null;
  updatedAt: string | null;
};

export type KinerjaAccessMatrixPayload = {
  roleName: "super_admin" | "admin_satker" | "kepala_satker" | "kasubbag_umum" | "ketua_tim" | "pejabat_penilai" | "pegawai" | "reviewer";
  moduleName: string;
  canView: boolean;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  canApprove: boolean;
  canExport: boolean;
  note?: string;
};

export type KinerjaSecuritySettingRecord = {
  id: number;
  settingKey: string;
  settingLabel: string;
  settingType: "string" | "number" | "boolean" | string;
  settingValue: string;
  note: string;
  createdAt: string | null;
  updatedAt: string | null;
};

export type KinerjaSecuritySettingPayload = {
  settingLabel: string;
  settingType: "string" | "number" | "boolean";
  settingValue: string;
  note?: string;
};

export type KinerjaBackupLogRecord = {
  id: number;
  backupType: "full" | "database" | "uploads" | "configuration" | "audit" | string;
  backupLabel: string;
  backupDate: string;
  fileName: string;
  filePath: string;
  fileSizeBytes: number | null;
  status: "draft" | "running" | "completed" | "failed" | "restored" | string;
  note: string;
  createdById: number | null;
  createdByName: string;
  restoredById: number | null;
  restoredByName: string;
  restoredAt: string | null;
  createdAt: string | null;
  updatedAt: string | null;
};

export type KinerjaBackupLogPayload = {
  backupType: "full" | "database" | "uploads" | "configuration" | "audit";
  backupLabel: string;
  backupDate?: string;
  status: "draft" | "running" | "completed" | "failed" | "restored";
  fileName?: string;
  filePath?: string;
  note?: string;
};

export type KinerjaBackupCompletePayload = {
  status: "running" | "completed" | "failed" | "restored";
  fileName?: string;
  filePath?: string;
  note?: string;
};

export type KinerjaAuditTrailRecord = {
  id: number;
  moduleName: string;
  actionName: string;
  referenceType: string;
  referenceId: number | null;
  beforeJson: string | null;
  afterJson: string | null;
  actorEmployeeId: number | null;
  actorName: string;
  ipAddress: string;
  userAgent: string;
  createdAt: string | null;
};

export type KinerjaSessionLogRecord = {
  id: number;
  accountId: number | null;
  employeeId: number | null;
  actorName: string;
  roleName: string;
  eventType: string;
  targetModule: string;
  ipAddress: string;
  userAgent: string;
  metadataJson: string | null;
  createdAt: string | null;
};
