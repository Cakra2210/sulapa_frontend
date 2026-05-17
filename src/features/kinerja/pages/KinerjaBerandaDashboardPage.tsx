import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { fetchKinerjaDailyWorkDashboard } from "@/features/kinerja/api/kinerjaApi";
import {
  calculateActivityDurationSeconds,
  formatActivityDuration,
  normalizeActivityDurationStatus
} from "@/features/kinerja/utils/activityDuration";
import { ActionDropdown } from "@/shared/components/ActionDropdown";
import { PageState } from "@/shared/components/PageState";
import "@/features/kinerja/styles/kinerja.css";

const TIMEKEEPER_EVENT = "bps-kinerja-timekeeper-updated";
const TIMEKEEPER_STORAGE_KEYS = new Set([
  "bps-kinerja-global-activity-timekeeper-v1",
  "bps-kinerja-global-activity-timekeeper-paused-v1"
]);

const ACTIVE_TIMEKEEPER_STORAGE_KEY = "bps-kinerja-global-activity-timekeeper-v1";

type LocalTimekeeperSession = {
  logbookId?: number | null;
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
  return null;
};


type LookupOption = {
  id: number;
  name: string;
};

type ActivityStatus = "berjalan" | "jeda" | "selesai" | "belum_mulai" | "terlambat" | "lewat_batas_waktu";

type DashboardActivity = {
  id: number;
  assignmentId?: number | null;
  employeeId?: number | null;
  employeeName?: string;
  unitName?: string;
  teamName?: string;
  activityTitle: string;
  assignmentTitle?: string;
  activityStatus?: string | null;
  startedAt?: string | null;
  pausedAt?: string | null;
  finishedAt?: string | null;
  lastActivityAt?: string | null;
  serverNow?: string | null;
  totalPausedSeconds?: number | null;
  activeDurationSeconds?: number | null;
  volumeRealisasi?: number | null;
  satuan?: string | null;
  dueDate?: string | null;
  isOverdue?: number | boolean;
  reason?: string;
};

type PriorityAssignment = {
  id: number;
  title: string;
  status: string;
  progress: number;
  priority: string;
  dueDate?: string | null;
  teamName?: string | null;
  isOverdue?: number | boolean;
  updatedAt?: string | null;
  hasOpenActivity?: number | boolean;
  openActivityStatus?: string | null;
};

type DailyDashboardData = {
  source: string;
  roleMode: "pegawai" | "monitoring";
  serverNow?: string | null;
  date?: string | null;
  currentUser: {
    employeeId: number | null;
    fullName: string;
    nip: string;
    role: string;
    unitName: string;
    teamName: string;
    positionName: string;
  };
  lookups: {
    units: LookupOption[];
    teams: LookupOption[];
  };
  employee: {
    activeActivity: DashboardActivity | null;
    assignmentSummary: {
      activeAssignments: number;
      dueToday: number;
      overdue: number;
      completedThisMonth: number;
    };
    priorityAssignments: PriorityAssignment[];
    recentActivities: DashboardActivity[];
  };
  monitoring: {
    realtimeSummary: {
      running: number;
      paused: number;
      finishedToday: number;
      overdue: number;
    };
    attentionItems: DashboardActivity[];
    todayActivities: DashboardActivity[];
    statusDistribution: {
      running: number;
      paused: number;
      finished: number;
    };
  };
};

const emptyDashboard: DailyDashboardData = {
  source: "",
  roleMode: "pegawai",
  serverNow: null,
  date: null,
  currentUser: {
    employeeId: null,
    fullName: "-",
    nip: "-",
    role: "pegawai",
    unitName: "-",
    teamName: "-",
    positionName: "-"
  },
  lookups: {
    units: [],
    teams: []
  },
  employee: {
    activeActivity: null,
    assignmentSummary: {
      activeAssignments: 0,
      dueToday: 0,
      overdue: 0,
      completedThisMonth: 0
    },
    priorityAssignments: [],
    recentActivities: []
  },
  monitoring: {
    realtimeSummary: {
      running: 0,
      paused: 0,
      finishedToday: 0,
      overdue: 0
    },
    attentionItems: [],
    todayActivities: [],
    statusDistribution: {
      running: 0,
      paused: 0,
      finished: 0
    }
  }
};

