import type { KinerjaAssignmentRecord } from "@/shared/types";

export type MonitoringTone = "blue" | "green" | "red" | "orange" | "purple" | "slate" | "pink" | "navy";

export type MonitoringStatusLabel = "Belum Dimulai" | "Berjalan" | "Selesai" | "Terlambat" | "Jeda";

export type MonitoringStatusView = {
  label: MonitoringStatusLabel;
  tone: MonitoringTone;
};

export const normalizeMonitoringStatus = (value: string | null | undefined) =>
  String(value || "")
    .trim()
    .toLowerCase();

export const clampMonitoringProgress = (value: number | null | undefined) => {
  const numericValue = Number(value ?? 0);

  if (!Number.isFinite(numericValue)) return 0;
  if (numericValue < 0) return 0;
  if (numericValue > 100) return 100;

  return numericValue;
};

export const formatMonitoringPercent = (value: number | null | undefined) => `${Math.round(clampMonitoringProgress(value))}%`;

export const getMonitoringComparableTimestamp = (value: string | null | undefined) => {
  if (!value) return null;

  const dateValue = value.includes("T") ? value : `${value}T23:59:59`;
  const date = new Date(dateValue);
  const timestamp = date.getTime();

  return Number.isFinite(timestamp) ? timestamp : null;
};

export const getMonitoringStartOfDayTimestamp = (value: string | null | undefined) => {
  if (!value) return null;

  const dateValue = value.includes("T") ? value : `${value}T00:00:00`;
  const date = new Date(dateValue);
  if (!Number.isFinite(date.getTime())) return null;

  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0).getTime();
};

export const getMonitoringEndOfDayTimestamp = (value: string | null | undefined) => {
  if (!value) return null;

  const dateValue = value.includes("T") ? value : `${value}T23:59:59.999`;
  const date = new Date(dateValue);
  if (!Number.isFinite(date.getTime())) return null;

  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999).getTime();
};

export const getMonitoringAssignmentFinishedTimestamp = (item: KinerjaAssignmentRecord) => {
  const value = item.lastActivityAt || item.lastActivityDate || item.completedAt || null;
  if (!value) return null;

  return getMonitoringComparableTimestamp(value);
};

export const isCompletedMonitoringAssignment = (item: KinerjaAssignmentRecord) => {
  const status = normalizeMonitoringStatus(item.status);
  return status === "selesai" || status === "completed" || status === "done" || clampMonitoringProgress(item.progress) >= 100;
};

export const isPausedMonitoringAssignment = (item: KinerjaAssignmentRecord) => {
  const status = normalizeMonitoringStatus(item.status);
  return status === "tertunda" || status === "jeda" || status === "dijeda" || status === "paused" || status.includes("tunda");
};

export const isNotStartedMonitoringAssignment = (item: KinerjaAssignmentRecord) => {
  const status = normalizeMonitoringStatus(item.status);
  return status === "draft" || status === "belum_mulai" || status === "belum dimulai";
};

export const isEmptyActivityMonitoringAssignment = (
  item: Pick<KinerjaAssignmentRecord, "activityId" | "activityName" | "isAdditionalAssignment" | "note">
) => {
  const activityName = String(item.activityName || "").trim();
  const note = String(item.note || "").toLowerCase();

  return (
    item.isAdditionalAssignment === true ||
    !item.activityId ||
    !activityName ||
    activityName === "-" ||
    note.includes("[timekeeper_additional]")
  );
};

