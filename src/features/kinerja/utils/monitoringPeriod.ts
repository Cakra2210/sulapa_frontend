export type MonitoringPeriodType = "daily" | "weekly" | "monthly" | "yearly";

export type MonitoringPeriodFilterFields = {
  startDate: string;
  endDate: string;
  week: string;
  month: string;
  year: number;
};

export type MonitoringPeriodRange = {
  startDate: string;
  endDate: string;
};

export const monitoringPeriodTabs: Array<{ key: MonitoringPeriodType; label: string; description: string }> = [
  { key: "daily", label: "Harian", description: "Pantau data pada rentang tanggal harian." },
  { key: "weekly", label: "Mingguan", description: "Pantau data dalam satu minggu." },
  { key: "monthly", label: "Bulanan", description: "Pantau data dalam satu bulan kalender." },
  { key: "yearly", label: "Tahunan", description: "Pantau data dalam satu tahun kalender." }
];

const padDatePart = (value: number) => String(value).padStart(2, "0");

export const getTodayDateString = () => {
  const now = new Date();
  return `${now.getFullYear()}-${padDatePart(now.getMonth() + 1)}-${padDatePart(now.getDate())}`;
};

export const getCurrentMonthValue = () => {
  const now = new Date();
  return `${now.getFullYear()}-${padDatePart(now.getMonth() + 1)}`;
};

export const getCurrentYearValue = () => new Date().getFullYear();

