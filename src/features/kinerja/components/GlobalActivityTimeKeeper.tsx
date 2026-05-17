import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { createNativeTimekeeperAdditionalAssignment, deleteKinerjaLogbook, fetchKinerjaTimekeeperRealizationSummary, fetchKinerjaTimekeeperState, finishKinerjaTimekeeperActivity, pauseActiveKinerjaTimekeeper, pauseActiveKinerjaTimekeeperOnExit, pauseKinerjaTimekeeperActivity, resumeKinerjaTimekeeperActivity, startKinerjaTimekeeperActivity } from "@/features/kinerja/api/kinerjaApi";
import { useAuth } from "@/features/auth/context/AuthContext";
import { useToast } from "@/shared/components/ToastProvider";
import { KinerjaAssignmentRecord, KinerjaLogbookPayload, KinerjaLogbookRecord, KinerjaUnit } from "@/shared/types";
import { calculateActivityDurationSeconds, formatActivityDuration } from "@/features/kinerja/utils/activityDuration";
import { useAutoRefresh } from "@/shared/hooks/useAutoRefresh";
import { notifyActivitySessionChanged, subscribeActivitySessionChanged } from "@/features/kinerja/services/activitySessionStore";
import "@/features/kinerja/styles/kinerja.css";

type TimerStatus = "idle" | "running" | "paused";

type FloatingPosition = {
  x: number;
  y: number;
};

type StoredTimerSession = {
  logbookId?: number | null;
  assignmentId: number;
  assignmentTitle: string;
  employeeId: number;
  startedAt: string;
  pausedAt?: string | null;
  finishedAt?: string | null;
  totalPausedSeconds?: number;
  serverNow?: string | null;
  activeDurationSeconds?: number | null;
  currentStartedAt: string | null;
  accumulatedSeconds: number;
  status: TimerStatus;
  startTime: string;
  activityDate: string;
  savedActivity?: string;
  savedVolume?: string;
  savedUnitId?: number | null;
  pausedByExit?: boolean;
};

type FinishForm = {
  activity: string;
  volume: string;
  unitId: number | null;
};

const STORAGE_KEY = "bps-kinerja-global-activity-timekeeper-v1";
const PAUSED_STORAGE_KEY = "bps-kinerja-global-activity-timekeeper-paused-v1";
const POSITION_KEY = "bps-kinerja-global-activity-timekeeper-position-v1";
const MINIMIZED_KEY = "bps-kinerja-global-activity-timekeeper-minimized-v1";
const DESKTOP_LAYOUT_VERSION_KEY = "bps-kinerja-global-activity-timekeeper-desktop-layout-v2";
const EXIT_RESTORE_KEY = "bps-kinerja-timekeeper-refresh-restore-v1";
const AUTO_PAUSE_LIMIT_SECONDS = 5 * 60 * 60;
const AUTO_PAUSE_WARNING_SECONDS = 30;
const AUTO_PAUSE_SNOOZE_MS = 5 * 60 * 60 * 1000;
const AUTO_PAUSE_SNOOZE_KEY = "bps-kinerja-timekeeper-auto-pause-snooze-v1";



const defaultPosition: FloatingPosition = {
  x: Math.max(24, window.innerWidth - 424),
  y: 88
};

const pad = (value: number) => String(value).padStart(2, "0");

const getLocalDate = (date = new Date()) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

