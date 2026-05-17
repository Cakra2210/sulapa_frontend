import { Button } from "@/shared/components/Button";
import { getAutoRefreshErrorMessage } from "@/shared/hooks/useAutoRefresh";

const formatLastUpdated = (value: Date | null) => {
  if (!value) return "belum pernah";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  }).format(value);
};

type AutoRefreshControlsProps = {
  lastUpdated: Date | null;
  isRefreshing: boolean;
  error?: unknown;
  onRefresh: () => void;
  intervalLabel?: string;
  className?: string;
  compact?: boolean;
};

export const AutoRefreshControls = ({
  lastUpdated,
  isRefreshing,
  error,
  onRefresh,
  intervalLabel,
  className = "",
  compact = false
}: AutoRefreshControlsProps) => {
  const message = getAutoRefreshErrorMessage(error, "Sinkronisasi otomatis gagal");

  return (
    <div className={`auto-refresh-controls ${compact ? "compact" : ""} ${className}`.trim()}>
      <div className="auto-refresh-meta">
        <span>Terakhir diperbarui: {formatLastUpdated(lastUpdated)}</span>
        {intervalLabel ? <small>{intervalLabel}</small> : null}
        {isRefreshing ? <em>Memperbarui data...</em> : null}
        {message ? <strong>{message}</strong> : null}
      </div>
      <Button variant="outline" leftIcon="refresh" onClick={onRefresh} isLoading={isRefreshing}>
        {isRefreshing ? "Memuat..." : "Refresh Data"}
      </Button>
    </div>
  );
};
