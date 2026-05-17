import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/shared/components/Button";

export type ActionDropdownItem = {
  label: string;
  onClick: () => void;
  tone?: "default" | "primary" | "danger" | "success";
  disabled?: boolean;
  icon?: string;
};

type ActionDropdownProps = {
  label?: string;
  items: ActionDropdownItem[];
  align?: "left" | "right";
  className?: string;
};

type MenuPosition = {
  top: number;
  left?: number;
  right?: number;
};

const getActionKind = (item: ActionDropdownItem) => {
  const label = item.label.toLowerCase();

  if (label.includes("hapus") || label.includes("tolak") || label.includes("invalid")) return "danger";
  if (label.includes("edit") || label.includes("ubah")) return "edit";
  if (label.includes("detail") || label.includes("lihat")) return "detail";
  if (label.includes("unduh") || label.includes("export") || label.includes("arsip")) return "download";
  if (label.includes("setujui") || label.includes("approval") || label.includes("verifikasi") || label.includes("selesai")) return "approve";
  if (label.includes("monitoring")) return "monitoring";
  if (label.includes("kirim") || label.includes("ajukan") || label.includes("tindak lanjut")) return "send";

  return item.tone || "default";
};

export const ActionDropdown = ({
  label = "Aksi",
  items,
  align = "right",
  className = ""
}: ActionDropdownProps) => {
  const [open, setOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState<MenuPosition | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const menuId = useId();
  const enabledItems = items.filter((item) => !item.disabled);
  const hasEnabledItem = enabledItems.length > 0;

  const updateMenuPosition = () => {
    const trigger = triggerRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const safeGap = 12;
    const menu = menuRef.current;
    const menuHeight = menu?.offsetHeight || 0;
    const menuWidth = menu?.offsetWidth || 190;
    const preferredTop = rect.bottom + 8;
    const availableBelow = window.innerHeight - rect.bottom - safeGap;
    const availableAbove = rect.top - safeGap;
    const shouldOpenUp = menuHeight > 0 && menuHeight > availableBelow && availableAbove > availableBelow;
    const top = shouldOpenUp
      ? Math.max(safeGap, rect.top - menuHeight - 8)
      : Math.min(preferredTop, Math.max(safeGap, window.innerHeight - Math.max(menuHeight, 0) - safeGap));

    if (align === "left") {
      setMenuPosition({
        top,
        left: Math.min(Math.max(safeGap, rect.left), Math.max(safeGap, window.innerWidth - menuWidth - safeGap))
      });
      return;
    }

    setMenuPosition({
      top,
      right: Math.min(Math.max(safeGap, window.innerWidth - rect.right), Math.max(safeGap, window.innerWidth - menuWidth - safeGap))
    });
  };

  const toggleOpen = () => {
    if (!hasEnabledItem) return;
    if (!open) updateMenuPosition();
    setOpen((current) => !current);
  };

  useLayoutEffect(() => {
    if (!open) return;
    updateMenuPosition();
  }, [open, align, items.length]);

  useEffect(() => {
    if (!open) return;
    updateMenuPosition();
    const repositionFrame = window.requestAnimationFrame(updateMenuPosition);

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const targetNode = event.target as Node;
      const isInsideTrigger = wrapperRef.current?.contains(targetNode);
      const isInsideMenu = menuRef.current?.contains(targetNode);

      if (!isInsideTrigger && !isInsideMenu) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    const handleReposition = () => updateMenuPosition();

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleReposition);
    window.addEventListener("scroll", handleReposition, true);

    return () => {
      window.cancelAnimationFrame(repositionFrame);
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleReposition);
      window.removeEventListener("scroll", handleReposition, true);
    };
  }, [open, align, items.length]);

  return (
    <div ref={wrapperRef} className={["action-dropdown", open ? "is-open" : "", className].filter(Boolean).join(" ")}>
      <Button
        ref={triggerRef}
        variant="info"
        size="sm"
        className="action-dropdown-trigger"
        onClick={toggleOpen}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        disabled={!hasEnabledItem}
        rightIcon="chevronDown"
      >
        {label}
      </Button>

      {open && menuPosition ? createPortal(
        <div
          ref={menuRef}
          id={menuId}
          className={`action-dropdown-menu align-${align}`}
          role="menu"
          style={menuPosition}
        >
          {items.map((item) => (
            <button
              type="button"
              key={item.label}
              className={`action-dropdown-item tone-${item.tone || "default"} action-${getActionKind(item)}`}
              role="menuitem"
              disabled={item.disabled}
              onClick={() => {
                if (item.disabled) return;
                item.onClick();
                setOpen(false);
              }}
            >
              <span className="action-dropdown-icon" aria-hidden="true">{item.icon || "•"}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </div>,
        document.body
      ) : null}
    </div>
  );
};
