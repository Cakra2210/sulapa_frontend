import { useCallback, useEffect, useRef, useState } from "react";

export type AutoRefreshReason = "mount" | "interval" | "visible" | "manual";

export type AutoRefreshContext = {
  reason: AutoRefreshReason;
};

export type UseAutoRefreshOptions = {
  enabled?: boolean;
  refreshOnMount?: boolean;
  refreshOnVisible?: boolean;
  pauseWhenHidden?: boolean;
  deps?: readonly unknown[];
  onError?: (error: unknown, reason: AutoRefreshReason) => void;
};

export const getAutoRefreshErrorMessage = (error: unknown, fallback = "Data belum dapat diperbarui") => {
  if (!error) return "";
  if (typeof error === "string") return error;
  if (typeof error === "object" && error !== null) {
    const maybeError = error as { message?: unknown; response?: { data?: { message?: unknown } } };
    const responseMessage = maybeError.response?.data?.message;
    if (typeof responseMessage === "string" && responseMessage.trim()) return responseMessage;
    if (typeof maybeError.message === "string" && maybeError.message.trim()) return maybeError.message;
  }
  return fallback;
};

export const useAutoRefresh = (
  callback: (context: AutoRefreshContext) => Promise<void> | void,
  intervalMs: number,
  options: UseAutoRefreshOptions = {}
) => {
  const {
    enabled = true,
    refreshOnMount = true,
    refreshOnVisible = true,
    pauseWhenHidden = true,
    deps = [],
    onError
  } = options;

  const callbackRef = useRef(callback);
  const inFlightRef = useRef(false);
  const mountedRef = useRef(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const runRefresh = useCallback(async (reason: AutoRefreshReason) => {
    if (!enabled) return;
    if (inFlightRef.current) return;
    if (pauseWhenHidden && reason === "interval" && document.visibilityState !== "visible") return;

    inFlightRef.current = true;
    setIsRefreshing(true);
    setError(null);

    try {
      await callbackRef.current({ reason });
      if (mountedRef.current) setLastUpdated(new Date());
    } catch (nextError) {
      if (mountedRef.current) setError(nextError);
      onError?.(nextError, reason);
    } finally {
      inFlightRef.current = false;
      if (mountedRef.current) setIsRefreshing(false);
    }
  }, [enabled, onError, pauseWhenHidden]);

  useEffect(() => {
    if (!enabled || intervalMs <= 0) return undefined;

    if (refreshOnMount && (!pauseWhenHidden || document.visibilityState === "visible")) {
      void runRefresh("mount");
    }

    const intervalId = window.setInterval(() => {
      void runRefresh("interval");
    }, intervalMs);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible" && refreshOnVisible) {
        void runRefresh("visible");
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, intervalMs, pauseWhenHidden, refreshOnMount, refreshOnVisible, runRefresh, ...deps]);

  const refresh = useCallback(() => runRefresh("manual"), [runRefresh]);

  return { lastUpdated, isRefreshing, error, refresh };
};
