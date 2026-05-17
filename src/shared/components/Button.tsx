import { ButtonHTMLAttributes, ReactNode, forwardRef } from "react";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "monitoring"
  | "neutral";

export type ButtonSize = "sm" | "md" | "lg" | "icon";

export type ButtonIconName =
  | "save"
  | "plus"
  | "eye"
  | "download"
  | "edit"
  | "trash"
  | "chart"
  | "send"
  | "x"
  | "filter"
  | "refresh"
  | "check"
  | "xCircle"
  | "chevronDown"
  | "loader";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  leftIcon?: ButtonIconName | ReactNode;
  rightIcon?: ButtonIconName | ReactNode;
  isLoading?: boolean;
  fullWidth?: boolean;
};

const cx = (...classes: Array<string | false | null | undefined>) => classes.filter(Boolean).join(" ");

const iconPaths: Record<ButtonIconName, ReactNode> = {
  save: (
    <>
      <path d="M5 3.75h9.1l1.9 1.9v10.6H5z" />
      <path d="M7.75 3.75v4.5h5.5v-4.5" />
      <path d="M7.75 16.25v-5h6.5v5" />
    </>
  ),
  plus: (
    <>
      <path d="M10 4.25v11.5" />
      <path d="M4.25 10h11.5" />
    </>
  ),
  eye: (
    <>
      <path d="M2.75 10s2.7-4.5 7.25-4.5 7.25 4.5 7.25 4.5-2.7 4.5-7.25 4.5S2.75 10 2.75 10z" />
      <path d="M10 12.25a2.25 2.25 0 1 0 0-4.5 2.25 2.25 0 0 0 0 4.5z" />
    </>
  ),
  download: (
    <>
      <path d="M10 3.5v8" />
      <path d="m6.5 8.25 3.5 3.5 3.5-3.5" />
      <path d="M4.25 15.75h11.5" />
    </>
  ),
  edit: (
    <>
      <path d="M4 14.75 4.75 11 12 3.75l3.25 3.25L8 14.25z" />
      <path d="m11.25 4.5 3.25 3.25" />
    </>
  ),
  trash: (
    <>
      <path d="M4.25 6.25h11.5" />
      <path d="M8.25 6.25V4.5h3.5v1.75" />
      <path d="M6 6.25l.75 9.25h6.5L14 6.25" />
      <path d="M8.75 9v4" />
      <path d="M11.25 9v4" />
    </>
  ),
  chart: (
    <>
      <path d="M4.5 15.5V9.25" />
      <path d="M10 15.5V4.5" />
      <path d="M15.5 15.5v-8" />
    </>
  ),
  send: (
    <>
      <path d="M3.5 10 16 4.25 10.25 16l-1.6-5.35z" />
      <path d="m8.65 10.65 4.1-4.1" />
    </>
  ),
  x: (
    <>
      <path d="m5.25 5.25 9.5 9.5" />
      <path d="m14.75 5.25-9.5 9.5" />
    </>
  ),
  filter: (
    <>
      <path d="M4 5h12" />
      <path d="M6.75 10h6.5" />
      <path d="M8.75 15h2.5" />
    </>
  ),
  refresh: (
    <>
      <path d="M15.25 7.25A5.75 5.75 0 0 0 5 5.25L3.75 6.5" />
      <path d="M3.75 3.75V6.5h2.75" />
      <path d="M4.75 12.75A5.75 5.75 0 0 0 15 14.75l1.25-1.25" />
      <path d="M16.25 16.25V13.5H13.5" />
    </>
  ),
  check: (
    <path d="m4.5 10.5 3.5 3.5 7.5-8" />
  ),
  xCircle: (
    <>
      <path d="M10 16.5a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13z" />
      <path d="m7.75 7.75 4.5 4.5" />
      <path d="m12.25 7.75-4.5 4.5" />
    </>
  ),
  chevronDown: (
    <path d="m5.25 7.75 4.75 4.5 4.75-4.5" />
  ),
  loader: (
    <>
      <path d="M10 3.5a6.5 6.5 0 1 0 6.5 6.5" />
      <path d="M16.5 3.5v4h-4" />
    </>
  )
};

export const ButtonIcon = ({ name }: { name: ButtonIconName }) => (
  <svg className="sulapa-button-icon" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
    {iconPaths[name]}
  </svg>
);

const buttonIconNames = new Set<ButtonIconName>(Object.keys(iconPaths) as ButtonIconName[]);

const renderIcon = (icon: ButtonIconName | ReactNode | undefined) => {
  if (!icon) return null;
  if (typeof icon === "string" && buttonIconNames.has(icon as ButtonIconName)) {
    return <ButtonIcon name={icon as ButtonIconName} />;
  }
  return icon;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(({
  variant = "primary",
  size = "md",
  leftIcon,
  rightIcon,
  isLoading = false,
  fullWidth = false,
  className = "",
  children,
  disabled,
  type = "button",
  ...props
}, ref) => {
  const resolvedLeftIcon = isLoading ? "loader" : leftIcon;

  return (
    <button
      ref={ref}
      type={type}
      className={cx(
        "sulapa-button",
        `sulapa-button-${variant}`,
        `sulapa-button-size-${size}`,
        fullWidth && "sulapa-button-full",
        isLoading && "is-loading",
        className
      )}
      disabled={disabled || isLoading}
      {...props}
    >
      {renderIcon(resolvedLeftIcon)}
      {size !== "icon" && children ? <span className="sulapa-button-label">{children}</span> : children}
      {renderIcon(rightIcon)}
    </button>
  );
});

Button.displayName = "Button";
