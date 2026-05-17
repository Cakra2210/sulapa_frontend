export const ACTIVITY_SESSION_EVENT = "bps-kinerja-activity-session-updated";
export const LEGACY_TIMEKEEPER_EVENT = "bps-kinerja-timekeeper-updated";

export type ActivitySessionChangeSource =
  | "workspace"
  | "floating"
  | "storage"
  | "system"
  | "unknown";

export type ActivitySessionAction =
  | "state"
  | "start"
  | "pause"
  | "resume"
  | "finish"
  | "switch"
  | "cancel"
  | "evidence";

export type ActivitySessionEventDetail = {
  source: ActivitySessionChangeSource;
  action: ActivitySessionAction;
  assignmentId?: number | null;
  logbookId?: number | null;
  updatedAt: number;
};

const buildDetail = (
  source: ActivitySessionChangeSource,
  action: ActivitySessionAction,
  extra: Partial<ActivitySessionEventDetail> = {}
): ActivitySessionEventDetail => ({
  source,
  action,
  assignmentId: extra.assignmentId ?? null,
  logbookId: extra.logbookId ?? null,
  updatedAt: Date.now()
});

export const notifyActivitySessionChanged = (
  source: ActivitySessionChangeSource,
  action: ActivitySessionAction,
  extra: Partial<ActivitySessionEventDetail> = {}
) => {
  if (typeof window === "undefined") return;

  const detail = buildDetail(source, action, extra);
  window.dispatchEvent(new CustomEvent<ActivitySessionEventDetail>(ACTIVITY_SESSION_EVENT, { detail }));

  // Legacy bridge: beberapa komponen lama masih mendengarkan event Time Keeper lama.
  window.dispatchEvent(new CustomEvent<ActivitySessionEventDetail>(LEGACY_TIMEKEEPER_EVENT, { detail }));
};

export const subscribeActivitySessionChanged = (
  handler: (detail: ActivitySessionEventDetail) => void,
  options: { ignoreSource?: ActivitySessionChangeSource } = {}
) => {
  if (typeof window === "undefined") return () => undefined;

  const listener = (event: Event) => {
    const detail = (event as CustomEvent<ActivitySessionEventDetail>).detail || buildDetail("unknown", "state");
    if (options.ignoreSource && detail.source === options.ignoreSource) return;
    handler(detail);
  };

  const storageListener = () => {
    handler(buildDetail("storage", "state"));
  };

  window.addEventListener(ACTIVITY_SESSION_EVENT, listener);
  window.addEventListener(LEGACY_TIMEKEEPER_EVENT, listener);
  window.addEventListener("storage", storageListener);

  return () => {
    window.removeEventListener(ACTIVITY_SESSION_EVENT, listener);
    window.removeEventListener(LEGACY_TIMEKEEPER_EVENT, listener);
    window.removeEventListener("storage", storageListener);
  };
};