const getLocalTime = (date = new Date()) =>
  `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;

const formatTimekeeperDateLabel = (value?: string | null) => {
  if (!value) return "tanpa tanggal";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value);

  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).format(parsed);
};

const formatMinutes = (seconds: number) => `${Math.max(0, Math.round(seconds / 60)).toLocaleString("id-ID")} menit`;


const toDateOnlyTimestamp = (value?: string | null, boundary: "start" | "end" = "start") => {
  if (!value) return null;

  const text = String(value).trim();
  const dateOnlyMatch = text.match(/^(\d{4})-(\d{2})-(\d{2})/);

  if (dateOnlyMatch) {
    const [, year, month, day] = dateOnlyMatch;
    const parsed = new Date(
      Number(year),
      Number(month) - 1,
      Number(day),
      boundary === "end" ? 23 : 0,
      boundary === "end" ? 59 : 0,
      boundary === "end" ? 59 : 0,
      boundary === "end" ? 999 : 0
    ).getTime();
    return Number.isFinite(parsed) ? parsed : null;
  }

  const parsed = new Date(text).getTime();
  return Number.isFinite(parsed) ? parsed : null;
};

const getDeadlineTimestamp = (value?: string | null) => toDateOnlyTimestamp(value, "end");

const getTodayDateOnlyTimestamp = () => toDateOnlyTimestamp(getLocalDate(), "start") || Date.now();

const getReferenceDateOnlyTimestamp = (serverNow?: string | null) => {
  if (!serverNow) return getTodayDateOnlyTimestamp();

  const parsed = new Date(serverNow);
  if (!Number.isFinite(parsed.getTime())) return getTodayDateOnlyTimestamp();

  return toDateOnlyTimestamp(
    `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())}`,
    "start"
  ) || parsed.getTime();
};

const isAssignmentFinishedForTimekeeper = (item: KinerjaAssignmentRecord) => {
  const normalizedStatus = String(item.status || "").trim().toLowerCase();
  return Number(item.progress || 0) >= 100 || normalizedStatus === "selesai" || normalizedStatus === "completed" || normalizedStatus === "done";
};

const isAssignmentOverdueForTimekeeper = (item: KinerjaAssignmentRecord, todayTimestamp = getTodayDateOnlyTimestamp()) => {
  const endTimestamp = toDateOnlyTimestamp(item.endDate || null, "end");
  return Boolean(endTimestamp && todayTimestamp > endTimestamp && !isAssignmentFinishedForTimekeeper(item));
};

const getTimekeeperAssignmentBadge = (item: KinerjaAssignmentRecord, todayTimestamp = getTodayDateOnlyTimestamp()) => {
  if (isAssignmentFinishedForTimekeeper(item)) return "Selesai";
  if (isAssignmentOverdueForTimekeeper(item, todayTimestamp)) return "Lewat jadwal";

  const startTimestamp = toDateOnlyTimestamp(item.startDate || null, "start");
  const endTimestamp = toDateOnlyTimestamp(item.endDate || null, "end");

  if (startTimestamp && todayTimestamp < startTimestamp) return "Belum mulai";
  if (endTimestamp && todayTimestamp <= endTimestamp) return "Aktif";

  return item.status || "Aktif";
};

const hasAssignmentStartedForTimekeeper = (item: KinerjaAssignmentRecord, todayTimestamp = getTodayDateOnlyTimestamp()) => {
  const startTimestamp = toDateOnlyTimestamp(item.startDate || null, "start");
  if (!startTimestamp) return true;

  return todayTimestamp >= startTimestamp;
};

const isAssignmentSwitchCandidateForTimekeeper = (item: KinerjaAssignmentRecord, _todayTimestamp = getTodayDateOnlyTimestamp()) =>
  !isAssignmentFinishedForTimekeeper(item);

const isAssignmentSelectableForTimekeeper = (item: KinerjaAssignmentRecord, todayTimestamp = getTodayDateOnlyTimestamp()) =>
  hasAssignmentStartedForTimekeeper(item, todayTimestamp) && isAssignmentSwitchCandidateForTimekeeper(item, todayTimestamp);

const filterAssignmentsForSwitchPanel = (
  rows: KinerjaAssignmentRecord[],
  activeAssignmentId: number | null | undefined,
  referenceTimestamp = getTodayDateOnlyTimestamp()
) => rows.filter((item) =>
  item.id !== activeAssignmentId && isAssignmentSelectableForTimekeeper(item, referenceTimestamp)
);

const markAssignmentCompletedLocally = (rows: KinerjaAssignmentRecord[], assignmentId: number) =>
  rows.map((item) => item.id === assignmentId ? { ...item, progress: 100, status: "selesai" } : item);

const getAssignmentTargetUnitId = (assignment?: KinerjaAssignmentRecord | null) => {
  const raw = assignment?.targetUnitId;
  const parsed = raw == null ? null : Number(raw);
  return parsed && Number.isFinite(parsed) && parsed > 0 ? parsed : null;
};

const getAssignmentTargetUnitName = (assignment?: KinerjaAssignmentRecord | null) =>
  String(assignment?.targetUnitName || "").trim();

const parseLocalizedNumber = (value: string | number | null | undefined) => {
  const raw = String(value ?? "").trim();
  if (!raw) return 0;

  const normalized = raw.includes(",")
    ? raw.replace(/\./g, "").replace(",", ".")
    : raw.replace(/[^0-9.-]/g, "");

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
};

const formatDecimal = (value: number) =>
  value.toLocaleString("id-ID", {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2
  });

const getSessionElapsedSeconds = (timerSession: StoredTimerSession | null, nowTimestamp = Date.now()) =>
  calculateActivityDurationSeconds(timerSession, nowTimestamp);

const readStoredJson = <T,>(key: string, fallback: T): T => {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

type AutoPauseSnoozeMap = Record<string, number>;

const getAutoPauseSessionKey = (timerSession: StoredTimerSession) =>
  String(timerSession.logbookId || `${timerSession.assignmentId}-${timerSession.startedAt}`);

const readAutoPauseSnoozeMap = () => readStoredJson<AutoPauseSnoozeMap>(AUTO_PAUSE_SNOOZE_KEY, {});

const getAutoPauseSnoozeUntil = (sessionKey: string) => Number(readAutoPauseSnoozeMap()[sessionKey] || 0);

const setAutoPauseSnoozeUntil = (sessionKey: string, timestamp: number) => {
  try {
    const snoozeMap = readAutoPauseSnoozeMap();
    snoozeMap[sessionKey] = timestamp;
    window.localStorage.setItem(AUTO_PAUSE_SNOOZE_KEY, JSON.stringify(snoozeMap));
  } catch {
    // Abaikan kegagalan cache lokal; popup tetap dapat tampil pada sesi berikutnya.
  }
};

const clearAutoPauseSnooze = (sessionKey: string) => {
  try {
    const snoozeMap = readAutoPauseSnoozeMap();
    delete snoozeMap[sessionKey];
    window.localStorage.setItem(AUTO_PAUSE_SNOOZE_KEY, JSON.stringify(snoozeMap));
  } catch {
    // Abaikan kegagalan cache lokal.
  }
};

const clampPosition = (position: FloatingPosition): FloatingPosition => ({
  x: Math.min(Math.max(12, position.x), Math.max(12, window.innerWidth - 424)),
  y: Math.min(Math.max(72, position.y), Math.max(72, window.innerHeight - 96))
});

const createRunningSession = (assignment: KinerjaAssignmentRecord, employeeId: number): StoredTimerSession => {
  const startedAt = new Date();

  return {
    assignmentId: assignment.id,
    assignmentTitle: assignment.title,
    employeeId,
    startedAt: startedAt.toISOString(),
    currentStartedAt: startedAt.toISOString(),
    accumulatedSeconds: 0,
    status: "running",
    startTime: getLocalTime(startedAt),
    activityDate: getLocalDate(startedAt)
  };
};


const createSessionFromLogbook = (record: KinerjaLogbookRecord): StoredTimerSession | null => {
  if (!record.assignmentId || !record.employeeId) return null;

  const statusText = String(record.activityStatus || record.status || "").toLowerCase() === "dijeda"
    ? "jeda"
    : String(record.activityStatus || record.status || "").toLowerCase();
  if (statusText !== "berjalan" && statusText !== "jeda") return null;

  const status: TimerStatus = statusText === "berjalan" ? "running" : "paused";
  const startedAt = record.startedAt || record.createdAt || new Date().toISOString();
  const baseSeconds = Math.max(
    0,
    Math.floor(Number(record.activeDurationSeconds ?? (record.durationMinutes || 0) * 60) || 0)
  );

  return {
    logbookId: record.id,
    assignmentId: record.assignmentId,
    assignmentTitle: record.assignmentTitle || record.activity || "Aktivitas",
    employeeId: record.employeeId,
    startedAt,
    pausedAt: record.pausedAt || null,
    finishedAt: record.finishedAt || null,
    totalPausedSeconds: Number(record.totalPausedSeconds || 0),
    serverNow: record.serverNow || null,
    activeDurationSeconds: baseSeconds,
    currentStartedAt: status === "running" ? record.serverNow || startedAt : null,
    accumulatedSeconds: baseSeconds,
    status,
    startTime: record.startTime || getLocalTime(new Date(startedAt)),
    activityDate: record.activityDate || getLocalDate(new Date(startedAt)),
    savedActivity: record.activity || undefined,
    savedVolume: record.volume !== null && record.volume !== undefined ? String(record.volume) : undefined,
    savedUnitId: record.unitId ?? null
  };
};

const pauseSession = (session: StoredTimerSession): StoredTimerSession => {
  const pausedAt = session.status === "paused" && session.pausedAt ? session.pausedAt : new Date().toISOString();
  const elapsedSeconds = getSessionElapsedSeconds({ ...session, pausedAt, status: "paused" });

  return {
    ...session,
    pausedAt,
    serverNow: pausedAt,
    activeDurationSeconds: elapsedSeconds,
    accumulatedSeconds: elapsedSeconds,
    currentStartedAt: null,
    status: "paused"
  };
};

const resumeSession = (session: StoredTimerSession): StoredTimerSession => {
  const resumedAt = new Date().toISOString();

  return {
    ...session,
    pausedAt: null,
    serverNow: resumedAt,
    currentStartedAt: resumedAt,
    status: "running"
  };
};

const normalizePausedSessions = (sessions: Record<number, StoredTimerSession>) =>
  Object.fromEntries(
    Object.entries(sessions).map(([assignmentId, storedSession]) => [
      assignmentId,
      pauseSession(storedSession)
    ])
  ) as Record<number, StoredTimerSession>;


const buildSessionsFromDatabase = (records: KinerjaLogbookRecord[], employeeId: number) => {
  const sessions = records
    .map(createSessionFromLogbook)
    .filter((item): item is StoredTimerSession => Boolean(item && item.employeeId === employeeId && item.assignmentId));

  const runningSession = sessions.find((item) => item.status === "running") || null;
  const primarySession = runningSession || sessions[0] || null;
  const paused: Record<number, StoredTimerSession> = {};

  sessions.forEach((item) => {
    if (!primarySession || item.logbookId === primarySession.logbookId) return;
    paused[item.assignmentId] = item.status === "running" ? pauseSession(item) : item;
  });

  return { primarySession, pausedSessions: paused };
};

const readActiveSession = () => readStoredJson<StoredTimerSession | null>(STORAGE_KEY, null);

const readPausedSessions = () => normalizePausedSessions(
  readStoredJson<Record<number, StoredTimerSession>>(PAUSED_STORAGE_KEY, {})
);

type ExitRestoreSnapshot = {
  logbookId?: number | null;
  assignmentId: number;
  employeeId: number;
  createdAt: number;
};

const writeExitRestoreSnapshot = (timerSession: StoredTimerSession) => {
  if (!timerSession.logbookId) return;

  try {
    window.sessionStorage.setItem(
      EXIT_RESTORE_KEY,
      JSON.stringify({
        logbookId: timerSession.logbookId,
        assignmentId: timerSession.assignmentId,
        employeeId: timerSession.employeeId,
        createdAt: Date.now()
      } satisfies ExitRestoreSnapshot)
    );
  } catch {
    // Session storage hanya dipakai untuk membedakan refresh dari tutup tab/browser.
  }
};

const consumeExitRestoreSnapshot = () => {
  try {
    const raw = window.sessionStorage.getItem(EXIT_RESTORE_KEY);
    window.sessionStorage.removeItem(EXIT_RESTORE_KEY);
    return raw ? JSON.parse(raw) as ExitRestoreSnapshot : null;
  } catch {
    return null;
  }
};

const isReloadNavigation = () => {
  const [navigation] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];

  if (navigation?.type) {
    return navigation.type === "reload";
  }

  const legacyNavigation = (performance as Performance & { navigation?: { type?: number } }).navigation;
  return legacyNavigation?.type === 1;
};

const getUnfinishedSessionForAssignment = (
  assignmentId: number,
  activeSession: StoredTimerSession | null,
  pausedSessions: Record<number, StoredTimerSession>
) => {
  if (activeSession?.assignmentId === assignmentId) return activeSession;
  return pausedSessions[assignmentId] || null;
};

const getCreatedLogbookId = (response: unknown) => {
  const payload = response as any;
  return Number(payload?.data?.id || payload?.id || 0) || null;
};

const activateUnfinishedOrCreateSession = (
  assignment: KinerjaAssignmentRecord,
  employeeId: number,
  activeSession: StoredTimerSession | null,
  pausedSessions: Record<number, StoredTimerSession>
) => {
  const nextPausedSessions = { ...pausedSessions };

  if (activeSession && activeSession.assignmentId !== assignment.id) {
    const pausedActiveSession = pauseSession(activeSession);
    nextPausedSessions[pausedActiveSession.assignmentId] = pausedActiveSession;
  }

  const unfinishedSession = getUnfinishedSessionForAssignment(assignment.id, activeSession, nextPausedSessions);
  delete nextPausedSessions[assignment.id];

  if (unfinishedSession) {
    return {
      nextSession: unfinishedSession.status === "running" ? unfinishedSession : resumeSession(unfinishedSession),
      nextPausedSessions,
      reusedUnfinishedSession: true,
      pausedPreviousSession: Boolean(activeSession && activeSession.assignmentId !== assignment.id)
    };
  }

  return {
    nextSession: createRunningSession(assignment, employeeId),
    nextPausedSessions,
    reusedUnfinishedSession: false,
    pausedPreviousSession: Boolean(activeSession && activeSession.assignmentId !== assignment.id)
  };
};

export const GlobalActivityTimeKeeper = () => {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const currentEmployeeId = Number(user?.employeeId || 0);
  const [assignments, setAssignments] = useState<KinerjaAssignmentRecord[]>([]);
  const [availableAssignments, setAvailableAssignments] = useState<KinerjaAssignmentRecord[]>([]);
  const [units, setUnits] = useState<KinerjaUnit[]>([]);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<number>(0);
  const [session, setSession] = useState<StoredTimerSession | null>(() => readStoredJson<StoredTimerSession | null>(STORAGE_KEY, null));
  const [pausedSessions, setPausedSessions] = useState<Record<number, StoredTimerSession>>(() => readPausedSessions());
  const [position, setPosition] = useState<FloatingPosition>(() => clampPosition(readStoredJson<FloatingPosition>(POSITION_KEY, defaultPosition)));
  const [isMinimized, setIsMinimized] = useState(() => {
    const storedValue = window.localStorage.getItem(MINIMIZED_KEY);
    return storedValue === null ? true : storedValue === "true";
  });
  const [isDetailMode, setIsDetailMode] = useState(false);
  const [panelMode, setPanelMode] = useState<"switch" | "new-task" | "switch-choice" | null>(null);
  const [switchAssignmentsSnapshot, setSwitchAssignmentsSnapshot] = useState<KinerjaAssignmentRecord[]>([]);
  const [serverReferenceTimestamp, setServerReferenceTimestamp] = useState(() => getTodayDateOnlyTimestamp());
  const [assignmentSearch, setAssignmentSearch] = useState("");
  const [pendingSwitchAssignmentId, setPendingSwitchAssignmentId] = useState<number | null>(null);
  const [newTaskMeta, setNewTaskMeta] = useState<{ unitId: number | null; teamId: number | null }>({
    unitId: null,
    teamId: null
  });
  const [finishForm, setFinishForm] = useState<FinishForm>({
    activity: "",
    volume: "",
    unitId: null
  });
  const [additionalForm, setAdditionalForm] = useState({
    activity: "",
    targetVolume: ""
  });
  const [isAdditionalSwitchOpen, setIsAdditionalSwitchOpen] = useState(true);
  const [realizationSummary, setRealizationSummary] = useState({
    previousRealization: 0,
    target: 0
  });
  const [isSaving, setIsSaving] = useState(false);
  const [nowTick, setNowTick] = useState(Date.now());
  const [autoPausePrompt, setAutoPausePrompt] = useState<{ sessionKey: string; openedAt: number } | null>(null);
  const [autoPauseCountdown, setAutoPauseCountdown] = useState(AUTO_PAUSE_WARNING_SECONDS);
  const [isAutoPauseProcessing, setIsAutoPauseProcessing] = useState(false);
  const dragState = useRef<{ startX: number; startY: number; originX: number; originY: number } | null>(null);
  const miniDragMovedRef = useRef(false);
  const sessionRef = useRef<StoredTimerSession | null>(session);
  const exitPauseSentRef = useRef(false);
  const autoPauseSessionKeyRef = useRef<string | null>(null);
  const activityFieldRef = useRef<HTMLTextAreaElement | null>(null);
  const volumeFieldRef = useRef<HTMLInputElement | null>(null);
  const unitFieldRef = useRef<HTMLSelectElement | null>(null);
  const finishFormDirtyRef = useRef(false);

  const markFinishFormDirty = useCallback(() => {
    finishFormDirtyRef.current = true;
  }, []);

  const clearFinishFormDirty = useCallback(() => {
    finishFormDirtyRef.current = false;
  }, []);

  const ensureDefaultPauseVolume = useCallback(() => {
    setFinishForm((current) => {
      const rawValue = String(current.volume ?? "").trim();
      if (rawValue) return current;
      return { ...current, volume: "1" };
    });
  }, []);

  const selectableAssignments = useMemo(
    () => availableAssignments.filter((item) => isAssignmentSelectableForTimekeeper(item, serverReferenceTimestamp)),
    [availableAssignments, serverReferenceTimestamp]
  );

  const selectedAssignment = useMemo(
    () => selectableAssignments.find((item) => item.id === selectedAssignmentId) || null,
    [selectableAssignments, selectedAssignmentId]
  );

  const activeAssignment = useMemo(
    () => assignments.find((item) => item.id === session?.assignmentId) || null,
    [assignments, session?.assignmentId]
  );

  const targetFromAssignment = activeAssignment?.outputTarget || selectedAssignment?.outputTarget || "-";
  const targetValue = useMemo(() => parseLocalizedNumber(targetFromAssignment), [targetFromAssignment]);
  const currentRealizationValue = useMemo(() => parseLocalizedNumber(finishForm.volume), [finishForm.volume]);
  const totalRealizationAfterInput = realizationSummary.previousRealization + currentRealizationValue;
  const realizationRemaining = Math.max(0, targetValue - totalRealizationAfterInput);
  const isBelowTarget = targetValue > 0 && totalRealizationAfterInput < targetValue;
  const willExceedTarget = targetValue > 0 && totalRealizationAfterInput > targetValue;
  const assignmentForRealization = activeAssignment || selectedAssignment || null;
  const assignmentTargetUnitId = getAssignmentTargetUnitId(assignmentForRealization);
  const assignmentTargetUnitName = getAssignmentTargetUnitName(assignmentForRealization);
  const effectiveFinishUnitId = assignmentTargetUnitId ?? finishForm.unitId;
  const hasReachedTarget = targetValue > 0 && totalRealizationAfterInput + 0.000001 >= targetValue;
  const finishButtonDisabledReason = !session
    ? "Belum ada aktivitas aktif"
    : !finishForm.activity.trim()
      ? "Lengkapi uraian aktivitas terlebih dahulu"
      : currentRealizationValue <= 0
        ? "Isi volume realisasi terlebih dahulu"
        : !effectiveFinishUnitId
          ? "Satuan penugasan belum tersedia"
          : targetValue <= 0
            ? "Target penugasan belum valid"
            : !hasReachedTarget
              ? `Tombol aktif setelah realisasi mencapai target ${formatDecimal(targetValue)}`
              : "";
  const canCompleteActivity = Boolean(session && !isSaving && !finishButtonDisabledReason);

  const elapsedSeconds = useMemo(() => getSessionElapsedSeconds(session, nowTick), [nowTick, session]);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  const pausedSessionList = useMemo(
    () => Object.values(pausedSessions).filter((item) => item.employeeId === currentEmployeeId),
    [currentEmployeeId, pausedSessions]
  );

  const availableAssignmentIds = useMemo(
    () => new Set(selectableAssignments.map((item) => item.id)),
    [selectableAssignments]
  );

  const visiblePausedSessionList = useMemo(
    () => pausedSessionList.filter((item) => availableAssignmentIds.has(item.assignmentId)),
    [availableAssignmentIds, pausedSessionList]
  );

  const selectedUnfinishedSession = useMemo(
    () => selectedAssignment
      ? getUnfinishedSessionForAssignment(selectedAssignment.id, session, pausedSessions)
      : null,
    [pausedSessions, selectedAssignment, session]
  );

  const startButtonLabel = selectedUnfinishedSession
    ? selectedUnfinishedSession.status === "running" ? "Aktivitas Sedang Berjalan" : "Lanjutkan Aktivitas"
    : "Mulai Aktivitas Baru";

  const sessionLabel = session?.assignmentTitle || activeAssignment?.title || "Belum ada aktivitas berjalan";
  const isActive = Boolean(session && session.status !== "idle");

  const persistSession = useCallback((nextSession: StoredTimerSession | null) => {
    setSession(nextSession);

    if (nextSession) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextSession));
      notifyActivitySessionChanged("floating", "state");
      return;
    }

    window.localStorage.removeItem(STORAGE_KEY);
    notifyActivitySessionChanged("floating", "state");
  }, []);

  const persistPausedSessions = useCallback((nextPausedSessions: Record<number, StoredTimerSession>) => {
    const normalizedPausedSessions = normalizePausedSessions(nextPausedSessions);
    setPausedSessions(normalizedPausedSessions);
    window.localStorage.setItem(PAUSED_STORAGE_KEY, JSON.stringify(normalizedPausedSessions));
    notifyActivitySessionChanged("floating", "state");
  }, []);

  const applyTimekeeperState = useCallback((state: Awaited<ReturnType<typeof fetchKinerjaTimekeeperState>>) => {
    const visibleRows = state.assignments.filter((item) => item.employeeId === currentEmployeeId);
    const activeRows = state.availableAssignments.filter((item) => item.employeeId === currentEmployeeId);
    const referenceTimestamp = getReferenceDateOnlyTimestamp(state.serverNow);

    setServerReferenceTimestamp(referenceTimestamp);
    setAssignments(visibleRows);
    setAvailableAssignments(activeRows);
    setUnits(state.units);

    const databaseSessions = buildSessionsFromDatabase(state.activeLogbooks, currentEmployeeId);
    persistSession(databaseSessions.primarySession);
    persistPausedSessions(databaseSessions.pausedSessions);

    setSelectedAssignmentId((current) => {
      const selectableRows = activeRows.filter((item) => isAssignmentSelectableForTimekeeper(item, referenceTimestamp));
      if (current && selectableRows.some((item) => item.id === current)) return current;
      return selectableRows[0]?.id || 0;
    });
    setFinishForm((current) => ({
      ...current,
      unitId: current.unitId ?? state.units[0]?.id ?? null
    }));
  }, [currentEmployeeId, persistPausedSessions, persistSession]);

  useEffect(() => {
    if (!assignmentTargetUnitId) return;
    setFinishForm((current) => current.unitId === assignmentTargetUnitId ? current : { ...current, unitId: assignmentTargetUnitId });
  }, [assignmentTargetUnitId]);

  const loadTimekeeperData = useCallback(async () => {
    if (!currentEmployeeId) return;

    try {
      const state = await fetchKinerjaTimekeeperState();
      let primarySession = buildSessionsFromDatabase(state.activeLogbooks, currentEmployeeId).primarySession;
      const exitRestoreSnapshot = consumeExitRestoreSnapshot();

      if (
        primarySession?.status === "paused" &&
        primarySession.pausedByExit !== false &&
        exitRestoreSnapshot &&
        isReloadNavigation() &&
        exitRestoreSnapshot.logbookId === primarySession.logbookId &&
        exitRestoreSnapshot.assignmentId === primarySession.assignmentId &&
        exitRestoreSnapshot.employeeId === currentEmployeeId &&
        Date.now() - Number(exitRestoreSnapshot.createdAt || 0) < 120000
      ) {
        try {
          const resumed = await resumeKinerjaTimekeeperActivity(primarySession.logbookId || 0);
          if (resumed.state) {
            applyTimekeeperState(resumed.state);
            return;
          }
          if (resumed.record) {
            const restoredSession = createSessionFromLogbook(resumed.record);
            if (restoredSession) primarySession = restoredSession;
          }
        } catch {
          // Jika restore setelah refresh gagal, gunakan data terakhir dari database.
        }
      }

      applyTimekeeperState({
        ...state,
        activeLogbooks: primarySession
          ? state.activeLogbooks.map((item) => item.id === primarySession?.logbookId ? { ...item, activityStatus: primarySession.status === "running" ? "berjalan" : "jeda" } : item)
          : state.activeLogbooks
      });
    } catch (error) {
      setAssignments([]);
      setAvailableAssignments([]);
      setUnits([]);
      throw error;
    }
  }, [applyTimekeeperState, currentEmployeeId]);

  const refreshSwitchAssignmentsForPanel = useCallback(async (activeAssignmentId = sessionRef.current?.assignmentId || null) => {
    if (!currentEmployeeId) return null;

    const state = await fetchKinerjaTimekeeperState();
    const visibleRows = state.assignments.filter((item) => item.employeeId === currentEmployeeId);
    const activeRows = state.availableAssignments.filter((item) => item.employeeId === currentEmployeeId);
    const switchRowsFromServer = (state.switchAssignments.length ? state.switchAssignments : state.assignments)
      .filter((item) => item.employeeId === currentEmployeeId);
    const referenceTimestamp = getReferenceDateOnlyTimestamp(state.serverNow);

    setServerReferenceTimestamp(referenceTimestamp);
    setAssignments(visibleRows);
    setAvailableAssignments(activeRows);
    setUnits(state.units);
    setSwitchAssignmentsSnapshot(filterAssignmentsForSwitchPanel(switchRowsFromServer, activeAssignmentId, referenceTimestamp));

    return state;
  }, [currentEmployeeId]);

  const timekeeperRefreshInterval = session?.status === "running" ? 3000 : 30000;
  const { refresh: refreshTimekeeper } = useAutoRefresh(
    () => {
      if (finishFormDirtyRef.current || isSaving || panelMode) {
        return Promise.resolve();
      }
      return loadTimekeeperData();
    },
    timekeeperRefreshInterval,
    { enabled: Boolean(currentEmployeeId), deps: [currentEmployeeId, user?.role] }
  );

  useEffect(() => {
    if (!session || !currentEmployeeId) return;

    if (session.employeeId !== currentEmployeeId) {
      persistSession(null);
      persistPausedSessions({});
    }
  }, [currentEmployeeId, persistPausedSessions, persistSession, session]);

  useEffect(() => {
    const loadRealizationSummary = async () => {
      if (!session?.assignmentId) {
        setRealizationSummary({ previousRealization: 0, target: targetValue });
        return;
      }

      try {
        const summary = await fetchKinerjaTimekeeperRealizationSummary({
          assignmentId: session.assignmentId,
          excludeLogbookId: session.logbookId || null
        });
        setRealizationSummary({ previousRealization: summary.previousRealization, target: targetValue });
      } catch {
        setRealizationSummary({ previousRealization: 0, target: targetValue });
      }
    };

    void loadRealizationSummary();
  }, [session?.assignmentId, session?.logbookId, targetValue, currentEmployeeId]);

  useEffect(() => {
    const syncFromStorage = () => {
      const storedActiveSession = readActiveSession();
      const storedPausedSessions = readPausedSessions();

      setSession(storedActiveSession);
      setPausedSessions(storedPausedSessions);
    };

    return subscribeActivitySessionChanged(
      () => {
        syncFromStorage();
        void refreshTimekeeper();
      },
      { ignoreSource: "floating" }
    );
  }, [refreshTimekeeper]);

  useEffect(() => {
    if (!session) return;

    if (hasSavedFormValues(session)) {
      applySavedFormValues(session, activeAssignment);
    }
  }, [activeAssignment, session?.assignmentId, session?.logbookId, session?.savedActivity, session?.savedVolume, session?.savedUnitId, units]);

  useEffect(() => {
    const restorePausedLogbookValues = async () => {
      if (!session?.logbookId || hasSavedFormValues(session)) return;

      try {
        const state = await fetchKinerjaTimekeeperState();
        const record = state.activeLogbooks.find((item) => item.id === session.logbookId);
        if (!record) return;

        const restoredSession: StoredTimerSession = {
          ...session,
          savedActivity: record.activity || session.assignmentTitle,
          savedVolume: record.volume !== null && record.volume !== undefined ? String(record.volume) : "",
          savedUnitId: record.unitId ?? null
        };

        persistSession(restoredSession);
        applySavedFormValues(restoredSession, activeAssignment);
      } catch {
        // Jika data logbook belum terbaca, biarkan form tetap memakai nilai saat ini.
      }
    };

    void restorePausedLogbookValues();
  }, [activeAssignment, persistSession, session?.assignmentId, session?.logbookId, session?.savedActivity, session?.savedVolume, session?.savedUnitId]);

  useEffect(() => {
    const intervalId = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(intervalId);
  }, []);

  const executeAutoPause = useCallback(async (sessionKeyFromPrompt?: string) => {
    if (isAutoPauseProcessing) return;

    const runningSnapshot = sessionRef.current;
    if (!runningSnapshot || runningSnapshot.status !== "running") {
      setAutoPausePrompt(null);
      setAutoPauseCountdown(AUTO_PAUSE_WARNING_SECONDS);
      return;
    }

    const sessionKey = getAutoPauseSessionKey(runningSnapshot);
    if (sessionKeyFromPrompt && sessionKeyFromPrompt !== sessionKey) return;

    setIsAutoPauseProcessing(true);
    setAutoPausePrompt(null);
    setAutoPauseCountdown(AUTO_PAUSE_WARNING_SECONDS);

    const pausedSnapshot = {
      ...pauseSession(runningSnapshot),
      pausedByExit: false
    };

    persistSession(pausedSnapshot);
    toast.info(
      "Aktivitas dijeda",
      "Aktivitas sudah berjalan 5 jam dan tidak ada pembatalan aktif. Sistem menjeda aktivitas agar durasi kerja tetap terkendali."
    );

    try {
      await pauseActiveKinerjaTimekeeper();
      clearAutoPauseSnooze(sessionKey);
      await refreshTimekeeper();
    } catch (error: any) {
      autoPauseSessionKeyRef.current = null;
      persistSession(runningSnapshot);
      toast.error(
        "Gagal menjeda otomatis",
        error?.response?.data?.message || error?.message || "Coba jeda aktivitas secara manual."
      );
    } finally {
      setIsAutoPauseProcessing(false);
    }
  }, [isAutoPauseProcessing, persistSession, refreshTimekeeper, toast]);

  const cancelAutoPausePrompt = useCallback(() => {
    if (!autoPausePrompt) return;

    setAutoPauseSnoozeUntil(autoPausePrompt.sessionKey, Date.now() + AUTO_PAUSE_SNOOZE_MS);
    autoPauseSessionKeyRef.current = null;
    setAutoPausePrompt(null);
    setAutoPauseCountdown(AUTO_PAUSE_WARNING_SECONDS);
    toast.info(
      "Peringatan auto-jeda ditunda",
      "Popup akan muncul kembali 5 jam lagi jika aktivitas masih berjalan."
    );
  }, [autoPausePrompt, toast]);

  useEffect(() => {
    if (!session || session.status !== "running") {
      autoPauseSessionKeyRef.current = null;
      setAutoPausePrompt(null);
      setAutoPauseCountdown(AUTO_PAUSE_WARNING_SECONDS);
      return;
    }

    if (elapsedSeconds < AUTO_PAUSE_LIMIT_SECONDS) return;

    const sessionKey = getAutoPauseSessionKey(session);
    const snoozeUntil = getAutoPauseSnoozeUntil(sessionKey);

    if (snoozeUntil && Date.now() < snoozeUntil) return;
    if (autoPauseSessionKeyRef.current === sessionKey || autoPausePrompt?.sessionKey === sessionKey || isAutoPauseProcessing) return;

    autoPauseSessionKeyRef.current = sessionKey;
    setAutoPauseCountdown(AUTO_PAUSE_WARNING_SECONDS);
    setAutoPausePrompt({ sessionKey, openedAt: Date.now() });
  }, [autoPausePrompt?.sessionKey, elapsedSeconds, isAutoPauseProcessing, session]);

  useEffect(() => {
    if (!autoPausePrompt) return;

    const updateCountdown = () => {
      const elapsedWarningSeconds = Math.floor((Date.now() - autoPausePrompt.openedAt) / 1000);
      const remainingSeconds = Math.max(0, AUTO_PAUSE_WARNING_SECONDS - elapsedWarningSeconds);
      setAutoPauseCountdown(remainingSeconds);
    };

    updateCountdown();
    const intervalId = window.setInterval(updateCountdown, 1000);
    const timeoutId = window.setTimeout(() => {
      void executeAutoPause(autoPausePrompt.sessionKey);
    }, AUTO_PAUSE_WARNING_SECONDS * 1000);

    return () => {
      window.clearInterval(intervalId);
      window.clearTimeout(timeoutId);
    };
  }, [autoPausePrompt, executeAutoPause]);

  useEffect(() => {
    const pauseRunningSessionOnExit = (event?: Event) => {
      const activeSession = sessionRef.current;
      if (!activeSession || activeSession.status !== "running") return;

      if (event?.type === "pagehide" || event?.type === "beforeunload") {
        writeExitRestoreSnapshot(activeSession);
      }

      if (exitPauseSentRef.current) return;
      exitPauseSentRef.current = true;

      const pausedSnapshot = {
        ...pauseSession(activeSession),
        pausedByExit: true
      };

      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(pausedSnapshot));
        notifyActivitySessionChanged("floating", "state");
      } catch {
        // Abaikan kegagalan cache lokal; database tetap menjadi sumber utama.
      }

      pauseActiveKinerjaTimekeeperOnExit();
    };

    const pauseRunningSessionOnLogout = () => {
      try {
        window.sessionStorage.removeItem(EXIT_RESTORE_KEY);
      } catch {
        // Abaikan kegagalan sessionStorage saat logout.
      }

      pauseRunningSessionOnExit();
    };

    window.addEventListener("bps-kinerja-auth-logout-requested", pauseRunningSessionOnLogout);
    window.addEventListener("pagehide", pauseRunningSessionOnExit);
    window.addEventListener("beforeunload", pauseRunningSessionOnExit);

    return () => {
      window.removeEventListener("bps-kinerja-auth-logout-requested", pauseRunningSessionOnLogout);
      window.removeEventListener("pagehide", pauseRunningSessionOnExit);
      window.removeEventListener("beforeunload", pauseRunningSessionOnExit);
    };
  }, []);

  useEffect(() => {
    window.localStorage.setItem(POSITION_KEY, JSON.stringify(position));
  }, [position]);

  useEffect(() => {
    if (window.innerWidth <= 640) return;

    const layoutVersion = window.localStorage.getItem(DESKTOP_LAYOUT_VERSION_KEY);
    if (layoutVersion === "top-right-mini-v1") return;

    const nextPosition = clampPosition(defaultPosition);
    setPosition(nextPosition);
    setIsMinimized(true);
    window.localStorage.setItem(POSITION_KEY, JSON.stringify(nextPosition));
    window.localStorage.setItem(MINIMIZED_KEY, "true");
    window.localStorage.setItem(DESKTOP_LAYOUT_VERSION_KEY, "top-right-mini-v1");
  }, []);

  useEffect(() => {
    window.localStorage.setItem(MINIMIZED_KEY, String(isMinimized));
    if (isMinimized) {
      setIsDetailMode(false);
    }
  }, [isMinimized]);

  useEffect(() => {
    const handleMouseMove = (event: MouseEvent) => {
      if (!dragState.current) return;
      const deltaX = event.clientX - dragState.current.startX;
      const deltaY = event.clientY - dragState.current.startY;

      if (Math.abs(deltaX) > 4 || Math.abs(deltaY) > 4) {
        miniDragMovedRef.current = true;
      }

      const nextPosition = clampPosition({
        x: dragState.current.originX + deltaX,
        y: dragState.current.originY + deltaY
      });
      setPosition(nextPosition);
    };

    const handleMouseUp = () => {
      dragState.current = null;
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, []);

  const handleDragStart = (event: React.MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;

    if (target.closest("button, select, input, textarea")) return;

    miniDragMovedRef.current = false;
    dragState.current = {
      startX: event.clientX,
      startY: event.clientY,
      originX: position.x,
      originY: position.y
    };
  };

  const handleMiniDragStart = (event: React.MouseEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;

    miniDragMovedRef.current = false;
    dragState.current = {
      startX: event.clientX,
      startY: event.clientY,
      originX: position.x,
      originY: position.y
    };
  };

  const expandFromMini = () => {
    if (miniDragMovedRef.current) {
      miniDragMovedRef.current = false;
      return;
    }

    setIsMinimized(false);
    setIsDetailMode(false);
  };

  const setDefaultFinishForm = (assignment: KinerjaAssignmentRecord) => {
    setFinishForm((current) => ({
      activity: current.activity || assignment.title || assignment.activityName || "Aktivitas",
      volume: current.volume,
      unitId: getAssignmentTargetUnitId(assignment) ?? current.unitId ?? units[0]?.id ?? null
    }));
  };

  const hasSavedFormValues = (timerSession: StoredTimerSession | null) =>
    Boolean(timerSession?.savedActivity || timerSession?.savedVolume || timerSession?.savedUnitId);

  const applySavedFormValues = (
    timerSession: StoredTimerSession,
    fallbackAssignment?: KinerjaAssignmentRecord | null,
    options: { force?: boolean } = {}
  ) => {
    if (finishFormDirtyRef.current && !options.force) return;

    setFinishForm((current) => ({
      activity: timerSession.savedActivity || current.activity || fallbackAssignment?.title || timerSession.assignmentTitle || "Aktivitas",
      volume: timerSession.savedVolume ?? current.volume ?? "",
      unitId: getAssignmentTargetUnitId(fallbackAssignment) ?? timerSession.savedUnitId ?? current.unitId ?? units[0]?.id ?? null
    }));
  };

  const mergePayloadIntoSession = (
    timerSession: StoredTimerSession,
    payload: KinerjaLogbookPayload,
    logbookId: number | null | undefined
  ): StoredTimerSession => ({
    ...timerSession,
    logbookId: logbookId ?? timerSession.logbookId ?? null,
    savedActivity: payload.activity || timerSession.savedActivity,
    savedVolume: payload.volume !== null && payload.volume !== undefined ? String(payload.volume) : timerSession.savedVolume,
    savedUnitId: payload.unitId ?? timerSession.savedUnitId ?? null
  });

  const buildLogbookPayload = (
    assignment: KinerjaAssignmentRecord,
    timerSession: StoredTimerSession,
    status: KinerjaLogbookPayload["status"],
    options: { completedAt?: Date; useFinishForm?: boolean } = {}
  ): KinerjaLogbookPayload => {
    const finalSeconds = getSessionElapsedSeconds(timerSession);
    const completedAt = options.completedAt || new Date();
    const useFinishForm = options.useFinishForm === true;
    const useFormValues = useFinishForm || status === "jeda";
    const useSavedValues = !useFormValues && hasSavedFormValues(timerSession);
    const formVolume = status === "jeda" && !String(finishForm.volume ?? "").trim()
      ? 1
      : parseLocalizedNumber(finishForm.volume);
    const savedVolume = parseLocalizedNumber(timerSession.savedVolume);
    const payloadActivity = useFormValues
      ? finishForm.activity.trim()
      : useSavedValues
        ? timerSession.savedActivity || timerSession.assignmentTitle || assignment.title || assignment.activityName || "Aktivitas"
        : timerSession.assignmentTitle || assignment.title || assignment.activityName || "Aktivitas";
    const payloadVolume = useFormValues
      ? formVolume
      : useSavedValues
        ? savedVolume
        : 0;
    const assignmentUnitId = getAssignmentTargetUnitId(assignment);

    return {
      employeeId: currentEmployeeId || assignment.employeeId,
      periodeId: assignment.periodeId,
      assignmentId: assignment.id,
      teamId: assignment.teamId,
      indicatorId: assignment.indicatorId,
      activityId: assignment.activityId,
      categoryId: null,
      unitId: assignmentUnitId ?? (useFormValues ? finishForm.unitId : useSavedValues ? timerSession.savedUnitId ?? null : null),
      activityDate: timerSession.activityDate || getLocalDate(new Date(timerSession.startedAt)),
      startTime: timerSession.startTime,
      endTime: status === "berjalan" ? "" : getLocalTime(completedAt),
      activity: payloadActivity,
      volume: payloadVolume > 0 ? payloadVolume : null,
      durationMinutes: status === "berjalan" ? Math.max(0, Math.round(finalSeconds / 60)) : Math.max(1, Math.round(finalSeconds / 60)),
      activityStatus: status === "draft" ? null : status,
      output: assignment.outputTarget || "",
      status
    };
  };

  const saveTimerSessionToDatabase = async (
    assignment: KinerjaAssignmentRecord,
    timerSession: StoredTimerSession,
    status: KinerjaLogbookPayload["status"],
    options: { completedAt?: Date; useFinishForm?: boolean } = {}
  ) => {
    const payload = buildLogbookPayload(assignment, timerSession, status, options);
    let actionResult: { record: KinerjaLogbookRecord | null; state: Awaited<ReturnType<typeof fetchKinerjaTimekeeperState>> | null };

    if (status === "berjalan") {
      actionResult = timerSession.logbookId
        ? await resumeKinerjaTimekeeperActivity(timerSession.logbookId)
        : await startKinerjaTimekeeperActivity(assignment.id);
    } else if (status === "jeda") {
      let logbookId = timerSession.logbookId || null;
      if (!logbookId) {
        const started = await startKinerjaTimekeeperActivity(assignment.id);
        logbookId = started.record?.id || null;
      }

      actionResult = await pauseKinerjaTimekeeperActivity({
        logbookId,
        activity: payload.activity,
        volume: payload.volume,
        unitId: payload.unitId
      });
    } else if (status === "selesai") {
      let logbookId = timerSession.logbookId || null;
      if (!logbookId) {
        const started = await startKinerjaTimekeeperActivity(assignment.id);
        logbookId = started.record?.id || null;
      }

      if (!logbookId) {
        throw new Error("Aktivitas Time Keeper belum tersimpan di database.");
      }

      actionResult = await finishKinerjaTimekeeperActivity({
        logbookId,
        activity: payload.activity,
        volume: Number(payload.volume || 0),
        unitId: Number(payload.unitId || 0)
      });
    } else {
      throw new Error("Status Time Keeper tidak didukung.");
    }

    if (actionResult.state) {
      applyTimekeeperState(actionResult.state);
    }

    if (actionResult.record) {
      const serverSession = createSessionFromLogbook(actionResult.record);
      if (serverSession) {
        return {
          ...serverSession,
          savedActivity: payload.activity || serverSession.savedActivity,
          savedVolume: payload.volume !== null && payload.volume !== undefined ? String(payload.volume) : serverSession.savedVolume,
          savedUnitId: payload.unitId ?? serverSession.savedUnitId ?? null
        };
      }
    }

    return mergePayloadIntoSession(timerSession, payload, timerSession.logbookId ?? null);
  };

  const createAdditionalAssignmentFlow = async (startAfterCreate = false) => {
    if (!currentEmployeeId) {
      toast.error("Pegawai login tidak terbaca", "Akun ini belum terhubung ke data pegawai.");
      return;
    }

    const activity = additionalForm.activity.trim();
    const targetVolume = Number(String(additionalForm.targetVolume).replace(",", "."));

    if (!activity) {
      toast.error("Uraian kegiatan wajib diisi", "Isi uraian kegiatan sebelum membuat Penugasan Tambahan.");
      return;
    }

    if (!Number.isFinite(targetVolume) || targetVolume <= 0) {
      toast.error("Volume target wajib diisi", "Isi volume target lebih dari 0 sebelum membuat Penugasan Tambahan.");
      return;
    }

    const latestActiveSession = readActiveSession();

    if (startAfterCreate && latestActiveSession?.status === "running" && !validateRealizationForPause()) {
      return;
    }

    setIsSaving(true);
    try {
      const created = await createNativeTimekeeperAdditionalAssignment({ activity, targetVolume, unitId: newTaskMeta.unitId, teamId: newTaskMeta.teamId });
      const createdId = Number(created.data?.id || 0);

      const timekeeperState = created.data?.state || await fetchKinerjaTimekeeperState();
      const visibleRows = timekeeperState.assignments.filter((item) => item.employeeId === currentEmployeeId);
      const activeRows = timekeeperState.availableAssignments.filter((item) => item.employeeId === currentEmployeeId);
      const createdAssignment =
        activeRows.find((item) => item.id === createdId) ||
        visibleRows.find((item) => item.id === createdId) ||
        null;

      setAssignments(visibleRows);
      setAvailableAssignments(activeRows);
      setUnits(timekeeperState.units);
      if (createdId) {
        setSelectedAssignmentId(createdId);
      }

      setAdditionalForm({ activity: "", targetVolume: "" });
      setNewTaskMeta({ unitId: null, teamId: null });

      if (startAfterCreate && createdAssignment) {
        const latestPausedSessions = readPausedSessions();
        const nextPausedSessions = { ...latestPausedSessions };

        if (latestActiveSession && latestActiveSession.assignmentId !== createdAssignment.id) {
          const previousAssignment =
            visibleRows.find((item) => item.id === latestActiveSession.assignmentId) ||
            assignments.find((item) => item.id === latestActiveSession.assignmentId) ||
            null;

          const pausedPreviousSession = pauseSession(latestActiveSession);

          if (previousAssignment) {
            nextPausedSessions[latestActiveSession.assignmentId] = await saveTimerSessionToDatabase(
              previousAssignment,
              pausedPreviousSession,
              "jeda",
              latestActiveSession.status === "running"
                ? { completedAt: new Date(), useFinishForm: true }
                : { completedAt: new Date() }
            );
          } else {
            nextPausedSessions[latestActiveSession.assignmentId] = pausedPreviousSession;
          }
        }

        const nextSession = createRunningSession(createdAssignment, currentEmployeeId);
        const persistedSession = await saveTimerSessionToDatabase(createdAssignment, nextSession, "berjalan");

        persistPausedSessions(nextPausedSessions);
        persistSession(persistedSession);
        setFinishForm((current) => ({
          activity: createdAssignment.title || activity,
          volume: "",
          unitId: getAssignmentTargetUnitId(createdAssignment) ?? current.unitId ?? units[0]?.id ?? null
        }));
        setIsMinimized(false);
        setIsAdditionalSwitchOpen(false);
        toast.success("Penugasan Tambahan dimulai", "Aktivitas sebelumnya jeda dan Penugasan Tambahan baru langsung berjalan.");
        await refreshTimekeeper();
        await refreshSwitchAssignmentsForPanel(createdAssignment.id);
        return;
      }

      setFinishForm((current) => ({
        ...current,
        activity: current.activity || activity
      }));
      setIsAdditionalSwitchOpen(false);
      toast.success("Penugasan Tambahan dibuat", "Penugasan Tambahan baru sudah dibuat dan dapat diedit melalui menu Penugasan.");
      await refreshTimekeeper();
      await refreshSwitchAssignmentsForPanel(sessionRef.current?.assignmentId || null);
    } catch (error: any) {
      toast.error("Gagal membuat Penugasan Tambahan", error?.response?.data?.message || error?.message || "Database belum dapat diperbarui.");
    } finally {
      setIsSaving(false);
    }
  };

  const createAdditionalAssignment = async () => {
    await createAdditionalAssignmentFlow(false);
  };

  const createAndSwitchToAdditionalAssignment = async () => {
    await createAdditionalAssignmentFlow(true);
  };

  const startTimer = async () => {
    const assignment = selectedAssignment;
    if (!assignment) {
      toast.error("Judul penugasan belum dipilih", "Pilih judul penugasan sebelum mulai.");
      return;
    }

    if (!currentEmployeeId) {
      toast.error("Pegawai login tidak terbaca", "Akun ini belum terhubung ke data pegawai.");
      return;
    }

    if (!isAssignmentSelectableForTimekeeper(assignment, serverReferenceTimestamp)) {
      toast.info("Penugasan belum bisa dimulai", "Time Keeper hanya dapat memulai penugasan yang belum selesai.");
      await refreshSwitchAssignmentsForPanel(sessionRef.current?.assignmentId || null);
      return;
    }

    const latestActiveSession = readActiveSession();
    const latestPausedSessions = readPausedSessions();

    if (latestActiveSession?.assignmentId === assignment.id && latestActiveSession.status === "running") {
      const ensuredSession = await saveTimerSessionToDatabase(assignment, latestActiveSession, "berjalan");
      clearFinishFormDirty();
      setDefaultFinishForm(assignment);
      persistSession(ensuredSession);
      setSelectedAssignmentId(assignment.id);
      setIsMinimized(false);
      toast.info("Aktivitas masih berjalan", "Selesaikan aktivitas ini sebelum membuka aktivitas baru pada penugasan yang sama.");
      await refreshTimekeeper();
      await refreshSwitchAssignmentsForPanel(assignment.id);
      return;
    }

    const activation = activateUnfinishedOrCreateSession(
      assignment,
      currentEmployeeId,
      latestActiveSession,
      latestPausedSessions
    );

    setIsSaving(true);
    try {
      const nextPausedSessions = { ...activation.nextPausedSessions };

      if (latestActiveSession && latestActiveSession.assignmentId !== assignment.id) {
        const previousAssignment = assignments.find((item) => item.id === latestActiveSession.assignmentId) || null;
        const pausedPreviousSession = nextPausedSessions[latestActiveSession.assignmentId];

        if (previousAssignment && pausedPreviousSession) {
          nextPausedSessions[latestActiveSession.assignmentId] = await saveTimerSessionToDatabase(
            previousAssignment,
            pausedPreviousSession,
            "jeda"
          );
        }
      }

      const persistedSession = await saveTimerSessionToDatabase(assignment, activation.nextSession, "berjalan");

      if (hasSavedFormValues(persistedSession)) {
        clearFinishFormDirty();
        applySavedFormValues(persistedSession, assignment, { force: true });
      } else {
        clearFinishFormDirty();
        setDefaultFinishForm(assignment);
      }
      persistPausedSessions(nextPausedSessions);
      persistSession(persistedSession);
      setSelectedAssignmentId(assignment.id);
      setIsMinimized(false);

      if (activation.reusedUnfinishedSession) {
        toast.info("Aktivitas dilanjutkan", "Aktivitas sebelumnya pada penugasan ini belum selesai, sehingga dilanjutkan kembali.");
      } else if (activation.pausedPreviousSession) {
        toast.info("Aktivitas lain jeda", "Aktivitas sebelumnya otomatis jeda sebelum aktivitas baru dimulai.");
      }
      await refreshTimekeeper();
      await refreshSwitchAssignmentsForPanel(assignment.id);
    } catch (error: any) {
      toast.error("Gagal menyimpan aksi time keeper", error?.response?.data?.message || error?.message || "Database belum dapat diperbarui.");
    } finally {
      setIsSaving(false);
    }
  };

  const validateRealizationForPause = () => {
    if (!finishForm.activity.trim()) {
      toast.error("Uraian aktivitas wajib diisi", "Lengkapi uraian aktivitas sebelum menjeda.");
      return false;
    }

    const rawVolume = String(finishForm.volume ?? "").trim();
    const realizationVolume = Number(rawVolume ? rawVolume.replace(",", ".") : "1");

    if (!rawVolume) {
      setFinishForm((current) => ({ ...current, volume: "1" }));
    }

    if (!Number.isFinite(realizationVolume) || realizationVolume <= 0) {
      toast.error("Volume realisasi belum valid", "Isi volume realisasi lebih dari 0 sebelum menjeda agar progres penugasan dapat diperbarui.");
      return false;
    }

    if (!effectiveFinishUnitId) {
      toast.error("Satuan belum tersedia", "Satuan realisasi harus mengikuti satuan pada penugasan. Perbaiki satuan penugasan terlebih dahulu.");
      return false;
    }

    return true;
  };

  const pauseTimer = async () => {
    if (!session || session.status !== "running") return;

    const assignment = activeAssignment || assignments.find((item) => item.id === session.assignmentId) || null;
    if (!assignment) {
      toast.error("Penugasan tidak ditemukan", "Muat ulang halaman atau pilih ulang penugasan.");
      return;
    }

    ensureDefaultPauseVolume();

    if (!validateRealizationForPause()) return;

    const pausedSession = pauseSession(session);

    setIsSaving(true);
    try {
      const persistedSession = await saveTimerSessionToDatabase(assignment, pausedSession, "jeda", {
        completedAt: new Date(),
        useFinishForm: true
      });
      persistSession(persistedSession);
      clearFinishFormDirty();
      applySavedFormValues(persistedSession, assignment, { force: true });
      toast.success("Aktivitas jeda", "Uraian aktivitas, volume realisasi, dan satuan tersimpan. Data akan muncul kembali saat aktivitas jeda dilanjutkan.");
      await refreshTimekeeper();
      await refreshSwitchAssignmentsForPanel(session.assignmentId);
    } catch (error: any) {
      toast.error("Gagal menjeda aktivitas", error?.response?.data?.message || error?.message || "Database belum dapat diperbarui.");
    } finally {
      setIsSaving(false);
    }
  };

  const resumeTimer = async () => {
    if (!session || session.status !== "paused") return;

    const assignment = activeAssignment || assignments.find((item) => item.id === session.assignmentId) || null;
    if (!assignment) {
      toast.error("Penugasan tidak ditemukan", "Muat ulang halaman atau pilih ulang penugasan.");
      return;
    }

    applySavedFormValues(session, assignment);
    const resumedSession = resumeSession(session);

    setIsSaving(true);
    try {
      const persistedSession = await saveTimerSessionToDatabase(assignment, resumedSession, "berjalan");
      persistSession(persistedSession);
      clearFinishFormDirty();
      applySavedFormValues(persistedSession, assignment, { force: true });
      await refreshTimekeeper();
      await refreshSwitchAssignmentsForPanel(assignment.id);
    } catch (error: any) {
      toast.error("Gagal melanjutkan aktivitas", error?.response?.data?.message || error?.message || "Database belum dapat diperbarui.");
    } finally {
      setIsSaving(false);
    }
  };

  const switchAssignment = async (nextAssignmentId: number) => {
    if (!nextAssignmentId) return;

    const nextAssignment = assignments.find((item) => item.id === nextAssignmentId)
      || switchAssignmentsSnapshot.find((item) => item.id === nextAssignmentId)
      || availableAssignments.find((item) => item.id === nextAssignmentId);
    if (!nextAssignment) {
      toast.error("Penugasan tidak ditemukan", "Daftar tugas belum sinkron dari server. Tutup panel, lalu buka Pindah Tugas kembali.");
      return;
    }

    if (!currentEmployeeId) {
      toast.error("Pegawai login tidak terbaca", "Akun ini belum terhubung ke data pegawai.");
      return;
    }

    if (!isAssignmentSelectableForTimekeeper(nextAssignment, serverReferenceTimestamp)) {
      toast.info("Penugasan belum bisa dipilih", "Daftar Pindah Tugas menampilkan penugasan yang belum selesai, termasuk yang sudah lewat jadwal.");
      await refreshSwitchAssignmentsForPanel(sessionRef.current?.assignmentId || null);
      return;
    }

    const latestActiveSession = readActiveSession();
    const latestPausedSessions = readPausedSessions();

    if (latestActiveSession?.assignmentId === nextAssignmentId && latestActiveSession.status === "running") {
      const ensuredSession = await saveTimerSessionToDatabase(nextAssignment, latestActiveSession, "berjalan");
      clearFinishFormDirty();
      setDefaultFinishForm(nextAssignment);
      persistSession(ensuredSession);
      setSelectedAssignmentId(nextAssignmentId);
      setIsMinimized(false);
      toast.info("Aktivitas masih berjalan", "Aktivitas pada penugasan ini sudah berjalan.");
      await refreshTimekeeper();
      await refreshSwitchAssignmentsForPanel(nextAssignmentId);
      return;
    }

    const activation = activateUnfinishedOrCreateSession(
      nextAssignment,
      currentEmployeeId,
      latestActiveSession,
      latestPausedSessions
    );

    setIsSaving(true);
    try {
      const nextPausedSessions = { ...activation.nextPausedSessions };

      if (latestActiveSession && latestActiveSession.assignmentId !== nextAssignmentId) {
        const previousAssignment = assignments.find((item) => item.id === latestActiveSession.assignmentId) || null;
        const pausedPreviousSession = nextPausedSessions[latestActiveSession.assignmentId];

        if (previousAssignment && pausedPreviousSession) {
          nextPausedSessions[latestActiveSession.assignmentId] = await saveTimerSessionToDatabase(
            previousAssignment,
            pausedPreviousSession,
            "jeda"
          );
        }
      }

      const persistedSession = await saveTimerSessionToDatabase(nextAssignment, activation.nextSession, "berjalan");

      if (hasSavedFormValues(persistedSession)) {
        clearFinishFormDirty();
        applySavedFormValues(persistedSession, nextAssignment, { force: true });
      } else {
        clearFinishFormDirty();
        setDefaultFinishForm(nextAssignment);
      }
      persistPausedSessions(nextPausedSessions);
      persistSession(persistedSession);
      setSelectedAssignmentId(nextAssignmentId);
      setIsMinimized(false);

      if (activation.reusedUnfinishedSession) {
        toast.info("Aktivitas dilanjutkan", `${nextAssignment.title} masih memiliki aktivitas yang belum selesai, sehingga dilanjutkan kembali.`);
      } else if (activation.pausedPreviousSession) {
        toast.info("Penugasan berpindah", `Aktivitas sebelumnya jeda, ${nextAssignment.title} dimulai.`);
      }
      await refreshTimekeeper();
      await refreshSwitchAssignmentsForPanel(nextAssignmentId);
    } catch (error: any) {
      toast.error("Gagal memindahkan penugasan", error?.response?.data?.message || error?.message || "Database belum dapat diperbarui.");
    } finally {
      setIsSaving(false);
    }
  };

  const hasCompletionFormValues = () => {
    const realizationVolume = Number(String(finishForm.volume).replace(",", "."));
    return Boolean(
      finishForm.activity.trim() &&
      Number.isFinite(realizationVolume) &&
      realizationVolume > 0 &&
      effectiveFinishUnitId &&
      targetValue > 0 &&
      hasReachedTarget
    );
  };

  const requestCompleteActivity = () => {
    if (!session) return;

    if (!hasCompletionFormValues()) {
      setIsMinimized(false);
      setIsDetailMode(true);
      toast.info("Belum bisa selesai", finishButtonDisabledReason || "Realisasi harus mencapai 100% target sebelum aktivitas diselesaikan.");
      return;
    }

    const confirmed = window.confirm(
      `Selesaikan aktivitas ini?\n\nTugas: ${finishForm.activity || session.assignmentTitle || "-"}\nDurasi: ${formatActivityDuration(elapsedSeconds)}\nTim: ${activeAssignment?.teamName || "-"}`
    );
    if (!confirmed) return;

    void saveCompletedActivity();
  };

  const openFinishForm = () => {
    if (!session) return;
    setFinishForm((current) => ({
      ...current,
      activity: current.activity || session.assignmentTitle || activeAssignment?.title || "Aktivitas",
      unitId: getAssignmentTargetUnitId(activeAssignment) ?? current.unitId ?? units[0]?.id ?? null
    }));
    setIsMinimized(false);
  };

  const cancelSession = async () => {
    const confirmed = window.confirm("Batalkan timer aktivitas yang sedang berjalan?");
    if (!confirmed) return;

    setIsSaving(true);
    try {
      if (session?.logbookId) {
        await deleteKinerjaLogbook(session.logbookId);
      }
      persistSession(null);
      clearFinishFormDirty();
      setFinishForm({ activity: "", volume: "", unitId: units[0]?.id ?? null });
      await refreshTimekeeper();
    } catch (error: any) {
      toast.error("Gagal membatalkan aktivitas", error?.response?.data?.message || error?.message || "Database belum dapat diperbarui.");
    } finally {
      setIsSaving(false);
    }
  };

  const saveCompletedActivity = async (): Promise<boolean> => {
    if (!session) return false;

    const assignment = activeAssignment || assignments.find((item) => item.id === session.assignmentId) || null;
    if (!assignment) {
      toast.error("Penugasan tidak ditemukan", "Muat ulang halaman atau pilih ulang penugasan.");
      return false;
    }

    if (!finishForm.activity.trim()) {
      toast.error("Uraian aktivitas wajib diisi", "Lengkapi uraian aktivitas sebelum menyimpan.");
      return false;
    }

    const realizationVolume = Number(String(finishForm.volume).replace(",", "."));

    if (!Number.isFinite(realizationVolume) || realizationVolume <= 0) {
      toast.error("Volume realisasi wajib diisi", "Isi volume realisasi lebih dari 0 sebelum menyelesaikan aktivitas.");
      return false;
    }

    if (!effectiveFinishUnitId) {
      toast.error("Satuan belum tersedia", "Satuan realisasi harus mengikuti satuan pada penugasan. Perbaiki satuan penugasan terlebih dahulu.");
      return false;
    }

    if (targetValue <= 0) {
      toast.error("Target penugasan belum valid", "Perbaiki target pada menu Penugasan sebelum menyelesaikan Time Keeper.");
      return false;
    }

    if (!hasReachedTarget) {
      toast.info("Realisasi belum 100%", `Total realisasi ${formatDecimal(totalRealizationAfterInput)} masih di bawah target ${formatDecimal(targetValue)}.`);
      return false;
    }

    if (willExceedTarget) {
      const confirmed = window.confirm(
        `Total realisasi akan menjadi ${formatDecimal(totalRealizationAfterInput)}, lebih tinggi dari target ${formatDecimal(targetValue)}. Data tetap dapat disimpan. Lanjutkan?`
      );
      if (!confirmed) return false;
    }

    const finalSeconds = elapsedSeconds;
    const completedAt = new Date();

    setIsSaving(true);
    try {
      const completedSession = await saveTimerSessionToDatabase(assignment, session, "selesai", {
        completedAt,
        useFinishForm: true
      });
      const nextPausedSessions = { ...pausedSessions };
      delete nextPausedSessions[assignment.id];
      const remainingAvailable = availableAssignments.filter((item) => item.id !== assignment.id);
      toast.success("Aktivitas tersimpan", `${finishForm.activity} tersimpan dengan durasi ${formatMinutes(finalSeconds)}. Progres penugasan menjadi 100%.`);
      persistPausedSessions(nextPausedSessions);
      persistSession(null);
      setAssignments((current) => markAssignmentCompletedLocally(current, assignment.id));
      setAvailableAssignments(remainingAvailable);
      setSwitchAssignmentsSnapshot((current) => current.filter((item) => item.id !== assignment.id));
      clearFinishFormDirty();
      setFinishForm({ activity: "", volume: "", unitId: units[0]?.id ?? null });
      setSelectedAssignmentId((current) => current === assignment.id ? remainingAvailable[0]?.id || 0 : current);
      void completedSession;
      await refreshTimekeeper();
      await refreshSwitchAssignmentsForPanel(null);
      return true;
    } catch (error: any) {
      toast.error("Aktivitas gagal disimpan", error?.response?.data?.message || error?.message || "Periksa kembali data aktivitas.");
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const modeName = isMinimized ? "mini" : isDetailMode ? "detail" : "compact";
  const assignmentForDisplay = activeAssignment || selectedAssignment;
  const deadlineTimestamp = getDeadlineTimestamp(assignmentForDisplay?.endDate || null);
  const isOverdue = Boolean(
    session &&
    (session.status === "running" || session.status === "paused") &&
    deadlineTimestamp &&
    deadlineTimestamp < nowTick
  );
  const statusTone = isOverdue
    ? "late"
    : session?.status === "running"
      ? "running"
      : session?.status === "paused"
        ? "paused"
        : "idle";
  const statusLabel = isOverdue
    ? "Terlambat"
    : session?.status === "running"
      ? "Sedang berjalan"
      : session?.status === "paused"
        ? "Jeda"
        : "Belum ada aktivitas";
  const activeTaskTitle = finishForm.activity || session?.assignmentTitle || selectedAssignment?.title || "Belum ada tugas berjalan";
  const activeTeamName = assignmentForDisplay?.teamName || "-";
  const primaryActionLabel = !session
    ? "Mulai"
    : session.status === "running"
      ? "Jeda"
      : "Lanjut";
  const primaryActionClass = !session
    ? "global-timekeeper-primary"
    : session.status === "running"
      ? "global-timekeeper-secondary"
      : "global-timekeeper-primary";

  const teamOptions = useMemo(() => {
    const map = new Map<number, string>();
    [...assignments, ...availableAssignments].forEach((item) => {
      if (item.teamId && item.teamName) map.set(item.teamId, item.teamName);
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [assignments, availableAssignments]);

  const filteredAssignments = useMemo(() => {
    const keyword = assignmentSearch.trim().toLowerCase();
    const todayTimestamp = serverReferenceTimestamp || getTodayDateOnlyTimestamp();
    const isSwitchPanel = panelMode === "switch" || panelMode === "switch-choice";
    const sourceRows = isSwitchPanel ? switchAssignmentsSnapshot : selectableAssignments;

    return sourceRows
      .filter((item) => item.id !== session?.assignmentId)
      .filter((item) => isAssignmentSelectableForTimekeeper(item, todayTimestamp))
      .filter((item) => {
        if (!keyword) return true;
        return [item.title, item.outputTarget, item.teamName, item.status, getTimekeeperAssignmentBadge(item, todayTimestamp)]
          .some((value) => String(value || "").toLowerCase().includes(keyword));
      })
      .sort((left, right) => {
        const leftOverdue = isAssignmentOverdueForTimekeeper(left, todayTimestamp) ? 0 : 1;
        const rightOverdue = isAssignmentOverdueForTimekeeper(right, todayTimestamp) ? 0 : 1;
        if (leftOverdue !== rightOverdue) return leftOverdue - rightOverdue;

        const leftDeadline = toDateOnlyTimestamp(left.endDate || null, "end") || Number.MAX_SAFE_INTEGER;
        const rightDeadline = toDateOnlyTimestamp(right.endDate || null, "end") || Number.MAX_SAFE_INTEGER;
        if (leftDeadline !== rightDeadline) return leftDeadline - rightDeadline;

        return String(left.title || "").localeCompare(String(right.title || ""), "id");
      });
  }, [assignmentSearch, panelMode, selectableAssignments, serverReferenceTimestamp, session?.assignmentId, switchAssignmentsSnapshot]);

  const closePanel = () => {
    setPanelMode(null);
    setPendingSwitchAssignmentId(null);
    setAssignmentSearch("");
  };

  const openSwitchPanel = () => {
    const activeAssignmentId = sessionRef.current?.assignmentId || null;
    setIsMinimized(false);
    setIsDetailMode(false);
    setSwitchAssignmentsSnapshot(filterAssignmentsForSwitchPanel(assignments, activeAssignmentId, serverReferenceTimestamp));
    setPanelMode("switch");
    void refreshSwitchAssignmentsForPanel(activeAssignmentId).catch((error: any) => {
      toast.error("Daftar pindah tugas gagal diperbarui", error?.response?.data?.message || error?.message || "Gunakan daftar terakhir yang tersedia.");
    });
  };

  const openNewTaskPanel = () => {
    setIsMinimized(false);
    setIsDetailMode(false);
    setPanelMode("new-task");
    void refreshSwitchAssignmentsForPanel(sessionRef.current?.assignmentId || null).catch(() => {
      // Panel tugas baru tetap dapat dipakai meskipun refresh daftar pindah tugas gagal.
    });
  };

  const handlePrimaryAction = async () => {
    if (!session) {
      if (selectedAssignment) {
        await startTimer();
        return;
      }
      openSwitchPanel();
      return;
    }

    if (session.status === "running") {
      await pauseTimer();
      return;
    }

    await resumeTimer();
  };

  const handlePickAssignment = async (assignmentId: number) => {
    if (!assignmentId) return;

    if (!session || session.assignmentId === assignmentId) {
      setSelectedAssignmentId(assignmentId);
      await switchAssignment(assignmentId);
      closePanel();
      return;
    }

    setPendingSwitchAssignmentId(assignmentId);
    setPanelMode("switch-choice");
  };

  const pauseAndSwitchAssignment = async () => {
    if (!pendingSwitchAssignmentId) return;
    await switchAssignment(pendingSwitchAssignmentId);
    closePanel();
  };

  const finishAndSwitchAssignment = async () => {
    if (!pendingSwitchAssignmentId) return;
    const completed = await saveCompletedActivity();
    if (!completed) return;
    await switchAssignment(pendingSwitchAssignmentId);
    closePanel();
  };

  const saveAdditionalFromPanel = async (startAfterCreate: boolean) => {
    await createAdditionalAssignmentFlow(startAfterCreate);
    closePanel();
  };

  useEffect(() => {
    if (!panelMode) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closePanel();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [panelMode]);

  if (!user || !currentEmployeeId) return null;

  return (
    <div
      className={`global-timekeeper global-timekeeper-modern global-timekeeper-minimal global-timekeeper--${modeName} tone-${statusTone}${isOverdue ? " is-overdue" : ""}${panelMode ? " has-side-panel" : ""}`}
      style={{ left: `${position.x}px`, top: `${position.y}px` }}
    >
      {isMinimized ? (
        <button
          type="button"
          className="global-timekeeper-mini-pill"
          onMouseDown={handleMiniDragStart}
          onClick={expandFromMini}
          title={`${activeTaskTitle} • ${statusLabel}`}
        >
          <span className="global-timekeeper-status-dot" aria-hidden="true" />
          <span className="global-timekeeper-mini-title">{activeTaskTitle}</span>
          <strong>{formatActivityDuration(isActive ? elapsedSeconds : 0)}</strong>
        </button>
      ) : (
        <>
          <div className="global-timekeeper-minimal-head" onMouseDown={handleDragStart}>
            <div className="global-timekeeper-status-line">
              <span className="global-timekeeper-status-badge">
                <span className="global-timekeeper-status-dot" aria-hidden="true" />
                {statusLabel}
              </span>
              <strong className="global-timekeeper-duration">{formatActivityDuration(isActive ? elapsedSeconds : 0)}</strong>
            </div>
            <div className="global-timekeeper-head-actions">
              <button type="button" onClick={() => setIsDetailMode((current) => !current)} title={isDetailMode ? "Tampilkan ringkas" : "Tampilkan detail"}>
                {isDetailMode ? "▾" : "☰"}
              </button>
              <button type="button" onClick={() => setIsMinimized(true)} title="Mode kecil">
                —
              </button>
            </div>
          </div>

          <div className="global-timekeeper-body global-timekeeper-minimal-body">
            <section className="global-timekeeper-task-summary">
              <strong title={activeTaskTitle}>{activeTaskTitle}</strong>
              <span>Tim: {activeTeamName}</span>
              {assignmentForDisplay?.outputTarget ? <small>Target: {assignmentForDisplay.outputTarget}</small> : null}
              {isOverdue ? <em>Melewati batas akhir penugasan</em> : null}
            </section>


            <div className="global-timekeeper-main-actions" aria-label="Aksi utama time keeper">
              <button type="button" className={primaryActionClass} onClick={handlePrimaryAction} disabled={isSaving}>
                {isSaving ? "Memproses..." : primaryActionLabel}
              </button>
              <button
                type="button"
                className="global-timekeeper-success"
                onClick={requestCompleteActivity}
                disabled={!canCompleteActivity}
                title={finishButtonDisabledReason || "Selesaikan aktivitas dan tutup progres penugasan menjadi 100%."}
              >
                Selesai
              </button>
              <button type="button" className="global-timekeeper-neutral" onClick={openSwitchPanel} disabled={isSaving}>
                Pindah Tugas
              </button>
              <button type="button" className="global-timekeeper-add" onClick={openNewTaskPanel} disabled={isSaving}>
                + Tugas Baru
              </button>
            </div>

            {isDetailMode ? (
              <div className="global-timekeeper-detail-section global-timekeeper-minimal-detail global-timekeeper-form-only">
                <div className="global-timekeeper-finish-form compact-form">
                  <label>
                    <span>Uraian Aktivitas</span>
                    <textarea
                      ref={activityFieldRef}
                      rows={2}
                      value={finishForm.activity}
                      onFocus={markFinishFormDirty}
                      onChange={(event) => {
                        markFinishFormDirty();
                        setFinishForm((current) => ({ ...current, activity: event.target.value }));
                      }}
                      placeholder="Contoh: Menyusun laporan bulanan"
                    />
                  </label>
                  <div className="global-timekeeper-two">
                    <label>
                      <span>Volume Realisasi</span>
                      <input
                        ref={volumeFieldRef}
                        type="number"
                        min={0}
                        step="0.01"
                        value={finishForm.volume}
                        onFocus={markFinishFormDirty}
                        onChange={(event) => {
                          markFinishFormDirty();
                          setFinishForm((current) => ({ ...current, volume: event.target.value }));
                        }}
                        placeholder="Contoh: 10"
                      />
                    </label>
                    <label>
                      <span>Satuan</span>
                      <select
                        ref={unitFieldRef}
                        value={effectiveFinishUnitId ?? ""}
                        onFocus={markFinishFormDirty}
                        onChange={(event) => {
                          if (assignmentTargetUnitId) return;
                          markFinishFormDirty();
                          setFinishForm((current) => ({ ...current, unitId: event.target.value ? Number(event.target.value) : null }));
                        }}
                        disabled={Boolean(assignmentTargetUnitId)}
                        title={assignmentTargetUnitId ? "Satuan mengikuti penugasan" : "Pilih satuan realisasi"}
                      >
                        <option value="">{assignmentTargetUnitId ? assignmentTargetUnitName || "Satuan penugasan" : "Pilih satuan"}</option>
                        {assignmentTargetUnitId && !units.some((item) => item.id === assignmentTargetUnitId) ? (
                          <option value={assignmentTargetUnitId}>{assignmentTargetUnitName || "Satuan penugasan"}</option>
                        ) : null}
                        {units.map((item) => (
                          <option key={item.id} value={item.id}>{item.namaSatuan}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className={`global-timekeeper-realization ${willExceedTarget ? "over" : isBelowTarget ? "under" : "done"}`}>
                    <span>Total Realisasi</span>
                    <strong>{formatDecimal(totalRealizationAfterInput)} / {formatDecimal(targetValue)}</strong>
                    <small>{isBelowTarget ? `Kurang ${formatDecimal(realizationRemaining)} dari target. Tombol Selesai aktif setelah realisasi mencapai 100%.` : willExceedTarget ? "Realisasi melebihi target. Periksa kembali volume sebelum menyelesaikan." : "Realisasi sudah 100%; aktivitas dapat diselesaikan."}</small>
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          {panelMode ? (
            <>
              <div className="global-timekeeper-side-overlay" onClick={closePanel} aria-hidden="true" />
              <aside className={`global-timekeeper-side-panel global-timekeeper-side-panel--${panelMode}`} role="dialog" aria-modal="true" aria-labelledby="global-timekeeper-side-title">
                <div className="global-timekeeper-side-head">
                  <div>
                    <strong id="global-timekeeper-side-title">{panelMode === "new-task" ? "Tugas Baru" : panelMode === "switch-choice" ? "Pilih Aksi Pindah Tugas" : "Pindah Tugas"}</strong>
                    <span>{panelMode === "new-task" ? "Isi tugas tambahan sesuai alur penugasan yang sudah tersedia." : panelMode === "switch-choice" ? "Tentukan perlakuan untuk aktivitas yang sedang aktif." : "Pilih tugas yang ingin dikerjakan."}</span>
                  </div>
                  <button type="button" onClick={closePanel} aria-label="Tutup panel samping">×</button>
                </div>

                <div className="global-timekeeper-side-body">
                  {panelMode === "switch" ? (
                    <div className="global-timekeeper-switch-panel">
                  <label className="global-timekeeper-search-field">
                    <span>Cari tugas</span>
                    <input
                      type="search"
                      value={assignmentSearch}
                      onChange={(event) => setAssignmentSearch(event.target.value)}
                      placeholder="Cari uraian, target, tim, atau status"
                    />
                  </label>
                  <div className="global-timekeeper-task-list">
                    {filteredAssignments.length ? filteredAssignments.map((item) => (
                      <article key={item.id} className="global-timekeeper-task-item">
                        <div>
                          <strong>{item.title}</strong>
                          <span>Target: {item.outputTarget || "-"}</span>
                          <span>Tim: {item.teamName || "-"}</span>
                          <span>Status: {getTimekeeperAssignmentBadge(item, serverReferenceTimestamp)}</span>
                          <span>Jadwal: {formatTimekeeperDateLabel(item.startDate)} - {formatTimekeeperDateLabel(item.endDate)}</span>
                          {isAssignmentOverdueForTimekeeper(item, serverReferenceTimestamp) ? <span className="timekeeper-task-overdue-note">Lewat jadwal, belum selesai</span> : null}
                        </div>
                        <button type="button" onClick={() => handlePickAssignment(item.id)} disabled={isSaving}>Pilih</button>
                      </article>
                    )) : (
                      <div className="global-timekeeper-empty compact">
                        Belum ada penugasan yang bisa dipilih. Daftar ini menampilkan penugasan yang sudah mulai, termasuk yang lewat jadwal, selama statusnya belum selesai.
                      </div>
                    )}
                  </div>
                </div>
                  ) : null}

                  {panelMode === "switch-choice" ? (
                    <div className="global-timekeeper-choice-panel">
                  <p>
                    Ada aktivitas yang masih {session?.status === "running" ? "berjalan" : "jeda"}. Pilih cara berpindah tugas agar riwayat aktivitas lama tetap tercatat.
                  </p>
                  <button type="button" className="global-timekeeper-secondary" onClick={pauseAndSwitchAssignment} disabled={isSaving}>
                    {session?.status === "paused" ? "Tetap jeda lalu mulai tugas baru" : "Jeda aktivitas saat ini lalu mulai tugas baru"}
                  </button>
                  <button type="button" className="global-timekeeper-success" onClick={finishAndSwitchAssignment} disabled={isSaving}>
                    Selesaikan aktivitas saat ini lalu mulai tugas baru
                  </button>
                  <button type="button" className="global-timekeeper-neutral" onClick={closePanel}>Batal</button>
                </div>
                  ) : null}

                  {panelMode === "new-task" ? (
                    <div className="global-timekeeper-new-task-form">
                  <label>
                    <span>Uraian Tugas</span>
                    <textarea
                      rows={3}
                      value={additionalForm.activity}
                      onChange={(event) => setAdditionalForm((current) => ({ ...current, activity: event.target.value }))}
                      placeholder="Contoh: Menyusun laporan bulanan"
                    />
                  </label>
                  <div className="global-timekeeper-two">
                    <label>
                      <span>Target</span>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={additionalForm.targetVolume}
                        onChange={(event) => setAdditionalForm((current) => ({ ...current, targetVolume: event.target.value }))}
                        placeholder="Contoh: 10"
                      />
                    </label>
                    <label>
                      <span>Satuan</span>
                      <select
                        value={newTaskMeta.unitId ?? ""}
                        onChange={(event) => setNewTaskMeta((current) => ({ ...current, unitId: event.target.value ? Number(event.target.value) : null }))}
                      >
                        <option value="">Pilih satuan</option>
                        {units.map((item) => <option key={item.id} value={item.id}>{item.namaSatuan}</option>)}
                      </select>
                    </label>
                  </div>
                  <label>
                    <span>Tim</span>
                    <select
                      value={newTaskMeta.teamId ?? ""}
                      onChange={(event) => setNewTaskMeta((current) => ({ ...current, teamId: event.target.value ? Number(event.target.value) : null }))}
                    >
                      <option value="">Pilih tim</option>
                      {teamOptions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                    </select>
                  </label>
                  <div className="global-timekeeper-form-actions">
                    <button type="button" className="global-timekeeper-neutral" onClick={closePanel}>Batal</button>
                    <button type="button" className="global-timekeeper-primary" onClick={() => saveAdditionalFromPanel(false)} disabled={isSaving}>
                      Simpan
                    </button>
                    <button type="button" className="global-timekeeper-add" onClick={() => saveAdditionalFromPanel(true)} disabled={isSaving}>
                      Simpan & Mulai
                    </button>
                  </div>
                  <small className="global-timekeeper-sheet-note">
                    Penyimpanan tugas baru tetap mengikuti endpoint dan permission penugasan tambahan yang sudah ada.
                  </small>
                </div>
                  ) : null}
                </div>
              </aside>
            </>
          ) : null}
        </>
      )}

      {autoPausePrompt ? (
        <div className="global-timekeeper-auto-pause-overlay" role="presentation">
          <section className="global-timekeeper-auto-pause-dialog" role="alertdialog" aria-modal="true" aria-labelledby="global-timekeeper-auto-pause-title">
            <div className="global-timekeeper-auto-pause-icon" aria-hidden="true">!</div>
            <div className="global-timekeeper-auto-pause-content">
              <strong id="global-timekeeper-auto-pause-title">Aktivitas akan dijeda otomatis</strong>
              <p>
                Aktivitas <b>{activeTaskTitle}</b> sudah berjalan {formatActivityDuration(AUTO_PAUSE_LIMIT_SECONDS)}.
                Untuk mengurangi risiko lupa memantau aktivitas, sistem akan memilih <b>Jeda</b> dalam {autoPauseCountdown} detik.
              </p>
              <dl>
                <div>
                  <dt>Durasi saat ini</dt>
                  <dd>{formatActivityDuration(isActive ? elapsedSeconds : 0)}</dd>
                </div>
                <div>
                  <dt>Tim</dt>
                  <dd>{activeTeamName}</dd>
                </div>
              </dl>
            </div>
            <div className="global-timekeeper-auto-pause-actions">
              <button type="button" className="global-timekeeper-neutral" onClick={cancelAutoPausePrompt} disabled={isAutoPauseProcessing}>
                Batalkan
                <span>Muncul lagi 5 jam</span>
              </button>
              <button type="button" className="global-timekeeper-secondary" onClick={() => void executeAutoPause(autoPausePrompt.sessionKey)} disabled={isAutoPauseProcessing}>
                {isAutoPauseProcessing ? "Menjeda..." : `Jeda (${autoPauseCountdown})`}
                <span>Otomatis dipilih</span>
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
};
