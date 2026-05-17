import { ReactNode } from "react";
import { Button } from "@/shared/components/Button";

type PageStateVariant = "loading" | "empty" | "error" | "info";

type PageStateProps = {
  variant: PageStateVariant;
  title?: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  compact?: boolean;
  icon?: ReactNode;
};

const DEFAULT_COPY: Record<PageStateVariant, { title: string; description: string }> = {
  loading: {
    title: "Memuat data",
    description: "Mohon tunggu, data sedang diproses."
  },
  empty: {
    title: "Belum ada data",
    description: "Data akan muncul setelah tersedia."
  },
  error: {
    title: "Data belum dapat ditampilkan",
    description: "Terjadi kendala saat mengambil data. Silakan coba lagi."
  },
  info: {
    title: "Informasi",
    description: "Tidak ada informasi tambahan."
  }
};

export const PageState = ({
  variant,
  title,
  description,
  actionLabel,
  onAction,
  compact = false,
  icon
}: PageStateProps) => {
  const copy = DEFAULT_COPY[variant];

  return (
    <div className={`page-state page-state-${variant} ${compact ? "compact" : ""}`}>
      <div className="page-state-icon" aria-hidden="true">
        {icon || (variant === "loading" ? "⏳" : variant === "error" ? "⚠️" : variant === "empty" ? "📭" : "ℹ️")}
      </div>

      <div className="page-state-content">
        <strong>{title || copy.title}</strong>
        <p>{description || copy.description}</p>
      </div>

      {actionLabel && onAction ? (
        <Button
          variant={variant === "error" ? "primary" : "outline"}
          leftIcon={variant === "error" ? "refresh" : "eye"}
          onClick={onAction}
        >
          {actionLabel}
        </Button>
      ) : null}
    </div>
  );
};