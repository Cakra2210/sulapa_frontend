import { ReactNode } from "react";
import { Button } from "@/shared/components/Button";

type InlineNoticeProps = {
  tone?: "info" | "success" | "warning" | "danger";
  title?: string;
  children: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
};

export const InlineNotice = ({
  tone = "info",
  title,
  children,
  actionLabel,
  onAction
}: InlineNoticeProps) => {
  return (
    <div className={`inline-notice inline-notice-${tone}`} role="status">
      <div className="inline-notice-content">
        {title ? <strong>{title}</strong> : null}
        <div>{children}</div>
      </div>

      {actionLabel && onAction ? (
        <Button variant="outline" size="sm" leftIcon="eye" onClick={onAction}>
          {actionLabel}
        </Button>
      ) : null}
    </div>
  );
};