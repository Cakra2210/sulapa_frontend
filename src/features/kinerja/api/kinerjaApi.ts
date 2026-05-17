import { api } from "@/shared/api/client";
import { getStoredAuthSession, isStoredSessionExpired } from "@/shared/auth/sessionStorage";
import {
  ApiResponse,
  KinerjaActivityHistoryDetail,
  KinerjaActivityHistoryRecord,
  KinerjaActivityReport,
  KinerjaActivityReportDetail,
  KinerjaActivityReportDetailItem,
  KinerjaActivityReportRecord,
  KinerjaApprovalStageStatus,
  KinerjaAssignmentPayload,
  KinerjaAssignmentRecord,
  KinerjaBootstrap,
  KinerjaCascadingIkuPayload,
  KinerjaCascadingIkuRecord,
  KinerjaDialogAwalPayload,
  KinerjaDialogAwalRecord,
  KinerjaEvidencePayload,
  KinerjaEvidenceRecord,
  KinerjaEvidenceUploadPayload,
  KinerjaEvidenceVersionRecord,
  KinerjaDashboardOverview,
  KinerjaFeedbackPayload,
  KinerjaFeedbackRecord,
  KinerjaIkuSatkerPayload,
  KinerjaIkuSatkerRecord,
  KinerjaIkiPegawaiPayload,
  KinerjaIkiPegawaiRecord,
  KinerjaLogbookPayload,
  KinerjaLogbookRecord,
  KinerjaLookups,
  KinerjaMonitoringAssignment,
  KinerjaMonitoringLogbook,
  KinerjaNotificationRecord,
  KinerjaReadStatus,
  KinerjaRealizationPayload,
  KinerjaRealizationRecord,
  KinerjaRiskMonitoring,
  KinerjaRiskRecord,
  KinerjaRecommendationRecap,
  KinerjaRecommendationRecord,
  KinerjaRecommendationReviewPayload,
  KinerjaTargetPeriodikPayload,
  KinerjaTargetPeriodikRecord,
  KinerjaTeamPayload,
  KinerjaTeamRecord,
  KinerjaUnit
} from "@/shared/types";

