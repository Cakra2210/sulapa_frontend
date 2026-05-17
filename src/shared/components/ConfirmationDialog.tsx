import { ReactNode, useEffect } from "react";
import { Button } from "@/shared/components/Button";

type ConfirmationDialogProps = {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "default" | "danger";
  isLoading?: boolean;
  onConfirm: () => void | Promise<void>;
  onClose: () => void;
  children?: ReactNode;
};

export const ConfirmationDialog = ({
  open,
  title,
  description,
  confirmLabel = "Konfirmasi",
  cancelLabel = "Batal",
  tone = "default",
  isLoading = false,
  onConfirm,
  onClose,
  children
}: ConfirmationDialogProps) => {
  useEffect(() => {
    if (!open) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isLoading) {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, isLoading, onClose]);

  if (!open) {
    return null;
  }

  const closeSafely = () => {
    if (!isLoading) {
      onClose();
    }
  };

  return (
    <div className="modal-backdrop" role="presentation" onClick={closeSafely}>
      <div
        className={`modal-card confirmation-modal ${tone === "danger" ? "confirmation-modal-danger" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirmation-dialog-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <h3 id="confirmation-dialog-title">{title}</h3>
            <p>{description}</p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="modal-close"
            onClick={closeSafely}
            aria-label="Tutup"
            disabled={isLoading}
            leftIcon="x"
          />
        </div>

        {children ? <div className="modal-body">{children}</div> : null}

        <div className="modal-actions">
          <Button variant="neutral" leftIcon="x" onClick={closeSafely} disabled={isLoading}>
            {cancelLabel}
          </Button>
          <Button
            variant={tone === "danger" ? "danger" : "primary"}
            leftIcon={tone === "danger" ? "trash" : "check"}
            onClick={() => void onConfirm()}
            isLoading={isLoading}
          >
            {isLoading ? "Memproses..." : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
};