const toNumber = (value: unknown, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const toText = (value: unknown, fallback = "-") => {
  const normalized = value == null ? "" : String(value).trim();
  return normalized || fallback;
};

const toBoolean = (value: unknown) => value === true || Number(value) === 1 || String(value).toLowerCase() === "true";

const normalizeLookup = (items: unknown): LookupOption[] =>
  Array.isArray(items)
    ? items
        .map((item: any) => ({
          id: toNumber(item?.id),
          name: toText(item?.name)
        }))
        .filter((item) => item.id > 0)
    : [];

const normalizeActivity = (item: any): DashboardActivity => ({
  id: toNumber(item?.id),
  assignmentId: item?.assignmentId == null ? null : toNumber(item.assignmentId),
  employeeId: item?.employeeId == null ? null : toNumber(item.employeeId),
  employeeName: toText(item?.employeeName),
  unitName: toText(item?.unitName),
  teamName: toText(item?.teamName),
  activityTitle: toText(item?.activityTitle, "Aktivitas tanpa uraian"),
  assignmentTitle: toText(item?.assignmentTitle, "Tanpa penugasan"),
  activityStatus: item?.activityStatus == null ? null : toText(item.activityStatus, ""),
  startedAt: item?.startedAt == null ? null : String(item.startedAt),
  pausedAt: item?.pausedAt == null ? null : String(item.pausedAt),
  finishedAt: item?.finishedAt == null ? null : String(item.finishedAt),
  lastActivityAt: item?.lastActivityAt == null ? null : String(item.lastActivityAt),
  serverNow: item?.serverNow == null ? null : String(item.serverNow),
  totalPausedSeconds: item?.totalPausedSeconds == null ? null : toNumber(item.totalPausedSeconds),
  activeDurationSeconds: item?.activeDurationSeconds == null ? null : toNumber(item.activeDurationSeconds),
  volumeRealisasi: item?.volumeRealisasi == null ? null : toNumber(item.volumeRealisasi),
  satuan: item?.satuan == null ? null : toText(item.satuan, ""),
  dueDate: item?.dueDate == null ? null : String(item.dueDate),
  isOverdue: toBoolean(item?.isOverdue),
  reason: toText(item?.reason, "")
});


const buildLocalDashboardActivity = (
  session: LocalTimekeeperSession | null,
  currentUser: DailyDashboardData["currentUser"],
  nowTimestamp: number
): DashboardActivity | null => {
  if (!session) return null;
  if (currentUser.employeeId && session.employeeId && Number(session.employeeId) !== Number(currentUser.employeeId)) return null;

  const activityStatus = mapLocalTimekeeperStatus(session.status);
  if (!activityStatus) return null;

  const fallbackSeconds = Number(session.activeDurationSeconds ?? session.accumulatedSeconds ?? 0);
  const activeDurationSeconds = calculateActivityDurationSeconds(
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
    id: Number(session.logbookId || 0) || -1,
    assignmentId: null,
    employeeId: currentUser.employeeId,
    employeeName: currentUser.fullName,
    unitName: currentUser.unitName,
    teamName: currentUser.teamName,
    activityTitle: String(session.savedActivity || session.assignmentTitle || "Aktivitas berjalan"),
    assignmentTitle: String(session.assignmentTitle || "Tanpa penugasan"),
    activityStatus,
    startedAt: session.startedAt || session.currentStartedAt || null,
    pausedAt: session.pausedAt || null,
    finishedAt: null,
    lastActivityAt: session.serverNow || session.pausedAt || session.currentStartedAt || session.startedAt || null,
    serverNow: session.serverNow || null,
    totalPausedSeconds: Number(session.totalPausedSeconds || 0),
    activeDurationSeconds,
    volumeRealisasi: null,
    satuan: null,
    dueDate: null,
    isOverdue: false,
    reason: ""
  };
};

const mergeActiveActivityIntoList = (items: DashboardActivity[], activeActivity: DashboardActivity | null) => {
  if (!activeActivity || (activeActivity.activityStatus !== "berjalan" && activeActivity.activityStatus !== "jeda")) {
    return items;
  }

  return [activeActivity, ...items.filter((item) => item.id !== activeActivity.id)];
};

const normalizePriorityAssignment = (item: any): PriorityAssignment => ({
  id: toNumber(item?.id),
  title: toText(item?.title, "Penugasan tanpa judul"),
  status: toText(item?.status, "draft"),
  progress: toNumber(item?.progress),
  priority: toText(item?.priority, "sedang"),
  dueDate: item?.dueDate == null ? null : String(item.dueDate),
  teamName: item?.teamName == null ? null : toText(item.teamName),
  isOverdue: toBoolean(item?.isOverdue),
  updatedAt: item?.updatedAt == null ? null : String(item.updatedAt),
  hasOpenActivity: toBoolean(item?.hasOpenActivity),
  openActivityStatus: item?.openActivityStatus == null ? null : toText(item.openActivityStatus)
});

const normalizeDashboard = (payload: any): DailyDashboardData => ({
  source: toText(payload?.source, ""),
  roleMode: payload?.roleMode === "monitoring" ? "monitoring" : "pegawai",
  serverNow: payload?.serverNow == null ? null : String(payload.serverNow),
  date: payload?.date == null ? null : String(payload.date),
  currentUser: {
    employeeId: payload?.currentUser?.employeeId == null ? null : toNumber(payload.currentUser.employeeId),
    fullName: toText(payload?.currentUser?.fullName),
    nip: toText(payload?.currentUser?.nip),
    role: toText(payload?.currentUser?.role, "pegawai"),
    unitName: toText(payload?.currentUser?.unitName),
    teamName: toText(payload?.currentUser?.teamName),
    positionName: toText(payload?.currentUser?.positionName)
  },
  lookups: {
    units: normalizeLookup(payload?.lookups?.units),
    teams: normalizeLookup(payload?.lookups?.teams)
  },
  employee: {
    activeActivity: payload?.employee?.activeActivity ? normalizeActivity(payload.employee.activeActivity) : null,
    assignmentSummary: {
      activeAssignments: toNumber(payload?.employee?.assignmentSummary?.activeAssignments),
      dueToday: toNumber(payload?.employee?.assignmentSummary?.dueToday),
      overdue: toNumber(payload?.employee?.assignmentSummary?.overdue),
      completedThisMonth: toNumber(payload?.employee?.assignmentSummary?.completedThisMonth)
    },
    priorityAssignments: Array.isArray(payload?.employee?.priorityAssignments)
      ? payload.employee.priorityAssignments.map(normalizePriorityAssignment)
      : [],
    recentActivities: Array.isArray(payload?.employee?.recentActivities)
      ? payload.employee.recentActivities.map(normalizeActivity)
      : []
  },
  monitoring: {
    realtimeSummary: {
      running: toNumber(payload?.monitoring?.realtimeSummary?.running),
      paused: toNumber(payload?.monitoring?.realtimeSummary?.paused),
      finishedToday: toNumber(payload?.monitoring?.realtimeSummary?.finishedToday),
      overdue: toNumber(payload?.monitoring?.realtimeSummary?.overdue)
    },
    attentionItems: Array.isArray(payload?.monitoring?.attentionItems)
      ? payload.monitoring.attentionItems.map(normalizeActivity)
      : [],
    todayActivities: Array.isArray(payload?.monitoring?.todayActivities)
      ? payload.monitoring.todayActivities.map(normalizeActivity)
      : [],
    statusDistribution: {
      running: toNumber(payload?.monitoring?.statusDistribution?.running),
      paused: toNumber(payload?.monitoring?.statusDistribution?.paused),
      finished: toNumber(payload?.monitoring?.statusDistribution?.finished)
    }
  }
});

const formatDate = (value?: string | null) => {
  if (!value) return "-";
  const parsed = new Date(value.includes("T") ? value : `${value}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return "-";
  return parsed.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric"
  });
};

const formatShortDate = (value?: string | null) => {
  if (!value) return "-";
  const parsed = new Date(value.includes("T") ? value : `${value}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return "-";
  return parsed.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
};

const formatTime = (value?: string | null) => {
  if (!value) return "-";
  const parsed = new Date(value.includes("T") ? value : value.replace(" ", "T"));
  if (Number.isNaN(parsed.getTime())) return "-";
  return parsed.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
};

const formatNumber = (value: unknown) => new Intl.NumberFormat("id-ID").format(toNumber(value));

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 11) return "Selamat pagi";
  if (hour < 15) return "Selamat siang";
  if (hour < 18) return "Selamat sore";
  return "Selamat malam";
};