const toNumber = (value: unknown, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const toText = (value: unknown, fallback = "") => (typeof value === "string" ? value : fallback);

const defaultData: KinerjaBootstrap = {
  summary: {
    totalEmployees: 0,
    totalUnits: 0,
    totalTeams: 0,
    totalAssignments: 0,
    totalLogbooks: 0
  },
  employeePreview: [],
  workUnitPreview: [],
  teamPreview: [],
  assignmentPreview: [],
  logbookPreview: [],
  recommendationPreview: [],
  reportPreview: [],
  activityTimeline: []
};

const normalizeTeamRecord = (item: Partial<KinerjaTeamRecord> | null | undefined): KinerjaTeamRecord => ({
  id: toNumber(item?.id),
  workUnitId: item?.workUnitId == null ? null : toNumber(item.workUnitId),
  workUnitName: toText(item?.workUnitName),
  teamName: toText(item?.teamName),
  leaderEmployeeId: item?.leaderEmployeeId == null ? null : toNumber(item.leaderEmployeeId),
  leaderName: toText(item?.leaderName),
  focus: toText(item?.focus),
  status: (toText(item?.status) || "aktif") as KinerjaTeamRecord["status"],
  formedDate: item?.formedDate == null ? null : toText(item.formedDate),
  totalMembers: toNumber(item?.totalMembers),
  memberIds: Array.isArray(item?.memberIds) ? item.memberIds.map((row) => toNumber(row)) : [],
  memberNames: Array.isArray(item?.memberNames) ? item.memberNames.map((row) => toText(row)) : []
});

const normalizeAssignmentRecord = (
  item: Partial<KinerjaAssignmentRecord> | null | undefined
): KinerjaAssignmentRecord => ({
  id: toNumber(item?.id),
  employeeId: toNumber(item?.employeeId),
  employeeName: toText(item?.employeeName),
  periodeId: item?.periodeId == null ? null : toNumber(item.periodeId),
  periodeName: toText(item?.periodeName),
  teamId: item?.teamId == null ? null : toNumber(item.teamId),
  teamName: toText(item?.teamName),
  indicatorId: item?.indicatorId == null ? null : toNumber(item.indicatorId),
  indicatorName: toText(item?.indicatorName),
  activityId: item?.activityId == null ? null : toNumber(item.activityId),
  activityName: toText(item?.activityName),
  taskType: (toText(item?.taskType) || "individu") as KinerjaAssignmentRecord["taskType"],
  title: toText(item?.title),
  startDate: item?.startDate == null ? null : toText(item.startDate),
  endDate: item?.endDate == null ? null : toText(item.endDate),
  priority: (toText(item?.priority) || "sedang") as KinerjaAssignmentRecord["priority"],
  outputTarget: toText(item?.outputTarget),
  targetUnitId: (item as any)?.targetUnitId == null ? null : toNumber((item as any).targetUnitId),
  targetUnitName: toText((item as any)?.targetUnitName),
  workRegion: toText(item?.workRegion),
  status: (toText(item?.status) || "draft") as KinerjaAssignmentRecord["status"],
  isAdditionalAssignment: Boolean((item as any)?.isAdditionalAssignment),
  progress: toNumber(item?.progress),
  note: toText(item?.note),
  completedAt: (item as any)?.completedAt == null ? null : toText((item as any).completedAt),
  lastActivityDate: (item as any)?.lastActivityDate == null ? null : toText((item as any).lastActivityDate),
  lastActivityAt: (item as any)?.lastActivityAt == null ? null : toText((item as any).lastActivityAt),
  createdAt: item?.createdAt == null ? null : toText(item.createdAt),
  updatedAt: item?.updatedAt == null ? null : toText(item.updatedAt)
});

const normalizeLogbookRecord = (item: Partial<KinerjaLogbookRecord> | null | undefined): KinerjaLogbookRecord => ({
  id: toNumber(item?.id),
  employeeId: toNumber(item?.employeeId),
  employeeName: toText(item?.employeeName),
  periodeId: item?.periodeId == null ? null : toNumber(item.periodeId),
  periodeName: toText(item?.periodeName),
  assignmentId: item?.assignmentId == null ? null : toNumber(item.assignmentId),
  assignmentTitle: toText(item?.assignmentTitle),
  assignmentStartDate: (item as any)?.assignmentStartDate == null ? null : toText((item as any).assignmentStartDate),
  assignmentEndDate: (item as any)?.assignmentEndDate == null ? null : toText((item as any).assignmentEndDate),
  teamId: item?.teamId == null ? null : toNumber(item.teamId),
  teamName: toText(item?.teamName),
  indicatorId: item?.indicatorId == null ? null : toNumber(item.indicatorId),
  indicatorName: toText(item?.indicatorName),
  activityId: item?.activityId == null ? null : toNumber(item.activityId),
  activityName: toText(item?.activityName),
  categoryId: item?.categoryId == null ? null : toNumber(item.categoryId),
  categoryName: toText(item?.categoryName),
  unitId: item?.unitId == null ? null : toNumber(item.unitId),
  unitName: toText(item?.unitName),
  activityDate: toText(item?.activityDate),
  startTime: item?.startTime == null ? null : toText(item.startTime),
  endTime: item?.endTime == null ? null : toText(item.endTime),
  activity: toText(item?.activity),
  volume: item?.volume == null ? null : toNumber(item.volume),
  durationMinutes: item?.durationMinutes == null ? null : toNumber(item.durationMinutes),
  startedAt: item?.startedAt == null ? null : toText(item.startedAt),
  pausedAt: item?.pausedAt == null ? null : toText(item.pausedAt),
  resumedAt: (item as any)?.resumedAt == null ? null : toText((item as any).resumedAt),
  finishedAt: item?.finishedAt == null ? null : toText(item.finishedAt),
  totalPausedSeconds: item?.totalPausedSeconds == null ? 0 : toNumber(item.totalPausedSeconds),
  activeDurationSeconds: item?.activeDurationSeconds == null ? null : toNumber(item.activeDurationSeconds),
  serverNow: item?.serverNow == null ? null : toText(item.serverNow),
  output: toText(item?.output),
  evidenceCount: toNumber(item?.evidenceCount),
  activityStatus: toText((item as any)?.activityStatus) || null,
  administrativeStatus: toText((item as any)?.administrativeStatus) || undefined,
  status: (toText((item as any)?.activityStatus) || toText(item?.status) || "draft") as KinerjaLogbookRecord["status"],
  lastActivityAt: (item as any)?.lastActivityAt == null ? null : toText((item as any).lastActivityAt),
  createdAt: item?.createdAt == null ? null : toText(item.createdAt),
  updatedAt: item?.updatedAt == null ? null : toText(item.updatedAt)
});


const normalizeActivityHistoryRecord = (
  item: Partial<KinerjaActivityHistoryRecord> | null | undefined
): KinerjaActivityHistoryRecord => ({
  id: toNumber(item?.id),
  activityId: toNumber(item?.activityId),
  employeeId: item?.employeeId == null ? null : toNumber(item.employeeId),
  action: toText(item?.action),
  oldStatus: item?.oldStatus == null ? null : toText(item.oldStatus),
  newStatus: item?.newStatus == null ? null : toText(item.newStatus),
  oldValue: item?.oldValue == null ? null : toText(item.oldValue),
  newValue: item?.newValue == null ? null : toText(item.newValue),
  note: item?.note == null ? null : toText(item.note),
  createdAt: item?.createdAt == null ? null : toText(item.createdAt)
});

const normalizeActivityReportRecord = (
  item: Partial<KinerjaActivityReportRecord> | null | undefined
): KinerjaActivityReportRecord => ({
  reportType: (toText(item?.reportType) || "daily") as KinerjaActivityReportRecord["reportType"],
  employeeId: toNumber(item?.employeeId),
  employeeName: toText(item?.employeeName),
  nip: toText(item?.nip),
  workUnitName: toText(item?.workUnitName, "-"),
  periodKey: toText(item?.periodKey),
  periodStart: toText(item?.periodStart),
  periodEnd: toText(item?.periodEnd),
  periodLabel: toText(item?.periodLabel),
  totalActivities: toNumber(item?.totalActivities),
  totalDurationSeconds: toNumber(item?.totalDurationSeconds),
  totalPausedSeconds: toNumber(item?.totalPausedSeconds),
  averageDurationPerDaySeconds: toNumber(item?.averageDurationPerDaySeconds),
  activeDays: toNumber(item?.activeDays),
  completedActivities: toNumber(item?.completedActivities),
  runningActivities: toNumber(item?.runningActivities),
  pausedActivities: toNumber(item?.pausedActivities),
  totalVolume: toNumber(item?.totalVolume),
  volumeSummary: toText(item?.volumeSummary),
  activityDescriptions: Array.isArray(item?.activityDescriptions)
    ? item.activityDescriptions.map((description) => toText(description)).filter(Boolean)
    : []
});

const normalizeActivityReportDetailItem = (
  item: Partial<KinerjaActivityReportDetailItem> | null | undefined
): KinerjaActivityReportDetailItem => ({
  id: toNumber(item?.id),
  employeeId: toNumber(item?.employeeId),
  employeeName: toText(item?.employeeName),
  nip: toText(item?.nip),
  workUnitName: toText(item?.workUnitName, "-"),
  teamName: toText(item?.teamName, "-"),
  date: toText(item?.date),
  description: toText(item?.description),
  volume: toNumber(item?.volume),
  unit: toText(item?.unit, "-"),
  activityStatus: toText(item?.activityStatus) || "selesai",
  startedAt: item?.startedAt == null ? null : toText(item.startedAt),
  pausedAt: item?.pausedAt == null ? null : toText(item.pausedAt),
  resumedAt: item?.resumedAt == null ? null : toText(item.resumedAt),
  finishedAt: item?.finishedAt == null ? null : toText(item.finishedAt),
  totalPausedSeconds: toNumber(item?.totalPausedSeconds),
  activeDurationSeconds: toNumber(item?.activeDurationSeconds),
  output: toText(item?.output),
  updatedAt: item?.updatedAt == null ? null : toText(item.updatedAt)
});

const normalizeStageStatus = (value: unknown) => {
  const normalized = toText(value) as KinerjaApprovalStageStatus;
  return normalized || "menunggu";
};

const normalizeRecommendationRecord = (
  item: Partial<KinerjaRecommendationRecord> | null | undefined
): KinerjaRecommendationRecord => ({
  id: toNumber(item?.id),
  employeeId: toNumber(item?.employeeId),
  employeeName: toText(item?.employeeName),
  nip: toText(item?.nip),
  position: toText(item?.position),
  year: toNumber(item?.year),
  month: toNumber(item?.month),
  periodLabel: toText(item?.periodLabel),
  recommendationScore: toNumber(item?.recommendationScore),
  status: toText(item?.status) as KinerjaRecommendationRecord["status"],
  summary: toText(item?.summary),
  followUpNote: toText(item?.followUpNote),
  reviewerEmployeeId: item?.reviewerEmployeeId == null ? null : toNumber(item.reviewerEmployeeId),
  reviewerName: toText(item?.reviewerName),
  reviewedAt: item?.reviewedAt == null ? null : toText(item.reviewedAt),
  approvalStage1Status: normalizeStageStatus(item?.approvalStage1Status),
  approvalStage1ReviewerId: item?.approvalStage1ReviewerId == null ? null : toNumber(item.approvalStage1ReviewerId),
  approvalStage1ReviewerName: toText(item?.approvalStage1ReviewerName),
  approvalStage1ReviewedAt: item?.approvalStage1ReviewedAt == null ? null : toText(item.approvalStage1ReviewedAt),
  approvalStage1Note: toText(item?.approvalStage1Note),
  approvalStage2Status: normalizeStageStatus(item?.approvalStage2Status),
  approvalStage2ReviewerId: item?.approvalStage2ReviewerId == null ? null : toNumber(item.approvalStage2ReviewerId),
  approvalStage2ReviewerName: toText(item?.approvalStage2ReviewerName),
  approvalStage2ReviewedAt: item?.approvalStage2ReviewedAt == null ? null : toText(item.approvalStage2ReviewedAt),
  approvalStage2Note: toText(item?.approvalStage2Note),
  createdAt: item?.createdAt == null ? null : toText(item.createdAt),
  updatedAt: item?.updatedAt == null ? null : toText(item.updatedAt)
});

const normalizeEvidenceRecord = (item: Partial<KinerjaEvidenceRecord> | null | undefined): KinerjaEvidenceRecord => ({
  id: toNumber(item?.id),
  activityId: toNumber(item?.activityId),
  activityDate: toText(item?.activityDate),
  employeeName: toText(item?.employeeName),
  activityName: toText(item?.activityName),
  evidenceType: (toText(item?.evidenceType) || "link") as KinerjaEvidenceRecord["evidenceType"],
  fileName: toText(item?.fileName),
  originalFileName: toText(item?.originalFileName),
  evidenceUrl: toText(item?.evidenceUrl),
  filePath: toText(item?.filePath),
  fileUrl: toText(item?.fileUrl),
  note: toText(item?.note),
  verificationStatus: (toText(item?.verificationStatus) || "uploaded") as KinerjaEvidenceRecord["verificationStatus"],
  fileSize: item?.fileSize == null ? null : toNumber(item.fileSize),
  mimeType: toText(item?.mimeType),
  currentVersion: toNumber(item?.currentVersion, 1),
  isUpload: Boolean(item?.isUpload),
  isArchived: Boolean(item?.isArchived),
  archivedAt: item?.archivedAt == null ? null : toText(item.archivedAt),
  createdAt: item?.createdAt == null ? null : toText(item.createdAt),
  updatedAt: item?.updatedAt == null ? null : toText(item.updatedAt)
});

const normalizeEvidenceVersionRecord = (
  item: Partial<KinerjaEvidenceVersionRecord> | null | undefined
): KinerjaEvidenceVersionRecord => ({
  id: toNumber(item?.id),
  evidenceId: toNumber(item?.evidenceId),
  versionNumber: toNumber(item?.versionNumber, 1),
  evidenceType: (toText(item?.evidenceType) || "link") as KinerjaEvidenceVersionRecord["evidenceType"],
  fileName: toText(item?.fileName),
  originalFileName: toText(item?.originalFileName),
  evidenceUrl: toText(item?.evidenceUrl),
  filePath: toText(item?.filePath),
  fileUrl: toText(item?.fileUrl),
  mimeType: toText(item?.mimeType),
  fileSize: item?.fileSize == null ? null : toNumber(item.fileSize),
  note: toText(item?.note),
  verificationStatus: (toText(item?.verificationStatus) || "uploaded") as KinerjaEvidenceVersionRecord["verificationStatus"],
  createdAt: item?.createdAt == null ? null : toText(item.createdAt),
  isCurrent: Boolean(item?.isCurrent)
});

const normalizeRealizationRecord = (item: Partial<KinerjaRealizationRecord> | null | undefined): KinerjaRealizationRecord => ({
  id: toNumber(item?.id),
  ikiPegawaiId: toNumber(item?.ikiPegawaiId),
  ikiName: toText(item?.ikiName),
  pegawaiId: toNumber(item?.pegawaiId),
  pegawaiName: toText(item?.pegawaiName),
  targetPeriodikId: item?.targetPeriodikId == null ? null : toNumber(item.targetPeriodikId),
  targetPeriodikLabel: toText(item?.targetPeriodikLabel),
  target: item?.target == null ? null : toNumber(item.target),
  realization: item?.realization == null ? null : toNumber(item.realization),
  achievementPercentage: toNumber(item?.achievementPercentage),
  initialScore: toNumber(item?.initialScore),
  verificationScore: item?.verificationScore == null ? null : toNumber(item.verificationScore),
  reportDate: toText(item?.reportDate),
  periodLabel: toText(item?.periodLabel),
  employeeNote: toText(item?.employeeNote),
  verifierNote: toText(item?.verifierNote),
  status: (toText(item?.status) || "draft") as KinerjaRealizationRecord["status"],
  createdAt: item?.createdAt == null ? null : toText(item.createdAt),
  updatedAt: item?.updatedAt == null ? null : toText(item.updatedAt)
});

export const fetchKinerjaBootstrap = async () => {
  const response = await api.get<ApiResponse<KinerjaBootstrap>>("/kinerja/bootstrap");
  return response.data.data || defaultData;
};

export const fetchKinerjaLookups = async () => {
  const response = await api.get<ApiResponse<KinerjaLookups>>("/kinerja/lookups");
  return response.data.data;
};

export const fetchKinerjaTeams = async () => {
  const response = await api.get<ApiResponse<KinerjaTeamRecord[]>>("/kinerja/teams");
  return Array.isArray(response.data.data) ? response.data.data.map(normalizeTeamRecord) : [];
};

export const createKinerjaTeam = async (payload: KinerjaTeamPayload) => {
  const response = await api.post<ApiResponse<{ id: number }>>("/kinerja/teams", payload);
  return response.data;
};

export const updateKinerjaTeam = async (id: number, payload: KinerjaTeamPayload) => {
  const response = await api.put<ApiResponse<null>>(`/kinerja/teams/${id}`, payload);
  return response.data;
};

export const deleteKinerjaTeam = async (id: number) => {
  const response = await api.delete<ApiResponse<null>>(`/kinerja/teams/${id}`);
  return response.data;
};


export type KinerjaTimekeeperState = {
  assignments: KinerjaAssignmentRecord[];
  availableAssignments: KinerjaAssignmentRecord[];
  switchAssignments: KinerjaAssignmentRecord[];
  activeLogbooks: KinerjaLogbookRecord[];
  units: KinerjaUnit[];
  realizationByAssignment: Array<{ assignmentId: number; totalVolume: number }>;
  serverNow?: string;
  updatedAt?: string;
};

const normalizeTimekeeperState = (data: Partial<KinerjaTimekeeperState> | null | undefined): KinerjaTimekeeperState => ({
  assignments: Array.isArray(data?.assignments) ? data.assignments.map(normalizeAssignmentRecord) : [],
  availableAssignments: Array.isArray(data?.availableAssignments) ? data.availableAssignments.map(normalizeAssignmentRecord) : [],
  switchAssignments: Array.isArray(data?.switchAssignments) ? data.switchAssignments.map(normalizeAssignmentRecord) : [],
  activeLogbooks: Array.isArray(data?.activeLogbooks) ? data.activeLogbooks.map(normalizeLogbookRecord) : [],
  units: Array.isArray(data?.units) ? data.units.map((item) => {
    const unit = item as Partial<KinerjaUnit> & { deskripsi?: unknown };
    return {
      id: toNumber(unit.id),
      namaSatuan: toText(unit.namaSatuan),
      keterangan: unit.keterangan === undefined || unit.keterangan === null
        ? (unit.deskripsi === undefined || unit.deskripsi === null ? null : toText(unit.deskripsi))
        : toText(unit.keterangan),
      status: toText(unit.status)
    };
  }) : [],
  realizationByAssignment: Array.isArray(data?.realizationByAssignment)
    ? data.realizationByAssignment.map((item) => ({ assignmentId: toNumber(item.assignmentId), totalVolume: toNumber(item.totalVolume) }))
    : [],
  serverNow: data?.serverNow == null ? undefined : toText(data.serverNow),
  updatedAt: data?.updatedAt == null ? undefined : toText(data.updatedAt)
});

const normalizeTimekeeperActionResponse = (data: any) => ({
  record: data?.record ? normalizeLogbookRecord(data.record) : null,
  state: data?.state ? normalizeTimekeeperState(data.state) : null
});

export const fetchKinerjaTimekeeperState = async () => {
  const response = await api.get<ApiResponse<KinerjaTimekeeperState>>("/kinerja/timekeeper/state");
  return normalizeTimekeeperState(response.data.data);
};

export const fetchKinerjaTimekeeperRealizationSummary = async (params: { assignmentId: number; excludeLogbookId?: number | null }) => {
  const response = await api.get<ApiResponse<{ assignmentId: number; previousRealization: number; updatedAt?: string }>>("/kinerja/timekeeper/realization-summary", { params });
  return {
    assignmentId: toNumber(response.data.data?.assignmentId),
    previousRealization: toNumber(response.data.data?.previousRealization),
    updatedAt: response.data.data?.updatedAt == null ? null : toText(response.data.data.updatedAt)
  };
};

export const startKinerjaTimekeeperActivity = async (assignmentId: number) => {
  const response = await api.post<ApiResponse<any>>("/kinerja/timekeeper/start", { assignmentId });
  return normalizeTimekeeperActionResponse(response.data.data);
};

export const pauseKinerjaTimekeeperActivity = async (payload: { logbookId?: number | null; activity?: string | null; volume?: number | null; unitId?: number | null }) => {
  const response = await api.post<ApiResponse<any>>("/kinerja/timekeeper/pause", payload);
  return normalizeTimekeeperActionResponse(response.data.data);
};

export const resumeKinerjaTimekeeperActivity = async (logbookId: number) => {
  const response = await api.post<ApiResponse<any>>("/kinerja/timekeeper/resume", { logbookId });
  return normalizeTimekeeperActionResponse(response.data.data);
};

export const finishKinerjaTimekeeperActivity = async (payload: { logbookId: number; activity: string; volume: number; unitId: number }) => {
  const response = await api.post<ApiResponse<any>>("/kinerja/timekeeper/finish", payload);
  return normalizeTimekeeperActionResponse(response.data.data);
};

export const createNativeTimekeeperAdditionalAssignment = async (payload: { activity: string; targetVolume: number | string; unitId?: number | null; teamId?: number | null }) => {
  const response = await api.post<ApiResponse<{ id: number; reused?: boolean; state?: KinerjaTimekeeperState }>>("/kinerja/timekeeper/additional-assignment", payload);
  return {
    ...response.data,
    data: response.data.data ? { ...response.data.data, state: response.data.data.state ? normalizeTimekeeperState(response.data.data.state) : undefined } : response.data.data
  };
};

export const fetchKinerjaAssignments = async (params: Record<string, unknown>) => {
  const response = await api.get<ApiResponse<KinerjaAssignmentRecord[]>>("/kinerja/assignments", { params });
  return Array.isArray(response.data.data)
    ? response.data.data.map(normalizeAssignmentRecord)
    : [];
};

export const createKinerjaAssignment = async (payload: KinerjaAssignmentPayload) => {
  const response = await api.post<ApiResponse<{ id: number }>>("/kinerja/assignments", payload);
  return response.data;
};

export const createTimekeeperAdditionalAssignment = async (payload: { activity: string; targetVolume: number | string }) => {
  const response = await api.post<ApiResponse<{ id: number; reused?: boolean }>>("/kinerja/assignments/timekeeper-additional", payload);
  return response.data;
};

export const updateKinerjaAssignment = async (id: number, payload: KinerjaAssignmentPayload) => {
  const response = await api.put<ApiResponse<null>>(`/kinerja/assignments/${id}`, payload);
  return response.data;
};

export const deleteKinerjaAssignment = async (id: number) => {
  const response = await api.delete<ApiResponse<null>>(`/kinerja/assignments/${id}`);
  return response.data;
};

export const fetchKinerjaLogbooks = async (params: Record<string, unknown>) => {
  const response = await api.get<ApiResponse<KinerjaLogbookRecord[]>>("/kinerja/logbooks", { params });
  return Array.isArray(response.data.data)
    ? response.data.data.map(normalizeLogbookRecord)
    : [];
};

export const createKinerjaLogbook = async (payload: KinerjaLogbookPayload) => {
  const response = await api.post<ApiResponse<{ id: number }>>("/kinerja/logbooks", payload);
  return response.data;
};

export const updateKinerjaLogbook = async (id: number, payload: KinerjaLogbookPayload) => {
  const response = await api.put<ApiResponse<{ id: number } | null>>(`/kinerja/logbooks/${id}`, payload);
  return response.data;
};

export const fetchKinerjaLogbookById = async (id: number) => {
  const rows = await fetchKinerjaLogbooks({ id });
  return rows[0] || null;
};

export const fetchActiveKinerjaTimekeeperLogbooks = async (employeeId: number) => {
  return fetchKinerjaLogbooks({ employeeId, activeTimekeeper: true });
};

export const pauseActiveKinerjaTimekeeper = async () => {
  const response = await api.post<ApiResponse<{ record: KinerjaLogbookRecord | null }>>("/kinerja/timekeeper/pause", {});
  return response.data;
};

export const pauseActiveKinerjaTimekeeperOnExit = () => {
  const session = getStoredAuthSession();

  if (!session || isStoredSessionExpired(session.expiresAt)) {
    return false;
  }

  const apiBaseUrl = String(api.defaults.baseURL || "").replace(/\/$/, "");
  const headers: Record<string, string> = {
    "Content-Type": "application/json"
  };

  if (session.user?.role) {
    headers["X-Active-Role"] = session.user.role;
  }

  try {
    void fetch(`${apiBaseUrl}/kinerja/timekeeper/pause`, {
      method: "POST",
      headers,
      body: "{}",
      credentials: "include",
      keepalive: true
    });
    return true;
  } catch {
    return false;
  }
};

export const deleteKinerjaLogbook = async (id: number) => {
  const response = await api.delete<ApiResponse<null>>(`/kinerja/logbooks/${id}`);
  return response.data;
};

export const fetchKinerjaMonitoringLogbooks = async (params: Record<string, unknown>) => {
  const response = await api.get<ApiResponse<KinerjaMonitoringLogbook>>("/kinerja/monitoring/logbooks", { params });
  return {
    summary: {
      totalRecords: toNumber(response.data.data?.summary?.totalRecords),
      approvedRecords: toNumber(response.data.data?.summary?.approvedRecords),
      sentRecords: toNumber(response.data.data?.summary?.sentRecords),
      revisionRecords: toNumber(response.data.data?.summary?.revisionRecords)
    },
    records: Array.isArray(response.data.data?.records)
      ? response.data.data.records.map(normalizeLogbookRecord)
      : []
  };
};


export const fetchKinerjaLogbookHistory = async (id: number): Promise<KinerjaActivityHistoryDetail> => {
  const response = await api.get<ApiResponse<KinerjaActivityHistoryDetail>>(`/kinerja/logbooks/${id}/history`);
  const record = normalizeLogbookRecord(response.data.data?.record);

  return {
    record: {
      ...record,
      departmentName: toText((response.data.data?.record as any)?.departmentName) || null
    },
    histories: Array.isArray(response.data.data?.histories)
      ? response.data.data.histories.map(normalizeActivityHistoryRecord)
      : []
  };
};

export const fetchKinerjaMonitoringAssignments = async (params: Record<string, unknown>) => {
  const response = await api.get<ApiResponse<KinerjaMonitoringAssignment>>("/kinerja/monitoring/assignments", { params });
  return {
    summary: {
      totalRecords: toNumber(response.data.data?.summary?.totalRecords),
      completedRecords: toNumber(response.data.data?.summary?.completedRecords),
      runningRecords: toNumber(response.data.data?.summary?.runningRecords),
      averageProgress: toNumber(response.data.data?.summary?.averageProgress)
    },
    records: Array.isArray(response.data.data?.records)
      ? response.data.data.records.map(normalizeAssignmentRecord)
      : []
  };
};

export const fetchKinerjaActivityReport = async (params: Record<string, unknown>) => {
  const response = await api.get<ApiResponse<KinerjaActivityReport>>("/kinerja/activity-report", { params });
  const payload = response.data.data;
  return {
    reportType: payload?.reportType || "daily",
    serverNow: payload?.serverNow || null,
    summary: {
      totalEmployees: toNumber(payload?.summary?.totalEmployees),
      totalActivities: toNumber(payload?.summary?.totalActivities),
      totalDurationSeconds: toNumber(payload?.summary?.totalDurationSeconds),
      totalPausedSeconds: toNumber(payload?.summary?.totalPausedSeconds),
      completedActivities: toNumber(payload?.summary?.completedActivities),
      runningActivities: toNumber(payload?.summary?.runningActivities),
      pausedActivities: toNumber(payload?.summary?.pausedActivities),
      totalVolume: toNumber(payload?.summary?.totalVolume)
    },
    records: Array.isArray(payload?.records)
      ? payload.records.map(normalizeActivityReportRecord)
      : []
  } satisfies KinerjaActivityReport;
};

export const fetchKinerjaActivityReportDetail = async (params: Record<string, unknown>) => {
  const response = await api.get<ApiResponse<KinerjaActivityReportDetail>>("/kinerja/activity-report/detail", { params });
  const payload = response.data.data;
  return {
    serverNow: payload?.serverNow || null,
    summary: {
      totalActivities: toNumber(payload?.summary?.totalActivities),
      totalDurationSeconds: toNumber(payload?.summary?.totalDurationSeconds),
      totalPausedSeconds: toNumber(payload?.summary?.totalPausedSeconds),
      completedActivities: toNumber(payload?.summary?.completedActivities),
      runningActivities: toNumber(payload?.summary?.runningActivities),
      pausedActivities: toNumber(payload?.summary?.pausedActivities)
    },
    activities: Array.isArray(payload?.activities)
      ? payload.activities.map(normalizeActivityReportDetailItem)
      : []
  } satisfies KinerjaActivityReportDetail;
};

export const fetchKinerjaRecommendations = async (params: Record<string, unknown>) => {
  const response = await api.get<ApiResponse<KinerjaRecommendationRecap>>("/kinerja/recommendations", { params });
  return {
    summary: {
      totalRecords: toNumber(response.data.data?.summary?.totalRecords),
      reviewedRecords: toNumber(response.data.data?.summary?.reviewedRecords),
      approvedRecords: toNumber(response.data.data?.summary?.approvedRecords),
      followedUpRecords: toNumber(response.data.data?.summary?.followedUpRecords),
      averageScore: toNumber(response.data.data?.summary?.averageScore),
      stage1ApprovedRecords: toNumber(response.data.data?.summary?.stage1ApprovedRecords),
      stage2ApprovedRecords: toNumber(response.data.data?.summary?.stage2ApprovedRecords)
    },
    records: Array.isArray(response.data.data?.records)
      ? response.data.data.records.map(normalizeRecommendationRecord)
      : []
  };
};

export const generateKinerjaRecommendations = async (payload: { year: number; month: number; employeeId?: number }) => {
  const response = await api.post<ApiResponse<{ generatedRecords: number }>>("/kinerja/recommendations/generate", payload);
  return response.data;
};

export const reviewKinerjaRecommendation = async (
  id: number,
  payload: KinerjaRecommendationReviewPayload
) => {
  const response = await api.put<ApiResponse<null>>(`/kinerja/recommendations/${id}/review`, payload);
  return response.data;
};


const normalizeKinerjaIkuSatkerRecord = (
  item: Partial<KinerjaIkuSatkerRecord> | null | undefined
): KinerjaIkuSatkerRecord => ({
  id: toNumber(item?.id),
  periodeId: toNumber(item?.periodeId),
  periodeNama: toText(item?.periodeNama),
  sasaranStrategis: toText(item?.sasaranStrategis),
  namaIku: toText(item?.namaIku),
  definisi: toText(item?.definisi),
  formula: toText(item?.formula),
  target: item?.target == null ? null : toNumber(item.target),
  satuanId: item?.satuanId == null ? null : toNumber(item.satuanId),
  satuanNama: toText(item?.satuanNama),
  bobot: item?.bobot == null ? null : toNumber(item.bobot),
  sumberData: toText(item?.sumberData),
  penanggungJawabPegawaiId:
    item?.penanggungJawabPegawaiId == null ? null : toNumber(item.penanggungJawabPegawaiId),
  penanggungJawabNama: toText(item?.penanggungJawabNama),
  status: toText(item?.status)
});

const normalizeKinerjaCascadingRecord = (
  item: Partial<KinerjaCascadingIkuRecord> | null | undefined
): KinerjaCascadingIkuRecord => ({
  id: toNumber(item?.id),
  ikuSatkerId: toNumber(item?.ikuSatkerId),
  ikuSatkerNama: toText(item?.ikuSatkerNama),
  indikatorKinerjaId: toNumber(item?.indikatorKinerjaId),
  indikatorKinerjaNama: toText(item?.indikatorKinerjaNama),
  timKerjaId: item?.timKerjaId == null ? null : toNumber(item.timKerjaId),
  timKerjaNama: toText(item?.timKerjaNama),
  pegawaiId: item?.pegawaiId == null ? null : toNumber(item.pegawaiId),
  pegawaiNama: toText(item?.pegawaiNama),
  persentaseKontribusi:
    item?.persentaseKontribusi == null ? null : toNumber(item.persentaseKontribusi),
  catatan: toText(item?.catatan),
  status: toText(item?.status)
});

const normalizeKinerjaIkiRecord = (
  item: Partial<KinerjaIkiPegawaiRecord> | null | undefined
): KinerjaIkiPegawaiRecord => ({
  id: toNumber(item?.id),
  periodeId: toNumber(item?.periodeId),
  periodeNama: toText(item?.periodeNama),
  pegawaiId: toNumber(item?.pegawaiId),
  pegawaiNama: toText(item?.pegawaiNama),
  timKerjaId: item?.timKerjaId == null ? null : toNumber(item.timKerjaId),
  timKerjaNama: toText(item?.timKerjaNama),
  indikatorKinerjaId: item?.indikatorKinerjaId == null ? null : toNumber(item.indikatorKinerjaId),
  indikatorKinerjaNama: toText(item?.indikatorKinerjaNama),
  namaIki: toText(item?.namaIki),
  target: item?.target == null ? null : toNumber(item.target),
  satuanId: item?.satuanId == null ? null : toNumber(item.satuanId),
  satuanNama: toText(item?.satuanNama),
  bobot: item?.bobot == null ? null : toNumber(item.bobot),
  metodeUkur: toText(item?.metodeUkur),
  sumberBukti: toText(item?.sumberBukti),
  status: toText(item?.status)
});

const normalizeKinerjaTargetPeriodikRecord = (
  item: Partial<KinerjaTargetPeriodikRecord> | null | undefined
): KinerjaTargetPeriodikRecord => ({
  id: toNumber(item?.id),
  ikiPegawaiId: toNumber(item?.ikiPegawaiId),
  ikiNama: toText(item?.ikiNama),
  pegawaiNama: toText(item?.pegawaiNama),
  jenisPeriode: toText(item?.jenisPeriode),
  periodeKe: toNumber(item?.periodeKe),
  tanggalMulai: toText(item?.tanggalMulai),
  tanggalSelesai: toText(item?.tanggalSelesai),
  target: item?.target == null ? null : toNumber(item.target),
  milestone: toText(item?.milestone),
  status: toText(item?.status)
});

const normalizeKinerjaDialogAwalRecord = (
  item: Partial<KinerjaDialogAwalRecord> | null | undefined
): KinerjaDialogAwalRecord => ({
  id: toNumber(item?.id),
  periodeId: toNumber(item?.periodeId),
  periodeNama: toText(item?.periodeNama),
  pegawaiId: toNumber(item?.pegawaiId),
  pegawaiNama: toText(item?.pegawaiNama),
  penilaiPegawaiId: toNumber(item?.penilaiPegawaiId),
  penilaiNama: toText(item?.penilaiNama),
  ringkasanTarget: toText(item?.ringkasanTarget),
  ekspektasiHasil: toText(item?.ekspektasiHasil),
  ekspektasiPerilaku: toText(item?.ekspektasiPerilaku),
  risiko: toText(item?.risiko),
  dukunganDibutuhkan: toText(item?.dukunganDibutuhkan),
  catatanDialog: toText(item?.catatanDialog),
  status: toText(item?.status)
});

export const fetchKinerjaIkuSatker = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<KinerjaIkuSatkerRecord[]>>("/kinerja/planning/iku-satker", { params });
  return Array.isArray(response.data.data) ? response.data.data.map(normalizeKinerjaIkuSatkerRecord) : [];
};

