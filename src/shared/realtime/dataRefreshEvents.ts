export type DataRefreshScope =
  | "dashboard"
  | "kinerja"
  | "assignment"
  | "logbook"
  | "monitoring"
  | "references"
  | "accounts"
  | "general";

export type DataRefreshPayload = {
  scope?: DataRefreshScope;
  table?: string;
  action?: string;
  source?: "local" | "sse" | "polling";
  timestamp?: string;
};

export const DATA_REFRESH_EVENT = "app:data-refresh";

const normalizeScope = (scope?: string): DataRefreshScope => {
  const value = String(scope || "general") as DataRefreshScope;
  return value;
};

export const emitDataRefresh = (payload: DataRefreshPayload = {}) => {
  if (typeof window === "undefined") return;

  window.dispatchEvent(
    new CustomEvent<DataRefreshPayload>(DATA_REFRESH_EVENT, {
      detail: {
        ...payload,
        scope: normalizeScope(payload.scope),
        timestamp: payload.timestamp || new Date().toISOString()
      }
    })
  );
};

export const subscribeDataRefresh = (
  handler: (payload: DataRefreshPayload) => void,
  scopes: DataRefreshScope[] = ["general"]
) => {
  if (typeof window === "undefined") return () => undefined;

  const allowedScopes = new Set<DataRefreshScope>([...scopes, "general"]);
  const listener = (event: Event) => {
    const payload = (event as CustomEvent<DataRefreshPayload>).detail || {};
    const scope = normalizeScope(payload.scope);

    if (allowedScopes.has(scope)) {
      handler({ ...payload, scope });
    }
  };

  window.addEventListener(DATA_REFRESH_EVENT, listener);
  return () => window.removeEventListener(DATA_REFRESH_EVENT, listener);
};