const getStatus = (activity?: DashboardActivity | null): ActivityStatus => {
  if (!activity) return "belum_mulai";

  const normalized = normalizeActivityDurationStatus(activity);
  const endTimestamp = getEndOfDayTimestamp(activity.dueDate);
  const finishedTimestamp = activity.finishedAt ? new Date(activity.finishedAt).getTime() : null;
  const isFinishedLate = Boolean(
    normalized === "selesai" &&
    endTimestamp &&
    finishedTimestamp &&
    Number.isFinite(finishedTimestamp) &&
    finishedTimestamp > endTimestamp
  );

  if (normalized === "selesai") return isFinishedLate ? "terlambat" : "selesai";
  if (toBoolean(activity.isOverdue)) return "lewat_batas_waktu";
  if (normalized === "berjalan") return "berjalan";
  if (normalized === "jeda") return "jeda";
  return "belum_mulai";
};

const getStatusLabel = (status: string) => {
  const normalized = String(status || "").toLowerCase().replace(/\s+/g, "_");
  if (normalized === "berjalan") return "Berjalan";
  if (normalized === "jeda") return "Jeda";
  if (normalized === "selesai") return "Selesai";
  if (normalized === "terlambat") return "Terlambat";
  if (normalized === "lewat_batas_waktu") return "Lewat Batas Waktu";
  if (normalized === "belum_mulai" || normalized === "belum mulai") return "Belum Mulai";
  if (normalized === "draft") return "Belum Mulai";
  return toText(status, "Belum Mulai");
};

const getDuration = (activity: DashboardActivity | null | undefined, now: number) =>
  formatActivityDuration(calculateActivityDurationSeconds(activity || null, now));

const SummaryCard = ({
  label,
  value,
  helper,
  tone
}: {
  label: string;
  value: string | number;
  helper?: string;
  tone: "running" | "paused" | "done" | "danger" | "neutral";
}) => (
  <article className={`daily-dashboard-metric metric-${tone}`}>
    <span>{label}</span>
    <strong>{value}</strong>
    {helper ? <small>{helper}</small> : null}
  </article>
);

const StatusPill = ({ status }: { status: string }) => {
  const normalized = String(status).toLowerCase().replace(/\s+/g, "_");
  return <span className={`daily-status-pill status-${normalized}`}>{getStatusLabel(normalized)}</span>;
};

const getEndOfDayTimestamp = (value?: string | null) => {
  if (!value) return null;
  const parsed = new Date(value.includes("T") ? value : `${value}T23:59:59.999`);
  return Number.isNaN(parsed.getTime()) ? null : parsed.getTime();
};

const normalizeComparableText = (value?: string | null) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");

const isSameAssignmentActivity = (item: PriorityAssignment, activity?: DashboardActivity | null) => {
  if (!activity) return false;
  if (activity.assignmentId && Number(activity.assignmentId) === Number(item.id)) return true;
  const itemTitle = normalizeComparableText(item.title);
  const activityAssignmentTitle = normalizeComparableText(activity.assignmentTitle);
  return Boolean(itemTitle && activityAssignmentTitle && itemTitle === activityAssignmentTitle);
};