const stripLegacyIkuSatkerPayload = (payload: KinerjaIkuSatkerPayload): KinerjaIkuSatkerPayload => {
  const { definisi: _definisi, formula: _formula, ...rest } = payload;
  return rest;
};

export const createKinerjaIkuSatker = async (payload: KinerjaIkuSatkerPayload) => {
  const response = await api.post<ApiResponse<{ id: number }>>("/kinerja/planning/iku-satker", stripLegacyIkuSatkerPayload(payload));
  return response.data;
};

export const updateKinerjaIkuSatker = async (id: number, payload: KinerjaIkuSatkerPayload) => {
  const response = await api.put<ApiResponse<null>>(`/kinerja/planning/iku-satker/${id}`, stripLegacyIkuSatkerPayload(payload));
  return response.data;
};

export const deleteKinerjaIkuSatker = async (id: number) => {
  const response = await api.delete<ApiResponse<null>>(`/kinerja/planning/iku-satker/${id}`);
  return response.data;
};

export const fetchKinerjaCascading = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<KinerjaCascadingIkuRecord[]>>("/kinerja/planning/cascading", { params });
  return Array.isArray(response.data.data) ? response.data.data.map(normalizeKinerjaCascadingRecord) : [];
};

export const createKinerjaCascading = async (payload: KinerjaCascadingIkuPayload) => {
  const response = await api.post<ApiResponse<{ id: number }>>("/kinerja/planning/cascading", payload);
  return response.data;
};

