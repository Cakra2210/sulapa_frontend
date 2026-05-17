import { useMemo, useState, type CSSProperties, type ReactNode } from "react";

const padDatePart = (value: number) => String(value).padStart(2, "0");

const toDateInputValue = (date: Date) =>
  `${date.getFullYear()}-${padDatePart(date.getMonth() + 1)}-${padDatePart(date.getDate())}`;

const parseDateInputValue = (value: string) => {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
};

const normalizeDateInputRange = (startDate: string, endDate: string) => {
  if (!startDate && !endDate) return { startDate: toDateInputValue(new Date()), endDate: toDateInputValue(new Date()) };
  const start = startDate || endDate;
  const end = endDate || start;
  return start <= end ? { startDate: start, endDate: end } : { startDate: end, endDate: start };
};

const formatDateRangeValue = (value: string) => {
  const parsed = parseDateInputValue(value);
  if (!parsed) return value || "-";

  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).format(parsed);
};

const getMonthLabel = (value: Date) =>
  new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric"
  }).format(value);

const getCalendarCells = (visibleMonth: Date) => {
  const firstDay = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1);
  const startOffset = firstDay.getDay();
  const firstCell = new Date(firstDay);
  firstCell.setDate(firstDay.getDate() - startOffset);

  return Array.from({ length: 42 }, (_, index) => {
    const cellDate = new Date(firstCell);
    cellDate.setDate(firstCell.getDate() + index);
    return {
      date: cellDate,
      value: toDateInputValue(cellDate),
      isCurrentMonth: cellDate.getMonth() === visibleMonth.getMonth()
    };
  });
};

type MonitoringDateRangeFieldProps = {
  label?: string;
  startDate: string;
  endDate: string;
  onStartDateChange: (value: string) => void;
  onEndDateChange: (value: string) => void;
};

