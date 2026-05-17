import { CSSProperties, KeyboardEvent as ReactKeyboardEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/features/auth/context/AuthContext";
import {
  activityAccessRoles,
  allAccessRoles,
  analyticsAccessRoles,
  assignmentAccessRoles,
  configurationAccessRoles,
  employeeManagementAccessRoles,
  evaluationAccessRoles,
  hasRoleAccess,
  monitoringAccessRoles,
  planningAccessRoles,
  securityAccessRoles,
} from "@/app/config/navigation";
import { calculateActivityDurationSeconds } from "@/features/kinerja/utils/activityDuration";
import { useAutoRefresh } from "@/shared/hooks/useAutoRefresh";
import { AccountRole } from "@/shared/types";
import {
  HomeDashboardActivitySummaryMode,
  HomeDashboardAgeDemographicsResponse,
  HomeDashboardAgeGenderPyramidResponse,
  HomeDashboardAssignment,
  HomeDashboardLogbook,
  HomeDashboardPositionFulfillmentResponse,
  HomeDashboardResponse,
  HomeDashboardTenureDistributionResponse,
  HomeDashboardWorkdayCalendarItem,
  emptyAgeDemographicsDashboard,
  emptyAgeGenderPyramidDashboard,
  emptyHomeDashboard,
  emptyPositionFulfillmentDashboard,
  emptyTenureDistributionDashboard,
  fetchDashboardAgeDemographics,
  fetchDashboardAgeGenderPyramid,
  fetchDashboardPositionFulfillment,
  fetchDashboardTenureDistribution,
  fetchHomeDashboard,
} from "@/features/dashboard/api/homeDashboardApi";
import "@/features/dashboard/styles/home-dashboard.css";
import "@/features/dashboard/styles/home-dashboard-agenda-detail.css";

const TIMEKEEPER_EVENT = "bps-kinerja-timekeeper-updated";
const TIMEKEEPER_STORAGE_KEYS = new Set([
  "bps-kinerja-global-activity-timekeeper-v1",
  "bps-kinerja-global-activity-timekeeper-paused-v1"
]);

const ACTIVE_TIMEKEEPER_STORAGE_KEY = "bps-kinerja-global-activity-timekeeper-v1";

type LocalTimekeeperSession = {
  logbookId?: number | null;
  assignmentId?: number | null;
  assignmentTitle?: string | null;
  employeeId?: number | null;
  status?: string | null;
  startedAt?: string | null;
  pausedAt?: string | null;
  finishedAt?: string | null;
  serverNow?: string | null;
  currentStartedAt?: string | null;
  activeDurationSeconds?: number | null;
  accumulatedSeconds?: number | null;
  totalPausedSeconds?: number | null;
  savedActivity?: string | null;
  activityDate?: string | null;
  startTime?: string | null;
};

const readLocalTimekeeperSession = (): LocalTimekeeperSession | null => {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(ACTIVE_TIMEKEEPER_STORAGE_KEY);
    if (!raw) return null;

    const session = JSON.parse(raw) as LocalTimekeeperSession;
    const normalizedStatus = String(session?.status || "").toLowerCase();
    if (normalizedStatus !== "running" && normalizedStatus !== "paused") return null;

    return session;
  } catch {
    return null;
  }
};

const mapLocalTimekeeperStatus = (status?: string | null) => {
  const normalized = String(status || "").toLowerCase();
  if (normalized === "running") return "berjalan";
  if (normalized === "paused") return "jeda";
  return "belum_mulai";
};

const buildLocalCurrentActivity = (
  session: LocalTimekeeperSession | null,
  employeeId: number,
  nowTimestamp: number
): HomeDashboardResponse["currentActivity"] | null => {
  if (!session) return null;
  if (employeeId && session.employeeId && Number(session.employeeId) !== Number(employeeId)) return null;

  const status = mapLocalTimekeeperStatus(session.status);
  if (status !== "berjalan" && status !== "jeda") return null;

  const fallbackSeconds = Number(session.activeDurationSeconds ?? session.accumulatedSeconds ?? 0);
  const durationSeconds = calculateActivityDurationSeconds(
    {
      status: session.status,
      startedAt: session.startedAt || session.currentStartedAt || null,
      pausedAt: session.pausedAt || null,
      finishedAt: session.finishedAt || null,
      serverNow: session.serverNow || null,
      totalPausedSeconds: session.totalPausedSeconds ?? null,
      activeDurationSeconds: Number.isFinite(fallbackSeconds) ? fallbackSeconds : 0
    },
    nowTimestamp
  );

  return {
    id: Number(session.logbookId || 0) || null,
    activity: String(session.savedActivity || session.assignmentTitle || "Aktivitas berjalan"),
    assignment: String(session.assignmentTitle || ""),
    status,
    durationSeconds,
    pausedSeconds: Number(session.totalPausedSeconds || 0),
    activityDate: normalizeDateOnly(session.activityDate || session.startTime || session.startedAt || session.currentStartedAt),
    startedAt: session.startedAt || session.currentStartedAt || null,
    updatedAt: session.serverNow || session.pausedAt || session.currentStartedAt || session.startedAt || null
  };
};

const chooseSyncedCurrentActivity = (
  serverActivity: HomeDashboardResponse["currentActivity"],
  localActivity: HomeDashboardResponse["currentActivity"] | null
) => {
  if (localActivity && (localActivity.status === "berjalan" || localActivity.status === "jeda")) return localActivity;
  return serverActivity;
};

const getCurrentActivityDate = (currentActivity: HomeDashboardResponse["currentActivity"]) => {
  return normalizeDateOnly(
    currentActivity?.activityDate ||
    currentActivity?.startedAt ||
    currentActivity?.updatedAt
  );
};

const mergeCurrentActivityIntoRecentLogbooks = (
  recentLogbooks: HomeDashboardLogbook[],
  currentActivity: HomeDashboardResponse["currentActivity"],
  scope: HomeDashboardResponse["scope"]
) => {
  if (!currentActivity?.id || (currentActivity.status !== "berjalan" && currentActivity.status !== "jeda")) {
    return recentLogbooks;
  }

  const currentRow: HomeDashboardLogbook = {
    id: currentActivity.id,
    employeeId: scope.employeeId,
    employeeName: scope.employeeName || "Pegawai",
    employeePhotoPath: null,
    employeePhotoUrl: null,
    activity: currentActivity.activity || "Aktivitas berjalan",
    assignment: currentActivity.assignment || "",
    status: currentActivity.status,
    date: getCurrentActivityDate(currentActivity) || todayText(),
    startTime: currentActivity.startedAt || null,
    endTime: null,
    output: null,
    assignmentStartDate: null,
    assignmentDueDate: null,
    isLateWorked: false,
    lateDays: 0,
    lateLabel: null
  };

  return [
    currentRow,
    ...recentLogbooks.filter((item) => item.id !== currentRow.id)
  ];
};


const datePartsToText = (year: number, month: number, day: number) => {
  if (!year || !month || !day) return null;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
};

const todayText = () => {
  const now = new Date();
  return datePartsToText(now.getFullYear(), now.getMonth() + 1, now.getDate()) || "";
};

const normalizeDateOnly = (value?: string | null) => {
  if (!value) return null;
  const text = String(value).trim();
  if (!text) return null;

  // Utamakan tanggal kalender mentah dari backend. Jangan ubah ke UTC,
  // karena deadline adalah DATE, bukan timestamp. Konversi UTC dapat membuat
  // tanggal terlihat maju/mundur 1 hari.
  const isoMatch = text.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;

  const parsed = new Date(text);
  if (Number.isNaN(parsed.getTime())) return null;

  return datePartsToText(parsed.getFullYear(), parsed.getMonth() + 1, parsed.getDate());
};

const parseDateOnlyLocal = (value?: string | null) => {
  const dateOnly = normalizeDateOnly(value);
  if (!dateOnly) return null;
  const [year, month, day] = dateOnly.split("-").map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
};

const formatDate = (value?: string | null) => {
  const date = parseDateOnlyLocal(value);
  if (!date) return value ? String(value) : "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
};

const formatTime = (seconds: number) => {
  const safeSeconds = Math.max(0, Math.floor(Number(seconds) || 0));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  if (hours > 0) return `${hours}j ${minutes.toString().padStart(2, "0")}m`;
  return `${minutes}m`;
};

const roleLabels: Record<string, string> = {
  super_admin: "Super Admin",
  admin_satker: "Admin Satker",
  kepala_satker: "Kepala Satker",
  kasubbag_umum: "Kasubbag Umum",
  ketua_tim: "Ketua Tim",
  pejabat_penilai: "Pejabat Penilai",
  pegawai: "Pegawai",
  reviewer: "Reviewer",
};

const activitySummaryModeOptions: Array<{
  key: HomeDashboardActivitySummaryMode;
  label: string;
}> = [
  { key: "daily", label: "Harian" },
  { key: "weekly", label: "Mingguan"  },
  { key: "monthly", label: "Bulanan" },
  { key: "yearly", label: "Tahunan" },
];

const formatCompactNumber = (value: number) =>
  new Intl.NumberFormat("id-ID").format(Math.max(0, Math.round(Number(value) || 0)));

const formatCompactPercentage = (value: number) =>
  `${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(Math.max(0, Math.round(Number(value) || 0)))}%`;

const formatYearMonthShort = (years: number, months: number) => {
  const safeYears = Math.max(0, Math.round(Number(years) || 0));
  const safeMonths = Math.max(0, Math.round(Number(months) || 0));
  if (safeYears > 0 && safeMonths > 0) return `${formatCompactNumber(safeYears)} th ${formatCompactNumber(safeMonths)} bln`;
  if (safeYears > 0) return `${formatCompactNumber(safeYears)} th`;
  if (safeMonths > 0) return `${formatCompactNumber(safeMonths)} bln`;
  return "0 bln";
};

const formatSignedPercentage = (value: number) => {
  const rounded = Math.round(Number(value) || 0);
  const sign = rounded > 0 ? "+" : "";
  return `${sign}${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(rounded)}%`;
};

const formatSignedDuration = (minutes: number) => {
  const rounded = Math.round(Number(minutes) || 0);
  const sign = rounded > 0 ? "+" : rounded < 0 ? "-" : "";
  return `${sign}${formatTime(Math.abs(rounded) * 60)}`;
};

const getActivityTrendTitle = (changePercentage: number) => {
  if (changePercentage > 0) return "Durasi tercatat meningkat";
  if (changePercentage < 0) return "Durasi tercatat menurun";
  return "Durasi tercatat stabil";
};

const getActivityTrendSymbol = (changePercentage: number) => {
  if (changePercentage > 0) return "↗";
  if (changePercentage < 0) return "↘";
  return "→";
};

const getTargetAchievementTone = (percentage: number, totalMinutes = 0, targetMinutes = 0) => {
  if (totalMinutes <= 0) return "neutral";
  if (targetMinutes <= 0) return "primary";
  if (percentage >= 98) return "success";
  if (percentage >= 75) return "warning";
  return "danger";
};

const getTargetAchievementLabel = (percentage: number, totalMinutes = 0, targetMinutes = 0) => {
  if (totalMinutes <= 0) return "Belum ada aktivitas";
  if (targetMinutes <= 0) return "Di luar hari kerja";
  if (percentage > 102) return "Melebihi target";
  if (percentage >= 98) return "Sesuai target";
  return "Di bawah target";
};

const getTargetRuleLabel = (mode: HomeDashboardActivitySummaryMode) => {
  if (mode === "daily") return "Target harian 7,5 jam pada hari kerja";
  if (mode === "weekly") return "Target mingguan 37,5 jam untuk Senin sampai Jumat";
  return "Target 7,5 jam dikalikan jumlah hari kerja";
};

const getDurationIntensityClass = (totalMinutes: number, targetMinutes: number) => {
  const total = Math.max(0, Number(totalMinutes) || 0);
  const target = Math.max(0, Number(targetMinutes) || 0);
  if (total <= 0) return "intensity-0";

  const ratio = target > 0 ? total / target : 1.15;
  if (ratio > 1) return "intensity-over";
  if (ratio >= 0.75) return "intensity-4";
  if (ratio >= 0.5) return "intensity-3";
  if (ratio >= 0.25) return "intensity-2";
  return "intensity-1";
};

const buildSmoothLinePath = (points: Array<{ x: number; y: number }>) => {
  if (!points.length) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

  return points.slice(1).reduce((path, point, index) => {
    const previous = points[index];
    const controlX = (previous.x + point.x) / 2;
    return `${path} C ${controlX} ${previous.y}, ${controlX} ${point.y}, ${point.x} ${point.y}`;
  }, `M ${points[0].x} ${points[0].y}`);
};

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 11) return "Selamat pagi";
  if (hour < 15) return "Selamat siang";
  if (hour < 18) return "Selamat sore";
  return "Selamat malam";
};


type DashboardMotivationQuote = {
  text: string;
  author: string;
};

const DASHBOARD_MOTIVATION_QUOTES: DashboardMotivationQuote[] = [
  {
    text: "Pekerjaan-pekerjaan kecil yang selesai dilakukan lebih baik daripada rencana-rencana besar yang hanya didiskusikan.",
    author: "Peter Marshall",
  },
  {
    text: "Fokuslah menjadi produktif, bukan sekadar sibuk saja.",
    author: "Tim Ferriss",
  },
  {
    text: "Nasib buruk hanya bisa dikalahkan dengan kerja keras.",
    author: "Harry Golden",
  },
  {
    text: "Tidak ada yang akan berhasil kecuali kau melakukannya.",
    author: "Maya Angelou",
  },
  {
    text: "Tak ada jalan pintas ke tempat yang layak dituju.",
    author: "Beverly Sills",
  },
  {
    text: "Anda tidak akan pernah berkembang jika terus bertahan dalam kondisi yang sekarang.",
    author: "Max DePree",
  },
  {
    text: "Kesuksesan bukanlah sebuah kebetulan; ini adalah hasil dari kerja keras, ketekunan, dan pengorbanan.",
    author: "Pele",
  },
  {
    text: "Kerja keras tidak pernah membunuhmu, tapi malas akan perlahan menghancurkan mimpimu.",
    author: "Unknown",
  },
  {
    text: "Raihlah ilmu. Untuk meraih ilmu, belajarlah untuk tenang dan sabar.",
    author: "Umar bin Khattab",
  },
  {
    text: "Kreativitas adalah kecerdasan yang bersenang-senang.",
    author: "Albert Einstein",
  },
  {
    text: "Hidup itu seperti bersepeda. Kalau ingin menjaga keseimbangan, kamu harus terus bergerak maju.",
    author: "Albert Einstein",
  },
  {
    text: "Usaha dan keberanian tidak cukup tanpa tujuan dan arah perencanaan.",
    author: "John F. Kennedy",
  },
  {
    text: "Anda mungkin bisa menunda, tapi waktu tidak akan menunggu.",
    author: "Benjamin Franklin",
  },
  {
    text: "Kamu tidak perlu menjadi luar biasa untuk memulai, tapi kamu harus memulai untuk menjadi luar biasa.",
    author: "Zig Ziglar",
  },
  {
    text: "Jika itu penting bagi Anda, Anda akan menemukan jalan. Jika tidak, Anda akan menemukan alasan.",
    author: "Ryan Blair",
  },
  {
    text: "Satu-satunya cara untuk melakukan pekerjaan hebat adalah dengan mencintai apa yang Anda lakukan.",
    author: "Steve Jobs",
  },
  {
    text: "Sukses adalah kumpulan usaha kecil yang dilakukan setiap hari..",
    author: "Robert Collier",
  },
  {
    text: "Temukan 'why'-mu, maka 'how'-nya akan mengikuti..",
    author: "Simon Sinek",
  },
];

const MOTIVATION_QUOTE_SESSION_KEY = "sulapa.dashboard.motivationQuoteIndex";
const MOTIVATION_QUOTE_LAST_KEY = "sulapa.dashboard.motivationQuoteLastIndex";

const parseStoredQuoteIndex = (value: string | null) => {
  if (value === null) return null;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 && parsed < DASHBOARD_MOTIVATION_QUOTES.length
    ? parsed
    : null;
};

const getRandomQuoteIndex = (previousIndex: number | null) => {
  if (DASHBOARD_MOTIVATION_QUOTES.length <= 1) return 0;

  const randomIndex = Math.floor(Math.random() * DASHBOARD_MOTIVATION_QUOTES.length);
  if (previousIndex === null || randomIndex !== previousIndex) return randomIndex;

  return (randomIndex + 1 + Math.floor(Math.random() * (DASHBOARD_MOTIVATION_QUOTES.length - 1))) % DASHBOARD_MOTIVATION_QUOTES.length;
};

const getSessionMotivationQuote = () => {
  if (typeof window === "undefined") return DASHBOARD_MOTIVATION_QUOTES[0];

  try {
    const storedIndex = parseStoredQuoteIndex(window.sessionStorage.getItem(MOTIVATION_QUOTE_SESSION_KEY));
    if (storedIndex !== null) return DASHBOARD_MOTIVATION_QUOTES[storedIndex];

    const lastIndex = parseStoredQuoteIndex(window.localStorage.getItem(MOTIVATION_QUOTE_LAST_KEY));
    const nextIndex = getRandomQuoteIndex(lastIndex);

    window.sessionStorage.setItem(MOTIVATION_QUOTE_SESSION_KEY, String(nextIndex));
    window.localStorage.setItem(MOTIVATION_QUOTE_LAST_KEY, String(nextIndex));

    return DASHBOARD_MOTIVATION_QUOTES[nextIndex];
  } catch (_error) {
    return DASHBOARD_MOTIVATION_QUOTES[0];
  }
};