export const updateKinerjaCascading = async (id: number, payload: KinerjaCascadingIkuPayload) => {
  const response = await api.put<ApiResponse<null>>(`/kinerja/planning/cascading/${id}`, payload);
  return response.data;
};

export const deleteKinerjaCascading = async (id: number) => {
  const response = await api.delete<ApiResponse<null>>(`/kinerja/planning/cascading/${id}`);
  return response.data;
};

export const fetchKinerjaIkiPegawai = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<KinerjaIkiPegawaiRecord[]>>("/kinerja/planning/iki", { params });
  return Array.isArray(response.data.data) ? response.data.data.map(normalizeKinerjaIkiRecord) : [];
};

export const createKinerjaIkiPegawai = async (payload: KinerjaIkiPegawaiPayload) => {
  const response = await api.post<ApiResponse<{ id: number }>>("/kinerja/planning/iki", payload);
  return response.data;
};

export const updateKinerjaIkiPegawai = async (id: number, payload: KinerjaIkiPegawaiPayload) => {
  const response = await api.put<ApiResponse<null>>(`/kinerja/planning/iki/${id}`, payload);
  return response.data;
};

export const submitKinerjaIkiPegawai = async (id: number) => {
  const response = await api.post<ApiResponse<null>>(`/kinerja/planning/iki/${id}/submit`);
  return response.data;
};