export const getIsoWeekValue = (date = new Date()) => {
  const target = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNumber = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - dayNumber);
  const weekYear = target.getUTCFullYear();
  const yearStart = new Date(Date.UTC(weekYear, 0, 1));
  const weekNumber = Math.ceil(((target.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${weekYear}-W${padDatePart(weekNumber)}`;
};

const formatUtcDateValue = (date: Date) =>
  `${date.getUTCFullYear()}-${padDatePart(date.getUTCMonth() + 1)}-${padDatePart(date.getUTCDate())}`;

export const getDateRangeFromIsoWeek = (value: string) => {
  const match = /^(\d{4})-W(\d{2})$/.exec(value || "");
  if (!match) {
    const today = getTodayDateString();
    return { startDate: today, endDate: today };
  }

  const year = Number(match[1]);
  const week = Number(match[2]);
  const simple = new Date(Date.UTC(year, 0, 1 + (week - 1) * 7));
  const dayOfWeek = simple.getUTCDay() || 7;
  const monday = new Date(simple);

  if (dayOfWeek <= 4) {
    monday.setUTCDate(simple.getUTCDate() - dayOfWeek + 1);
  } else {
    monday.setUTCDate(simple.getUTCDate() + 8 - dayOfWeek);
  }

  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);

  return { startDate: formatUtcDateValue(monday), endDate: formatUtcDateValue(sunday) };
};

export const getMonthDateRange = (value: string) => {
  const [yearValue, monthValue] = (value || getCurrentMonthValue()).split("-").map(Number);
  const year = Number.isFinite(yearValue) ? yearValue : getCurrentYearValue();
  const month = Number.isFinite(monthValue) ? monthValue : new Date().getMonth() + 1;
  const startDate = new Date(Date.UTC(year, month - 1, 1));
  const endDate = new Date(Date.UTC(year, month, 0));
  return { startDate: formatUtcDateValue(startDate), endDate: formatUtcDateValue(endDate) };
};

export const getYearDateRange = (yearValue: number) => {
  const year = Number.isFinite(yearValue) ? yearValue : getCurrentYearValue();
  return { startDate: `${year}-01-01`, endDate: `${year}-12-31` };
};

export const createMonitoringPeriodDefaults = (): MonitoringPeriodFilterFields => {
  const today = getTodayDateString();
  return {
    startDate: today,
    endDate: today,
    week: getIsoWeekValue(),
    month: getCurrentMonthValue(),
    year: getCurrentYearValue()
  };
};

export const normalizeDateRange = (startDate: string, endDate: string) => {
  const fallback = getTodayDateString();
  const start = startDate || fallback;
  const end = endDate || start;
  return start <= end ? { startDate: start, endDate: end } : { startDate: end, endDate: start };
};

export const formatDisplayDate = (value: string) => {
  if (!value) return "-";
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return value;

  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).format(new Date(year, month - 1, day));
};

export const formatMonthLabel = (value: string) => {
  const [yearValue, monthValue] = (value || getCurrentMonthValue()).split("-").map(Number);
  const year = Number.isFinite(yearValue) ? yearValue : getCurrentYearValue();
  const month = Number.isFinite(monthValue) ? monthValue : 1;

  return new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric"
  }).format(new Date(year, month - 1, 1));
};

export const getMonitoringPeriodRange = (periodType: MonitoringPeriodType, filters: MonitoringPeriodFilterFields) => {
  if (periodType === "daily") {
    return normalizeDateRange(filters.startDate, filters.endDate);
  }

  if (periodType === "weekly") {
    return getDateRangeFromIsoWeek(filters.week);
  }

  if (periodType === "monthly") {
    return getMonthDateRange(filters.month);
  }

  return getYearDateRange(filters.year);
};

export const getMonitoringPeriodHelperText = (periodType: MonitoringPeriodType, filters: MonitoringPeriodFilterFields) => {
  if (periodType === "daily") {
    const range = normalizeDateRange(filters.startDate, filters.endDate);
    if (range.startDate === range.endDate) {
      return `Periode aktif: ${formatDisplayDate(range.startDate)}`;
    }
    return `Periode aktif: ${formatDisplayDate(range.startDate)} - ${formatDisplayDate(range.endDate)}`;
  }

  if (periodType === "weekly") {
    const range = getDateRangeFromIsoWeek(filters.week);
    return `Periode aktif: ${formatDisplayDate(range.startDate)} - ${formatDisplayDate(range.endDate)}`;
  }

  if (periodType === "monthly") {
    return `Periode aktif: ${formatMonthLabel(filters.month)}`;
  }

  return `Periode aktif: Tahun ${filters.year || getCurrentYearValue()}`;
};

export const getPeriodMonthValue = (periodType: MonitoringPeriodType, filters: MonitoringPeriodFilterFields) => {
  if (periodType === "monthly") return filters.month || getCurrentMonthValue();

  const range = getMonitoringPeriodRange(periodType, filters);
  return range.startDate.slice(0, 7) || getCurrentMonthValue();
};

export type MonitoringIntegratedPeriodProps = {
  externalPeriodType?: MonitoringPeriodType;
  externalPeriodFilters?: MonitoringPeriodFilterFields;
  hidePeriodControls?: boolean;
};

export const getDateTimestamp = (value: string | null | undefined, endOfDay = false) => {
  if (!value) return null;
  const time = endOfDay ? "T23:59:59" : "T00:00:00";
  const date = new Date(String(value).includes("T") ? String(value) : `${value}${time}`);
  const timestamp = date.getTime();
  return Number.isFinite(timestamp) ? timestamp : null;
};

export const isDateInMonitoringRange = (value: string | null | undefined, range: Pick<MonitoringPeriodRange, "startDate" | "endDate">) => {
  const target = getDateTimestamp(value);
  const start = getDateTimestamp(range.startDate);
  const end = getDateTimestamp(range.endDate, true);

  if (!target || !start || !end) return false;
  return target >= start && target <= end;
};

export const getMonthValueFromDate = (value: string | null | undefined) => {
  const timestamp = getDateTimestamp(value);
  if (!timestamp) return "";
  const date = new Date(timestamp);
  return `${date.getFullYear()}-${padDatePart(date.getMonth() + 1)}`;
};

export const getMonthsInMonitoringRange = (range: Pick<MonitoringPeriodRange, "startDate" | "endDate">) => {
  const start = getDateTimestamp(range.startDate);
  const end = getDateTimestamp(range.endDate);
  if (!start || !end) return [];

  const startDate = new Date(start);
  const endDate = new Date(end);
  const cursor = new Date(startDate.getFullYear(), startDate.getMonth(), 1);
  const last = new Date(endDate.getFullYear(), endDate.getMonth(), 1);
  const months: Array<{ year: number; month: number; key: string }> = [];

  while (cursor.getTime() <= last.getTime()) {
    const year = cursor.getFullYear();
    const month = cursor.getMonth() + 1;
    months.push({ year, month, key: `${year}-${padDatePart(month)}` });
    cursor.setMonth(cursor.getMonth() + 1);
  }

  return months;
};
