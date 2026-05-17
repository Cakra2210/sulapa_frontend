export const getMonthNumberFromDate = (value?: string | null) => {
  if (!value) return 0;
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return 0;
  return Number(match[2]) || 0;
};

export const getYearNumberFromDate = (value?: string | null) => {
  if (!value) return 0;
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return 0;
  return Number(match[1]) || 0;
};

export const buildYearOptions = (years: Array<number | null | undefined>, fallbackYear = new Date().getFullYear()) => {
  const uniqueYears = Array.from(
    new Set(
      years
        .map((item) => Number(item || 0))
        .filter((item) => Number.isInteger(item) && item > 0)
    )
  ).sort((a, b) => b - a);
  return uniqueYears.length ? uniqueYears : [fallbackYear];
};

export const MONTH_OPTIONS = [
  { value: 1, label: 'Januari' },
  { value: 2, label: 'Februari' },
  { value: 3, label: 'Maret' },
  { value: 4, label: 'April' },
  { value: 5, label: 'Mei' },
  { value: 6, label: 'Juni' },
  { value: 7, label: 'Juli' },
  { value: 8, label: 'Agustus' },
  { value: 9, label: 'September' },
  { value: 10, label: 'Oktober' },
  { value: 11, label: 'November' },
  { value: 12, label: 'Desember' }
];