export const approveKinerjaIkiPegawai = async (id: number) => {
  const response = await api.post<ApiResponse<null>>(`/kinerja/planning/iki/${id}/approve`);
  return response.data;
};

export const reviseKinerjaIkiPegawai = async (id: number) => {
  const response = await api.post<ApiResponse<null>>(`/kinerja/planning/iki/${id}/revise`);
  return response.data;
};

export const lockKinerjaIkiPegawai = async (id: number) => {
  const response = await api.post<ApiResponse<null>>(`/kinerja/planning/iki/${id}/lock`);
  return response.data;
};

export const fetchKinerjaTargetPeriodik = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<KinerjaTargetPeriodikRecord[]>>("/kinerja/planning/periodic-targets", { params });
  return Array.isArray(response.data.data)
    ? response.data.data.map(normalizeKinerjaTargetPeriodikRecord)
    : [];
};

export const createKinerjaTargetPeriodik = async (payload: KinerjaTargetPeriodikPayload) => {
  const response = await api.post<ApiResponse<{ id: number }>>("/kinerja/planning/periodic-targets", payload);
  return response.data;
};

export const updateKinerjaTargetPeriodik = async (id: number, payload: KinerjaTargetPeriodikPayload) => {
  const response = await api.put<ApiResponse<null>>(`/kinerja/planning/periodic-targets/${id}`, payload);
  return response.data;
};