const statusText = (status: string) => {
  if (status === "berjalan") return "Berjalan";
  if (status === "jeda") return "Jeda";
  if (status === "selesai") return "Selesai";
  if (status === "terlambat") return "Terlambat";
  if (status === "lewat_batas_waktu") return "Lewat Batas Waktu";
  if (status === "proses") return "Proses";
  if (status === "draft") return "Draft";
  return "Belum mulai";
};

const statusTone = (status: string) => {
  if (status === "berjalan" || status === "proses") return "primary";
  if (status === "jeda" || status === "draft") return "warning";
  if (status === "selesai") return "success";
  if (status === "terlambat" || status === "lewat_batas_waktu") return "danger";
  return "muted";
};

const priorityTone = (type: string) => {
  if (type === "danger") return "danger";
  if (type === "primary") return "primary";
  if (type === "success") return "success";
  return "warning";
};

const weekDayLabel = (value: string) => {
  const date = parseDateOnlyLocal(value);
  if (!date) return value.slice(5);
  return new Intl.DateTimeFormat("id-ID", { weekday: "short" }).format(date);
};

const formatClockTime = (value?: string | null) => {
  if (!value) return null;
  const normalized = String(value).trim();
  if (!normalized) return null;

  const timeOnlyMatch = normalized.match(/^(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/);
  if (timeOnlyMatch) {
    const hour = Number(timeOnlyMatch[1]);
    const minute = Number(timeOnlyMatch[2]);
    if (hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59) {
      return `${String(hour).padStart(2, "0")}.${String(minute).padStart(2, "0")}`;
    }
  }

  const isoLike = normalized.includes("T") ? normalized : normalized.replace(" ", "T");
  const date = new Date(isoLike);
  if (Number.isNaN(date.getTime())) return null;

  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

const formatDateTime = (value?: string | null) => {
  if (!value) return "-";
  const normalized = String(value).trim();
  const clockTime = formatClockTime(value);

  if (/^(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/.test(normalized)) {
    return clockTime || "-";
  }

  const isoLike = normalized.includes("T") ? normalized : normalized.replace(" ", "T");
  const date = new Date(isoLike);
  if (Number.isNaN(date.getTime())) {
    const dateOnly = parseDateOnlyLocal(value);
    if (!dateOnly) return clockTime || String(value);
    return formatDate(value);
  }
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

const formatAgendaTime = (timeValue?: string | null, dateValue?: string | null) => {
  const clockTime = formatClockTime(timeValue);
  if (clockTime) return clockTime;

  const normalizedDate = normalizeDateOnly(dateValue);
  if (normalizedDate) return formatDate(normalizedDate);

  return timeValue ? formatDateTime(timeValue) : "Agenda";
};

const parseActivityClockMinutes = (value?: string | null) => {
  if (!value) return 0;
  const normalized = String(value).trim();
  const timeOnlyMatch = normalized.match(/^(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/);

  if (timeOnlyMatch) {
    const hour = Number(timeOnlyMatch[1]);
    const minute = Number(timeOnlyMatch[2]);
    if (hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59) return hour * 60 + minute;
  }

  const isoLike = normalized.includes("T") ? normalized : normalized.replace(" ", "T");
  const parsed = new Date(isoLike);
  if (Number.isNaN(parsed.getTime())) return 0;

  return parsed.getHours() * 60 + parsed.getMinutes();
};

const getActivitySortValue = (item: HomeDashboardLogbook) => {
  const date = normalizeDateOnly(item.date) || "";
  const [year, month, day] = date.split("-").map(Number);
  const dateValue = year && month && day ? Date.UTC(year, month - 1, day) : 0;
  const timeValue = parseActivityClockMinutes(item.endTime || item.startTime) * 60_000;
  return dateValue + timeValue + Math.max(0, Number(item.id || 0));
};

const sortLatestAssignmentActivities = (items: HomeDashboardLogbook[]) => {
  return items
    .map((item) => ({
      ...item,
      date: normalizeDateOnly(item.date) || item.date,
    }))
    .filter((item) => Boolean(normalizeDateOnly(item.date)))
    .sort((left, right) => getActivitySortValue(right) - getActivitySortValue(left));
};

const formatAssignmentRange = (startDate?: string | null, dueDate?: string | null) => {
  if (startDate && dueDate) return `${formatDate(startDate)} - ${formatDate(dueDate)}`;
  if (startDate) return `Mulai ${formatDate(startDate)}`;
  if (dueDate) return `Sampai ${formatDate(dueDate)}`;
  return "Rentang penugasan belum ditentukan";
};

const getLateWorkedLabel = (item: HomeDashboardLogbook) => {
  if (!item.isLateWorked) return null;
  const days = Math.max(0, Number(item.lateDays || 0));
  if (days > 0) return `Terlambat dikerjakan ${days} hari`;
  return "Terlambat dikerjakan";
};

const getLateWorkedHelper = (item: HomeDashboardLogbook) => {
  if (!item.isLateWorked) return null;
  const dueDate = normalizeDateOnly(item.assignmentDueDate);
  const days = Math.max(0, Number(item.lateDays || 0));

  if (dueDate && days > 0) {
    return `Aktivitas dilakukan ${days} hari setelah batas akhir penugasan.`;
  }

  if (dueDate) return "Aktivitas tercatat setelah batas akhir penugasan.";
  return "Aktivitas tercatat di luar rentang waktu penugasan.";
};

const getDaysUntil = (value?: string | null, referenceDate?: string | null) => {
  const deadline = parseDateOnlyLocal(value);
  const reference = parseDateOnlyLocal(referenceDate) || parseDateOnlyLocal(todayText());
  if (!deadline || !reference) return null;

  const deadlineUtc = Date.UTC(deadline.getFullYear(), deadline.getMonth(), deadline.getDate());
  const referenceUtc = Date.UTC(reference.getFullYear(), reference.getMonth(), reference.getDate());
  return Math.round((deadlineUtc - referenceUtc) / 86400000);
};

type DeadlineMeta = {
  label: string;
  tone: "danger" | "warning" | "success" | "neutral";
  status: string;
};

type AssignmentWithDeadlineMeta = HomeDashboardAssignment & {
  deadlineDays?: number | null;
};

const getAssignmentProgress = (assignment: HomeDashboardAssignment) =>
  Math.max(0, Math.min(100, Number(assignment.progress) || 0));

const normalizeAssignmentStatusKey = (status?: string | null) =>
  String(status || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");

const getAssignmentCompletedAt = (assignment: HomeDashboardAssignment) => {
  const typedAssignment = assignment as HomeDashboardAssignment & {
    completedAt?: string | null;
    completed_at?: string | null;
    finishedAt?: string | null;
    finished_at?: string | null;
    lastActivityAt?: string | null;
    last_activity_at?: string | null;
  };

  return (
    typedAssignment.completedAt ||
    typedAssignment.completed_at ||
    typedAssignment.finishedAt ||
    typedAssignment.finished_at ||
    typedAssignment.lastActivityAt ||
    typedAssignment.last_activity_at ||
    null
  );
};

const isAssignmentCompleted = (assignment: HomeDashboardAssignment) => {
  const status = normalizeAssignmentStatusKey(assignment.status);
  const hasCompletionDate = Boolean(normalizeDateOnly(getAssignmentCompletedAt(assignment)));
  const hasFullProgress = getAssignmentProgress(assignment) >= 100;

  return (
    (["selesai", "completed", "done", "tuntas"].includes(status) || hasCompletionDate || hasFullProgress) &&
    !assignment.hasOpenActivity
  );
};

const getDeadlineMeta = (assignment: HomeDashboardAssignment, referenceDate?: string | null): DeadlineMeta => {
  const typedAssignment = assignment as AssignmentWithDeadlineMeta & {
    completedAt?: string | null;
    deadlineLabel?: string | null;
    deadlineTone?: "danger" | "warning" | "success" | "neutral" | string | null;
    deadlineStatus?: string | null;
  };

  const completedAt = getAssignmentCompletedAt(assignment);

  if (isAssignmentCompleted(assignment)) {
    const completedLateDays = getDaysUntil(completedAt, assignment.dueDate);
    if (completedLateDays !== null && completedLateDays > 0) {
      return {
        label: `Terlambat ${completedLateDays} hari`,
        tone: "danger",
        status: "overdue",
      };
    }
    return { label: "Kegiatan selesai", tone: "success", status: "done" };
  }

  if (typedAssignment.deadlineLabel && typedAssignment.deadlineTone && typedAssignment.deadlineStatus) {
    return {
      label: String(typedAssignment.deadlineLabel),
      tone: typedAssignment.deadlineTone as DeadlineMeta["tone"],
      status: String(typedAssignment.deadlineStatus),
    };
  }

  const days = Number.isFinite(Number(typedAssignment.deadlineDays))
    ? Number(typedAssignment.deadlineDays)
    : getDaysUntil(assignment.dueDate, referenceDate);

  if (days === null || Number.isNaN(days)) {
    return { label: "Tanpa deadline", tone: "neutral", status: "no_deadline" };
  }

  if (days < 0) {
    return {
      label: `Terlambat ${Math.abs(days)} hari`,
      tone: "danger",
      status: "overdue",
    };
  }

  if (days === 0) {
    return { label: "Deadline hari ini", tone: "warning", status: "today" };
  }

  if (days >= 1 && days <= 7) {
    return { label: `${days} hari lagi`, tone: "warning", status: "soon" };
  }

  return { label: "Aman", tone: "success", status: "safe" };
};

const getPerformanceMood = (summary: HomeDashboardResponse["summary"]) => {
  if (summary.overdueAssignments > 0) {
    return {
      tone: "danger",
      title: "Ada risiko deadline",
      description: `${summary.overdueAssignments} penugasan terlambat perlu diprioritaskan sebelum pekerjaan baru ditambahkan.`,
    };
  }
  if (summary.dueSoonAssignments > 0 || summary.paused > 0) {
    return {
      tone: "warning",
      title: "Perlu perhatian ringan",
      description: `${summary.dueSoonAssignments} penugasan mendekati deadline dan ${summary.paused} aktivitas sedang dijeda.`,
    };
  }
  if (summary.logbookToday > 0 || summary.finishedToday > 0) {
    return {
      tone: "success",
      title: "Kondisi operasional stabil",
      description: `${summary.logbookToday} aktivitas tercatat hari ini, ${summary.finishedToday} di antaranya selesai.`,
    };
  }
  return {
    tone: "primary",
    title: "Mulai aktivitas hari ini",
    description:
      "Belum ada sinyal risiko, tetapi logbook hari ini masih perlu dipastikan terisi.",
  };
};

type AssignmentDisplayStatus =
  | "berjalan"
  | "jeda"
  | "selesai"
  | "terlambat"
  | "lewat_batas_waktu"
  | "draft"
  | "belum_mulai";

const getAssignmentDisplayStatus = (
  assignment: HomeDashboardAssignment,
  referenceDate?: string | null,
  currentActivity?: HomeDashboardResponse["currentActivity"] | null
): AssignmentDisplayStatus => {
  const deadline = getDeadlineMeta(assignment, referenceDate);
  const currentActivityStatus = getCurrentActivityAssignmentStatus(assignment, currentActivity);
  const normalizedStatus = normalizeAssignmentStatusKey(assignment.status);
  const isOverLimit = deadline.status === "overdue" || assignment.isOverdue;

  if (isAssignmentCompleted(assignment)) {
    return deadline.status === "overdue" ? "terlambat" : "selesai";
  }

  if (currentActivityStatus) {
    return isOverLimit ? "lewat_batas_waktu" : currentActivityStatus;
  }

  if (normalizedStatus === "selesai") return "selesai";
  if (normalizedStatus === "terlambat") return "terlambat";
  if (isOverLimit) return "lewat_batas_waktu";
  if (normalizedStatus === "jeda") return "jeda";
  if (normalizedStatus === "draft") return "draft";
  if (normalizedStatus === "belum_mulai") return "belum_mulai";
  return "berjalan";
};

type GoldenCalendarEventTone = "primary" | "success" | "warning" | "danger" | "muted";

type GoldenCalendarStatusDot = {
  tone: GoldenCalendarEventTone;
  label: string;
};

type GoldenCalendarDateTone = "normal" | "sunday" | "national-holiday" | "collective-leave";

type GoldenCalendarDateMeta = {
  tone: GoldenCalendarDateTone;
  label: string;
  holidayNames: string[];
};

type GoldenCalendarEventType = "activity" | "deadline" | "period";

type GoldenCalendarEvent = {
  id: string;
  date: string;
  title: string;
  description: string;
  employeePhotoUrl?: string | null;
  employeeInitials?: string;
  type: GoldenCalendarEventType;
  tone: GoldenCalendarEventTone;
  timeLabel?: string;
  statusLabel?: string;
  statusTone?: GoldenCalendarEventTone;
  subtitle?: string;
  detailItems?: Array<{
    label: string;
    value: string;
    helper?: string;
  }>;
  progress?: number;
  path?: string;
};

const getCalendarEventTypeLabel = (_type: GoldenCalendarEventType) => "Aktivitas";

type GoldenCalendarDay = {
  key: string;
  label: string;
  date: string | null;
  isCurrentMonth: boolean;
  isToday: boolean;
  isSelected: boolean;
  hasEvent: boolean;
  hasActivity: boolean;
  hasLateActivity: boolean;
  hasDeadline: boolean;
  hasPeriodMarker: boolean;
  eventCount: number;
  statusDots: GoldenCalendarStatusDot[];
  statusSummary: string;
  dateTone: GoldenCalendarDateTone;
  dateToneLabel: string;
  holidayNames: string[];
};

const getCalendarMonthStart = (value?: string | null) => {
  const date = parseDateOnlyLocal(value) || new Date();
  return datePartsToText(date.getFullYear(), date.getMonth() + 1, 1) || todayText();
};

const addMonthsToDateText = (value: string, amount: number) => {
  const date = parseDateOnlyLocal(value) || new Date();
  const next = new Date(date.getFullYear(), date.getMonth() + amount, 1);
  return datePartsToText(next.getFullYear(), next.getMonth() + 1, 1) || todayText();
};

const mapCalendarTone = (tone?: string | null): GoldenCalendarEventTone => {
  if (tone === "danger" || tone === "warning" || tone === "success" || tone === "primary") return tone;
  return "muted";
};

const calendarStatusDotOrder: Record<GoldenCalendarEventTone, number> = {
  danger: 0,
  warning: 1,
  primary: 2,
  success: 3,
  muted: 4,
};

const calendarStatusDotLabels: Record<GoldenCalendarEventTone, string> = {
  danger: "Terlambat dikerjakan",
  warning: "Jeda",
  primary: "Berjalan",
  success: "Selesai",
  muted: "Status lain",
};

const getCalendarStatusDots = (events: GoldenCalendarEvent[]): GoldenCalendarStatusDot[] => {
  const toneMap = new Map<GoldenCalendarEventTone, string>();

  events
    .filter((event) => event.type === "activity")
    .forEach((event) => {
      const tone = mapCalendarTone(event.statusTone || event.tone);
      toneMap.set(tone, calendarStatusDotLabels[tone] || "Status lain");
    });

  return Array.from(toneMap.entries())
    .map(([tone, label]) => ({ tone, label }))
    .sort((a, b) => calendarStatusDotOrder[a.tone] - calendarStatusDotOrder[b.tone]);
};

const normalizeHolidayType = (value?: string | null) => String(value || "")
  .trim()
  .toLowerCase()
  .replace(/[\s-]+/g, "_");

const getCalendarWorkdayMap = (workdayCalendar: HomeDashboardWorkdayCalendarItem[] = []) => {
  const map = new Map<string, HomeDashboardWorkdayCalendarItem>();

  workdayCalendar.forEach((item) => {
    const date = normalizeDateOnly(item.date);
    if (!date) return;
    map.set(date, item);
  });

  return map;
};

const getCalendarDateMeta = (
  dateText: string | null | undefined,
  date: Date,
  workdayMap: Map<string, HomeDashboardWorkdayCalendarItem>
): GoldenCalendarDateMeta => {
  const calendarItem = dateText ? workdayMap.get(dateText) : null;
  const holidayTypes = (calendarItem?.holidayTypes || []).map(normalizeHolidayType);
  const holidayNames = (calendarItem?.holidayNames || []).filter(Boolean);
  const hasCollectiveLeave = holidayTypes.some((type) => type === "cuti_bersama" || type.includes("cuti"));
  const hasRedHoliday = Boolean(calendarItem?.isHoliday && !hasCollectiveLeave)
    || holidayTypes.some((type) => type === "nasional" || type === "internal" || type === "unit" || type.includes("nasional"));
  const isSunday = date.getDay() === 0;

  if (hasRedHoliday) {
    return {
      tone: "national-holiday",
      label: holidayNames.length ? `Libur nasional: ${holidayNames.join(", ")}` : "Libur nasional",
      holidayNames,
    };
  }

  if (hasCollectiveLeave) {
    return {
      tone: "collective-leave",
      label: holidayNames.length ? `Cuti bersama: ${holidayNames.join(", ")}` : "Cuti bersama",
      holidayNames,
    };
  }

  if (isSunday) {
    return {
      tone: "sunday",
      label: "Hari Minggu",
      holidayNames: [],
    };
  }

  return {
    tone: "normal",
    label: "Hari kerja",
    holidayNames: [],
  };
};

const buildCalendarDays = (
  baseDateValue?: string | null,
  events: GoldenCalendarEvent[] = [],
  selectedDateValue?: string | null,
  workdayCalendar: HomeDashboardWorkdayCalendarItem[] = []
): GoldenCalendarDay[] => {
  const baseDate = parseDateOnlyLocal(baseDateValue) || new Date();
  const year = baseDate.getFullYear();
  const month = baseDate.getMonth();
  const firstDate = new Date(year, month, 1);
  const startOffset = (firstDate.getDay() + 6) % 7;
  const gridStart = new Date(year, month, 1 - startOffset);
  const today = todayText();
  const selectedDate = normalizeDateOnly(selectedDateValue);
  const eventMap = new Map<string, GoldenCalendarEvent[]>();
  const workdayMap = getCalendarWorkdayMap(workdayCalendar);

  events.forEach((event) => {
    const date = normalizeDateOnly(event.date);
    if (!date) return;
    const items = eventMap.get(date) || [];
    items.push(event);
    eventMap.set(date, items);
  });

  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + index);
    const dateText = datePartsToText(date.getFullYear(), date.getMonth() + 1, date.getDate());
    const dayEvents = dateText ? eventMap.get(dateText) || [] : [];
    const statusDots = getCalendarStatusDots(dayEvents);
    const statusSummary = statusDots.map((dot) => dot.label).join(", ");
    const dateMeta = getCalendarDateMeta(dateText, date, workdayMap);

    return {
      key: dateText || String(index),
      label: String(date.getDate()),
      date: dateText,
      isCurrentMonth: date.getMonth() === month,
      isToday: dateText === today,
      isSelected: Boolean(dateText && selectedDate && dateText === selectedDate),
      hasEvent: dayEvents.length > 0,
      hasActivity: dayEvents.some((event) => event.type === "activity"),
      hasLateActivity: dayEvents.some((event) => event.type === "activity" && event.tone === "danger"),
      hasDeadline: dayEvents.some((event) => event.type === "deadline"),
      hasPeriodMarker: dayEvents.some((event) => event.type === "period"),
      eventCount: dayEvents.length,
      statusDots,
      statusSummary,
      dateTone: dateMeta.tone,
      dateToneLabel: dateMeta.label,
      holidayNames: dateMeta.holidayNames,
    };
  });
};

const formatMonthYear = (value?: string | null) => {
  const date = parseDateOnlyLocal(value) || new Date();
  return new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
  }).format(date);
};

const getInitials = (value?: string | null) => {
  const parts = String(value || "Pegawai")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);

  if (!parts.length) return "P";
  return parts.map((part) => part.charAt(0).toUpperCase()).join("");
};


