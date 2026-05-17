import { ReactNode, useEffect } from "react";

type FormModalProps = {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  actions?: ReactNode;
  size?: "md" | "lg" | "xl";
  isBlocking?: boolean;
};

export const FormModal = ({
  open,
  title,
  description,
  onClose,
  children,
  actions,
  size = "lg",
  isBlocking = false
}: FormModalProps) => {
  useEffect(() => {
    if (!open) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isBlocking) {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, isBlocking, onClose]);

  if (!open) {
    return null;
  }

  const closeSafely = () => {
    if (!isBlocking) {
      onClose();
    }
  };

  return (
    <div className="modal-backdrop" role="presentation" onClick={closeSafely}>
      <div
        className={`modal-card form-modal-card form-modal-${size}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="form-modal-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <h3 id="form-modal-title">{title}</h3>
            {description ? <p>{description}</p> : null}
          </div>
          <button
            type="button"
            className="modal-close"
            onClick={closeSafely}
            aria-label="Tutup"
            disabled={isBlocking}
          >
            ×
          </button>
        </div>

        <div className="form-modal-content">{children}</div>

        {actions ? <div className="modal-actions">{actions}</div> : null}
      </div>
    </div>
  );
};