export const generateKinerjaTargetPeriodik = async (payload: {
  ikiPegawaiId: number;
  jenisPeriode: "bulanan" | "triwulan" | "semester";
}) => {
  const response = await api.post<ApiResponse<{ generated: number }>>(
    "/kinerja/planning/periodic-targets/generate",
    payload
  );
  return response.data;
};

export const fetchKinerjaDialogAwal = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<KinerjaDialogAwalRecord[]>>("/kinerja/planning/initial-dialogs", { params });
  return Array.isArray(response.data.data) ? response.data.data.map(normalizeKinerjaDialogAwalRecord) : [];
};

export const createKinerjaDialogAwal = async (payload: KinerjaDialogAwalPayload) => {
  const response = await api.post<ApiResponse<{ id: number }>>("/kinerja/planning/initial-dialogs", payload);
  return response.data;
};

export const updateKinerjaDialogAwal = async (id: number, payload: KinerjaDialogAwalPayload) => {
  const response = await api.put<ApiResponse<null>>(`/kinerja/planning/initial-dialogs/${id}`, payload);
  return response.data;
};

export const approveKinerjaDialogAwal = async (id: number) => {
  const response = await api.post<ApiResponse<null>>(`/kinerja/planning/initial-dialogs/${id}/approve`);
  return response.data;
};