const resolveProfilePhotoUrl = (value?: string | null) => {
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;

  const apiBaseUrl = String(import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api");
  const apiOrigin = apiBaseUrl.replace(/\/api\/?$/, "");
  return `${apiOrigin}${value.startsWith("/") ? value : `/${value}`}`;
};

const getSeriesPointPath = (values: number[], height = 38) => {
  const safeValues = values.length ? values : [0, 1, 0, 1];
  const max = Math.max(1, ...safeValues);
  const step = 100 / Math.max(1, safeValues.length - 1);
  return safeValues
    .map((value, index) => {
      const x = index * step;
      const y = height - (Math.max(0, value) / max) * (height - 8) - 4;
      return `${x.toFixed(2)},${Math.max(4, Math.min(height - 4, y)).toFixed(2)}`;
    })
    .join(" ");
};

type DashboardRouteAccessItem = {
  path: string;
  allowedRoles: AccountRole[];
};

type DashboardQuickAccessItem = {
  title: string;
  description: string;
  path: string;
  icon: string;
  tone: string;
};

type DashboardLinkCandidate = {
  label?: string;
  title?: string;
  description?: string;
  path: string;
  fallbackPath?: string;
  icon?: string;
  tone?: string;
  primary?: boolean;
};

const dashboardRouteAccess: DashboardRouteAccessItem[] = [
  { path: "/dashboard", allowedRoles: allAccessRoles },
  { path: "/kinerja", allowedRoles: allAccessRoles },
  { path: "/kinerja/dashboard", allowedRoles: allAccessRoles },
  { path: "/kinerja/operasional", allowedRoles: allAccessRoles },
  { path: "/kinerja/activity-report", allowedRoles: allAccessRoles },
  { path: "/kinerja/evidence", allowedRoles: allAccessRoles },
  { path: "/kinerja/logbook", allowedRoles: activityAccessRoles },
  { path: "/kinerja/assignment", allowedRoles: assignmentAccessRoles },
  { path: "/kinerja/monitoring", allowedRoles: monitoringAccessRoles },
  { path: "/kinerja/monitoring-logbook", allowedRoles: monitoringAccessRoles },
  { path: "/kinerja/monitoring-assignment", allowedRoles: monitoringAccessRoles },
  { path: "/kinerja/evaluation", allowedRoles: evaluationAccessRoles },
  { path: "/kinerja/analytics/executive", allowedRoles: analyticsAccessRoles },
  { path: "/kinerja/planning/iku-satker", allowedRoles: planningAccessRoles },
  { path: "/kinerja/planning/iki", allowedRoles: planningAccessRoles },
  { path: "/kinerja/planning/initial-dialogs", allowedRoles: planningAccessRoles },
  { path: "/kinerja/planning/periodic-targets", allowedRoles: planningAccessRoles },
  { path: "/kinerja/policies", allowedRoles: ["super_admin", "admin_satker", "kepala_satker", "reviewer"] },
  { path: "/kinerja/policy-formulas", allowedRoles: ["super_admin", "admin_satker", "kepala_satker", "reviewer"] },
  { path: "/kinerja/predicates", allowedRoles: ["super_admin", "admin_satker", "kepala_satker", "reviewer"] },
  { path: "/kinerja/automation", allowedRoles: ["super_admin", "admin_satker"] },
  { path: "/kinerja/automation/evaluator-mappings", allowedRoles: ["super_admin", "admin_satker"] },
  { path: "/kinerja/teams", allowedRoles: configurationAccessRoles },
  { path: "/kinerja/security/audit-trail", allowedRoles: securityAccessRoles },
  { path: "/kinerja/security/access-matrix", allowedRoles: securityAccessRoles },
  { path: "/kinerja/security/settings", allowedRoles: securityAccessRoles },
  { path: "/kinerja/security/backups", allowedRoles: securityAccessRoles },
  { path: "/kinerja/security/session-logs", allowedRoles: securityAccessRoles },
  { path: "/employee-management", allowedRoles: employeeManagementAccessRoles },
  { path: "/employee-management/condition-dashboard", allowedRoles: employeeManagementAccessRoles },
  { path: "/employee-management/rankings", allowedRoles: employeeManagementAccessRoles },
  { path: "/employee-management/evaluations", allowedRoles: employeeManagementAccessRoles },
  { path: "/employee-management/attendance-assessment", allowedRoles: employeeManagementAccessRoles },
  { path: "/employee-management/competency-development", allowedRoles: employeeManagementAccessRoles },
  { path: "/configuration/employees", allowedRoles: configurationAccessRoles },
  { path: "/configuration/database-import", allowedRoles: configurationAccessRoles },
  { path: "/configuration/accounts", allowedRoles: configurationAccessRoles },
  { path: "/configuration/positions", allowedRoles: configurationAccessRoles },
  { path: "/configuration/indicators", allowedRoles: configurationAccessRoles },
  { path: "/configuration/activities", allowedRoles: configurationAccessRoles },
  { path: "/configuration/kinerja-periods", allowedRoles: configurationAccessRoles },
  { path: "/configuration/kinerja-units", allowedRoles: configurationAccessRoles },
  { path: "/configuration/activity-categories", allowedRoles: configurationAccessRoles },
];

const normalizeDashboardRole = (role?: string | null): AccountRole => {
  const normalized = String(role || "pegawai").trim().toLowerCase() as AccountRole;
  return allAccessRoles.includes(normalized) ? normalized : "pegawai";
};

const getDashboardPathOnly = (path: string) => path.split("?")[0].split("#")[0] || path;

const getDashboardRouteRoles = (path: string): AccountRole[] => {
  const pathOnly = getDashboardPathOnly(path);
  return dashboardRouteAccess.find((item) => item.path === pathOnly)?.allowedRoles || allAccessRoles;
};

const canOpenDashboardPath = (role: AccountRole, path: string) =>
  hasRoleAccess(role, getDashboardRouteRoles(path));

const getFirstAccessibleDashboardPath = (role: AccountRole, paths: string[], fallback = "/kinerja/operasional") =>
  paths.find((path) => canOpenDashboardPath(role, path)) || fallback;

const mapDashboardLinkForRole = <T extends DashboardLinkCandidate>(
  role: AccountRole,
  item: T,
  fallbackPaths: string[] = ["/kinerja/operasional", "/kinerja/activity-report", "/dashboard"]
): T => {
  if (canOpenDashboardPath(role, item.path)) return item;

  return {
    ...item,
    path: getFirstAccessibleDashboardPath(
      role,
      [item.fallbackPath, ...fallbackPaths].filter(Boolean) as string[],
      "/dashboard"
    ),
  };
};

const filterDashboardLinksForRole = <T extends DashboardLinkCandidate>(role: AccountRole, items: T[]) => {
  const seen = new Set<string>();
  return items
    .map((item) => mapDashboardLinkForRole(role, item))
    .filter((item) => {
      const key = `${item.label || item.title || item.path}-${item.path}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
};

const getQuickAccessForRole = (role: AccountRole): DashboardQuickAccessItem[] => {
  const hasAssignmentAccess = canOpenDashboardPath(role, "/kinerja/assignment");
  const hasPlanningAccess = canOpenDashboardPath(role, "/kinerja/planning/initial-dialogs");

  const baseItems: DashboardQuickAccessItem[] = [
    {
      title: hasAssignmentAccess ? "Manajemen Kinerja" : "Ruang Kerja Kinerja",
      description: hasAssignmentAccess
        ? "Kelola penugasan, target, dan pembagian pekerjaan kinerja."
        : "Buka Ruang Kerja Terpadu untuk menjalankan penugasan pribadi.",
      path: hasAssignmentAccess ? "/kinerja/assignment" : "/kinerja/operasional",
      icon: "▥",
      tone: "blue",
    },
    {
      title: "Ruang Kerja",
      description: "Masuk ke Ruang Kerja Terpadu untuk menjalankan tugas harian.",
      path: "/kinerja/operasional",
      icon: "●●",
      tone: "green",
    },
    {
      title: "Monitoring & Evaluasi",
      description: "Buka Monitoring Terpadu untuk memantau capaian kinerja.",
      path: "/kinerja/monitoring",
      icon: "◔",
      tone: "purple",
    },
    {
      title: "Laporan",
      description: "Buka Laporan Aktivitas untuk melihat rekap pekerjaan.",
      path: "/kinerja/activity-report",
      icon: "▤",
      tone: "orange",
    },
  ];

  const roleItems: DashboardQuickAccessItem[] = [];

  if (hasPlanningAccess) {
    roleItems.push({
      title: "Perencanaan",
      description: "Buka dialog, target, dan rencana kerja periode aktif.",
      path: "/kinerja/planning/initial-dialogs",
      icon: "◇",
      tone: "indigo",
    });
  }

  if (role === "super_admin" || role === "admin_satker") {
    roleItems.push({
      title: "Konfigurasi",
      description: "Kelola pegawai, akun, master kegiatan, dan referensi kinerja.",
      path: "/configuration/employees",
      icon: "⚙",
      tone: "slate",
    });
  }

  if (role === "super_admin") {
    roleItems.push({
      title: "Keamanan",
      description: "Pantau matriks akses, audit trail, dan log sesi sistem.",
      path: "/kinerja/security/access-matrix",
      icon: "⌾",
      tone: "rose",
    });
  }

  return filterDashboardLinksForRole(role, [...baseItems, ...roleItems])
    .filter((item) => canOpenDashboardPath(role, item.path))
    .slice(0, 6);
};

const HomeDashboardSkeleton = () => (
  <>
    <section
      className="home-hero-card home-skeleton-hero"
      aria-label="Memuat beranda"
    >
      <div className="home-skeleton-stack">
        <span className="home-skeleton-line short" />
        <span className="home-skeleton-line title" />
        <span className="home-skeleton-line long" />
        <span className="home-skeleton-line medium" />
      </div>
      <div className="home-skeleton-actions">
        <span />
        <span />
        <span />
      </div>
    </section>
    <section className="home-stat-grid">
      {[1, 2, 3, 4].map((item) => (
        <article className="home-stat-card home-skeleton-card" key={item}>
          <span className="home-skeleton-line short" />
          <span className="home-skeleton-number" />
          <span className="home-skeleton-line medium" />
        </article>
      ))}
    </section>
    <section className="home-main-grid">
      <article className="home-panel home-skeleton-panel" />
      <article className="home-panel home-skeleton-panel" />
    </section>
  </>
);

type EmptyStateProps = {
  title: string;
  description: string;
  actionLabel?: string;
  actionPath?: string;
  tone?: "default" | "success" | "warning";
};

const normalizeComparableTitle = (value?: string | null) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");

const getCurrentActivityAssignmentStatus = (
  assignment: HomeDashboardAssignment,
  currentActivity?: HomeDashboardResponse["currentActivity"] | null
) => {
  const currentStatus = normalizeAssignmentStatusKey(currentActivity?.status);
  if (currentStatus !== "berjalan" && currentStatus !== "jeda") return null;

  const assignmentTitle = normalizeComparableTitle(assignment.title);
  const currentAssignmentTitle = normalizeComparableTitle(currentActivity?.assignment);
  const currentActivityTitle = normalizeComparableTitle(currentActivity?.activity);
  if (assignmentTitle && (assignmentTitle === currentAssignmentTitle || assignmentTitle === currentActivityTitle)) {
    return currentStatus;
  }

  return null;
};

const EmptyState = ({
  title,
  description,
  actionLabel,
  actionPath,
  tone = "default",
}: EmptyStateProps) => (
  <div className={`home-empty-state home-empty-modern ${tone}`}>
    <div className="home-empty-icon" aria-hidden="true">
      ✓
    </div>
    <div>
      <strong>{title}</strong>
      <p>{description}</p>
      {actionLabel && actionPath ? (
        <Link to={actionPath}>{actionLabel}</Link>
      ) : null}
    </div>
  </div>
);

const AssignmentRow = ({
  assignment,
  referenceDate,
  currentActivity,
}: {
  assignment: HomeDashboardAssignment;
  referenceDate?: string | null;
  currentActivity?: HomeDashboardResponse["currentActivity"] | null;
}) => {
  const deadline = getDeadlineMeta(assignment, referenceDate);
  const progress = getAssignmentProgress(assignment);
  const displayStatus = getAssignmentDisplayStatus(assignment, referenceDate, currentActivity);

  return (
    <div className={`home-assignment-row home-assignment-card compact ${deadline.tone}`}>
      <div className="home-assignment-compact-top no-top-badge">
        <div className="home-assignment-main">
          <strong className="home-assignment-title">
            {assignment.title || "Penugasan tanpa judul"}
          </strong>
          <span className="home-assignment-subtitle">
            {assignment.employeeName || "Pegawai belum ditentukan"}
          </span>
        </div>
      </div>

      <div className="home-assignment-compact-meta single-badge">
        <span>{assignment.dueDate ? formatDate(assignment.dueDate) : "Tanpa deadline"}</span>
        <strong>{progress}%</strong>
        <span className={`home-status-badge assignment-right-badge ${statusTone(displayStatus)}`}>
          {statusText(displayStatus)}
        </span>
      </div>

      <div className="home-progress-line compact" aria-label={`Progress ${progress}%`}>
        <span style={{ width: `${progress}%` }} />
      </div>
    </div>
  );
};

type RoleAction = {
  label: string;
  path: string;
  primary?: boolean;
};

type RoleStatCard = {
  label: string;
  value: number | string;
  caption: string;
  tone: string;
};

type RoleInsight = {
  title: string;
  description: string;
  path: string;
  tone: string;
};

const getRoleGroup = (role: AccountRole) => {
  if (["super_admin", "admin_satker"].includes(role)) return "admin";
  if (["kepala_satker", "pejabat_penilai", "reviewer"].includes(role))
    return "executive";
  if (["ketua_tim", "kasubbag_umum"].includes(role)) return "team_leader";
  return "employee";
};

const buildRoleExperience = (role: AccountRole, data: HomeDashboardResponse) => {
  const group = getRoleGroup(role);
  const summary = data.summary;
  const targetCompletion = Math.max(
    0,
    Math.min(100, summary.targetCompletionPercentage),
  );

  if (group === "admin") {
    return {
      theme: "admin",
      eyebrow: "Command Center Admin Sistem",
      description:
        "Senang melihat Anda kembali Hari Ini. Pantau kondisi pegawai, kebutuhan jabatan, aktivitas kerja, dan progres harian dalam satu ruang kerja terpadu.",
      focusTitle: "Kontrol sistem & hak akses",
      focusDescription:
        "Prioritas admin adalah menjaga role, matriks akses, audit trail, dan konsistensi referensi data tetap rapi.",
      actions: (role === "super_admin"
        ? [
            {
              label: "Matriks Akses",
              path: "/kinerja/security/access-matrix",
              primary: true,
            },
            { label: "Session Log", path: "/kinerja/security/session-logs" },
            { label: "Kelola Akun", path: "/configuration/accounts" },
          ]
        : [
            { label: "Kelola Akun", path: "/configuration/accounts", primary: true },
            { label: "Data Pegawai", path: "/configuration/employees" },
            { label: "Master Kegiatan", path: "/configuration/activities" },
          ]) as RoleAction[],
      statCards: [
        {
          label: "Pegawai Terbaca",
          value: summary.totalEmployees,
          caption: "dalam cakupan sistem",
          tone: "primary",
        },
        {
          label: "Risiko Deadline",
          value: summary.overdueAssignments,
          caption: "perlu dipantau",
          tone: summary.overdueAssignments > 0 ? "danger" : "success",
        },
        {
          label: "Tim Aktif",
          value: summary.activeTeams,
          caption: "unit kerja berjalan",
          tone: "success",
        },
        {
          label: "Feedback Baru",
          value: summary.feedbackUnread,
          caption: "belum dibaca",
          tone: summary.feedbackUnread > 0 ? "warning" : "success",
        },
      ] as RoleStatCard[],
      insights: [
        {
          title: "Audit hak akses",
          description:
            "Cek apakah role dan matriks akses sudah sesuai struktur pegawai terbaru.",
          path: "/kinerja/security/access-matrix",
          tone: "primary",
        },
        {
          title: "Pantau log sistem",
          description:
            "Gunakan session log untuk melihat aktivitas login dan akses modul penting.",
          path: "/kinerja/security/session-logs",
          tone: "warning",
        },
        {
          title: "Validasi referensi",
          description:
            "Pastikan master pegawai, jabatan, periode, satuan, dan kategori aktivitas tidak ganda.",
          path: "/configuration/employees",
          tone: "success",
        },
      ] as RoleInsight[],
    };
  }

  if (group === "executive") {
    return {
      theme: "executive",
      eyebrow: "Command Center Pimpinan",
      description:
        "Senang melihat Anda kembali Hari Ini. Pantau kondisi pegawai, kebutuhan jabatan, aktivitas kerja, dan progres harian dalam satu ruang kerja terpadu.",
      focusTitle: "Kendali kinerja organisasi",
      focusDescription:
        "Gunakan ringkasan ini untuk menentukan pegawai/tim yang butuh arahan, pembinaan, atau eskalasi.",
      actions: [
        {
          label: "Executive Analytics",
          path: "/kinerja/analytics/executive",
          primary: true,
        },
        {
          label: "Kondisi Pegawai",
          path: "/employee-management/condition-dashboard",
        },
        {
          label: "Monitoring Assignment",
          path: "/kinerja/monitoring?tab=penugasan",
        },
      ] as RoleAction[],
      statCards: [
        {
          label: "Pegawai Dipantau",
          value: summary.totalEmployees,
          caption: "dalam cakupan pimpinan",
          tone: "primary",
        },
        {
          label: "Risiko Deadline",
          value: summary.overdueAssignments,
          caption: "assignment terlambat",
          tone: summary.overdueAssignments > 0 ? "danger" : "success",
        },
        {
          label: "Progress Target",
          value: `${targetCompletion}%`,
          caption: "target periodik terkunci",
          tone: targetCompletion < 60 ? "warning" : "success",
        },
        {
          label: "Aktivitas Hari Ini",
          value: summary.logbookToday,
          caption: `${summary.finishedToday} selesai`,
          tone: "success",
        },
      ] as RoleStatCard[],
      insights: [
        {
          title: "Pegawai berisiko",
          description:
            "Prioritaskan assignment yang terlambat dan pegawai dengan logbook kosong hari ini.",
          path: "/employee-management/condition-dashboard",
          tone: summary.overdueAssignments > 0 ? "danger" : "success",
        },
        {
          title: "Evaluasi target",
          description:
            "Cek progress target periodik sebelum periode berjalan ditutup.",
          path: "/kinerja/planning/initial-dialogs",
          tone: targetCompletion < 60 ? "warning" : "primary",
        },
        {
          title: "Feedback dan pembinaan",
          description:
            "Tinjau feedback baru agar arahan pimpinan tidak tertunda.",
          path: "/kinerja/monitoring",
          tone: summary.feedbackUnread > 0 ? "warning" : "success",
        },
      ] as RoleInsight[],
    };
  }

  if (group === "team_leader") {
    return {
      theme: "team-leader",
      eyebrow: "Command Center Ketua Tim",
      description:
        "Senang melihat Anda kembali Hari Ini. Pantau kondisi pegawai, kebutuhan jabatan, aktivitas kerja, dan progres harian dalam satu ruang kerja terpadu.",
      focusTitle: "Kendali pekerjaan tim",
      focusDescription:
        "Pantau siapa yang sedang berjalan, siapa yang belum mengisi logbook, dan assignment mana yang perlu diselesaikan.",
      actions: [
        {
          label: "Kelola Penugasan",
          path: "/kinerja/assignment",
          primary: true,
        },
        { label: "Monitoring Logbook", path: "/kinerja/monitoring?tab=logbook" },
        { label: "Monitoring Tim", path: "/kinerja/monitoring" },
      ] as RoleAction[],
      statCards: [
        {
          label: "Tim Aktif",
          value: summary.activeTeams,
          caption: "tim dalam cakupan",
          tone: "primary",
        },
        {
          label: "Assignment Aktif",
          value: summary.activeAssignments,
          caption: `${summary.dueSoonAssignments} segera deadline`,
          tone: summary.overdueAssignments > 0 ? "danger" : "primary",
        },
        {
          label: "Logbook Tim",
          value: summary.logbookToday,
          caption: `${summary.finishedToday} selesai hari ini`,
          tone: "success",
        },
        {
          label: "Jeda/Berjalan",
          value: summary.running + summary.paused,
          caption: "aktivitas perlu dipantau",
          tone: summary.paused > 0 ? "warning" : "success",
        },
      ] as RoleStatCard[],
      insights: [
        {
          title: "Assignment anggota",
          description:
            "Cek assignment aktif dan deadline terdekat untuk anggota tim.",
          path: "/kinerja/assignment",
          tone: summary.overdueAssignments > 0 ? "danger" : "primary",
        },
        {
          title: "Kualitas logbook",
          description:
            "Pastikan aktivitas anggota punya uraian, output, dan status yang jelas.",
          path: "/kinerja/monitoring?tab=aktivitas",
          tone: "warning",
        },
        {
          title: "Feedback tim",
          description:
            "Berikan koreksi atau apresiasi untuk pekerjaan anggota secara rutin.",
          path: "/kinerja/monitoring",
          tone: "success",
        },
      ] as RoleInsight[],
    };
  }

  return {
    theme: "employee",
    eyebrow: "Command Center Pegawai",
    description:
      "Senang melihat Anda kembali Hari Ini. Pantau kondisi pegawai, kebutuhan jabatan, aktivitas kerja, dan progres harian dalam satu ruang kerja terpadu.",
    focusTitle: "Fokus kerja pribadi",
    focusDescription:
      "Selesaikan tugas terdekat, catat aktivitas harian, dan pastikan output pekerjaan tidak kosong.",
    actions: [
      { label: "Buka Ruang Kerja", path: "/kinerja/operasional", primary: true },
      { label: "Laporan Aktivitas", path: "/kinerja/activity-report" },
      { label: "Monitoring Saya", path: "/kinerja/monitoring" },
    ] as RoleAction[],
    statCards: [
      {
        label: "Penugasan Aktif",
        value: summary.activeAssignments,
        caption: `${summary.dueSoonAssignments} mendekati deadline`,
        tone: summary.overdueAssignments > 0 ? "danger" : "primary",
      },
      {
        label: "Aktivitas Hari Ini",
        value: summary.logbookToday,
        caption: `${summary.finishedToday} selesai / ${summary.running} Berjalan / ${summary.paused} dijeda`,
        tone: "success",
      },
      {
        label: "Durasi Kerja Hari Ini",
        value: summary.running,
        caption: `${summary.paused} aktivitas dijeda`,
        tone: summary.running > 0 ? "warning" : "primary",
      },
      {
        label: "Umpan Balik",
        value: summary.feedbackUnread,
        caption: "belum dibaca",
        tone: summary.feedbackUnread > 0 ? "warning" : "success",
      },
      
    ] as RoleStatCard[],
    insights: [
      {
        title: "Kerjakan tugas terdekat",
        description:
          "Buka Ruang Kerja Terpadu dan prioritaskan deadline paling dekat.",
        path: "/kinerja/operasional",
        tone: summary.dueSoonAssignments > 0 ? "warning" : "primary",
      },
      {
        title: "Lengkapi aktivitas",
        description:
          "Catat aktivitas hari ini dari Ruang Kerja Terpadu agar progres terbaca oleh atasan.",
        path: "/kinerja/operasional",
        tone: summary.logbookToday === 0 ? "warning" : "success",
      },
      {
        title: "Baca feedback",
        description:
          "Tindaklanjuti koreksi atau apresiasi terbaru dari penilai.",
        path: "/kinerja/monitoring",
        tone: summary.feedbackUnread > 0 ? "warning" : "success",
      },
    ] as RoleInsight[],
  };
};

export const HomeDashboardPage = () => {
  const { user } = useAuth();
  const [data, setData] = useState<HomeDashboardResponse>(emptyHomeDashboard);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [localTimekeeperSession, setLocalTimekeeperSession] = useState<LocalTimekeeperSession | null>(() => readLocalTimekeeperSession());
  const [activitySummaryMode, setActivitySummaryMode] = useState<HomeDashboardActivitySummaryMode>("weekly");
  const [nowTick, setNowTick] = useState(Date.now());
  const [calendarMonthDate, setCalendarMonthDate] = useState(() => getCalendarMonthStart(todayText()));
  const [selectedCalendarDate, setSelectedCalendarDate] = useState(() => todayText());
  const [selectedAgendaEvent, setSelectedAgendaEvent] = useState<GoldenCalendarEvent | null>(null);
  const [positionFulfillmentOpen, setPositionFulfillmentOpen] = useState(false);
  const [positionFulfillmentLoading, setPositionFulfillmentLoading] = useState(false);
  const [positionFulfillmentError, setPositionFulfillmentError] = useState("");
  const [positionFulfillmentData, setPositionFulfillmentData] = useState<HomeDashboardPositionFulfillmentResponse>(emptyPositionFulfillmentDashboard);
  const [ageGenderPyramidOpen, setAgeGenderPyramidOpen] = useState(false);
  const [ageGenderPyramidLoading, setAgeGenderPyramidLoading] = useState(false);
  const [ageGenderPyramidError, setAgeGenderPyramidError] = useState("");
  const [ageGenderPyramidData, setAgeGenderPyramidData] = useState<HomeDashboardAgeGenderPyramidResponse>(emptyAgeGenderPyramidDashboard);
  const [ageDemographicsOpen, setAgeDemographicsOpen] = useState(false);
  const [ageDemographicsLoading, setAgeDemographicsLoading] = useState(false);
  const [ageDemographicsError, setAgeDemographicsError] = useState("");
  const [ageDemographicsData, setAgeDemographicsData] = useState<HomeDashboardAgeDemographicsResponse>(emptyAgeDemographicsDashboard);
  const [tenureDistributionOpen, setTenureDistributionOpen] = useState(false);
  const [tenureDistributionLoading, setTenureDistributionLoading] = useState(false);
  const [tenureDistributionError, setTenureDistributionError] = useState("");
  const [tenureDistributionData, setTenureDistributionData] = useState<HomeDashboardTenureDistributionResponse>(emptyTenureDistributionDashboard);
  const hasLoadedRef = useRef(false);
  const hasSyncedCalendarRef = useRef(false);

  const loadData = useCallback(async (silent = false) => {
    if (!silent || !hasLoadedRef.current) setLoading(true);
    setError("");

    try {
      const payload = await fetchHomeDashboard({
        date: selectedCalendarDate,
        activitySummaryMode,
        calendarMonth: calendarMonthDate
      });
      setData(payload || emptyHomeDashboard);
      hasLoadedRef.current = true;
    } catch (nextError: any) {
      console.error(nextError);
      if (!hasLoadedRef.current) setData(emptyHomeDashboard);
      setError(
        nextError?.response?.data?.message ||
          nextError?.message ||
          "Beranda operasional belum dapat dimuat. Periksa koneksi, hak akses, atau status backend.",
      );
      throw nextError;
    } finally {
      setLoading(false);
    }
  }, [activitySummaryMode, calendarMonthDate, selectedCalendarDate]);


  useEffect(() => {
    const timer = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const dashboardDate = normalizeDateOnly(data.date || data.serverNow);
    if (!dashboardDate || hasSyncedCalendarRef.current || !hasLoadedRef.current) return;

    setCalendarMonthDate(getCalendarMonthStart(dashboardDate));
    setSelectedCalendarDate(dashboardDate);
    setSelectedAgendaEvent(null);
    hasSyncedCalendarRef.current = true;
  }, [data.date, data.serverNow]);

  const { refresh } = useAutoRefresh(
    () => loadData(true),
    15000,
    { deps: [activitySummaryMode, calendarMonthDate, selectedCalendarDate] }
  );

  useEffect(() => {
    let refreshTimer: number | undefined;

    const queueTimekeeperSync = () => {
      setLocalTimekeeperSession(readLocalTimekeeperSession());
      if (refreshTimer) window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => {
        void refresh();
      }, 150);
    };

    const handleStorageSync = (event: StorageEvent) => {
      if (!event.key || TIMEKEEPER_STORAGE_KEYS.has(event.key)) {
        queueTimekeeperSync();
      }
    };

    window.addEventListener(TIMEKEEPER_EVENT, queueTimekeeperSync);
    window.addEventListener("storage", handleStorageSync);

    return () => {
      if (refreshTimer) window.clearTimeout(refreshTimer);
      window.removeEventListener(TIMEKEEPER_EVENT, queueTimekeeperSync);
      window.removeEventListener("storage", handleStorageSync);
    };
  }, [refresh]);

  const summary = data.summary;
  const localCurrentActivity = useMemo(
    () => buildLocalCurrentActivity(localTimekeeperSession, data.scope.employeeId, nowTick),
    [data.scope.employeeId, localTimekeeperSession, nowTick]
  );
  const currentActivity = chooseSyncedCurrentActivity(data.currentActivity, localCurrentActivity);
  const activeRole = normalizeDashboardRole(user?.role || data.scope.role);
  const isEmployeeRole = activeRole === "pegawai";
  const roleExperience = buildRoleExperience(activeRole, data);
  const motivationQuote = useMemo(() => getSessionMotivationQuote(), [user?.accountId]);
  const roleQuickAccess = useMemo(() => getQuickAccessForRole(activeRole), [activeRole]);
  const assignmentManagementPath = getFirstAccessibleDashboardPath(activeRole, ["/kinerja/assignment", "/kinerja/operasional"]);
  const activityInputPath = getFirstAccessibleDashboardPath(activeRole, ["/kinerja/logbook", "/kinerja/operasional"]);
  const periodPath = getFirstAccessibleDashboardPath(activeRole, ["/kinerja/planning/initial-dialogs", "/kinerja/operasional"]);
  const monitoringAssignmentPath = getFirstAccessibleDashboardPath(activeRole, ["/kinerja/monitoring?tab=penugasan", "/kinerja/monitoring"]);
  const targetCompletion = Math.max(
    0,
    Math.min(100, summary.targetCompletionPercentage),
  );
  const performanceMood = getPerformanceMood(summary);
  const visibleAssignments = data.latestAssignments;
  const visibleActivityLogbooks = useMemo(
    () => mergeCurrentActivityIntoRecentLogbooks(data.recentLogbooks, currentActivity, data.scope).slice(0, 6),
    [currentActivity, data.recentLogbooks, data.scope]
  );
  const calendarActivityLogbooks = useMemo(() => {
    const source = data.latestAssignmentLogbooks.length ? data.latestAssignmentLogbooks : data.recentLogbooks;
    return sortLatestAssignmentActivities(
      mergeCurrentActivityIntoRecentLogbooks(source, currentActivity, data.scope)
    );
  }, [currentActivity, data.latestAssignmentLogbooks, data.recentLogbooks, data.scope]);
  const activitySummary = data.activitySummary;
  const activitySummarySeries = activitySummary.series;
  const activitySummaryMax = useMemo(
    () => Math.max(1, ...activitySummarySeries.map((item) => Math.max(item.totalMinutes, item.targetMinutes || 0))),
    [activitySummarySeries]
  );
  const activitySummaryLineDots = useMemo(() => activitySummarySeries.map((item, index) => {
    const realization = Math.max(0, Math.min(100, Number(item.averageRealization) || 0));
    const x = activitySummarySeries.length === 1 ? 50 : 6 + (index * 88) / Math.max(1, activitySummarySeries.length - 1);
    const y = 88 - (realization / 100) * 70;

    return {
      key: item.key || `${item.label}-${index}`,
      label: item.label,
      x,
      y: Math.max(14, Math.min(88, y)),
      realization
    };
  }), [activitySummarySeries]);
  const activitySummaryLinePath = useMemo(
    () => buildSmoothLinePath(activitySummaryLineDots),
    [activitySummaryLineDots]
  );
  const hasActivitySummaryData =
    activitySummary.current.totalMinutes > 0 ||
    activitySummary.previous.totalMinutes > 0 ||
    activitySummarySeries.some((item) => item.totalMinutes > 0 || item.totalActivities > 0);
  const activityChange = activitySummary.changePercentage;
  const hasActivitySummaryComparison = activitySummary.previous.totalMinutes > 0;
  const activitySummaryTrendText = hasActivitySummaryComparison
    ? `${formatSignedPercentage(activityChange)} ${activityChange >= 0 ? "meningkat" : "menurun"}`
    : "Belum ada pembanding";
  const activitySummaryTrendTone = !hasActivitySummaryComparison
    ? "neutral"
    : activityChange > 0
      ? "success"
      : activityChange < 0
        ? "danger"
        : "neutral";
  const activityTargetMinutes = Number(activitySummary.targetMinutes || 0);
  const activityTargetPercentage = activityTargetMinutes > 0
    ? (activitySummary.current.totalMinutes / activityTargetMinutes) * 100
    : 0;
  const activityTargetDeltaMinutes = activitySummary.current.totalMinutes - activityTargetMinutes;
  const activityDailyTargetMinutes = Number(activitySummary.targetDailyMinutes || 450);
  const activityDailyTargetLabel = formatTime(activityDailyTargetMinutes * 60);
  const activityTargetLabel = activitySummary.targetWorkdays > 0
    ? activitySummary.mode === "daily"
      ? `${activityDailyTargetLabel} per hari`
      : `${formatTime(activityTargetMinutes * 60)} / ${formatCompactNumber(activitySummary.targetWorkdays)} hari kerja`
    : activitySummary.mode === "daily"
      ? `${activityDailyTargetLabel} per hari`
      : "-";
  const activityTargetTone = getTargetAchievementTone(activityTargetPercentage, activitySummary.current.totalMinutes, activityTargetMinutes);
  const activityTargetStatusLabel = getTargetAchievementLabel(activityTargetPercentage, activitySummary.current.totalMinutes, activityTargetMinutes);
  const activityTargetRuleLabel = getTargetRuleLabel(activitySummary.mode);
  const activityDurationCaption = activitySummary.mode === "daily"
    ? "Durasi tercatat 7 hari terakhir"
    : "Durasi tercatat periode ini";

  const trendSeries = useMemo(() => {
    const source = activitySummarySeries.length ? activitySummarySeries : data.weeklyActivity;
    const normalized = source.slice(-6).map((item) => {
      const itemLabel = "label" in item && item.label
        ? item.label
        : weekDayLabel(item.date || data.date);

      return {
        label: itemLabel,
        value: Number(item.totalMinutes || item.totalActivities || 0),
      };
    });

    if (normalized.length) return normalized;
    return [
      { label: "Jan", value: 58 },
      { label: "Feb", value: 64 },
      { label: "Mar", value: 61 },
      { label: "Apr", value: 70 },
      { label: "Mei", value: 76 },
      { label: "Jun", value: 82 },
    ];
  }, [activitySummarySeries, data.date, data.weeklyActivity]);

  const trendLabels = trendSeries.map((item) => item.label);
  const trendPoints = useMemo(() => {
    const max = Math.max(1, ...trendSeries.map((item) => item.value));
    return trendSeries
      .map((item, index) => {
        const x = trendSeries.length === 1 ? 50 : (index * 100) / Math.max(1, trendSeries.length - 1);
        const y = 88 - (item.value / max) * 64;
        return `${x.toFixed(2)},${Math.max(18, Math.min(88, y)).toFixed(2)}`;
      })
      .join(" ");
  }, [trendSeries]);

  const sparklineSource = trendSeries.map((item) => item.value);
  const assignmentStatusCounts = useMemo(() => {
    const counts = {
      selesai: 0,
      berjalan: 0,
      jeda: 0,
      terlambat: 0,
      belumMulai: 0,
    };

    visibleAssignments.forEach((assignment) => {
      const status = getAssignmentDisplayStatus(assignment, data.date || data.period?.startDate, currentActivity);
      if (status === "selesai") counts.selesai += 1;
      else if (status === "jeda") counts.jeda += 1;
      else if (status === "terlambat" || status === "lewat_batas_waktu") counts.terlambat += 1;
      else if (status === "draft" || status === "belum_mulai") counts.belumMulai += 1;
      else counts.berjalan += 1;
    });

    return counts;
  }, [currentActivity, data.date, data.period?.startDate, visibleAssignments]);

  const totalAssignments = Math.max(1, visibleAssignments.length);
  const progressLegend = [
    {
      label: "Sangat Baik",
      tone: "primary",
      value: `${formatCompactPercentage(targetCompletion)} (${assignmentStatusCounts.selesai})`,
    },
    {
      label: "Baik",
      tone: "success",
      value: `${formatCompactPercentage((assignmentStatusCounts.selesai / totalAssignments) * 100)}`,
    },
    {
      label: "Cukup",
      tone: "warning",
      value: `${formatCompactPercentage((assignmentStatusCounts.berjalan / totalAssignments) * 100)}`,
    },
    {
      label: "Kurang",
      tone: "danger",
      value: `${formatCompactPercentage((assignmentStatusCounts.terlambat / totalAssignments) * 100)}`,
    },
    {
      label: "Belum Dinilai",
      tone: "muted",
      value: `${assignmentStatusCounts.belumMulai} tugas`,
    },
  ];

  const employeeManagementSummary = data.employeeManagement?.summary;
  const employeeDemographics = data.employeeManagement?.demographics;
  const employeeTenure = data.employeeManagement?.tenure;
  const activeEmployeeTotal = summary.activeEmployees || employeeManagementSummary?.activeEmployees || summary.totalEmployees || data.scope.totalScopedEmployees || 0;
  const positionFulfillment = data.employeeManagement?.positionFulfillment;
  const positionFormationNeed = summary.positionFormationNeed || employeeManagementSummary?.positionFormationNeed || positionFulfillment?.formationNeed || 0;
  const positionFulfillmentPercentage = summary.positionFulfillmentPercentage || employeeManagementSummary?.positionFulfillmentPercentage || positionFulfillment?.fulfillmentPercentage || 0;
  const maleEmployeeTotal = summary.maleEmployees || employeeManagementSummary?.maleEmployees || 0;
  const femaleEmployeeTotal = summary.femaleEmployees || employeeManagementSummary?.femaleEmployees || 0;
  const activeEmployeeCaption = maleEmployeeTotal > 0 || femaleEmployeeTotal > 0
    ? `Laki-laki ${formatCompactNumber(maleEmployeeTotal)} • Perempuan ${formatCompactNumber(femaleEmployeeTotal)}`
    : "Jenis kelamin belum lengkap";
  const averageEmployeeAge = summary.averageAge || employeeDemographics?.averageAge || employeeManagementSummary?.averageAge || 0;
  const averageEmployeeAgeYears = summary.averageAgeYears || employeeDemographics?.averageAgeYears || employeeManagementSummary?.averageAgeYears || averageEmployeeAge;
  const youngestEmployeeAgeYears = summary.youngestAgeYears || employeeDemographics?.youngestAgeYears || employeeManagementSummary?.youngestAgeYears || 0;
  const oldestEmployeeAgeYears = summary.oldestAgeYears || employeeDemographics?.oldestAgeYears || employeeManagementSummary?.oldestAgeYears || 0;
  const validBirthdateCount = summary.validBirthdateCount || employeeDemographics?.validBirthdateCount || employeeManagementSummary?.validBirthdateCount || 0;
  const averageAgeCardValue = averageEmployeeAgeYears > 0 ? `${formatCompactNumber(averageEmployeeAgeYears)} th` : "-";
  const averageAgeCardCaption = youngestEmployeeAgeYears > 0 && oldestEmployeeAgeYears > 0
    ? `Termuda ${formatCompactNumber(youngestEmployeeAgeYears)} th • Tertua ${formatCompactNumber(oldestEmployeeAgeYears)} th`
    : `${formatCompactNumber(validBirthdateCount)} pegawai dengan tanggal lahir valid`;
  const averageTenureYears = summary.averageTenureYears || employeeTenure?.averageTenureYears || employeeManagementSummary?.averageTenureYears || 0;
  const averageTenureMonths = summary.averageTenureMonths || employeeTenure?.averageTenureMonths || employeeManagementSummary?.averageTenureMonths || 0;
  const shortestTenureYears = summary.shortestTenureYears || employeeTenure?.shortestTenureYears || employeeManagementSummary?.shortestTenureYears || 0;
  const shortestTenureMonths = summary.shortestTenureMonths || employeeTenure?.shortestTenureMonths || employeeManagementSummary?.shortestTenureMonths || 0;
  const longestTenureYears = summary.longestTenureYears || employeeTenure?.longestTenureYears || employeeManagementSummary?.longestTenureYears || 0;
  const longestTenureMonths = summary.longestTenureMonths || employeeTenure?.longestTenureMonths || employeeManagementSummary?.longestTenureMonths || 0;
  const validJoinDateCount = summary.validJoinDateCount || employeeTenure?.validJoinDateCount || employeeManagementSummary?.validJoinDateCount || 0;
  const averageTenureCardValue = validJoinDateCount > 0 ? formatYearMonthShort(averageTenureYears, averageTenureMonths) : "-";
  const averageTenureCardCaption = validJoinDateCount > 0
    ? `Terbaru ${formatYearMonthShort(shortestTenureYears, shortestTenureMonths)} • Terlama ${formatYearMonthShort(longestTenureYears, longestTenureMonths)}`
    : "Tanggal masuk belum tersedia";
  const goldenStats = [
    {
      label: "Pegawai Aktif",
      value: formatCompactNumber(activeEmployeeTotal),
      caption: activeEmployeeCaption,
      tone: "purple",
      icon: "●●",
      sparkline: getSeriesPointPath([3, 5, 4, 7, 6, 8]),
      action: "ageGenderPyramid" as const,
    },
    {
      label: "Usia Rata-rata",
      value: averageAgeCardValue,
      caption: averageAgeCardCaption,
      tone: "blue",
      icon: "◷",
      sparkline: getSeriesPointPath([4, 5, 5, 6, 6, 7]),
      action: "ageDemographics" as const,
    },
    {
      label: "Total Kebutuhan Jabatan",
      value: formatCompactNumber(positionFormationNeed),
      caption: positionFormationNeed > 0
        ? `${formatCompactPercentage(positionFulfillmentPercentage)} kebutuhan terpenuhi`
        : "Kebutuhan jabatan belum diatur",
      tone: positionFormationNeed <= 0
        ? "orange"
        : positionFulfillmentPercentage >= 100
          ? "green"
          : positionFulfillmentPercentage >= 80
            ? "blue"
            : "orange",
      icon: "▣",
      sparkline: getSeriesPointPath([5, 4, 5, 3, 3, 2]),
      action: "positionFulfillment" as const,
    },
    {
      label: "Masa Kerja Rata-rata",
      value: averageTenureCardValue,
      caption: averageTenureCardCaption,
      tone: "purple",
      icon: "◎",
      sparkline: getSeriesPointPath(sparklineSource.map((value, index) => value + index)),
      action: "tenureDistribution" as const,
    },
    {
      label: "Aktivitas Hari Ini",
      value: formatCompactNumber(summary.logbookToday),
      caption: `${formatCompactNumber(summary.finishedToday)} selesai, ${formatCompactNumber(summary.running)} berjalan`,
      tone: "blue",
      icon: "↗",
      sparkline: getSeriesPointPath(sparklineSource.map((value, index) => value + index + 1)),
    },
  ];

  const employeeStatusRows = useMemo(() => {
    const rows = new Map<string, {
      employeeId: number;
      employeeName: string;
      assignmentCount: number;
      progressTotal: number;
      selesai: number;
      berjalan: number;
      terlambat: number;
      belumMulai: number;
    }>();

    visibleAssignments.forEach((assignment) => {
      const key = String(assignment.employeeId || assignment.employeeName || assignment.id);
      const current = rows.get(key) || {
        employeeId: assignment.employeeId,
        employeeName: assignment.employeeName || "Pegawai",
        assignmentCount: 0,
        progressTotal: 0,
        selesai: 0,
        berjalan: 0,
        terlambat: 0,
        belumMulai: 0,
      };
      const displayStatus = getAssignmentDisplayStatus(assignment, data.date || data.period?.startDate, currentActivity);

      current.assignmentCount += 1;
      current.progressTotal += getAssignmentProgress(assignment);

      if (displayStatus === "selesai") current.selesai += 1;
      else if (displayStatus === "terlambat" || displayStatus === "lewat_batas_waktu") current.terlambat += 1;
      else if (displayStatus === "draft" || displayStatus === "belum_mulai") current.belumMulai += 1;
      else current.berjalan += 1;

      rows.set(key, current);
    });

    return Array.from(rows.values())
      .map((item) => ({
        employeeId: item.employeeId,
        employeeName: item.employeeName,
        assignmentCount: item.assignmentCount,
        progress: Math.round(item.progressTotal / Math.max(1, item.assignmentCount)),
        selesai: item.selesai,
        berjalan: item.berjalan,
        terlambat: item.terlambat,
        belumMulai: item.belumMulai,
      }))
      .sort((a, b) => b.progress - a.progress)
      .slice(0, 5);
  }, [currentActivity, data.date, data.period?.startDate, visibleAssignments]);

  const priorityAssignments = useMemo(() => {
    return [...visibleAssignments]
      .sort((a, b) => {
        const aMeta = getDeadlineMeta(a, data.date || data.period?.startDate);
        const bMeta = getDeadlineMeta(b, data.date || data.period?.startDate);
        const toneOrder: Record<DeadlineMeta["tone"], number> = {
          danger: 0,
          warning: 1,
          neutral: 2,
          success: 3,
        };
        const toneDiff = toneOrder[aMeta.tone] - toneOrder[bMeta.tone];
        if (toneDiff !== 0) return toneDiff;

        const aDate = parseDateOnlyLocal(a.dueDate)?.getTime() ?? Number.MAX_SAFE_INTEGER;
        const bDate = parseDateOnlyLocal(b.dueDate)?.getTime() ?? Number.MAX_SAFE_INTEGER;
        return aDate - bDate;
      })
      .slice(0, 4);
  }, [data.date, data.period?.startDate, visibleAssignments]);

  const calendarEvents = useMemo<GoldenCalendarEvent[]>(() => {
    const events: GoldenCalendarEvent[] = [];

    calendarActivityLogbooks.forEach((item) => {
      const eventDate = normalizeDateOnly(item.date);
      if (!eventDate) return;

      const isLateWorked = Boolean(item.isLateWorked);
      const activityTone = isLateWorked ? "danger" : mapCalendarTone(statusTone(item.status));
      const statusLabel = isLateWorked ? "Terlambat dikerjakan" : statusText(item.status);
      const lateHelper = getLateWorkedHelper(item);
      const activityTime = item.startTime ? formatAgendaTime(item.startTime, item.date) : statusText(item.status);
      const detailItems = [
        { label: "Pegawai / Tim", value: item.employeeName || "Pegawai", helper: "Aktivitas terakhir dari penugasan" },
        { label: "Aktivitas", value: item.activity || "Aktivitas tanpa judul" },
        { label: "Tanggal Aktivitas", value: formatDate(eventDate) },
        { label: "Waktu / Status", value: activityTime },
        { label: "Status Aktivitas", value: statusText(item.status) },
        { label: "Rentang Penugasan", value: formatAssignmentRange(item.assignmentStartDate, item.assignmentDueDate) },
        { label: "Output", value: item.output || "Belum ada output" },
      ];

      if (isLateWorked) {
        detailItems.splice(2, 0, {
          label: "Badge",
          value: getLateWorkedLabel(item) || "Terlambat dikerjakan",
          helper: lateHelper || undefined,
        });
      }

      events.push({
        id: `activity-${item.id}`,
        date: eventDate,
        title: item.activity || "Aktivitas tanpa judul",
        description: item.employeeName || "Pegawai",
        employeePhotoUrl: resolveProfilePhotoUrl(item.employeePhotoUrl || item.employeePhotoPath || null),
        employeeInitials: getInitials(item.employeeName),
        type: "activity",
        tone: activityTone,
        timeLabel: activityTime,
        statusLabel,
        statusTone: activityTone,
        subtitle: isLateWorked ? "Aktivitas terakhir setelah batas penugasan" : "Aktivitas terakhir",
        detailItems,
        path: "/kinerja/activity-report",
      });
    });

    return events.sort((a, b) => a.title.localeCompare(b.title, "id-ID"));
  }, [calendarActivityLogbooks]);

  const calendarDays = useMemo(
    () => buildCalendarDays(calendarMonthDate, calendarEvents, selectedCalendarDate, data.workdayCalendar),
    [calendarEvents, calendarMonthDate, data.workdayCalendar, selectedCalendarDate]
  );

  const selectedCalendarEvents = useMemo(
    () => calendarEvents.filter((item) => item.date === selectedCalendarDate),
    [calendarEvents, selectedCalendarDate]
  );

  const selectedCalendarSummary = useMemo(() => ({
    activities: selectedCalendarEvents.filter((item) => item.type === "activity").length,
    lateActivities: selectedCalendarEvents.filter((item) => item.type === "activity" && item.tone === "danger").length,
  }), [selectedCalendarEvents]);

  const selectedCalendarLabel = selectedCalendarDate ? formatDate(selectedCalendarDate) : "Pilih tanggal";

  const selectedEmployeeDurationRows = useMemo(() => {
    const selectedDate = normalizeDateOnly(selectedCalendarDate);
    const durationByEmployee = new Map<number, {
      date: string;
      employeeId: number;
      employeeName: string;
      employeePhotoUrl: string | null;
      employeePhotoPath: string | null;
      totalActivities: number;
      totalMinutes: number;
      finishedCount: number;
      runningCount: number;
      pausedCount: number;
      lateActivities: number;
    }>();

    data.employeeActivityDurations
      .filter((row) => normalizeDateOnly(row.date) === selectedDate)
      .forEach((row) => {
        const employeeId = Math.max(0, Math.round(Number(row.employeeId) || 0));
        if (!employeeId) return;

        const current = durationByEmployee.get(employeeId);
        const normalizedRow = {
          date: selectedDate || normalizeDateOnly(row.date) || "",
          employeeId,
          employeeName: row.employeeName || "Pegawai",
          employeePhotoPath: row.employeePhotoPath || null,
          employeePhotoUrl: resolveProfilePhotoUrl(row.employeePhotoUrl || row.employeePhotoPath || null),
          totalMinutes: Math.max(0, Math.round(Number(row.totalMinutes) || 0)),
          totalActivities: Math.max(0, Math.round(Number(row.totalActivities) || 0)),
          finishedCount: Math.max(0, Math.round(Number(row.finishedCount) || 0)),
          runningCount: Math.max(0, Math.round(Number(row.runningCount) || 0)),
          pausedCount: Math.max(0, Math.round(Number(row.pausedCount) || 0)),
          lateActivities: Math.max(0, Math.round(Number(row.lateActivities) || 0)),
        };

        if (!current) {
          durationByEmployee.set(employeeId, normalizedRow);
          return;
        }

        durationByEmployee.set(employeeId, {
          ...current,
          employeePhotoPath: current.employeePhotoPath || normalizedRow.employeePhotoPath || null,
          employeePhotoUrl: current.employeePhotoUrl || normalizedRow.employeePhotoUrl || null,
          totalMinutes: current.totalMinutes + normalizedRow.totalMinutes,
          totalActivities: current.totalActivities + normalizedRow.totalActivities,
          finishedCount: current.finishedCount + normalizedRow.finishedCount,
          runningCount: current.runningCount + normalizedRow.runningCount,
          pausedCount: current.pausedCount + normalizedRow.pausedCount,
          lateActivities: current.lateActivities + normalizedRow.lateActivities,
        });
      });

    const scopedEmployees = data.scopedEmployees.length
      ? data.scopedEmployees
      : Array.from(durationByEmployee.values()).map((row) => ({
        id: row.employeeId,
        name: row.employeeName,
        nip: null,
        profilePhotoPath: row.employeePhotoPath || null,
        profilePhotoUrl: row.employeePhotoUrl || null,
        positionName: null,
        departmentName: null,
      }));

    const seenEmployeeIds = new Set<number>();
    const rows = scopedEmployees.map((employee) => {
      const employeeId = Math.max(0, Math.round(Number(employee.id) || 0));
      seenEmployeeIds.add(employeeId);
      const activityRow = durationByEmployee.get(employeeId);

      return {
        date: selectedDate || activityRow?.date || "",
        employeeId,
        employeeName: employee.name || activityRow?.employeeName || "Pegawai",
        employeePhotoPath: activityRow?.employeePhotoPath || employee.profilePhotoPath || null,
        employeePhotoUrl: activityRow?.employeePhotoUrl || employee.profilePhotoUrl || resolveProfilePhotoUrl(employee.profilePhotoPath || null),
        totalActivities: activityRow?.totalActivities || 0,
        totalMinutes: activityRow?.totalMinutes || 0,
        finishedCount: activityRow?.finishedCount || 0,
        runningCount: activityRow?.runningCount || 0,
        pausedCount: activityRow?.pausedCount || 0,
        lateActivities: activityRow?.lateActivities || 0,
      };
    });

    durationByEmployee.forEach((activityRow, employeeId) => {
      if (!seenEmployeeIds.has(employeeId)) rows.push(activityRow);
    });

    return rows.sort((left, right) => {
      const minuteDiff = right.totalMinutes - left.totalMinutes;
      if (minuteDiff !== 0) return minuteDiff;
      const activityDiff = right.totalActivities - left.totalActivities;
      if (activityDiff !== 0) return activityDiff;
      return left.employeeName.localeCompare(right.employeeName, "id-ID");
    });
  }, [data.employeeActivityDurations, data.scopedEmployees, selectedCalendarDate]);

  const visibleEmployeeDurationRows = selectedEmployeeDurationRows;
  const selectedWorkdayCalendar = useMemo(
    () => data.workdayCalendar.find((item) => normalizeDateOnly(item.date) === normalizeDateOnly(selectedCalendarDate)) || null,
    [data.workdayCalendar, selectedCalendarDate]
  );
  const selectedEmployeeDurationDate = parseDateOnlyLocal(selectedCalendarDate);
  const selectedEmployeeDurationDay = selectedEmployeeDurationDate?.getDay();
  const isSelectedEmployeeDurationWeekday = selectedEmployeeDurationDay !== undefined && selectedEmployeeDurationDay >= 1 && selectedEmployeeDurationDay <= 5;
  const isSelectedEmployeeDurationWorkday = selectedWorkdayCalendar
    ? selectedWorkdayCalendar.isWorkday
    : isSelectedEmployeeDurationWeekday;
  const employeeDurationTargetMinutes = selectedWorkdayCalendar
    ? Math.max(0, Number(selectedWorkdayCalendar.targetMinutes) || 0)
    : isSelectedEmployeeDurationWorkday ? activityDailyTargetMinutes : 0;
  const rawMaxEmployeeDurationMinutes = Math.max(
    1,
    employeeDurationTargetMinutes,
    ...visibleEmployeeDurationRows.map((row) => row.totalMinutes)
  );
  const employeeDurationScaleMinutes = Math.max(1, Math.ceil(rawMaxEmployeeDurationMinutes * 1.1));
  const employeeDurationTargetPosition = employeeDurationTargetMinutes > 0
    ? Math.min(100, Math.max(0, (employeeDurationTargetMinutes / employeeDurationScaleMinutes) * 100))
    : 0;
  const employeeDurationTargetLabel = employeeDurationTargetMinutes > 0
    ? `${formatTime(employeeDurationTargetMinutes * 60)} / pegawai`
    : selectedWorkdayCalendar?.isHoliday
      ? "Hari libur"
      : "Di luar hari kerja";
  const totalSelectedEmployeeMinutes = selectedEmployeeDurationRows.reduce((total, row) => total + row.totalMinutes, 0);
  const totalSelectedEmployeeActivities = selectedEmployeeDurationRows.reduce((total, row) => total + row.totalActivities, 0);
  const totalSelectedLateActivities = selectedEmployeeDurationRows.reduce((total, row) => total + row.lateActivities, 0);
  const activeSelectedEmployeeCount = selectedEmployeeDurationRows.filter((row) => row.totalActivities > 0 || row.totalMinutes > 0).length;
  const reachedEmployeeTargetCount = employeeDurationTargetMinutes > 0
    ? selectedEmployeeDurationRows.filter((row) => row.totalMinutes >= employeeDurationTargetMinutes * 0.98).length
    : 0;

  const moveCalendarMonth = useCallback((amount: number) => {
    const nextMonth = addMonthsToDateText(calendarMonthDate, amount);
    const nextMonthDate = parseDateOnlyLocal(nextMonth) || new Date();
    const selectedDate = parseDateOnlyLocal(selectedCalendarDate);
    const lastDayInNextMonth = new Date(nextMonthDate.getFullYear(), nextMonthDate.getMonth() + 1, 0).getDate();
    const safeDay = Math.min(selectedDate?.getDate() || 1, lastDayInNextMonth);
    const nextSelectedDate = datePartsToText(nextMonthDate.getFullYear(), nextMonthDate.getMonth() + 1, safeDay) || nextMonth;

    setCalendarMonthDate(nextMonth);
    setSelectedCalendarDate(nextSelectedDate);
    setSelectedAgendaEvent(null);
  }, [calendarMonthDate, selectedCalendarDate]);

  const selectCalendarDate = useCallback((value: string | null) => {
    const date = normalizeDateOnly(value);
    if (!date) return;
    setSelectedCalendarDate(date);
    setCalendarMonthDate(getCalendarMonthStart(date));
    setSelectedAgendaEvent(null);
  }, []);

  const goToTodayCalendar = useCallback(() => {
    const dashboardDate = normalizeDateOnly(data.date || data.serverNow) || todayText();
    setSelectedCalendarDate(dashboardDate);
    setCalendarMonthDate(getCalendarMonthStart(dashboardDate));
    setSelectedAgendaEvent(null);
  }, [data.date, data.serverNow]);

  const openAgeGenderPyramidDetail = useCallback(async () => {
    setAgeGenderPyramidOpen(true);
    setAgeGenderPyramidLoading(true);
    setAgeGenderPyramidError("");

    try {
      const result = await fetchDashboardAgeGenderPyramid();
      setAgeGenderPyramidData(result);
    } catch {
      setAgeGenderPyramidError("Gagal memuat data piramida usia pegawai.");
    } finally {
      setAgeGenderPyramidLoading(false);
    }
  }, []);

  const closeAgeGenderPyramidDetail = useCallback(() => {
    setAgeGenderPyramidOpen(false);
  }, []);

  const openPositionFulfillmentDetail = useCallback(async () => {
    setPositionFulfillmentOpen(true);
    setPositionFulfillmentLoading(true);
    setPositionFulfillmentError("");

    try {
      const result = await fetchDashboardPositionFulfillment();
      setPositionFulfillmentData(result);
    } catch {
      setPositionFulfillmentError("Gagal memuat data keterpenuhan jabatan.");
    } finally {
      setPositionFulfillmentLoading(false);
    }
  }, []);

  const closePositionFulfillmentDetail = useCallback(() => {
    setPositionFulfillmentOpen(false);
  }, []);

  const openAgeDemographicsDetail = useCallback(async () => {
    setAgeDemographicsOpen(true);
    setAgeDemographicsLoading(true);
    setAgeDemographicsError("");

    try {
      const result = await fetchDashboardAgeDemographics();
      setAgeDemographicsData(result);
    } catch {
      setAgeDemographicsError("Gagal memuat data demografi usia pegawai.");
    } finally {
      setAgeDemographicsLoading(false);
    }
  }, []);

  const closeAgeDemographicsDetail = useCallback(() => {
    setAgeDemographicsOpen(false);
  }, []);

  const openTenureDistributionDetail = useCallback(async () => {
    setTenureDistributionOpen(true);
    setTenureDistributionLoading(true);
    setTenureDistributionError("");

    try {
      const result = await fetchDashboardTenureDistribution();
      setTenureDistributionData(result);
    } catch {
      setTenureDistributionError("Gagal memuat data distribusi masa kerja pegawai.");
    } finally {
      setTenureDistributionLoading(false);
    }
  }, []);

  const closeTenureDistributionDetail = useCallback(() => {
    setTenureDistributionOpen(false);
  }, []);

  const handleAgeGenderPyramidCardKeyDown = useCallback((event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    void openAgeGenderPyramidDetail();
  }, [openAgeGenderPyramidDetail]);

  const handlePositionFulfillmentCardKeyDown = useCallback((event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    void openPositionFulfillmentDetail();
  }, [openPositionFulfillmentDetail]);

  const handleAgeDemographicsCardKeyDown = useCallback((event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    void openAgeDemographicsDetail();
  }, [openAgeDemographicsDetail]);

  const handleTenureDistributionCardKeyDown = useCallback((event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    void openTenureDistributionDetail();
  }, [openTenureDistributionDetail]);

  const openAgendaDetail = useCallback((item: GoldenCalendarEvent) => {
    setSelectedAgendaEvent(item);
  }, []);

  const closeAgendaDetail = useCallback(() => {
    setSelectedAgendaEvent(null);
  }, []);

  useEffect(() => {
    if (!selectedAgendaEvent) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedAgendaEvent(null);
    };

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [selectedAgendaEvent]);

  useEffect(() => {
    if (!ageGenderPyramidOpen) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAgeGenderPyramidOpen(false);
    };

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [ageGenderPyramidOpen]);

  useEffect(() => {
    if (!positionFulfillmentOpen) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPositionFulfillmentOpen(false);
    };

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [positionFulfillmentOpen]);

  useEffect(() => {
    if (!ageDemographicsOpen) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAgeDemographicsOpen(false);
    };

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [ageDemographicsOpen]);

  useEffect(() => {
    if (!tenureDistributionOpen) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setTenureDistributionOpen(false);
    };

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [tenureDistributionOpen]);

  if (loading && !hasLoadedRef.current && !error) {
    return (
      <main className={`home-dashboard-page role-${roleExperience.theme}`}>
        <HomeDashboardSkeleton />
      </main>
    );
  }

  return (
    <main className={`home-dashboard-page golden-home-dashboard role-${roleExperience.theme}`}>
      <section className="golden-home-hero" aria-label="Pembuka dashboard beranda">
        <div className="golden-home-hero-copy">
          <span className="golden-home-kicker">Halaman Beranda • {roleLabels[activeRole] || "Pegawai"}</span>
          <h1>
            {getGreeting()}, {user?.fullName || data.scope.employeeName || "Pegawai"} 👋
          </h1>
          <p className="golden-home-hero-description">
            {roleExperience.description}
          </p>
        </div>
        <aside className="golden-home-hero-quote" aria-label="Kutipan motivasi sesi ini">
          <span className="golden-home-quote-kicker">Motivasi sesi ini</span>
          <blockquote>
            <p className="golden-home-quote-text">“{motivationQuote.text}”</p>
            <cite className="golden-home-quote-author">— {motivationQuote.author}</cite>
          </blockquote>
        </aside>
      </section>

      {error ? (
        <section className="home-alert-card">
          <div>
            <strong>Beranda operasional belum lengkap</strong>
            <p>{error}</p>
          </div>
          <button type="button" onClick={() => void refresh()}>
            Muat ulang
          </button>
        </section>
      ) : null}

      <section className="golden-focus-strip" aria-label="Fokus operasional hari ini">
        <article className={`golden-focus-card ${performanceMood.tone}`}>
          <span aria-hidden="true">◎</span>
          <div>
            <strong>{performanceMood.title}</strong>
            <p>{performanceMood.description}</p>
          </div>
        </article>
        <article className="golden-focus-card">
          <span aria-hidden="true">◷</span>
          <div>
            <strong>Durasi kerja</strong>
            <p>{activityDurationCaption}: {formatTime(activitySummary.current.totalMinutes * 60)}</p>
          </div>
        </article>
        <article className={`golden-focus-card ${activityTargetTone}`}>
          <span aria-hidden="true">◇</span>
          <div>
            <strong>{activityTargetStatusLabel}</strong>
            <p>{activityTargetRuleLabel}: {activityTargetLabel}</p>
          </div>
        </article>
      </section>

      <section className="golden-home-shell" aria-label="Dashboard beranda golden ratio">
        <div className="golden-home-main">
          <section className="golden-stat-grid" aria-label="Statistik utama">
            {goldenStats.map((card) => {
              const isAgeGenderPyramidCard = card.action === "ageGenderPyramid";
              const isPositionFulfillmentCard = card.action === "positionFulfillment";
              const isAgeDemographicsCard = card.action === "ageDemographics";
              const isTenureDistributionCard = card.action === "tenureDistribution";
              const isDetailCard = isAgeGenderPyramidCard || isPositionFulfillmentCard || isAgeDemographicsCard || isTenureDistributionCard;
              const cardAriaLabel = isAgeGenderPyramidCard
                ? "Lihat piramida usia pegawai berdasarkan jenis kelamin"
                : isPositionFulfillmentCard
                  ? "Lihat detail keterpenuhan jabatan"
                  : isAgeDemographicsCard
                    ? "Lihat demografi usia pegawai"
                    : isTenureDistributionCard
                      ? "Lihat distribusi masa kerja pegawai"
                      : undefined;
              const handleCardClick = isAgeGenderPyramidCard
                ? () => void openAgeGenderPyramidDetail()
                : isPositionFulfillmentCard
                  ? () => void openPositionFulfillmentDetail()
                  : isAgeDemographicsCard
                    ? () => void openAgeDemographicsDetail()
                    : isTenureDistributionCard
                      ? () => void openTenureDistributionDetail()
                      : undefined;
              const handleCardKeyDown = isAgeGenderPyramidCard
                ? handleAgeGenderPyramidCardKeyDown
                : isPositionFulfillmentCard
                  ? handlePositionFulfillmentCardKeyDown
                  : isAgeDemographicsCard
                    ? handleAgeDemographicsCardKeyDown
                    : isTenureDistributionCard
                      ? handleTenureDistributionCardKeyDown
                      : undefined;

              return (
                <article
                  className={`golden-stat-card ${card.tone}${isDetailCard ? " is-clickable" : ""}`}
                  key={card.label}
                  role={isDetailCard ? "button" : undefined}
                  tabIndex={isDetailCard ? 0 : undefined}
                  aria-label={cardAriaLabel}
                  onClick={handleCardClick}
                  onKeyDown={handleCardKeyDown}
                >
                  <span className="golden-stat-icon" aria-hidden="true">{card.icon}</span>
                  <div>
                    <span>{card.label}</span>
                    <strong>{loading ? "…" : card.value}</strong>
                    <small>{card.caption}</small>
                  </div>
                  <svg className="golden-stat-sparkline" viewBox="0 0 100 38" preserveAspectRatio="none" aria-hidden="true">
                    <polyline points={card.sparkline} />
                  </svg>
                </article>
              );
            })}
          </section>

          <section className="golden-panel golden-employee-duration-panel" aria-label="Grafik total waktu aktivitas pegawai">
            <div className="golden-panel-heading golden-employee-duration-heading">
              <div>
                <h2>Total Waktu Aktivitas Pegawai</h2>
                <p>Grafik mengikuti tanggal kalender yang dipilih, memakai gradasi durasi, dan menandai target harian pada hari kerja.</p>
              </div>
              <span className="golden-duration-date-pill">{selectedCalendarLabel}</span>
            </div>

            <div className="golden-employee-duration-summary" aria-label="Ringkasan total waktu aktivitas pegawai">
              <span>
                <strong>{formatTime(totalSelectedEmployeeMinutes * 60)}</strong>
                <small>Total waktu</small>
              </span>
              <span className={employeeDurationTargetMinutes > 0 ? "primary" : "warning"}>
                <strong>{employeeDurationTargetLabel}</strong>
                <small>{employeeDurationTargetMinutes > 0 ? "Target harian" : "Target"}</small>
              </span>
              <span>
                <strong>{formatCompactNumber(selectedEmployeeDurationRows.length)}</strong>
                <small>Pegawai tampil</small>
              </span>
              <span>
                <strong>{formatCompactNumber(totalSelectedEmployeeActivities)}</strong>
                <small>Aktivitas</small>
              </span>
              <span className={totalSelectedLateActivities > 0 ? "danger" : "success"}>
                <strong>{formatCompactNumber(totalSelectedLateActivities)}</strong>
                <small>Terlambat</small>
              </span>
            </div>

            {visibleEmployeeDurationRows.length ? (
              <div className={`golden-employee-duration-list ${visibleEmployeeDurationRows.length > 6 ? 'is-scrollable' : ''}`}>
                {visibleEmployeeDurationRows.map((row, index) => {
                  const width = row.totalMinutes > 0
                    ? Math.max(4, Math.round((row.totalMinutes / employeeDurationScaleMinutes) * 100))
                    : 0;
                  const hasActivity = row.totalActivities > 0 || row.totalMinutes > 0;
                  const intensityClass = getDurationIntensityClass(row.totalMinutes, employeeDurationTargetMinutes);
                  const isOutsideWorkdayActivity = employeeDurationTargetMinutes <= 0 && hasActivity;
                  const hasReachedTarget = employeeDurationTargetMinutes > 0 && row.totalMinutes >= employeeDurationTargetMinutes * 0.98;

                  return (
                    <div className={`golden-employee-duration-row ${hasActivity ? '' : 'is-empty'} ${intensityClass} ${isOutsideWorkdayActivity ? 'outside-workday' : ''}`} key={`${row.date}-${row.employeeId}-${row.employeeName}`}>
                      <span className="golden-duration-rank">{index + 1}</span>
                      <span className="golden-duration-avatar" aria-hidden="true">
                        {row.employeePhotoUrl ? (
                          <img src={row.employeePhotoUrl} alt="" loading="lazy" />
                        ) : (
                          <span>{getInitials(row.employeeName)}</span>
                        )}
                      </span>
                      <div className="golden-duration-content">
                        <div className="golden-duration-name-line">
                          <strong>{row.employeeName || "Pegawai"}</strong>
                          <em>{formatTime(row.totalMinutes * 60)}</em>
                        </div>
                        <div className="golden-duration-bar-track" aria-label={`${row.employeeName} ${formatTime(row.totalMinutes * 60)}${employeeDurationTargetMinutes > 0 ? ` dari target ${formatTime(employeeDurationTargetMinutes * 60)}` : " di luar hari kerja"}`}>
                          <span className="golden-duration-bar-fill" style={{ width: `${Math.min(100, width)}%` } as CSSProperties} />
                          {employeeDurationTargetMinutes > 0 ? (
                            <i
                              className="golden-duration-target-mark"
                              style={{ left: `${employeeDurationTargetPosition}%` } as CSSProperties}
                              title={`Target ${formatTime(employeeDurationTargetMinutes * 60)}`}
                              aria-hidden="true"
                            />
                          ) : null}
                        </div>
                        <div className="golden-duration-meta">
                          {hasActivity ? (
                            <>
                              <span>{formatCompactNumber(row.totalActivities)} aktivitas</span>
                              {row.finishedCount > 0 ? <span>{formatCompactNumber(row.finishedCount)} selesai</span> : null}
                              {row.runningCount > 0 ? <span>{formatCompactNumber(row.runningCount)} berjalan</span> : null}
                              {row.pausedCount > 0 ? <span>{formatCompactNumber(row.pausedCount)} jeda</span> : null}
                              {hasReachedTarget ? <span className="success">mencapai target</span> : null}
                              {isOutsideWorkdayActivity ? <span className="warning">di luar hari kerja</span> : null}
                              {row.lateActivities > 0 ? <span className="danger">{formatCompactNumber(row.lateActivities)} terlambat</span> : null}
                            </>
                          ) : (
                            <span className="muted">Belum ada aktivitas</span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                title="Belum ada aktivitas pegawai pada tanggal ini."
                description="Pilih tanggal lain pada kalender untuk melihat total waktu aktivitas pegawai."
                actionLabel="Buka Ruang Kerja"
                actionPath={activityInputPath}
              />
            )}

            {selectedEmployeeDurationRows.length ? (
              <p className="golden-employee-duration-note">
                Menampilkan seluruh pegawai dalam cakupan akses. {formatCompactNumber(activeSelectedEmployeeCount)} pegawai memiliki aktivitas pada tanggal terpilih; {employeeDurationTargetMinutes > 0 ? `${formatCompactNumber(reachedEmployeeTargetCount)} pegawai mencapai target ${formatTime(employeeDurationTargetMinutes * 60)}.` : selectedWorkdayCalendar?.isHoliday ? `tanggal ini masuk hari libur${selectedWorkdayCalendar.holidayNames.length ? `: ${selectedWorkdayCalendar.holidayNames.join(", ")}` : ""}, aktivitas tetap tercatat tanpa target harian.` : "tanggal ini di luar hari kerja, aktivitas tetap tercatat tanpa target harian."}
              </p>
            ) : null}
          </section>

          {isEmployeeRole ? (
            <section className="golden-panel golden-activity-summary-panel" aria-label="Rekap aktivitas pegawai">
              <div className="golden-panel-heading golden-activity-summary-heading">
                <div>
                  <h2>Rekap Aktivitas Pegawai</h2>
                  <p>{activitySummary.subtitle || "Data mengikuti tanggal yang dipilih pada kalender."}</p>
                </div>
                <span className={`golden-activity-summary-trend ${activitySummaryTrendTone}`}>
                  <strong>{activitySummaryTrendText}</strong>
                  <small>{activitySummary.comparisonLabel}</small>
                </span>
              </div>

              <div className="golden-activity-summary-tabs" aria-label="Pilih mode rekap aktivitas">
                {activitySummaryModeOptions.map((option) => (
                  <button
                    type="button"
                    className={activitySummaryMode === option.key ? "active" : ""}
                    key={option.key}
                    onClick={() => setActivitySummaryMode(option.key)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>

              <div className="golden-activity-summary-metrics" aria-label="Ringkasan rekap aktivitas pegawai">
                <span>
                  <strong>{formatTime(activitySummary.current.totalMinutes * 60)}</strong>
                  <small>Total durasi</small>
                </span>
                <span>
                  <strong>{activityTargetMinutes > 0 ? formatTime(activityTargetMinutes * 60) : "0m"}</strong>
                  <small>Target periode</small>
                </span>
                <span className={activityTargetDeltaMinutes >= 0 ? "positive" : "negative"}>
                  <strong>{formatSignedDuration(activityTargetDeltaMinutes)}</strong>
                  <small>Selisih target</small>
                </span>
                <span>
                  <strong>{formatCompactNumber(activitySummary.current.totalActivities)}</strong>
                  <small>Aktivitas</small>
                </span>
                <span>
                  <strong>{formatCompactPercentage(activitySummary.current.averageRealization)}</strong>
                  <small>Rata-rata realisasi</small>
                </span>
              </div>

              <div className="golden-activity-summary-chart" role="img" aria-label={`${activitySummary.title}: bar total durasi, penanda target, dan garis rata-rata realisasi`}>
                <div className="golden-activity-summary-bars">
                  {activitySummarySeries.map((item) => {
                    const targetMinutes = Math.max(0, Number(item.targetMinutes || 0));
                    const totalMinutes = Math.max(0, Number(item.totalMinutes || 0));
                    const barHeight = totalMinutes > 0 ? Math.max(4, Math.round((totalMinutes / activitySummaryMax) * 100)) : 2;
                    const targetHeight = targetMinutes > 0 ? Math.max(4, Math.round((targetMinutes / activitySummaryMax) * 100)) : 0;
                    const intensityClass = getDurationIntensityClass(totalMinutes, targetMinutes);
                    const isOutsideWorkday = Boolean(item.outsideWorkdayActivity);

                    return (
                      <div className={`golden-activity-summary-bar ${intensityClass}${isOutsideWorkday ? " outside-workday" : ""}`} key={item.key}>
                        <div
                          className="golden-activity-summary-bar-rail"
                          title={`${item.label}: ${formatTime(totalMinutes * 60)}, target ${targetMinutes > 0 ? formatTime(targetMinutes * 60) : "0m"}, realisasi ${formatCompactPercentage(item.averageRealization)}`}
                        >
                          {targetHeight > 0 ? (
                            <i
                              className="golden-activity-summary-target-mark"
                              style={{ bottom: `${targetHeight}%` } as CSSProperties}
                              aria-hidden="true"
                            />
                          ) : null}
                          <span style={{ height: `${barHeight}%` } as CSSProperties} />
                        </div>
                        {isOutsideWorkday ? <b>Libur</b> : null}
                        <small>{item.label}</small>
                      </div>
                    );
                  })}
                </div>
                <svg className="golden-activity-summary-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                  {activitySummaryLinePath ? <path d={activitySummaryLinePath} /> : null}
                  {activitySummaryLineDots.map((dot) => (
                    <circle cx={dot.x} cy={dot.y} r="1.6" key={dot.key}>
                      <title>{`${dot.label}: ${formatCompactPercentage(dot.realization)}`}</title>
                    </circle>
                  ))}
                </svg>
              </div>

              <div className="golden-activity-summary-footer">
                <span>Bar gradasi: durasi aktivitas</span>
                <span>Garis hijau: rata-rata realisasi</span>
                <span>Garis putus-putus: target</span>
                <span>Sabtu, Minggu, dan libur tetap tercatat sebagai aktual</span>
                <span>Tanggal acuan: {selectedCalendarLabel}</span>
              </div>

              {!hasActivitySummaryData ? (
                <p className="golden-activity-summary-empty">Belum ada aktivitas pada periode ini.</p>
              ) : null}
            </section>
          ) : null}
        </div>

        <aside className="golden-home-sidebar" aria-label="Kalender aktivitas terakhir">
          <article className="golden-panel golden-calendar-panel">
            <div className="golden-panel-heading">
              <div>
                <h2>Kalender</h2>
                <p>Pilih tanggal untuk melihat aktivitas terakhir dari semua penugasan.</p>
              </div>
              <button className="golden-calendar-today" type="button" onClick={goToTodayCalendar}>Hari Ini</button>
            </div>
            <div className="golden-calendar-header">
              <button type="button" aria-label="Bulan sebelumnya" onClick={() => moveCalendarMonth(-1)}>‹</button>
              <strong>{formatMonthYear(calendarMonthDate)}</strong>
              <button type="button" aria-label="Bulan berikutnya" onClick={() => moveCalendarMonth(1)}>›</button>
            </div>
            <div className="golden-calendar-weekdays">
              {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((day) => <span key={day}>{day}</span>)}
            </div>
            <div className="golden-calendar-days">
              {calendarDays.map((day) => (
                <button
                  type="button"
                  className={`${day.isCurrentMonth ? '' : 'muted'} ${day.isToday ? 'today' : ''} ${day.isSelected ? 'selected' : ''} ${day.hasEvent ? 'has-event' : ''} ${day.hasDeadline ? 'has-deadline' : ''} ${day.dateTone !== 'normal' ? day.dateTone : ''}`}
                  key={day.key}
                  onClick={() => selectCalendarDate(day.date)}
                  title={day.dateTone !== 'normal' ? day.dateToneLabel : undefined}
                  aria-label={`${day.date ? formatDate(day.date) : day.label}${day.dateTone !== 'normal' ? `, ${day.dateToneLabel}` : ''}${day.eventCount ? `, ${day.eventCount} aktivitas` : ''}${day.statusSummary ? `, status: ${day.statusSummary}` : ''}`}
                >
                  <span className="golden-calendar-day-number">{day.label}</span>
                  {day.statusDots.length ? (
                    <span className="golden-calendar-day-dots" aria-hidden="true">
                      {day.statusDots.map((dot) => (
                        <i className={dot.tone} key={`${day.key}-${dot.tone}`} />
                      ))}
                    </span>
                  ) : null}
                </button>
              ))}
            </div>
            <div className="golden-calendar-legend" aria-label="Keterangan kalender">
              <span><i className="danger" /> Terlambat dikerjakan</span>
              <span><i className="warning" /> Jeda</span>
              <span><i className="primary" /> Berjalan</span>
              <span><i className="success" /> Selesai</span>
            </div>
            <div className="golden-calendar-date-legend" aria-label="Keterangan warna tanggal">
              <span><i className="date-red" /> Minggu / libur nasional</span>
              <span><i className="date-orange" /> Cuti bersama</span>
            </div>
            <div className="golden-calendar-agenda">
              <div className="golden-calendar-agenda-head">
                <div>
                  <span>Tanggal terpilih</span>
                  <strong>{selectedCalendarLabel}</strong>
                </div>
                <em>{selectedCalendarEvents.length} aktivitas</em>
              </div>
              <div className="golden-calendar-agenda-stats" aria-label="Ringkasan aktivitas tanggal terpilih">
                <span>{selectedCalendarSummary.activities} aktivitas terakhir</span>
                {selectedCalendarSummary.lateActivities > 0 ? <span>{selectedCalendarSummary.lateActivities} terlambat dikerjakan</span> : null}
              </div>
              <div className={`golden-calendar-agenda-list ${selectedCalendarEvents.length > 5 ? 'is-scrollable' : ''}`}>
                {selectedCalendarEvents.length ? selectedCalendarEvents.map((item) => {
                  const content = (
                    <>
                      <span className={`golden-calendar-agenda-avatar ${item.tone}`} aria-hidden="true">
                        {item.employeePhotoUrl ? (
                          <img src={item.employeePhotoUrl} alt="" loading="lazy" />
                        ) : (
                          <span>{item.employeeInitials || getInitials(item.description)}</span>
                        )}
                        <i />
                      </span>
                      <div>
                        <strong>{item.title}</strong>
                        <small>{item.description}</small>
                      </div>
                      <span className="golden-calendar-agenda-meta">
                        {item.statusLabel ? (
                          <span className={`golden-calendar-agenda-status ${item.statusTone || item.tone}`}>
                            {item.statusLabel}
                          </span>
                        ) : null}
                        <em>{item.timeLabel || "Aktivitas"}</em>
                      </span>
                    </>
                  );

                  return (
                    <button
                      className={`golden-calendar-agenda-row ${item.tone}`}
                      key={item.id}
                      type="button"
                      onClick={() => openAgendaDetail(item)}
                      aria-label={`Lihat detail aktivitas ${item.title}`}
                    >
                      {content}
                    </button>
                  );
                }) : (
                  <EmptyState
                    title="Tidak ada aktivitas pada tanggal ini."
                    description="Pilih tanggal yang memiliki titik warna untuk melihat aktivitas terakhir dari penugasan."
                    actionLabel="Buka Ruang Kerja"
                    actionPath={activityInputPath}
                  />
                )}
              </div>
            </div>
          </article>
        </aside>
      </section>

      {ageGenderPyramidOpen ? (
        <div
          className="golden-agenda-detail-backdrop golden-age-demographics-backdrop golden-age-pyramid-backdrop"
          role="presentation"
          onClick={closeAgeGenderPyramidDetail}
        >
          <section
            className="golden-agenda-detail-modal golden-age-demographics-modal golden-age-pyramid-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="golden-age-pyramid-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="golden-agenda-detail-header">
              <div>
                <span>Detail Pegawai</span>
                <h2 id="golden-age-pyramid-title">Piramida Usia Pegawai</h2>
              </div>
              <button
                type="button"
                aria-label="Tutup piramida usia pegawai"
                onClick={closeAgeGenderPyramidDetail}
              >
                ×
              </button>
            </div>

            <div className="golden-agenda-detail-title-block golden-age-demographics-title-block golden-age-pyramid-title-block">
              <h3>Distribusi pegawai aktif berdasarkan fase karier dan jenis kelamin</h3>
              <p>Laki-laki tampil di sisi kiri dengan batang rata kanan; perempuan tampil di sisi kanan.</p>
            </div>

            <div className="golden-age-demographics-summary golden-age-pyramid-summary" aria-label="Ringkasan piramida usia pegawai">
              <span>
                <strong>{formatCompactNumber(ageGenderPyramidData.summary.validBirthdateCount)}</strong>
                <small>Data valid</small>
              </span>
              <span>
                <strong>{formatCompactNumber(ageGenderPyramidData.summary.maleEmployees)}</strong>
                <small>Laki-laki</small>
              </span>
              <span>
                <strong>{formatCompactNumber(ageGenderPyramidData.summary.femaleEmployees)}</strong>
                <small>Perempuan</small>
              </span>
              <span>
                <strong>{ageGenderPyramidData.summary.averageAgeYears > 0 ? `${formatCompactNumber(ageGenderPyramidData.summary.averageAgeYears)} th` : "-"}</strong>
                <small>Rata-rata</small>
              </span>
            </div>

            {ageGenderPyramidLoading ? (
              <div className="golden-age-demographics-loading golden-age-pyramid-loading">Memuat piramida usia pegawai...</div>
            ) : ageGenderPyramidError ? (
              <EmptyState
                title="Data belum bisa dimuat."
                description={ageGenderPyramidError}
                tone="warning"
              />
            ) : ageGenderPyramidData.items.length ? (
              <div className="golden-age-pyramid" aria-label="Piramida usia pegawai berdasarkan jenis kelamin">
                <div className="golden-age-pyramid-head" aria-hidden="true">
                  <span>Laki-laki</span>
                  <span>Fase usia</span>
                  <span>Perempuan</span>
                </div>
                {ageGenderPyramidData.items.slice().reverse().map((item) => {
                  const maxCount = Math.max(1, ageGenderPyramidData.summary.maxGroupGenderCount);
                  const maleWidth = Math.min(100, Math.max(4, (item.maleEmployees / maxCount) * 100));
                  const femaleWidth = Math.min(100, Math.max(4, (item.femaleEmployees / maxCount) * 100));

                  return (
                    <article className={`golden-age-pyramid-row ${item.tone}`} key={item.key}>
                      <div className="golden-age-pyramid-side male">
                        <span>{formatCompactNumber(item.maleEmployees)}</span>
                        <i style={{ "--age-pyramid-male-width": `${maleWidth}%` } as CSSProperties} />
                      </div>
                      <div className="golden-age-pyramid-axis">
                        <strong>{item.rangeLabel}</strong>
                        <small>{item.label}</small>
                        <em>{formatCompactPercentage(item.percentage)}</em>
                      </div>
                      <div className="golden-age-pyramid-side female">
                        <i style={{ "--age-pyramid-female-width": `${femaleWidth}%` } as CSSProperties} />
                        <span>{formatCompactNumber(item.femaleEmployees)}</span>
                      </div>
                    </article>
                  );
                })}
                {ageGenderPyramidData.summary.unspecifiedGenderEmployees > 0 ? (
                  <p className="golden-age-pyramid-note">
                    {formatCompactNumber(ageGenderPyramidData.summary.unspecifiedGenderEmployees)} pegawai memiliki jenis kelamin belum terisi dan tidak masuk sisi piramida.
                  </p>
                ) : null}
              </div>
            ) : (
              <EmptyState
                title="Belum ada data usia."
                description="Piramida usia akan tampil setelah pegawai aktif memiliki tanggal lahir dan jenis kelamin valid pada rentang 18–60 tahun."
              />
            )}
          </section>
        </div>
      ) : null}

      {ageDemographicsOpen ? (
        <div
          className="golden-agenda-detail-backdrop golden-age-demographics-backdrop"
          role="presentation"
          onClick={closeAgeDemographicsDetail}
        >
          <section
            className="golden-agenda-detail-modal golden-age-demographics-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="golden-age-demographics-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="golden-agenda-detail-header">
              <div>
                <span>Detail Pegawai</span>
                <h2 id="golden-age-demographics-title">Demografi Usia Pegawai</h2>
              </div>
              <button
                type="button"
                aria-label="Tutup demografi usia pegawai"
                onClick={closeAgeDemographicsDetail}
              >
                ×
              </button>
            </div>

            <div className="golden-agenda-detail-title-block golden-age-demographics-title-block">
              <h3>Distribusi pegawai aktif berdasarkan fase karier</h3>
              <p>Kelompok usia memakai batas 18–60 tahun sesuai rentang usia kerja aktif.</p>
            </div>

            <div className="golden-age-demographics-summary" aria-label="Ringkasan demografi usia pegawai">
              <span>
                <strong>{formatCompactNumber(ageDemographicsData.summary.validBirthdateCount)}</strong>
                <small>Data valid</small>
              </span>
              <span>
                <strong>{ageDemographicsData.summary.averageAgeYears > 0 ? `${formatCompactNumber(ageDemographicsData.summary.averageAgeYears)} th` : "-"}</strong>
                <small>Rata-rata</small>
              </span>
              <span>
                <strong>{ageDemographicsData.summary.youngestAgeYears > 0 ? `${formatCompactNumber(ageDemographicsData.summary.youngestAgeYears)} th` : "-"}</strong>
                <small>Termuda</small>
              </span>
              <span>
                <strong>{ageDemographicsData.summary.oldestAgeYears > 0 ? `${formatCompactNumber(ageDemographicsData.summary.oldestAgeYears)} th` : "-"}</strong>
                <small>Tertua</small>
              </span>
            </div>

            {ageDemographicsLoading ? (
              <div className="golden-age-demographics-loading">Memuat demografi usia pegawai...</div>
            ) : ageDemographicsError ? (
              <EmptyState
                title="Data belum bisa dimuat."
                description={ageDemographicsError}
                tone="warning"
              />
            ) : ageDemographicsData.items.length ? (
              <div className="golden-age-demographics-grid">
                {ageDemographicsData.items.map((item) => {
                  const width = Math.min(100, Math.max(0, item.percentage));

                  return (
                    <article className={`golden-age-demographics-card ${item.tone}`} key={item.key}>
                      <div className="golden-age-demographics-card-head">
                        <h3>{item.label}</h3>
                        <span>{formatCompactPercentage(item.percentage)}</span>
                      </div>
                      <strong>{formatCompactNumber(item.totalEmployees)} pegawai</strong>
                      <small>{item.rangeLabel}</small>
                      <div className="golden-age-demographics-bar" aria-hidden="true">
                        <i style={{ "--age-demographics-width": `${width}%` } as CSSProperties} />
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                title="Belum ada data usia."
                description="Demografi usia akan tampil setelah pegawai aktif memiliki tanggal lahir valid pada rentang 18–60 tahun."
              />
            )}
          </section>
        </div>
      ) : null}

      {tenureDistributionOpen ? (
        <div
          className="golden-agenda-detail-backdrop golden-age-demographics-backdrop golden-tenure-distribution-backdrop"
          role="presentation"
          onClick={closeTenureDistributionDetail}
        >
          <section
            className="golden-agenda-detail-modal golden-age-demographics-modal golden-tenure-distribution-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="golden-tenure-distribution-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="golden-agenda-detail-header">
              <div>
                <span>Detail Pegawai</span>
                <h2 id="golden-tenure-distribution-title">Distribusi Masa Kerja</h2>
              </div>
              <button
                type="button"
                aria-label="Tutup distribusi masa kerja pegawai"
                onClick={closeTenureDistributionDetail}
              >
                ×
              </button>
            </div>

            <div className="golden-agenda-detail-title-block golden-age-demographics-title-block golden-tenure-distribution-title-block">
              <h3>Komposisi pegawai aktif berdasarkan lama bekerja</h3>
              <p>Kelompok masa kerja memakai fase pengalaman kerja untuk membaca regenerasi dan komposisi senioritas pegawai.</p>
            </div>

            <div className="golden-age-demographics-summary golden-tenure-distribution-summary" aria-label="Ringkasan distribusi masa kerja pegawai">
              <span>
                <strong>{formatCompactNumber(tenureDistributionData.summary.validJoinDateCount)}</strong>
                <small>Data valid</small>
              </span>
              <span>
                <strong>{tenureDistributionData.summary.validJoinDateCount > 0 ? formatYearMonthShort(tenureDistributionData.summary.averageTenureYears, tenureDistributionData.summary.averageTenureMonths) : "-"}</strong>
                <small>Rata-rata</small>
              </span>
              <span>
                <strong>{tenureDistributionData.summary.shortestTenureLabel || "-"}</strong>
                <small>Terbaru</small>
              </span>
              <span>
                <strong>{tenureDistributionData.summary.longestTenureLabel || "-"}</strong>
                <small>Terlama</small>
              </span>
            </div>

            {tenureDistributionLoading ? (
              <div className="golden-age-demographics-loading golden-tenure-distribution-loading">Memuat distribusi masa kerja pegawai...</div>
            ) : tenureDistributionError ? (
              <EmptyState
                title="Data belum bisa dimuat."
                description={tenureDistributionError}
                tone="warning"
              />
            ) : tenureDistributionData.items.length ? (
              <div className="golden-age-demographics-grid golden-tenure-distribution-grid">
                {tenureDistributionData.items.map((item) => {
                  const width = Math.min(100, Math.max(0, item.percentage));

                  return (
                    <article className={`golden-age-demographics-card golden-tenure-distribution-card ${item.tone}`} key={item.key}>
                      <div className="golden-age-demographics-card-head golden-tenure-distribution-card-head">
                        <h3>{item.label}</h3>
                        <span>{formatCompactPercentage(item.percentage)}</span>
                      </div>
                      <strong>{formatCompactNumber(item.totalEmployees)} pegawai</strong>
                      <small>{item.rangeLabel}</small>
                      <div className="golden-age-demographics-bar golden-tenure-distribution-bar" aria-hidden="true">
                        <i style={{ "--age-demographics-width": `${width}%` } as CSSProperties} />
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                title="Belum ada data masa kerja."
                description="Distribusi masa kerja akan tampil setelah pegawai aktif memiliki tanggal masuk valid."
              />
            )}
          </section>
        </div>
      ) : null}

      {positionFulfillmentOpen ? (
        <div
          className="golden-agenda-detail-backdrop golden-position-fulfillment-backdrop"
          role="presentation"
          onClick={closePositionFulfillmentDetail}
        >
          <section
            className="golden-agenda-detail-modal golden-position-fulfillment-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="golden-position-fulfillment-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="golden-agenda-detail-header">
              <div>
                <span>Detail Pegawai</span>
                <h2 id="golden-position-fulfillment-title">Keterpenuhan Jabatan</h2>
              </div>
              <button
                type="button"
                aria-label="Tutup detail keterpenuhan jabatan"
                onClick={closePositionFulfillmentDetail}
              >
                ×
              </button>
            </div>

            <div className="golden-agenda-detail-title-block golden-position-fulfillment-title-block">
              <h3>Jumlah pegawai aktif dibanding kebutuhan jabatan</h3>
              <p>Warna kartu mengikuti persentase keterpenuhan setiap jabatan.</p>
            </div>

            <div className="golden-position-fulfillment-summary" aria-label="Ringkasan keterpenuhan jabatan">
              <span>
                <strong>{formatCompactNumber(positionFulfillmentData.summary.totalPositions)}</strong>
                <small>Jenis jabatan</small>
              </span>
              <span>
                <strong>{formatCompactNumber(positionFulfillmentData.summary.totalActiveEmployees)}</strong>
                <small>Pegawai aktif</small>
              </span>
              <span>
                <strong>{formatCompactPercentage(positionFulfillmentData.summary.fulfillmentPercentage)}</strong>
                <small>Terpenuhi</small>
              </span>
              <span className={positionFulfillmentData.summary.shortagePositions > 0 ? "warning" : "success"}>
                <strong>{formatCompactNumber(positionFulfillmentData.summary.shortagePositions)}</strong>
                <small>Kurang</small>
              </span>
            </div>

            {positionFulfillmentLoading ? (
              <div className="golden-position-fulfillment-loading">Memuat data jabatan...</div>
            ) : positionFulfillmentError ? (
              <EmptyState
                title="Data belum bisa dimuat."
                description={positionFulfillmentError}
                tone="warning"
              />
            ) : positionFulfillmentData.items.length ? (
              <div className="golden-position-fulfillment-grid">
                {positionFulfillmentData.items.map((item) => {
                  const width = item.requiredEmployees > 0
                    ? Math.min(100, Math.max(0, item.fulfillmentPercentage))
                    : 0;
                  const employeeRatio = item.requiredEmployees > 0
                    ? `${formatCompactNumber(item.activeEmployees)} / ${formatCompactNumber(item.requiredEmployees)} pegawai`
                    : `${formatCompactNumber(item.activeEmployees)} pegawai`;

                  return (
                    <article className={`golden-position-fulfillment-card ${item.tone}`} key={`${item.positionId}-${item.positionName}`}>
                      <div className="golden-position-fulfillment-card-head">
                        <h3>{item.positionName}</h3>
                        <span>{item.requiredEmployees > 0 ? formatCompactPercentage(item.fulfillmentPercentage) : "-"}</span>
                      </div>
                      <strong>{employeeRatio}</strong>
                      <small>{item.statusLabel}</small>
                      <div className="golden-position-fulfillment-bar" aria-hidden="true">
                        <i style={{ "--fulfillment-width": `${width}%` } as CSSProperties} />
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                title="Belum ada data jabatan."
                description="Kebutuhan jabatan akan tampil setelah master jabatan dan data pegawai aktif tersedia."
              />
            )}
          </section>
        </div>
      ) : null}

      {selectedAgendaEvent ? (
        <div
          className="golden-agenda-detail-backdrop"
          role="presentation"
          onClick={closeAgendaDetail}
        >
          <section
            className="golden-agenda-detail-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="golden-agenda-detail-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="golden-agenda-detail-header">
              <div>
                <span>Detail Aktivitas</span>
                <h2 id="golden-agenda-detail-title">{selectedAgendaEvent.title}</h2>
              </div>
              <button
                type="button"
                aria-label="Tutup detail aktivitas"
                onClick={closeAgendaDetail}
              >
                ×
              </button>
            </div>

            <span className={`golden-agenda-detail-status ${selectedAgendaEvent.statusTone || selectedAgendaEvent.tone}`}>
              {selectedAgendaEvent.statusLabel || getCalendarEventTypeLabel(selectedAgendaEvent.type)}
            </span>

            <div className="golden-agenda-detail-title-block">
              <h3>{selectedAgendaEvent.title}</h3>
              <p>{selectedAgendaEvent.subtitle || getCalendarEventTypeLabel(selectedAgendaEvent.type)}</p>
            </div>

            <div className="golden-agenda-detail-cards">
              {(selectedAgendaEvent.detailItems?.length ? selectedAgendaEvent.detailItems : [
                { label: "Tanggal", value: formatDate(selectedAgendaEvent.date) },
                { label: "Jenis Aktivitas", value: getCalendarEventTypeLabel(selectedAgendaEvent.type) },
                { label: "Detail", value: selectedAgendaEvent.description || "Tidak ada detail tambahan." },
              ]).map((item) => (
                <div className="golden-agenda-detail-card" key={`${item.label}-${item.value}`}>
                  <span>{item.label}</span>
                  <strong>{item.value}</strong>
                  {item.helper ? <small>{item.helper}</small> : null}
                </div>
              ))}
            </div>

            {typeof selectedAgendaEvent.progress === "number" ? (
              <div className="golden-agenda-detail-progress" aria-label={`Progress ${selectedAgendaEvent.progress}%`}>
                <div>
                  <strong>{selectedAgendaEvent.progress}%</strong>
                </div>
                <span><i style={{ width: `${selectedAgendaEvent.progress}%` }} /></span>
              </div>
            ) : null}
          </section>
        </div>
      ) : null}
    </main>
  );
};
