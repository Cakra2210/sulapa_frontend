type StatsCardProps = {
  title: string;
  value: string | number;
  caption: string;
  isLoading?: boolean;
  trendLabel?: string;
};

export const StatsCard = ({
  title,
  value,
  caption,
  isLoading = false,
  trendLabel
}: StatsCardProps) => {
  return (
    <div className={`stats-card ${isLoading ? "stats-card-loading" : ""}`}>
      <span className="stats-label">{title}</span>
      <strong>{isLoading ? "..." : value}</strong>
      <small>{isLoading ? "Memuat ringkasan..." : caption}</small>
      {trendLabel ? <span className="stats-trend">{trendLabel}</span> : null}
    </div>
  );
};