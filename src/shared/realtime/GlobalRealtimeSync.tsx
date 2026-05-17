import { useEffect } from "react";
import { emitDataRefresh, type DataRefreshScope } from "@/shared/realtime/dataRefreshEvents";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";

const normalizeSseUrl = () => `${String(apiBaseUrl).replace(/\/$/, "")}/realtime/events`;

export const GlobalRealtimeSync = () => {
  useEffect(() => {
    if (typeof window === "undefined" || typeof EventSource === "undefined") return undefined;

    const eventSource = new EventSource(normalizeSseUrl());

    const handleDataChanged = (event: MessageEvent<string>) => {
      try {
        const payload = JSON.parse(event.data || "{}") as {
          scope?: DataRefreshScope;
          table?: string;
          action?: string;
          timestamp?: string;
        };

        emitDataRefresh({
          scope: payload.scope || "general",
          table: payload.table,
          action: payload.action,
          timestamp: payload.timestamp,
          source: "sse"
        });
      } catch {
        emitDataRefresh({ scope: "general", source: "sse" });
      }
    };

    eventSource.addEventListener("data_changed", handleDataChanged as EventListener);

    eventSource.onerror = () => {
      // EventSource reconnects automatically. Polling on each page remains the fallback.
    };

    return () => {
      eventSource.removeEventListener("data_changed", handleDataChanged as EventListener);
      eventSource.close();
    };
  }, []);

  return null;
};