export const getMonitoringAssignmentStatusView = (
  item: KinerjaAssignmentRecord,
  nowTimestamp = Date.now()
): MonitoringStatusView => {
  const startTimestamp = getMonitoringStartOfDayTimestamp(item.startDate);
  const deadlineTimestamp = getMonitoringEndOfDayTimestamp(item.endDate);
  const finishedTimestamp = getMonitoringAssignmentFinishedTimestamp(item);

  if (isCompletedMonitoringAssignment(item)) {
    if (finishedTimestamp && deadlineTimestamp && finishedTimestamp > deadlineTimestamp) {
      return { label: "Terlambat", tone: "red" };
    }

    return { label: "Selesai", tone: "green" };
  }

  if (finishedTimestamp && deadlineTimestamp && finishedTimestamp > deadlineTimestamp) {
    return { label: "Terlambat", tone: "red" };
  }

  if (deadlineTimestamp && nowTimestamp > deadlineTimestamp) {
    return { label: "Terlambat", tone: "red" };
  }

  if ((startTimestamp && nowTimestamp < startTimestamp) || isNotStartedMonitoringAssignment(item)) {
    return { label: "Belum Dimulai", tone: "slate" };
  }

  if (isPausedMonitoringAssignment(item)) return { label: "Jeda", tone: "orange" };

  return { label: "Berjalan", tone: "blue" };
};

export const isOverdueMonitoringAssignment = (item: KinerjaAssignmentRecord, todayTimestamp: number) =>
  getMonitoringAssignmentStatusView(item, todayTimestamp).label === "Terlambat";

export const getMonitoringAssignmentStatusLabel = (value: string | null | undefined) => {
  const status = normalizeMonitoringStatus(value);
  const labels: Record<string, string> = {
    draft: "Belum Dimulai",
    berjalan: "Berjalan",
    selesai: "Selesai",
    completed: "Selesai",
    done: "Selesai",
    terlambat: "Terlambat",
    tertunda: "Tertunda",
    jeda: "Jeda",
    dijeda: "Jeda",
    paused: "Jeda"
  };

  if (labels[status]) return labels[status];

  return status
    ? status
        .split(/[_\s-]+/)
        .filter(Boolean)
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ")
    : "Belum tersedia";
};

export const getMonitoringAssignmentProgressTone = (item: KinerjaAssignmentRecord, todayTimestamp: number): MonitoringTone => {
  const statusView = getMonitoringAssignmentStatusView(item, todayTimestamp);

  if (statusView.tone === "green") return "green";
  if (statusView.tone === "red") return "red";
  if (statusView.tone === "orange") return "orange";

  return "blue";
};

export const getMonitoringLateReferenceTimestamp = (item: KinerjaAssignmentRecord, todayTimestamp: number) => {
  const finishedTimestamp = getMonitoringAssignmentFinishedTimestamp(item);
  const deadlineTimestamp = getMonitoringEndOfDayTimestamp(item.endDate);

  if (finishedTimestamp && deadlineTimestamp && finishedTimestamp > deadlineTimestamp) return finishedTimestamp;

  return todayTimestamp;
};

export const getMonitoringDaysLate = (
  value: string | null | undefined,
  todayTimestamp: number,
  comparisonTimestamp = todayTimestamp
) => {
  const deadlineTimestamp = getMonitoringEndOfDayTimestamp(value);
  if (!deadlineTimestamp || comparisonTimestamp <= deadlineTimestamp) return 0;

  const dayMs = 24 * 60 * 60 * 1000;
  return Math.max(1, Math.ceil((comparisonTimestamp - deadlineTimestamp) / dayMs));
};

export const getMonitoringAssignmentLateDays = (item: KinerjaAssignmentRecord, todayTimestamp: number) =>
  getMonitoringDaysLate(item.endDate, todayTimestamp, getMonitoringLateReferenceTimestamp(item, todayTimestamp));

export const getMonitoringOwnerName = (employeeName?: string | null, teamName?: string | null) => {
  const normalizedEmployeeName = employeeName?.trim();
  const normalizedTeamName = teamName?.trim();

  if (normalizedEmployeeName && normalizedTeamName) return `${normalizedEmployeeName} / ${normalizedTeamName}`;
  if (normalizedEmployeeName) return normalizedEmployeeName;
  if (normalizedTeamName) return normalizedTeamName;

  return "Tidak tersedia";
};