const buildKinerjaEvidenceFormData = (payload: KinerjaEvidenceUploadPayload) => {
  const formData = new FormData();
  formData.append("activityId", String(payload.activityId));
  formData.append("evidenceType", payload.evidenceType);
  formData.append("fileName", payload.fileName || "");
  formData.append("evidenceUrl", payload.evidenceUrl || "");
  formData.append("note", payload.note || "");
  formData.append("verificationStatus", payload.verificationStatus);
  if (payload.evidenceFile) {
    formData.append("evidenceFile", payload.evidenceFile);
  }
  return formData;
};

export const fetchKinerjaEvidences = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<KinerjaEvidenceRecord[]>>("/kinerja/evidences", { params });
  return Array.isArray(response.data.data) ? response.data.data.map(normalizeEvidenceRecord) : [];
};

export const fetchKinerjaEvidenceVersions = async (id: number) => {
  const response = await api.get<ApiResponse<KinerjaEvidenceVersionRecord[]>>(`/kinerja/evidences/${id}/versions`);
  return Array.isArray(response.data.data) ? response.data.data.map(normalizeEvidenceVersionRecord) : [];
};

export const createKinerjaEvidence = async (payload: KinerjaEvidencePayload) => {
  const response = await api.post<ApiResponse<{ id: number }>>("/kinerja/evidences", payload);
  return response.data;
};

export const uploadKinerjaEvidence = async (payload: KinerjaEvidenceUploadPayload) => {
  const response = await api.post<ApiResponse<{ id: number }>>("/kinerja/evidences/upload", buildKinerjaEvidenceFormData(payload));
  return response.data;
};

export const createKinerjaEvidenceVersion = async (id: number, payload: KinerjaEvidenceUploadPayload) => {
  const response = await api.post<ApiResponse<null>>(`/kinerja/evidences/${id}/version`, buildKinerjaEvidenceFormData(payload));
  return response.data;
};

export const updateKinerjaEvidence = async (id: number, payload: KinerjaEvidencePayload) => {
  const response = await api.put<ApiResponse<null>>(`/kinerja/evidences/${id}`, payload);
  return response.data;
};

export const deleteKinerjaEvidence = async (id: number) => {
  const response = await api.delete<ApiResponse<null>>(`/kinerja/evidences/${id}`);
  return response.data;
};

export const archiveKinerjaEvidence = async (id: number) => {
  const response = await api.post<ApiResponse<null>>(`/kinerja/evidences/${id}/archive`);
  return response.data;
};

export const restoreKinerjaEvidence = async (id: number) => {
  const response = await api.post<ApiResponse<null>>(`/kinerja/evidences/${id}/restore`);
  return response.data;
};

export const verifyKinerjaEvidence = async (id: number, verificationStatus: "uploaded" | "verified" | "invalid") => {
  const response = await api.post<ApiResponse<null>>(`/kinerja/evidences/${id}/verify`, { verificationStatus });
  return response.data;
};

export const fetchKinerjaRealizations = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<KinerjaRealizationRecord[]>>("/kinerja/realizations", { params });
  return Array.isArray(response.data.data) ? response.data.data.map(normalizeRealizationRecord) : [];
};

export const createKinerjaRealization = async (payload: KinerjaRealizationPayload) => {
  const response = await api.post<ApiResponse<{ id: number }>>("/kinerja/realizations", payload);
  return response.data;
};

export const updateKinerjaRealization = async (id: number, payload: KinerjaRealizationPayload) => {
  const response = await api.put<ApiResponse<null>>(`/kinerja/realizations/${id}`, payload);
  return response.data;
};

export const deleteKinerjaRealization = async (id: number) => {
  const response = await api.delete<ApiResponse<null>>(`/kinerja/realizations/${id}`);
  return response.data;
};

export const submitKinerjaRealization = async (id: number) => {
  const response = await api.post<ApiResponse<null>>(`/kinerja/realizations/${id}/submit`);
  return response.data;
};

export const verifyKinerjaRealization = async (id: number, payload: { verificationScore?: number | null; verifierNote?: string }) => {
  const response = await api.post<ApiResponse<null>>(`/kinerja/realizations/${id}/verify`, payload);
  return response.data;
};

export const finalizeKinerjaRealization = async (id: number) => {
  const response = await api.post<ApiResponse<null>>(`/kinerja/realizations/${id}/finalize`);
  return response.data;
};


const normalizeKinerjaDashboardOverview = (
  item: Partial<KinerjaDashboardOverview> | null | undefined
): KinerjaDashboardOverview => ({
  summary: {
    totalIki: toNumber(item?.summary?.totalIki),
    approvedIki: toNumber(item?.summary?.approvedIki),
    totalEmployees: toNumber(item?.summary?.totalEmployees),
    totalTeams: toNumber(item?.summary?.totalTeams),
    totalRealization: toNumber(item?.summary?.totalRealization),
    averageAchievement: toNumber(item?.summary?.averageAchievement),
    totalFeedback: toNumber(item?.summary?.totalFeedback),
    unreadFeedback: toNumber(item?.summary?.unreadFeedback),
    totalTargetChanges: toNumber(item?.summary?.totalTargetChanges),
    pendingTargetChanges: toNumber(item?.summary?.pendingTargetChanges),
    unreadNotifications: toNumber(item?.summary?.unreadNotifications)
  },
  riskSummary: {
    total: toNumber(item?.riskSummary?.total),
    high: toNumber(item?.riskSummary?.high),
    medium: toNumber(item?.riskSummary?.medium),
    low: toNumber(item?.riskSummary?.low)
  },
  topTeams: Array.isArray(item?.topTeams)
    ? item.topTeams.map((team) => ({
        id: toNumber(team?.id),
        teamName: toText(team?.teamName),
        totalIndicators: toNumber(team?.totalIndicators),
        averageAchievement: toNumber(team?.averageAchievement),
        highRiskCount: toNumber(team?.highRiskCount)
      }))
    : [],
  latestNotifications: Array.isArray(item?.latestNotifications)
    ? item.latestNotifications.map(normalizeKinerjaNotificationRecord)
    : []
});

const normalizeKinerjaRiskRecord = (
  item: Partial<KinerjaRiskRecord> | null | undefined
): KinerjaRiskRecord => ({
  id: toNumber(item?.id),
  pegawaiId: toNumber(item?.pegawaiId),
  pegawaiName: toText(item?.pegawaiName),
  timKerjaId: item?.timKerjaId == null ? null : toNumber(item?.timKerjaId),
  timKerjaName: toText(item?.timKerjaName),
  periodeId: item?.periodeId == null ? null : toNumber(item?.periodeId),
  periodeName: toText(item?.periodeName),
  ikiName: toText(item?.ikiName),
  target: item?.target == null ? null : toNumber(item?.target),
  realization: item?.realization == null ? null : toNumber(item?.realization),
  achievementPercentage: toNumber(item?.achievementPercentage),
  latestReportDate: item?.latestReportDate == null ? null : toText(item?.latestReportDate),
  totalFeedback: toNumber(item?.totalFeedback),
  unreadFeedback: toNumber(item?.unreadFeedback),
  totalTargetChanges: toNumber(item?.totalTargetChanges),
  pendingTargetChanges: toNumber(item?.pendingTargetChanges),
  riskLevel: toText(item?.riskLevel),
  recommendation: toText(item?.recommendation)
});