const getOpenAssignmentActivityStatus = (
  item: PriorityAssignment,
  activeActivity?: DashboardActivity | null,
  recentActivities: DashboardActivity[] = []
) => {
  const matchedActiveActivity = isSameAssignmentActivity(item, activeActivity) ? activeActivity : null;
  const matchedRecentActivity = recentActivities.find((activity) => isSameAssignmentActivity(item, activity));
  const candidateStatus = matchedActiveActivity?.activityStatus || matchedRecentActivity?.activityStatus || item.openActivityStatus;
  const normalized = String(candidateStatus || "").trim().toLowerCase().replace(/\s+/g, "_");

  if (normalized === "berjalan" || normalized === "running" || normalized === "jeda" || normalized === "paused") {
    return "berjalan";
  }

  return toBoolean(item.hasOpenActivity) ? "berjalan" : null;
};

const getPriorityAssignmentDisplayStatus = (
  item: PriorityAssignment,
  activeActivity?: DashboardActivity | null,
  recentActivities: DashboardActivity[] = []
) => {
  const normalized = String(item.status || "").trim().toLowerCase().replace(/\s+/g, "_");
  const isDoneStatus = ["selesai", "completed", "done", "tuntas"].includes(normalized);
  const openActivityStatus = getOpenAssignmentActivityStatus(item, activeActivity, recentActivities);
  const endTimestamp = getEndOfDayTimestamp(item.dueDate);
  const completedTimestamp = item.updatedAt ? new Date(item.updatedAt).getTime() : null;
  const isPastDue = Boolean(endTimestamp && Date.now() > endTimestamp);
  const isCompletedLate = Boolean(
    isDoneStatus &&
    endTimestamp &&
    completedTimestamp &&
    Number.isFinite(completedTimestamp) &&
    completedTimestamp > endTimestamp
  );

  if (openActivityStatus) {
    return toBoolean(item.isOverdue) || isPastDue ? "lewat_batas_waktu" : "berjalan";
  }

  if (isDoneStatus) return isCompletedLate ? "terlambat" : "selesai";
  if (toBoolean(item.isOverdue) || isPastDue) return "lewat_batas_waktu";
  return "berjalan";
};

const getPriorityAssignmentCardClass = (status: string) => {
  const normalized = String(status || "").trim().toLowerCase().replace(/\s+/g, "_");
  if (normalized === "lewat_batas_waktu") return "is-deadline-over";
  if (normalized === "terlambat") return "is-late-finished";
  if (normalized === "selesai") return "is-done";
  return "is-running";
};

const getPriorityAssignmentProgressText = (item: PriorityAssignment, displayStatus: string) => {
  const progress = Math.min(100, Math.max(0, Math.round(item.progress)));
  if (displayStatus === "selesai") return `${progress}% · Selesai`;
  if (displayStatus === "terlambat") return `${progress}% · Selesai terlambat`;
  if (displayStatus === "lewat_batas_waktu") return `${progress}% · Belum selesai`;
  return `${progress}% · Berjalan`;
};


const QuickAccess = ({ items }: { items: Array<{ label: string; to: string; helper: string }> }) => (
  <section className="daily-dashboard-card">
    <div className="daily-section-head">
      <div>
        <span>Akses Cepat</span>
        <h2>Navigasi kerja</h2>
      </div>
    </div>
    <div className="daily-quick-grid">
      {items.map((item) => (
        <Link key={item.to} to={item.to} className="daily-quick-link">
          <strong>{item.label}</strong>
          <small>{item.helper}</small>
        </Link>
      ))}
    </div>
  </section>
);

const EmptyBlock = ({ title, description }: { title: string; description: string }) => (
  <div className="daily-empty-block">
    <strong>{title}</strong>
    <p>{description}</p>
  </div>
);


type HomeMetricTone = "blue" | "green" | "orange" | "purple" | "rose";

type HomeMetricItem = {
  label: string;
  value: string | number;
  helper: string;
  tone: HomeMetricTone;
  icon: string;
  progress?: number;
};

const clampPercent = (value: number) => Math.min(100, Math.max(0, Math.round(value)));