export const MonitoringDateRangeField = ({
  label = "Periode",
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange
}: MonitoringDateRangeFieldProps) => {
  const normalizedRange = normalizeDateInputRange(startDate, endDate);
  const initialMonth = parseDateInputValue(normalizedRange.startDate) || new Date();
  const [isOpen, setIsOpen] = useState(false);
  const [visibleMonth, setVisibleMonth] = useState(() => new Date(initialMonth.getFullYear(), initialMonth.getMonth(), 1));
  const [rangeAnchor, setRangeAnchor] = useState<string | null>(null);

  const calendarCells = useMemo(() => getCalendarCells(visibleMonth), [visibleMonth]);
  const weekdays = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
  const todayValue = toDateInputValue(new Date());
  const displayValue =
    normalizedRange.startDate === normalizedRange.endDate
      ? formatDateRangeValue(normalizedRange.startDate)
      : `${formatDateRangeValue(normalizedRange.startDate)} - ${formatDateRangeValue(normalizedRange.endDate)}`;

  const setRange = (nextStartDate: string, nextEndDate: string) => {
    const nextRange = normalizeDateInputRange(nextStartDate, nextEndDate);
    onStartDateChange(nextRange.startDate);
    onEndDateChange(nextRange.endDate);
  };

  const handleDateClick = (value: string) => {
    if (!rangeAnchor) {
      setRangeAnchor(value);
      setRange(value, value);
      return;
    }

    setRange(rangeAnchor, value);
    setRangeAnchor(null);
    setIsOpen(false);
  };

  const changeMonth = (amount: number) => {
    setVisibleMonth((current) => new Date(current.getFullYear(), current.getMonth() + amount, 1));
  };

  const openCalendar = () => {
    const activeMonth = parseDateInputValue(normalizedRange.startDate) || new Date();
    setVisibleMonth(new Date(activeMonth.getFullYear(), activeMonth.getMonth(), 1));
    setIsOpen((current) => !current);
  };

  const selectToday = () => {
    setRange(todayValue, todayValue);
    setRangeAnchor(null);
    setVisibleMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
    setIsOpen(false);
  };

  return (
    <div className="monitoring-date-range-field">
      <span>{label}</span>
      <div className="monitoring-calendar-range-wrapper">
        <button
          type="button"
          className="monitoring-calendar-range-trigger"
          aria-label={`${label}: ${displayValue}`}
          aria-expanded={isOpen}
          onClick={openCalendar}
        >
          <span>{displayValue}</span>
          <svg aria-hidden="true" viewBox="0 0 24 24" focusable="false">
            <path d="M7 2a1 1 0 0 1 1 1v1h8V3a1 1 0 1 1 2 0v1h1.2A2.8 2.8 0 0 1 22 6.8v11.4a2.8 2.8 0 0 1-2.8 2.8H4.8A2.8 2.8 0 0 1 2 18.2V6.8A2.8 2.8 0 0 1 4.8 4H6V3a1 1 0 0 1 1-1Zm13 8H4v8.2c0 .44.36.8.8.8h14.4c.44 0 .8-.36.8-.8V10ZM4.8 6a.8.8 0 0 0-.8.8V8h16V6.8a.8.8 0 0 0-.8-.8H18v1a1 1 0 1 1-2 0V6H8v1a1 1 0 0 1-2 0V6H4.8Z" />
          </svg>
        </button>

        {isOpen ? (
          <div className="monitoring-calendar-range-popover" role="dialog" aria-label={`Pilih ${label.toLowerCase()}`}>
            <div className="monitoring-calendar-header">
              <button type="button" aria-label="Bulan sebelumnya" onClick={() => changeMonth(-1)}>
                ‹
              </button>
              <strong>{getMonthLabel(visibleMonth)}</strong>
              <button type="button" aria-label="Bulan berikutnya" onClick={() => changeMonth(1)}>
                ›
              </button>
            </div>

            <div className="monitoring-calendar-weekdays" aria-hidden="true">
              {weekdays.map((day) => (
                <span key={day}>{day}</span>
              ))}
            </div>

            <div className="monitoring-calendar-grid">
              {calendarCells.map((cell) => {
                const isRangeStart = cell.value === normalizedRange.startDate;
                const isRangeEnd = cell.value === normalizedRange.endDate;
                const isInRange = cell.value > normalizedRange.startDate && cell.value < normalizedRange.endDate;
                const isSingleDate = normalizedRange.startDate === normalizedRange.endDate && isRangeStart;

                return (
                  <button
                    type="button"
                    key={cell.value}
                    className={[
                      "monitoring-calendar-day",
                      cell.isCurrentMonth ? "" : "is-muted",
                      cell.value === todayValue ? "is-today" : "",
                      isInRange ? "is-in-range" : "",
                      isRangeStart ? "is-range-start" : "",
                      isRangeEnd ? "is-range-end" : "",
                      isSingleDate ? "is-single-date" : ""
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    aria-pressed={isRangeStart || isRangeEnd || isInRange}
                    onClick={() => handleDateClick(cell.value)}
                  >
                    {cell.date.getDate()}
                  </button>
                );
              })}
            </div>

            <div className="monitoring-calendar-footer">
              <button type="button" className="button-secondary" onClick={selectToday}>
                Hari ini
              </button>
              <button
                type="button"
                className="button-secondary"
                onClick={() => {
                  setRangeAnchor(null);
                  setIsOpen(false);
                }}
              >
                Tutup
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};

type MonitoringKpiCardProps = {
  className: string;
  tone: string;
  icon: ReactNode;
  label: string;
  value: ReactNode;
  sublabel?: ReactNode;
  iconClassName?: string;
  labelVariant?: "small" | "span";
};

export const MonitoringKpiCard = ({
  className,
  tone,
  icon,
  label,
  value,
  sublabel,
  iconClassName,
  labelVariant = "small"
}: MonitoringKpiCardProps) => (
  <article className={`${className} ${tone}`}>
    <span className={iconClassName}>{icon}</span>
    <div>
      {labelVariant === "span" ? <span>{label}</span> : <small>{label}</small>}
      <strong>{value}</strong>
      {sublabel ? <small>{sublabel}</small> : null}
    </div>
  </article>
);

type MonitoringEmptyStateProps = {
  icon: ReactNode;
  title: string;
  message: string;
  compact?: boolean;
  action?: ReactNode;
};

export const MonitoringEmptyState = ({ icon, title, message, compact = false, action }: MonitoringEmptyStateProps) => (
  <div className={`monitoring-empty-state${compact ? " compact" : ""}`}>
    <span className="monitoring-empty-icon">{icon}</span>
    <strong>{title}</strong>
    <p>{message}</p>
    {action ? <div className="monitoring-empty-action">{action}</div> : null}
  </div>
);

type MonitoringLoadingStateProps = {
  title?: string;
  message?: string;
};

export const MonitoringLoadingState = ({
  title = "Memuat data monitoring",
  message = "Sedang mengambil data terbaru."
}: MonitoringLoadingStateProps) => (
  <div className="monitoring-loading-state">
    <span className="monitoring-loading-icon" />
    <strong>{title}</strong>
    <p>{message}</p>
  </div>
);

type MonitoringStatusBadgeProps = {
  className: string;
  tone: string;
  children: ReactNode;
};

export const MonitoringStatusBadge = ({ className, tone, children }: MonitoringStatusBadgeProps) => (
  <span className={`${className} ${tone}`}>{children}</span>
);

type MonitoringProgressBarProps = {
  className: string;
  value: number;
  tone?: string;
  label?: ReactNode;
};

export const MonitoringProgressBar = ({ className, value, tone = "blue", label }: MonitoringProgressBarProps) => {
  const safeValue = Math.min(Math.max(Number(value) || 0, 0), 100);

  return (
    <div className={`${className} ${tone}`} style={{ "--monitoring-progress-width": `${Math.round(safeValue)}%` } as CSSProperties}>
      <span />
      {label ? <small>{label}</small> : null}
    </div>
  );
};

type MonitoringIconButtonProps = {
  label: string;
  icon: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  title?: string;
};

export const MonitoringIconButton = ({ label, icon, onClick, disabled = false, title }: MonitoringIconButtonProps) => (
  <button
    type="button"
    className="button-secondary monitoring-icon-button"
    aria-label={label}
    title={title || label}
    onClick={onClick}
    disabled={disabled}
  >
    {icon}
  </button>
);
