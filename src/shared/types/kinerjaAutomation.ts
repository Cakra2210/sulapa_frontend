export type KinerjaEvaluatorMappingStatus = "aktif" | "arsip";
export type KinerjaEvaluatorMappingSource = "manual" | "sinkron_tim";

export type KinerjaEvaluatorMappingRecord = {
  id: number;
  periodeId: number;
  periodeName: string;
  pegawaiId: number;
  pegawaiName: string;
  timKerjaId: number | null;
  timKerjaName: string;
  penilaiPegawaiId: number | null;
  penilaiPegawaiName: string;
  reviewerPegawaiId: number | null;
  reviewerPegawaiName: string;
  sourceType: KinerjaEvaluatorMappingSource | string;
  note: string;
  status: KinerjaEvaluatorMappingStatus | string;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type KinerjaEvaluatorMappingPayload = {
  periodeId: number;
  pegawaiId: number;
  timKerjaId: number | null;
  penilaiPegawaiId: number | null;
  reviewerPegawaiId: number | null;
  sourceType: KinerjaEvaluatorMappingSource;
  note: string;
  status: KinerjaEvaluatorMappingStatus;
};

export type KinerjaAutomationLogRecord = {
  id: number;
  periodeId: number | null;
  periodeName: string;
  processCode: string;
  processName: string;
  parameterJson: Record<string, unknown> | string | null;
  resultJson: Record<string, unknown> | string | null;
  processedBy: number | null;
  processedByName: string;
  processedAt?: string | null;
};

export type KinerjaSyncEvaluatorPayload = {
  periodeId: number;
  timKerjaId: number | null;
  replaceManual: boolean;
};

export type KinerjaGenerateIkiBulkPayload = {
  periodeId: number;
  timKerjaId: number | null;
  replaceExisting: boolean;
};

export type KinerjaGeneratePeriodicTargetBulkPayload = {
  periodeId: number;
  targetType: "bulanan" | "triwulan" | "semester";
  replaceExisting: boolean;
};

export type KinerjaGenerateOverdueNotificationPayload = {
  periodeId: number;
};

export type KinerjaAutomationResult = {
  totalCandidates?: number;
  totalMappings?: number;
  affectedEmployees?: number;
  totalIki?: number;
  generated?: number;
  updated?: number;
  skipped?: number;
  generatedForIki?: number;
  skippedIki?: number;
  generatedTargets?: number;
  overdueAssignments?: number;
  overdueTargets?: number;
  createdNotifications?: number;
  targetType?: string;
  replaceExisting?: boolean;
  replaceManual?: boolean;
  processed?: number;
};
