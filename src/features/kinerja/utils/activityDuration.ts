export type ActivityDurationStatus = "berjalan" | "jeda" | "selesai";

export type ActivityDurationSource = {
  status?: string | null;
  activityStatus?: string | null;
  statusAktivitas?: string | null;
  startedAt?: string | null;
  pausedAt?: string | null;
  finishedAt?: string | null;
  totalPausedSeconds?: number | null;
  serverNow?: string | null;
  activeDurationSeconds?: number | null;
  durationMinutes?: number | null;
};

const padDurationPart = (value: number) => String(value).padStart(2, "0");

export const normalizeActivityDurationStatus = (source: ActivityDurationSource | string | null | undefined) => {
  const rawValue = typeof source === "string"
    ? source
    : source?.activityStatus || source?.statusAktivitas || source?.status || "";
  const normalized = String(rawValue).trim().toLowerCase();

  if (normalized === "berjalan" || normalized === "running") return "berjalan" as const;
  if (normalized === "jeda" || normalized === "dijeda" || normalized === "paused") return "jeda" as const;
  if (["selesai", "done", "completed", "finished"].includes(normalized)) return "selesai" as const;

  return null;
};

export const parseActivityTimestamp = (value: string | null | undefined) => {
  if (!value) return null;

  const normalized = String(value).includes("T") ? String(value) : String(value).replace(" ", "T");
  const timestamp = new Date(normalized).getTime();

  return Number.isFinite(timestamp) ? timestamp : null;
};

const readStoredDurationSeconds = (source: ActivityDurationSource) => {
  const activeDurationSeconds = Number(source.activeDurationSeconds);
  if (Number.isFinite(activeDurationSeconds)) return Math.max(0, Math.floor(activeDurationSeconds));

  const durationMinutes = Number(source.durationMinutes);
  if (Number.isFinite(durationMinutes)) return Math.max(0, Math.floor(durationMinutes * 60));

  return 0;
};

export const calculateActivityDurationSeconds = (
  source: ActivityDurationSource | null | undefined,
  nowTimestamp = Date.now()
) => {
  if (!source) return 0;

  const startedTimestamp = parseActivityTimestamp(source.startedAt);
  if (!startedTimestamp) return readStoredDurationSeconds(source);

  const status = normalizeActivityDurationStatus(source);
  const serverNowTimestamp = parseActivityTimestamp(source.serverNow);
  const totalPausedSeconds = Math.max(0, Math.floor(Number(source.totalPausedSeconds || 0)));

  let endTimestamp: number | null = null;

  if (status === "berjalan") {
    endTimestamp = serverNowTimestamp
      ? serverNowTimestamp + Math.max(0, nowTimestamp - serverNowTimestamp)
      : nowTimestamp;
  } else if (status === "jeda") {
    endTimestamp = parseActivityTimestamp(source.pausedAt) || serverNowTimestamp || nowTimestamp;
  } else if (status === "selesai") {
    endTimestamp = parseActivityTimestamp(source.finishedAt) || parseActivityTimestamp(source.pausedAt) || serverNowTimestamp || nowTimestamp;
  } else {
    endTimestamp = parseActivityTimestamp(source.finishedAt) || parseActivityTimestamp(source.pausedAt) || serverNowTimestamp || nowTimestamp;
  }

  if (!endTimestamp) return readStoredDurationSeconds(source);

  return Math.max(0, Math.floor((endTimestamp - startedTimestamp) / 1000) - totalPausedSeconds);
};

export const formatActivityDuration = (seconds: number) => {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const secs = safeSeconds % 60;

  return `${padDurationPart(hours)}:${padDurationPart(minutes)}:${padDurationPart(secs)}`;
};

export const getActivityDurationTone = (source: ActivityDurationSource | string | null | undefined) => {
  const status = normalizeActivityDurationStatus(source);
  if (status === "berjalan") return "running";
  if (status === "jeda") return "paused";
  return "done";
};