const HomeMetricSparkline = ({ value }: { value: number }) => {
  const base = clampPercent(value || 0);
  const points = [-10, -3, -7, 4, 0, 8, 3, 12].map((offset) => clampPercent(base + offset));
  const coordinates = points
    .map((point, index) => {
      const x = (index / Math.max(points.length - 1, 1)) * 120;
      const y = 38 - (point / 100) * 30;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  const fillCoordinates = `0,42 ${coordinates} 120,42`;

  return (
    <svg className="daily-home-metric-sparkline" viewBox="0 0 120 42" preserveAspectRatio="none" aria-hidden="true">
      <polygon points={fillCoordinates} />
      <polyline points={coordinates} />
    </svg>
  );
};

const HomeMetricCard = ({ item }: { item: HomeMetricItem }) => {
  const progress = clampPercent(item.progress ?? 58);

  return (
    <article className={`daily-home-metric home-tone-${item.tone}`}>
      <div className="daily-home-metric-top">
        <span className="daily-home-metric-icon" aria-hidden="true">{item.icon}</span>
        <div>
          <b>{item.label}</b>
          <strong>{item.value}</strong>
        </div>
      </div>
      <div className="daily-home-metric-meta">
        <small>{item.helper}</small>
        <em>{progress}%</em>
      </div>
      <HomeMetricSparkline value={progress} />
    </article>
  );
};

const HomeProgressRing = ({ value, label, total }: { value: number; label: string; total: number }) => (
  <div className="daily-home-ring-wrap">
    <div className="daily-home-ring" style={{ ["--ring-value" as string]: `${clampPercent(value)}%` }}>
      <strong>{clampPercent(value)}%</strong>
      <span>{label}</span>
    </div>
    <div className="daily-home-ring-note">
      <b>{formatNumber(total)}</b>
      <span>Total penugasan</span>
    </div>
  </div>
);

const HomeTrendChart = ({ value }: { value: number }) => {
  const base = clampPercent(value);
  const points = [
    Math.max(18, base - 14),
    Math.max(20, base - 8),
    Math.max(22, base - 11),
    Math.max(26, base - 4),
    Math.max(30, base - 2),
    base
  ];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun'];
  const realisasiPoints = points.map((item, index) => `${index * 20},${100 - item}`).join(" ");
  const targetPoints = points.map((item, index) => `${index * 20},${100 - clampPercent(item + 8)}`).join(" ");
  const areaPoints = `0,100 ${realisasiPoints} 100,100`;

  return (
    <div className="daily-home-trend-chart" aria-label="Tren realisasi enam bulan terakhir">
      <div className="daily-home-chart-legend">
        <span className="is-target">Target</span>
        <span className="is-realization">Realisasi</span>
      </div>
      <div className="daily-home-trend-stage">
        <div className="daily-home-yaxis" aria-hidden="true">
          <span>100%</span>
          <span>75%</span>
          <span>50%</span>
          <span>25%</span>
          <span>0%</span>
        </div>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img">
          <polygon points={areaPoints} />
          <polyline className="target-line" points={targetPoints} />
          <polyline className="realization-line" points={realisasiPoints} />
          {points.map((item, index) => (
            <circle key={`${months[index]}-${item}`} cx={index * 20} cy={100 - item} r="1.9" />
          ))}
        </svg>
      </div>
      <div className="daily-home-trend-labels">
        {months.map((month, index) => (
          <span key={month}>{month}<b>{points[index]}%</b></span>
        ))}
      </div>
    </div>
  );
};

const getCalendarDays = (baseDate: Date) => {
  const year = baseDate.getFullYear();
  const month = baseDate.getMonth();
  const firstDay = new Date(year, month, 1);
  const mondayBasedStart = (firstDay.getDay() + 6) % 7;
  const start = new Date(year, month, 1 - mondayBasedStart);

  return Array.from({ length: 35 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return date;
  });
};

const HomeStatusLegend = () => (
  <div className="daily-home-status-legend" aria-label="Legenda status penugasan">
    <span className="legend-done">Tuntas</span>
    <span className="legend-running">Proses</span>
    <span className="legend-paused">Tertunda</span>
    <span className="legend-danger">Terlambat</span>
  </div>
);

const HomeCalendarCard = ({ date }: { date?: string | null }) => {
  const today = new Date();
  const baseDate = date ? new Date(date.includes("T") ? date : `${date}T00:00:00`) : today;
  const normalizedBase = Number.isNaN(baseDate.getTime()) ? today : baseDate;
  const monthLabel = normalizedBase.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
  const days = getCalendarDays(normalizedBase);

  return (
    <aside className="daily-home-side-card daily-home-calendar-card">
      <div className="daily-home-panel-head compact">
        <div>
          <h2>Kalender / Periode</h2>
        </div>
        <button type="button">Hari Ini</button>
      </div>
      <div className="daily-home-calendar-nav">
        <span>‹</span>
        <strong>{monthLabel}</strong>
        <span>›</span>
      </div>
      <div className="daily-home-calendar-grid calendar-weekdays">
        {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((day) => <span key={day}>{day}</span>)}
      </div>
      <div className="daily-home-calendar-grid">
        {days.map((day) => {
          const isCurrentMonth = day.getMonth() === normalizedBase.getMonth();
          const isToday = day.toDateString() === today.toDateString();
          const isMarked = isCurrentMonth && [3, 11, 18, 25].includes(day.getDate());
          return (
            <span key={day.toISOString()} className={`${isCurrentMonth ? "" : "is-muted"} ${isToday ? "is-today" : ""} ${isMarked ? "has-marker" : ""}`}>
              {day.getDate()}
            </span>
          );
        })}
      </div>
      <div className="daily-home-period-box">
        <span>Periode Aktif</span>
        <strong>Januari – Desember {normalizedBase.getFullYear()}</strong>
        <b>Aktif</b>
      </div>
    </aside>
  );
};

const HomeActivityTodayCard = ({ items }: { items: DashboardActivity[] }) => (
  <aside className="daily-home-side-card daily-home-today-card">
    <div className="daily-home-panel-head compact">
      <h2>Aktivitas Hari Ini</h2>
      <Link to="/kinerja/logbook">Lihat Semua</Link>
    </div>
    {items.length ? (
      <div className="daily-home-today-list">
        {items.slice(0, 4).map((item) => {
          const status = getStatus(item);
          return (
            <div key={item.id} className={`daily-home-today-item status-${status}`}>
              <span aria-hidden="true">{status === "selesai" ? "✓" : status === "jeda" ? "Ⅱ" : "•"}</span>
              <div>
                <strong>{item.activityTitle}</strong>
                <small>{item.assignmentTitle || "Tanpa penugasan"}</small>
              </div>
              <time>{formatTime(item.lastActivityAt || item.finishedAt || item.startedAt)}</time>
            </div>
          );
        })}
      </div>
    ) : (
      <EmptyBlock title="Belum ada aktivitas hari ini." description="Aktivitas terbaru akan tampil setelah timekeeper digunakan." />
    )}
    <Link to="/kinerja/logbook" className="daily-home-side-action">Buat Aktivitas Baru <span>+</span></Link>
  </aside>
);

const HomeShortcutGrid = ({ items }: { items: Array<{ label: string; to: string; helper: string; icon: string; tone: HomeMetricTone }> }) => (
  <section className="daily-home-shortcuts">
    <div className="daily-home-panel-head">
      <h2>Akses Cepat</h2>
    </div>
    <div className="daily-home-shortcut-grid">
      {items.map((item) => (
        <Link key={item.to} to={item.to} className={`daily-home-shortcut home-tone-${item.tone}`}>
          <span aria-hidden="true">{item.icon}</span>
          <strong>{item.label}</strong>
          <small>{item.helper}</small>
          <b>→</b>
        </Link>
      ))}
    </div>
  </section>
);

export const KinerjaBerandaDashboardPage = () => {
  const navigate = useNavigate();
  const [data, setData] = useState<DailyDashboardData>(emptyDashboard);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [localTimekeeperSession, setLocalTimekeeperSession] = useState<LocalTimekeeperSession | null>(() => readLocalTimekeeperSession());
  const [unitFilter, setUnitFilter] = useState(0);
  const [teamFilter, setTeamFilter] = useState(0);
  const [tick, setTick] = useState(Date.now());

  const loadDashboard = useCallback(async (silent = false) => {
    if (!silent) {
      setIsLoading(true);
    }
    setErrorMessage("");

    try {
      const response = await fetchKinerjaDailyWorkDashboard({
        unitId: unitFilter || undefined,
        teamId: teamFilter || undefined
      });
      setData(normalizeDashboard(response));
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || error?.message || "Beranda belum dapat dimuat.");
      setData((current) => (current.source ? current : emptyDashboard));
    } finally {
      if (!silent) {
        setIsLoading(false);
      }
    }
  }, [teamFilter, unitFilter]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      void loadDashboard(true);
    }, 15000);

    return () => window.clearInterval(interval);
  }, [loadDashboard]);

  useEffect(() => {
    let refreshTimer: number | undefined;

    const queueTimekeeperSync = () => {
      setLocalTimekeeperSession(readLocalTimekeeperSession());
      if (refreshTimer) window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => {
        void loadDashboard(true);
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
  }, [loadDashboard]);

  useEffect(() => {
    const timer = window.setInterval(() => setTick(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const isMonitoringMode = data.roleMode === "monitoring";
  const localActiveActivity = useMemo(
    () => buildLocalDashboardActivity(localTimekeeperSession, data.currentUser, tick),
    [data.currentUser, localTimekeeperSession, tick]
  );
  const activeActivity = localActiveActivity || data.employee.activeActivity;
  const recentActivities = useMemo(
    () => mergeActiveActivityIntoList(data.employee.recentActivities, activeActivity),
    [activeActivity, data.employee.recentActivities]
  );
  const monitoringTodayActivities = useMemo(
    () => mergeActiveActivityIntoList(data.monitoring.todayActivities, activeActivity),
    [activeActivity, data.monitoring.todayActivities]
  );
  const activeStatus = getStatus(activeActivity);
  const statusTotal = useMemo(
    () =>
      data.monitoring.statusDistribution.running +
      data.monitoring.statusDistribution.paused +
      data.monitoring.statusDistribution.finished,
    [data.monitoring.statusDistribution]
  );

  const employeeSummary = data.employee.assignmentSummary;
  const employeeTotalAssignments = Math.max(
    employeeSummary.activeAssignments + employeeSummary.completedThisMonth + employeeSummary.overdue,
    data.employee.priorityAssignments.length,
    0
  );
  const monitoringTotalActivities = Math.max(
    statusTotal,
    data.monitoring.realtimeSummary.running + data.monitoring.realtimeSummary.paused + data.monitoring.realtimeSummary.finishedToday,
    monitoringTodayActivities.length,
    0
  );
  const dashboardTotal = isMonitoringMode ? monitoringTotalActivities : employeeTotalAssignments;
  const dashboardCompleted = isMonitoringMode
    ? data.monitoring.realtimeSummary.finishedToday || data.monitoring.statusDistribution.finished
    : employeeSummary.completedThisMonth;
  const dashboardRunning = isMonitoringMode
    ? data.monitoring.realtimeSummary.running
    : employeeSummary.activeAssignments;
  const dashboardPaused = isMonitoringMode ? data.monitoring.realtimeSummary.paused : activeStatus === "jeda" ? 1 : 0;
  const dashboardOverdue = isMonitoringMode ? data.monitoring.realtimeSummary.overdue : employeeSummary.overdue;
  const dashboardProgress = dashboardTotal > 0 ? clampPercent((dashboardCompleted / Math.max(dashboardTotal, 1)) * 100) : 0;
  const dashboardRealization = clampPercent(dashboardProgress || (activeActivity ? 42 : 0));
  const dashboardActivities = isMonitoringMode ? monitoringTodayActivities : recentActivities;
  const dashboardAssignmentLink = isMonitoringMode ? "/kinerja/monitoring-assignment" : "/kinerja/assignment";
  const dashboardActivityLink = isMonitoringMode ? "/kinerja/monitoring-logbook" : "/kinerja/logbook";
  const dashboardMetrics: HomeMetricItem[] = [
    {
      label: isMonitoringMode ? "Selesai Hari Ini" : "Aktivitas Tuntas",
      value: dashboardCompleted,
      helper: isMonitoringMode ? "Tuntas pada hari ini" : "Selesai bulan ini",
      tone: "blue",
      icon: "↗",
      progress: dashboardProgress
    },
    {
      label: "Progress Kinerja",
      value: `${dashboardProgress}%`,
      helper: dashboardTotal > 0 ? `${dashboardCompleted} dari ${dashboardTotal} data` : "Belum ada data",
      tone: "green",
      icon: "✓",
      progress: dashboardProgress
    },
    {
      label: "Rata-rata Realisasi",
      value: `${dashboardRealization}%`,
      helper: activeActivity ? "Aktivitas berjalan terpantau" : "Berdasarkan data tersedia",
      tone: "orange",
      icon: "◎",
      progress: dashboardRealization
    },
    {
      label: isMonitoringMode ? "Aktivitas Aktif" : "Penugasan Aktif",
      value: dashboardRunning,
      helper: isMonitoringMode ? "Sedang berjalan" : "Belum selesai",
      tone: "purple",
      icon: "👥",
      progress: dashboardTotal > 0 ? (dashboardRunning / Math.max(dashboardTotal, 1)) * 100 : 0
    },
    {
      label: isMonitoringMode ? "Perlu Perhatian" : "Deadline Hari Ini",
      value: isMonitoringMode ? dashboardOverdue : employeeSummary.dueToday,
      helper: isMonitoringMode ? "Lewat batas waktu" : "Perlu diprioritaskan",
      tone: "rose",
      icon: "!",
      progress: isMonitoringMode
        ? (dashboardOverdue / Math.max(dashboardTotal, 1)) * 100
        : (employeeSummary.dueToday / Math.max(dashboardTotal, 1)) * 100
    }
  ];
  const dashboardLegend = [
    { label: "Selesai", value: dashboardCompleted, tone: "done" },
    { label: "Proses", value: dashboardRunning, tone: "running" },
    { label: "Tertunda", value: dashboardPaused, tone: "paused" },
    { label: "Terlambat", value: dashboardOverdue, tone: "danger" }
  ];
  const shortcutItems = isMonitoringMode
    ? [
        { label: "Manajemen Kinerja", to: "/kinerja/dashboard", helper: "Pantau sasaran dan capaian", icon: "▥", tone: "blue" as const },
        { label: "Ruang Kerja", to: "/kinerja/timekeeper", helper: "Lihat aktivitas tim", icon: "👥", tone: "green" as const },
        { label: "Monitoring & Evaluasi", to: "/kinerja/monitoring-terpadu", helper: "Pantau capaian kinerja", icon: "◔", tone: "purple" as const },
        { label: "Laporan", to: "/kinerja/activity-report", helper: "Unduh laporan kinerja", icon: "▤", tone: "orange" as const }
      ]
    : [
        { label: "Manajemen Kinerja", to: "/kinerja/dashboard", helper: "Kelola aktivitas dan target", icon: "▥", tone: "blue" as const },
        { label: "Ruang Kerja", to: "/kinerja/timekeeper", helper: "Input realisasi dan aktivitas", icon: "👥", tone: "green" as const },
        { label: "Monitoring & Evaluasi", to: "/kinerja/monitoring-terpadu", helper: "Lihat progres kinerja", icon: "◔", tone: "purple" as const },
        { label: "Laporan", to: "/kinerja/activity-report", helper: "Lihat rekap kinerja", icon: "▤", tone: "orange" as const }
      ];

  if (isLoading && !data.source) {
    return (
      <div className="daily-dashboard-page">
        <PageState
          variant="loading"
          title="Memuat Beranda"
          description="Sedang membaca aktivitas, penugasan, dan monitoring hari ini dari database."
        />
      </div>
    );
  }

  return (
    <div className="daily-dashboard-page daily-home-page">
      {errorMessage ? (
        <div className="daily-dashboard-alert">
          <strong>Beranda belum dapat diperbarui.</strong>
          <span>{errorMessage}</span>
        </div>
      ) : null}

      <section className="daily-home-hero">
        <div className="daily-home-hero-copy">
          <span>Halaman Beranda</span>
          <h1>{getGreeting()}, {data.currentUser.fullName} 👋</h1>
          <p>Berikut ringkasan kinerja dan aktivitas Anda hari ini.</p>
          <small>{isMonitoringMode ? "Mode monitoring terpadu" : `${data.currentUser.unitName} · ${data.currentUser.positionName}`}</small>
        </div>
        <div className="daily-home-hero-actions">
          {isMonitoringMode ? (
            <div className="daily-home-filterbar">
              <label>
                <span>Unit/Bidang</span>
                <select value={unitFilter} onChange={(event) => setUnitFilter(toNumber(event.target.value))}>
                  <option value={0}>Semua Unit/Bidang</option>
                  {data.lookups.units.map((item) => (
                    <option key={item.id} value={item.id}>{item.name}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>Tim Kerja</span>
                <select value={teamFilter} onChange={(event) => setTeamFilter(toNumber(event.target.value))}>
                  <option value={0}>Semua Tim Kerja</option>
                  {data.lookups.teams.map((item) => (
                    <option key={item.id} value={item.id}>{item.name}</option>
                  ))}
                </select>
              </label>
            </div>
          ) : null}
          <ActionDropdown
            items={[
              { label: "Tambah Aktivitas", icon: "＋", tone: "primary", onClick: () => navigate("/kinerja/logbook") },
              { label: "Lihat Penugasan", icon: "▤", tone: "default", onClick: () => navigate(dashboardAssignmentLink) },
              { label: "Lihat Laporan", icon: "↗", tone: "default", onClick: () => navigate("/kinerja/activity-report") }
            ]}
          />
        </div>
      </section>

      <section className="daily-home-metric-section" aria-label="Statistik utama">
        <div className="daily-home-section-toolbar">
          <div>
            <h2>Statistik Utama</h2>
            <p>Ringkasan capaian utama pada periode aktif.</p>
          </div>
          <button type="button" aria-label="Filter statistik bulan ini">Bulan Ini</button>
        </div>
        <div className="daily-home-metrics">
          {dashboardMetrics.map((item) => (
            <HomeMetricCard key={item.label} item={item} />
          ))}
        </div>
      </section>

      <section className="daily-home-layout">
        <div className="daily-home-main">
          <div className="daily-home-analytics-grid">
            <article className="daily-home-card daily-home-progress-card">
              <div className="daily-home-panel-head">
                <h2>Progress Kinerja per Kategori</h2>
                <Link to={dashboardAssignmentLink}>Lihat Detail Kategori</Link>
              </div>
              <div className="daily-home-progress-body">
                <HomeProgressRing value={dashboardProgress} label="Rata-rata keseluruhan" total={dashboardTotal} />
                <div className="daily-home-legend">
                  {dashboardLegend.map((item) => {
                    const percent = dashboardTotal > 0 ? clampPercent((item.value / Math.max(dashboardTotal, 1)) * 100) : 0;
                    return (
                      <div key={item.label} className={`legend-${item.tone}`}>
                        <span>{item.label}</span>
                        <b>{percent}% ({formatNumber(item.value)})</b>
                      </div>
                    );
                  })}
                </div>
              </div>
            </article>

            <article className="daily-home-card daily-home-trend-card">
              <div className="daily-home-panel-head">
                <h2>Tren Realisasi</h2>
                <span>6 Bulan Terakhir</span>
              </div>
              <HomeTrendChart value={dashboardRealization} />
            </article>

            <article className="daily-home-card daily-home-status-card">
              <div className="daily-home-panel-head">
                <h2>{isMonitoringMode ? "Status Penugasan Tim" : "Status Penugasan Saya"}</h2>
                <Link to={dashboardAssignmentLink}>Lihat Semua</Link>
              </div>
              {isMonitoringMode ? (
                monitoringTodayActivities.length ? (
                  <div className="daily-home-status-list">
                    {monitoringTodayActivities.slice(0, 5).map((item) => {
                      const status = getStatus(item);
                      return (
                        <div key={item.id} className={`daily-home-status-row status-${status}`}>
                          <span>{item.employeeName?.slice(0, 1) || "P"}</span>
                          <div>
                            <strong>{item.employeeName}</strong>
                            <small>{item.teamName || item.unitName}</small>
                          </div>
                          <div className="daily-home-status-meter"><i style={{ width: status === "selesai" ? "100%" : status === "berjalan" ? "72%" : "44%" }} /></div>
                          <b>{getStatusLabel(status)}</b>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <EmptyBlock title="Belum ada status pegawai hari ini." description="Status akan muncul setelah aktivitas timekeeper dimulai." />
                )
              ) : data.employee.priorityAssignments.length ? (
                <div className="daily-home-status-list">
                  {data.employee.priorityAssignments.slice(0, 5).map((item) => {
                    const displayStatus = getPriorityAssignmentDisplayStatus(item, activeActivity, recentActivities);
                    const progress = Math.min(100, Math.max(0, Math.round(item.progress)));
                    return (
                      <div key={item.id} className={`daily-home-status-row status-${displayStatus}`}>
                        <span>{item.title.slice(0, 1)}</span>
                        <div>
                          <strong>{item.title}</strong>
                          <small>{item.teamName || "Tanpa tim"} · {formatShortDate(item.dueDate)}</small>
                        </div>
                        <div className="daily-home-status-meter"><i style={{ width: `${progress}%` }} /></div>
                        <b>{progress}%</b>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <EmptyBlock title="Belum ada penugasan aktif." description="Penugasan prioritas akan tampil saat tersedia." />
              )}
              <HomeStatusLegend />
            </article>
          </div>

          <HomeShortcutGrid items={shortcutItems} />
        </div>

        <div className="daily-home-sidebar">
          <HomeCalendarCard date={data.date} />
          <HomeActivityTodayCard items={dashboardActivities} />
        </div>
      </section>
    </div>
  );

};