const normalizeKinerjaRiskMonitoring = (
  item: Partial<KinerjaRiskMonitoring> | null | undefined
): KinerjaRiskMonitoring => ({
  summary: {
    totalRecords: toNumber(item?.summary?.totalRecords),
    highRisk: toNumber(item?.summary?.highRisk),
    mediumRisk: toNumber(item?.summary?.mediumRisk),
    lowRisk: toNumber(item?.summary?.lowRisk)
  },
  records: Array.isArray(item?.records) ? item.records.map(normalizeKinerjaRiskRecord) : []
});

const normalizeKinerjaFeedbackRecord = (
  item: Partial<KinerjaFeedbackRecord> | null | undefined
): KinerjaFeedbackRecord => ({
  id: toNumber(item?.id),
  periodeId: item?.periodeId == null ? null : toNumber(item?.periodeId),
  periodeName: toText(item?.periodeName),
  pegawaiId: toNumber(item?.pegawaiId),
  pegawaiName: toText(item?.pegawaiName),
  pemberiFeedbackId: toNumber(item?.pemberiFeedbackId),
  pemberiFeedbackName: toText(item?.pemberiFeedbackName),
  indikatorKinerjaId: item?.indikatorKinerjaId == null ? null : toNumber(item?.indikatorKinerjaId),
  indikatorKinerjaName: toText(item?.indikatorKinerjaName),
  assignmentId: item?.assignmentId == null ? null : toNumber(item?.assignmentId),
  assignmentTitle: toText(item?.assignmentTitle),
  feedbackType: toText(item?.feedbackType),
  content: toText(item?.content),
  feedbackDate: toText(item?.feedbackDate),
  readStatus: toText(item?.readStatus),
  createdAt: item?.createdAt == null ? null : toText(item?.createdAt),
  updatedAt: item?.updatedAt == null ? null : toText(item?.updatedAt)
});

const normalizeKinerjaTargetChangeRecord = (item: any) => ({
  id: toNumber(item?.id),
  ikiPegawaiId: toNumber(item?.ikiPegawaiId),
  ikiName: toText(item?.ikiName),
  pegawaiId: toNumber(item?.pegawaiId),
  pegawaiName: toText(item?.pegawaiName),
  periodeId: item?.periodeId == null ? null : toNumber(item?.periodeId),
  periodeName: toText(item?.periodeName),
  oldTarget: item?.oldTarget == null ? null : toNumber(item?.oldTarget),
  newTarget: item?.newTarget == null ? null : toNumber(item?.newTarget),
  reason: toText(item?.reason),
  impactNote: toText(item?.impactNote),
  requestedBy: toNumber(item?.requestedBy),
  requestedByName: toText(item?.requestedByName),
  requestedAt: toText(item?.requestedAt),
  processedBy: item?.processedBy == null ? null : toNumber(item?.processedBy),
  processedByName: toText(item?.processedByName),
  processedAt: item?.processedAt == null ? null : toText(item?.processedAt),
  approvalNote: toText(item?.approvalNote),
  status: toText(item?.status)
});

const normalizeKinerjaNotificationRecord = (
  item: Partial<KinerjaNotificationRecord> | null | undefined
): KinerjaNotificationRecord => ({
  id: toNumber(item?.id),
  pegawaiId: toNumber(item?.pegawaiId),
  pegawaiName: toText(item?.pegawaiName),
  notificationType: toText(item?.notificationType),
  title: toText(item?.title),
  content: toText(item?.content),
  targetLink: toText(item?.targetLink),
  referenceType: toText(item?.referenceType),
  referenceId: item?.referenceId == null ? null : toNumber(item?.referenceId),
  readStatus: (toText(item?.readStatus) || 'baru') as KinerjaReadStatus | string,
  createdAt: item?.createdAt == null ? null : toText(item?.createdAt),
  updatedAt: item?.updatedAt == null ? null : toText(item?.updatedAt)
});



export const fetchKinerjaDailyWorkDashboard = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<Record<string, any>>>("/kinerja/dashboard/kerja-harian", { params });
  return response.data.data;
};

export const fetchKinerjaBerandaDashboard = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<Record<string, any>>>("/kinerja/dashboard/beranda", { params });
  return response.data.data;
};

export const fetchKinerjaDashboardOverview = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<KinerjaDashboardOverview & { meta?: Record<string, unknown> }>>("/kinerja/dashboard/overview", { params });
  return normalizeKinerjaDashboardOverview(response.data.data);
};

export const fetchKinerjaDashboardDiagnostics = async () => {
  const response = await api.get<ApiResponse<Record<string, any>>>("/kinerja/dashboard/diagnostics");
  return response.data.data;
};

export const fetchKinerjaRiskMonitoring = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<KinerjaRiskMonitoring>>("/kinerja/monitoring/risks", { params });
  return normalizeKinerjaRiskMonitoring(response.data.data);
};


export const fetchKinerjaAnalyticsFollowUpDirect = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<Record<string, any>>>("/kinerja/analytics/follow-up-direct", { params });
  return response.data.data;
};

export const fetchKinerjaRiskMonitoringDirect = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<KinerjaRiskMonitoring>>("/kinerja/monitoring/risks-direct", { params });
  return normalizeKinerjaRiskMonitoring(response.data.data);
};

export const fetchKinerjaFeedbacks = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<KinerjaFeedbackRecord[]>>("/kinerja/feedbacks", { params });
  return Array.isArray(response.data.data) ? response.data.data.map(normalizeKinerjaFeedbackRecord) : [];
};

export const createKinerjaFeedback = async (payload: KinerjaFeedbackPayload) => {
  const response = await api.post<ApiResponse<{ id: number }>>("/kinerja/feedbacks", payload);
  return response.data;
};

export const updateKinerjaFeedback = async (id: number, payload: KinerjaFeedbackPayload) => {
  const response = await api.put<ApiResponse<null>>(`/kinerja/feedbacks/${id}`, payload);
  return response.data;
};

export const markKinerjaFeedbackRead = async (id: number) => {
  const response = await api.post<ApiResponse<null>>(`/kinerja/feedbacks/${id}/read`);
  return response.data;
};

export const fetchKinerjaTargetChanges = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<any[]>>("/kinerja/target-changes", { params });
  return Array.isArray(response.data.data) ? response.data.data.map(normalizeKinerjaTargetChangeRecord) : [];
};

export const createKinerjaTargetChange = async (payload: any) => {
  const response = await api.post<ApiResponse<{ id: number }>>("/kinerja/target-changes", payload);
  return response.data;
};

export const approveKinerjaTargetChange = async (id: number, approvalNote = "") => {
  const response = await api.post<ApiResponse<null>>(`/kinerja/target-changes/${id}/approve`, { approvalNote });
  return response.data;
};

export const rejectKinerjaTargetChange = async (id: number, approvalNote = "") => {
  const response = await api.post<ApiResponse<null>>(`/kinerja/target-changes/${id}/reject`, { approvalNote });
  return response.data;
};

export const fetchKinerjaNotifications = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<KinerjaNotificationRecord[]>>("/kinerja/notifications", { params });
  return Array.isArray(response.data.data) ? response.data.data.map(normalizeKinerjaNotificationRecord) : [];
};

export const markKinerjaNotificationRead = async (id: number) => {
  const response = await api.post<ApiResponse<null>>(`/kinerja/notifications/${id}/read`);
  return response.data;
};

export const markAllKinerjaNotificationsRead = async (employeeId?: number) => {
  const response = await api.post<ApiResponse<null>>("/kinerja/notifications/read-all", employeeId ? { employeeId } : {});
  return response.data;
};
