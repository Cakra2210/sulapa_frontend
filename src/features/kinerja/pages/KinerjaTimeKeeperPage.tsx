import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { createNativeTimekeeperAdditionalAssignment, fetchKinerjaTimekeeperRealizationSummary } from "@/features/kinerja/api/kinerjaApi";
import { useAuth } from "@/features/auth/context/AuthContext";
import {
  fetchOperationalWorkspaceState,
  finishTimekeeper,
  pauseTimekeeper,
  resumeTimekeeper,
  startTimekeeper,
  TimekeeperActivity,
  TimekeeperAssignmentOption,
  TimekeeperLookup
} from "@/features/kinerja/api/timekeeperApi";
import { PageState } from "@/shared/components/PageState";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { useToast } from "@/shared/components/ToastProvider";
import { notifyActivitySessionChanged, subscribeActivitySessionChanged } from "@/features/kinerja/services/activitySessionStore";
import "@/features/kinerja/styles/kinerja.css";
import "@/features/kinerja/styles/timekeeper.css";

type StartForm = {
  assignmentId: string;
  categoryId: string;
  unitId: string;
  activityDate: string;
  activity: string;
};

type FinishForm = {
  activity: string;
  volume: string;
  unitId: string;
};

type QuickTaskForm = {
  activity: string;
  targetVolume: string;
  unitId: string;
  teamId: string;
};

type CockpitTaskCard = {
  assignment: TimekeeperAssignmentOption;
  latestActivity: TimekeeperActivity | null;
  isCurrent: boolean;
  isRunning: boolean;
  isPaused: boolean;
  isCompletedToday: boolean;
  needsEvidence: boolean;
  evidenceCount: number;
  statusLabel: string;
  primaryLabel: string;
  deadlineLabel: string;
};

type SmartRecommendationTone = "info" | "warning" | "success";

type SmartRecommendation = {
  id: string;
  title: string;
  description: string;
  actionLabel: string;
  tone: SmartRecommendationTone;
  taskId?: number;
  action: "pause-current" | "finish-current" | "upload-evidence" | "start-task" | "open-history" | "open-assignment" | "none";
};

const teamMonitoringRoles = new Set(["super_admin", "admin_satker", "kepala_satker", "kasubbag_umum", "ketua_tim", "pejabat_penilai", "reviewer"]);
const DEFAULT_MONITORING_SUMMARY = { totalEmployees: 0, running: 0, paused: 0, finished: 0, notStarted: 0, warnings: 0 };
const DEFAULT_TIMESHEET_SUMMARY = {
  totalActivities: 0,
  finishedActivities: 0,
  runningActivities: 0,
  pausedActivities: 0,
  totalDurationSeconds: 0,
  totalPausedSeconds: 0
};
const HISTORY_VISIBLE_LIMIT = 6;

const todayIso = () => new Date().toISOString().slice(0, 10);

const formatDuration = (seconds: number) => {
  const safeSeconds = Math.max(0, Math.floor(seconds || 0));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const secs = safeSeconds % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
};

const formatShortDuration = (seconds: number) => {
  const safeSeconds = Math.max(0, Math.floor(seconds || 0));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  if (hours > 0) return `${hours}j ${minutes}m`;
  return `${minutes}m`;
};

const parseDateTime = (value?: string | null) => {
  if (!value) return null;
  const normalized = value.includes("T") ? value : value.replace(" ", "T");
  const parsed = new Date(normalized).getTime();
  return Number.isFinite(parsed) ? parsed : null;
};

const toDateBoundaryTimestamp = (value?: string | null, boundary: "start" | "end" = "start") => {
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

const getDeadlineTimestamp = (value?: string | null) => toDateBoundaryTimestamp(value, "end");

const daysUntil = (date?: string | null, baseDate = todayIso()) => {
  if (!date) return null;
  const target = parseDateTime(date.slice(0, 10));
  const base = parseDateTime(baseDate.slice(0, 10));
  if (target === null || base === null) return null;
  return Math.ceil((target - base) / 86400000);
};

const isSameIsoDate = (left?: string | null, right?: string | null) => Boolean(left && right && left.slice(0, 10) === right.slice(0, 10));

const computeLiveDuration = (current: TimekeeperActivity | null, tick: number) => {
  if (!current) return 0;
  if (current.activityStatus === "berjalan" && current.startedAt) {
    const started = parseDateTime(current.startedAt);
    if (!started) return current.activeDurationSeconds || 0;
    return Math.max(0, Math.floor((tick - started) / 1000) - Number(current.totalPausedSeconds || 0));
  }
  return Number(current.activeDurationSeconds || 0);
};

const statusLabel = (status?: string | null) => {
  if (status === "berjalan") return "Berjalan";
  if (status === "jeda") return "Jeda";
  if (status === "selesai") return "Selesai";
  if (status === "dibatalkan") return "Dibatalkan";
  return "Belum mulai";
};

const hasAssignmentEnteredRange = (assignment: Pick<TimekeeperAssignmentOption, "startDate">, referenceTimestamp: number) => {
  const startTimestamp = toDateBoundaryTimestamp(assignment.startDate || null, "start");
  if (!startTimestamp) return true;

  return referenceTimestamp >= startTimestamp;
};

const numberOrNull = (value: string) => {
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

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

export const KinerjaTimeKeeperPage = () => {
  const toast = useToast();
  const navigate = useNavigate();
  const { user } = useAuth();
  const canViewTeamMonitoring = teamMonitoringRoles.has(String(user?.role || ""));
  const [current, setCurrent] = useState<TimekeeperActivity | null>(null);
  const [activities, setActivities] = useState<TimekeeperActivity[]>([]);
  const [assignments, setAssignments] = useState<TimekeeperAssignmentOption[]>([]);
  const [units, setUnits] = useState<TimekeeperLookup[]>([]);
  const [monitoringSummary, setMonitoringSummary] = useState(DEFAULT_MONITORING_SUMMARY);
  const [workspaceCanViewTeamMonitoring, setWorkspaceCanViewTeamMonitoring] = useState(false);
  const [timesheetSummary, setTimesheetSummary] = useState({ totalActivities: 0, finishedActivities: 0, runningActivities: 0, pausedActivities: 0, totalDurationSeconds: 0, totalPausedSeconds: 0 });
  const [selectedDate] = useState(todayIso());
  const [startForm, setStartForm] = useState<StartForm>({ assignmentId: "", categoryId: "", unitId: "", activityDate: todayIso(), activity: "" });
  const [finishForm, setFinishForm] = useState<FinishForm>({ activity: "", volume: "", unitId: "" });
  const [realizationSummary, setRealizationSummary] = useState({ previousRealization: 0, target: 0 });
  const [pauseReason, setPauseReason] = useState("");
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [quickAddView, setQuickAddView] = useState<"actions" | "new-task">("actions");
  const [isSwitchTaskOpen, setIsSwitchTaskOpen] = useState(false);
  const [switchTaskKeyword, setSwitchTaskKeyword] = useState("");
  const [quickTaskForm, setQuickTaskForm] = useState<QuickTaskForm>({ activity: "", targetVolume: "", unitId: "", teamId: "" });
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
  const [dismissedRecommendationIds, setDismissedRecommendationIds] = useState<string[]>([]);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(Date.now());
  const actionLockRef = useRef<string | null>(null);

  const isActivityRunning = Boolean(current && current.activityStatus === "berjalan");
  const assignmentRangeReferenceTimestamp = toDateBoundaryTimestamp(selectedDate, "start") || Date.now();

  const visibleAssignments = useMemo(
    () => assignments.filter((item) => hasAssignmentEnteredRange(item, assignmentRangeReferenceTimestamp)),
    [assignments, assignmentRangeReferenceTimestamp]
  );

  const liveDuration = useMemo(() => computeLiveDuration(current, tick), [current, tick]);

  const activeAssignment = useMemo(
    () => current?.assignmentId ? assignments.find((item) => Number(item.id) === Number(current.assignmentId)) || null : null,
    [assignments, current?.assignmentId]
  );

  const currentDeadlineTimestamp = getDeadlineTimestamp(activeAssignment?.endDate || null);
  const isCurrentOverdue = Boolean(
    current &&
    (current.activityStatus === "berjalan" || current.activityStatus === "jeda") &&
    currentDeadlineTimestamp &&
    currentDeadlineTimestamp < tick
  );
  const currentTimerTone = isCurrentOverdue
    ? "late"
    : current?.activityStatus === "berjalan"
      ? "running"
      : current?.activityStatus === "jeda"
        ? "paused"
        : "idle";
  const currentStatusClass = isCurrentOverdue ? "terlambat" : current?.activityStatus || "idle";
  const currentStatusLabel = isCurrentOverdue ? "Terlambat" : statusLabel(current?.activityStatus);

  const targetValue = useMemo(
    () => parseLocalizedNumber(activeAssignment?.outputTarget || current?.output || ""),
    [activeAssignment?.outputTarget, current?.output]
  );

  const currentRealizationValue = useMemo(
    () => parseLocalizedNumber(finishForm.volume),
    [finishForm.volume]
  );

  const totalRealizationAfterInput = realizationSummary.previousRealization + currentRealizationValue;
  const realizationRemaining = Math.max(0, targetValue - totalRealizationAfterInput);
  const isBelowTarget = targetValue > 0 && totalRealizationAfterInput < targetValue;
  const willExceedTarget = targetValue > 0 && totalRealizationAfterInput > targetValue;
  const hasReachedTarget = targetValue > 0 && totalRealizationAfterInput + 0.000001 >= targetValue;
  const effectiveFinishUnitId = finishForm.unitId || (current?.unitId ? String(current.unitId) : "");
  const finishButtonDisabledReason = !current
    ? "Belum ada aktivitas aktif"
    : currentRealizationValue <= 0
      ? "Isi volume realisasi terlebih dahulu"
      : !effectiveFinishUnitId
        ? "Pilih satuan realisasi terlebih dahulu"
        : targetValue <= 0
          ? "Target penugasan belum valid"
          : !hasReachedTarget
            ? `Tombol aktif setelah realisasi mencapai target ${formatDecimal(targetValue)}`
            : "";
  const canFinishCurrent = Boolean(current && !isSaving && !finishButtonDisabledReason);

  const dailySummaryText = useMemo(() => {
    const finishedCount = activities.filter((item) => item.activityStatus === "selesai").length;
    const evidenceCount = activities.reduce((sum, item) => sum + Number(item.evidenceCount || 0), 0);
    return `${activities.length} aktivitas · ${finishedCount} selesai · ${formatShortDuration(timesheetSummary.totalDurationSeconds)} efektif · ${evidenceCount} bukti`;
  }, [activities, timesheetSummary.totalDurationSeconds]);

  const visibleHistoryActivities = useMemo(
    () => activities.slice(0, HISTORY_VISIBLE_LIMIT),
    [activities]
  );

  const hiddenHistoryCount = Math.max(0, activities.length - visibleHistoryActivities.length);

  const taskCards = useMemo<CockpitTaskCard[]>(() => {
    const latestActivityByAssignment = new Map<number, TimekeeperActivity>();

    activities.forEach((activity) => {
      if (!activity.assignmentId) return;
      const assignmentId = Number(activity.assignmentId);
      const previous = latestActivityByAssignment.get(assignmentId);
      const previousTime = parseDateTime(previous?.lastActivityAt || previous?.finishedAt || previous?.startedAt || null) || 0;
      const nextTime = parseDateTime(activity.lastActivityAt || activity.finishedAt || activity.startedAt || null) || Number(activity.id || 0);
      if (!previous || nextTime >= previousTime) {
        latestActivityByAssignment.set(assignmentId, activity);
      }
    });

    return visibleAssignments
      .map((assignment) => {
        const latestActivity = latestActivityByAssignment.get(Number(assignment.id)) || null;
        const isCurrent = Boolean(current?.assignmentId && Number(current.assignmentId) === Number(assignment.id));
        const isRunning = Boolean(isCurrent && current?.activityStatus === "berjalan");
        const isPaused = Boolean(isCurrent && current?.activityStatus === "jeda");
        const evidenceCount = Number((isCurrent ? current?.evidenceCount : latestActivity?.evidenceCount) || 0);
        const isCompletedToday = Boolean(
          latestActivity?.activityStatus === "selesai" &&
          latestActivity.activityDate?.slice(0, 10) === selectedDate
        );
        const needsEvidence = isCompletedToday && evidenceCount <= 0;
        const deadlineLabel = assignment.endDate || "-";

        const statusText = isRunning
          ? "Berjalan"
          : isPaused
            ? "Jeda"
            : needsEvidence
              ? "Perlu Bukti"
              : isCompletedToday
                ? "Selesai Hari Ini"
                : Number(assignment.progress || 0) >= 100
                  ? "Selesai"
                  : "Prioritas";

        const primaryLabel = isRunning
          ? "Berjalan"
          : isPaused
            ? "Lanjutkan"
            : needsEvidence
              ? "Unggah Bukti"
              : isCompletedToday || Number(assignment.progress || 0) >= 100
                ? "Selesai"
                : isActivityRunning
                  ? "Jeda & Mulai"
                  : "Mulai Kerja";

        return {
          assignment,
          latestActivity,
          isCurrent,
          isRunning,
          isPaused,
          isCompletedToday,
          needsEvidence,
          evidenceCount,
          statusLabel: statusText,
          primaryLabel,
          deadlineLabel
        };
      })
      .sort((left, right) => {
        const rank = (item: CockpitTaskCard) => item.isCurrent ? 0 : item.needsEvidence ? 1 : item.isCompletedToday ? 3 : 2;
        const rankDiff = rank(left) - rank(right);
        if (rankDiff !== 0) return rankDiff;
        return (left.assignment.endDate || "9999-12-31").localeCompare(right.assignment.endDate || "9999-12-31");
      })
      .slice(0, 6);
  }, [visibleAssignments, activities, current, isActivityRunning, selectedDate]);

  const selectedTask = useMemo(
    () => taskCards.find((task) => task.assignment.id === selectedTaskId) || taskCards[0] || null,
    [selectedTaskId, taskCards]
  );

  const filteredSwitchAssignments = useMemo(() => {
    const keyword = switchTaskKeyword.trim().toLowerCase();

    return visibleAssignments
      .filter((item) => !current?.assignmentId || Number(item.id) !== Number(current.assignmentId))
      .filter((item) => {
        if (!keyword) return true;
        return [item.title, item.activityName, item.outputTarget, item.teamName, item.status]
          .some((value) => String(value || "").toLowerCase().includes(keyword));
      })
      .sort((left, right) => {
        const leftDone = Number(left.progress || 0) >= 100 ? 1 : 0;
        const rightDone = Number(right.progress || 0) >= 100 ? 1 : 0;
        if (leftDone !== rightDone) return leftDone - rightDone;
        return (left.endDate || "9999-12-31").localeCompare(right.endDate || "9999-12-31");
      });
  }, [visibleAssignments, current?.assignmentId, switchTaskKeyword]);

  const quickTaskTeamOptions = useMemo(() => {
    const map = new Map<number, string>();
    assignments.forEach((item) => {
      if (item.teamId && item.teamName) map.set(item.teamId, item.teamName);
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [assignments]);

  const smartContext = useMemo(() => {
    if (!selectedTask) {
      return {
        title: "Belum ada tugas dipilih",
        description: "Pilih kartu tugas untuk melihat konteks kerja dan aksi yang relevan.",
        actionLabel: "",
        tone: "info"
      };
    }

    if (selectedTask.isRunning && liveDuration >= 3 * 3600) {
      return {
        title: "Aktivitas sudah berjalan lebih dari 3 jam",
        description: "Pertimbangkan jeda atau selesaikan jika output sudah terbentuk.",
        actionLabel: "Jeda Aktivitas",
        tone: "warning"
      };
    }

    if (selectedTask.needsEvidence) {
      return {
        title: "Bukti belum diunggah",
        description: "Aktivitas sudah selesai hari ini, tetapi belum memiliki bukti dukung.",
        actionLabel: "Unggah Bukti",
        tone: "warning"
      };
    }

    if (selectedTask.assignment.endDate && selectedTask.assignment.endDate.slice(0, 10) <= selectedDate && Number(selectedTask.assignment.progress || 0) < 100) {
      return {
        title: "Deadline tugas hari ini",
        description: "Prioritaskan tugas ini agar realisasi, bukti, dan progres tetap sinkron.",
        actionLabel: selectedTask.isCurrent ? "Lihat Aktivitas" : "Mulai Kerja",
        tone: "warning"
      };
    }

    if (!selectedTask.latestActivity) {
      return {
        title: "Belum ada logbook hari ini",
        description: "Mulai kerja dari kartu agar timer dan logbook dibuat otomatis.",
        actionLabel: "Mulai Kerja",
        tone: "info"
      };
    }

    if (!String(selectedTask.latestActivity.output || selectedTask.assignment.outputTarget || "").trim()) {
      return {
        title: "Output belum lengkap",
        description: "Lengkapi output saat menyelesaikan aktivitas agar rekap kinerja lebih rapi.",
        actionLabel: "Lengkapi Output",
        tone: "info"
      };
    }

    return {
      title: "Konteks tugas siap",
      description: "Tugas sudah memiliki konteks kerja. Lanjutkan sesuai prioritas hari ini.",
      actionLabel: selectedTask.isPaused ? "Lanjutkan" : selectedTask.isCompletedToday ? "Lihat Riwayat" : "Mulai Kerja",
      tone: "success"
    };
  }, [selectedTask, liveDuration, selectedDate]);

  const smartRecommendations = useMemo<SmartRecommendation[]>(() => {
    const recommendations: SmartRecommendation[] = [];
    const addRecommendation = (item: SmartRecommendation) => {
      if (!recommendations.some((existing) => existing.id === item.id)) {
        recommendations.push(item);
      }
    };

    const runningTask = taskCards.find((task) => task.isRunning);
    const pausedTask = taskCards.find((task) => task.isPaused);
    const evidenceTask = taskCards.find((task) => task.needsEvidence);
    const overdueTask = taskCards.find((task) => {
      const remainingDays = daysUntil(task.assignment.endDate, selectedDate);
      return remainingDays !== null && remainingDays < 0 && !task.isCompletedToday && Number(task.assignment.progress || 0) < 100;
    });
    const deadlineSoonTask = taskCards.find((task) => {
      const remainingDays = daysUntil(task.assignment.endDate, selectedDate);
      return remainingDays !== null && remainingDays >= 0 && remainingDays <= 2 && !task.isCompletedToday && Number(task.assignment.progress || 0) < 100;
    });
    const hasFinishedActivity = activities.some((activity) => activity.activityStatus === "selesai");
    const currentPausedAt = parseDateTime(current?.pausedAt || null);
    const currentPausedSeconds = current?.activityStatus === "jeda" && currentPausedAt ? Math.floor((tick - currentPausedAt) / 1000) : 0;

    if (!taskCards.length) {
      addRecommendation({
        id: "assignment-empty",
        title: "Tugas belum tersedia",
        description: "Buat atau tarik penugasan dulu. Cockpit sebaiknya tidak dipakai untuk aktivitas lepas terus-menerus.",
        actionLabel: "Buka Penugasan",
        tone: "info",
        action: "open-assignment"
      });
    }

    if (current?.activityStatus === "berjalan" && liveDuration >= 2 * 3600) {
      addRecommendation({
        id: `running-long:${current.id}`,
        title: "Cek ritme kerja",
        description: `Aktivitas sudah berjalan ${formatShortDuration(liveDuration)}. Jeda singkat lebih aman daripada membiarkan timer terlalu panjang.`,
        actionLabel: "Jeda",
        tone: "warning",
        taskId: runningTask?.assignment.id,
        action: "pause-current"
      });
    }

    if (current?.activityStatus === "jeda" && currentPausedSeconds >= 30 * 60) {
      addRecommendation({
        id: `paused-long:${current.id}`,
        title: "Aktivitas lama dalam status jeda",
        description: "Lanjutkan jika masih dikerjakan, atau selesaikan supaya rekap hari ini tidak menggantung.",
        actionLabel: "Selesaikan",
        tone: "warning",
        taskId: pausedTask?.assignment.id,
        action: "finish-current"
      });
    }

    if (evidenceTask) {
      addRecommendation({
        id: `evidence:${evidenceTask.assignment.id}`,
        title: "Bukti dukung belum lengkap",
        description: `${evidenceTask.assignment.title} sudah selesai hari ini, tetapi belum punya bukti. Lengkapi sebelum lupa konteksnya.`,
        actionLabel: "Unggah Bukti",
        tone: "warning",
        taskId: evidenceTask.assignment.id,
        action: "upload-evidence"
      });
    }

    if (overdueTask) {
      addRecommendation({
        id: `overdue:${overdueTask.assignment.id}`,
        title: "Ada tugas melewati deadline",
        description: "Kerjakan satu langkah kecil dulu dan catat progresnya agar status tidak diam.",
        actionLabel: overdueTask.isCurrent ? "Lihat Aktivitas" : "Mulai",
        tone: "warning",
        taskId: overdueTask.assignment.id,
        action: overdueTask.isCurrent ? "none" : "start-task"
      });
    } else if (deadlineSoonTask) {
      addRecommendation({
        id: `deadline-soon:${deadlineSoonTask.assignment.id}`,
        title: "Prioritaskan deadline dekat",
        description: `${deadlineSoonTask.assignment.title} jatuh tempo ${isSameIsoDate(deadlineSoonTask.assignment.endDate, selectedDate) ? "hari ini" : "dalam 2 hari"}.`,
        actionLabel: deadlineSoonTask.isCurrent ? "Sedang Dikerjakan" : "Mulai",
        tone: "info",
        taskId: deadlineSoonTask.assignment.id,
        action: deadlineSoonTask.isCurrent ? "none" : "start-task"
      });
    }

    if (!activities.length && selectedTask) {
      addRecommendation({
        id: `first-logbook:${selectedTask.assignment.id}`,
        title: "Mulai dari satu tugas",
        description: "Belum ada logbook hari ini. Pilih satu tugas prioritas agar timer, logbook, dan progres bergerak dari sumber yang sama.",
        actionLabel: "Mulai",
        tone: "info",
        taskId: selectedTask.assignment.id,
        action: "start-task"
      });
    }

    if (activities.length > 0 && !hasFinishedActivity && current) {
      addRecommendation({
        id: `finish-first:${current.id}`,
        title: "Tutup minimal satu output",
        description: "Hari ini sudah ada aktivitas, tetapi belum ada yang selesai. Tutup aktivitas jika outputnya sudah jelas.",
        actionLabel: "Selesaikan",
        tone: "info",
        taskId: runningTask?.assignment.id || pausedTask?.assignment.id,
        action: "finish-current"
      });
    }

    return recommendations
      .filter((item) => !dismissedRecommendationIds.includes(item.id))
      .slice(0, 3);
  }, [activities, current, dismissedRecommendationIds, liveDuration, selectedDate, selectedTask, taskCards, tick]);

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setIsLoading(true);
    setError(null);
    try {
      const workspaceState = await fetchOperationalWorkspaceState(selectedDate);
      setAssignments(workspaceState.assignments || []);
      setUnits(workspaceState.units || []);
      setCurrent(workspaceState.current || null);
      setActivities(workspaceState.todayActivities || []);
      setTimesheetSummary(workspaceState.timesheetSummary || DEFAULT_TIMESHEET_SUMMARY);
      setWorkspaceCanViewTeamMonitoring(Boolean(workspaceState.canViewTeamMonitoring));
      setMonitoringSummary(workspaceState.canViewTeamMonitoring ? workspaceState.monitoringSummary || DEFAULT_MONITORING_SUMMARY : DEFAULT_MONITORING_SUMMARY);
    } catch (loadError: any) {
      const message = loadError?.response?.data?.message || loadError?.message || "Data Time Keeper belum dapat dimuat";
      setError(message);
      if (!silent) toast.error("Gagal memuat Time Keeper", message);
    } finally {
      if (!silent) setIsLoading(false);
    }
  }, [selectedDate, toast]);

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  useEffect(() => subscribeActivitySessionChanged(
    () => {
      void loadData(true);
    },
    { ignoreSource: "workspace" }
  ), [loadData]);

  useEffect(() => {
    const timer = window.setInterval(() => setTick(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const refreshInterval = current?.activityStatus === "berjalan" ? 5000 : 30000;
    const refresh = () => {
      if (document.visibilityState === "visible") {
        void loadData(true);
      }
    };
    const id = window.setInterval(refresh, refreshInterval);
    const onVisibility = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [current?.activityStatus, loadData]);

  useEffect(() => {
    if (!current) {
      setFinishForm({ activity: "", volume: "", unitId: "" });
      return;
    }

    setFinishForm({
      activity: current.activity || current.assignmentTitle || "Aktivitas kerja",
      volume: current.volume ? String(current.volume) : "",
      unitId: current.unitId ? String(current.unitId) : ""
    });
  }, [current?.id]);

  useEffect(() => {
    const loadRealizationSummary = async () => {
      if (!current?.assignmentId) {
        setRealizationSummary({ previousRealization: 0, target: targetValue });
        return;
      }

      try {
        const summary = await fetchKinerjaTimekeeperRealizationSummary({
          assignmentId: Number(current.assignmentId),
          excludeLogbookId: current.id || null
        });
        setRealizationSummary({ previousRealization: summary.previousRealization, target: targetValue });
      } catch {
        const fallbackPreviousRealization = activities
          .filter((item) => item.id !== current.id && Number(item.assignmentId || 0) === Number(current.assignmentId || 0))
          .reduce((sum, item) => sum + Number(item.volume || 0), 0);
        setRealizationSummary({ previousRealization: fallbackPreviousRealization, target: targetValue });
      }
    };

    void loadRealizationSummary();
  }, [activities, current?.assignmentId, current?.id, targetValue]);

  const runAction = async (action: () => Promise<unknown>, successMessage: string, actionKey = successMessage) => {
    if (actionLockRef.current) {
      toast.info("Aksi sedang diproses", "Tunggu respons sistem agar data tidak masuk ganda.");
      return false;
    }

    actionLockRef.current = actionKey;
    setIsSaving(true);
    try {
      await action();
      toast.success(successMessage);
      await loadData(true);
      notifyActivitySessionChanged("workspace", "state");
      return true;
    } catch (actionError: any) {
      const message = actionError?.response?.data?.message || actionError?.message || "Aksi Time Keeper gagal diproses";
      toast.error("Aksi gagal", message);
      return false;
    } finally {
      actionLockRef.current = null;
      setIsSaving(false);
    }
  };

  const startAssignmentFromCard = async (assignment: TimekeeperAssignmentOption) => {
    const isSameAsCurrent = Boolean(current?.assignmentId && Number(current.assignmentId) === Number(assignment.id));

    if (current?.activityStatus === "berjalan" && isSameAsCurrent) {
      toast.info("Aktivitas sedang berjalan", "Gunakan tombol Jeda atau Selesai pada blok Aktivitas Saat Ini.");
      return false;
    }

    return await runAction(
      async () => {
        if (current?.activityStatus === "berjalan" && current?.id && !isSameAsCurrent) {
          await pauseTimekeeper({ logbookId: current.id, pauseReason: "Berpindah tugas dari Ruang Kerja Terpadu" });
        }

        if (current?.activityStatus === "jeda" && isSameAsCurrent) {
          await resumeTimekeeper({ logbookId: current.id || null });
          return;
        }

        await startTimekeeper({
          assignmentId: assignment.id,
          periodeId: assignment.periodeId ?? null,
          teamId: assignment.teamId ?? null,
          indicatorId: assignment.indicatorId ?? null,
          activityId: assignment.activityId ?? null,
          categoryId: numberOrNull(startForm.categoryId),
          unitId: numberOrNull(startForm.unitId),
          activityDate: startForm.activityDate || todayIso(),
          activity: assignment.title || assignment.activityName || "Aktivitas kerja",
          output: assignment.outputTarget || "",
          requestKey: `workspace:start:${selectedDate}:${assignment.id}`
        });
      },
      current?.activityStatus === "berjalan" && !isSameAsCurrent
        ? "Aktivitas lama dijeda dan tugas baru dimulai"
        : current?.activityStatus === "jeda" && isSameAsCurrent
          ? "Aktivitas berhasil dilanjutkan"
          : "Aktivitas berhasil dimulai",
      `start-assignment:${assignment.id}`
    );
  };

  const uploadEvidenceFromTask = (task: CockpitTaskCard) => {
    setSelectedTaskId(task.assignment.id);
    const activityId = task.latestActivity?.id || (task.isCurrent ? current?.id : null);

    if (!activityId) {
      toast.warning("Mulai kerja terlebih dahulu", "Bukti dukung harus melekat pada logbook/aktivitas yang sudah dibuat.");
      return;
    }

    navigate(`/kinerja/evidence?activityId=${activityId}&assignmentId=${task.assignment.id}`);
  };

  const handleTaskPrimaryAction = async (task: CockpitTaskCard) => {
    setSelectedTaskId(task.assignment.id);

    if (task.needsEvidence) {
      uploadEvidenceFromTask(task);
      return false;
    }

    if (task.isCompletedToday || Number(task.assignment.progress || 0) >= 100) {
      toast.info("Tugas sudah selesai", "Tidak perlu membuat aktivitas baru untuk tugas yang sudah selesai hari ini.");
      return false;
    }

    return await startAssignmentFromCard(task.assignment);
  };

  const handleSmartContextAction = async () => {
    if (!selectedTask) return;

    if (smartContext.actionLabel === "Jeda Aktivitas") {
      await handlePause();
      return;
    }

    if (smartContext.actionLabel === "Unggah Bukti") {
      uploadEvidenceFromTask(selectedTask);
      return;
    }

    if (smartContext.actionLabel === "Lihat Riwayat") {
      setIsHistoryOpen(true);
      return;
    }

    if (smartContext.actionLabel === "Lengkapi Output") {
      if (selectedTask.isCurrent) {
        toast.info("Lengkapi realisasi", "Isi Volume Realisasi pada blok Aktivitas Saat Ini sampai mencapai 100% target.");
      } else {
        toast.info("Aktifkan tugas terlebih dahulu", "Realisasi dilengkapi dari blok Aktivitas Saat Ini.");
      }
      return;
    }

    if (!selectedTask.isCompletedToday && Number(selectedTask.assignment.progress || 0) < 100) {
      await handleTaskPrimaryAction(selectedTask);
    }
  };

  const dismissSmartRecommendation = (recommendationId: string) => {
    setDismissedRecommendationIds((currentIds) => currentIds.includes(recommendationId) ? currentIds : [...currentIds, recommendationId]);
  };

  const handleSmartRecommendationAction = async (recommendation: SmartRecommendation) => {
    const targetTask = recommendation.taskId
      ? taskCards.find((task) => task.assignment.id === recommendation.taskId) || null
      : selectedTask;

    if (targetTask) {
      setSelectedTaskId(targetTask.assignment.id);
    }

    if (recommendation.action === "pause-current") {
      await handlePause();
      return;
    }

    if (recommendation.action === "finish-current") {
      if (current) {
        await handleFinish();
      } else {
        toast.info("Tidak ada aktivitas aktif", "Mulai atau pilih aktivitas terlebih dahulu.");
      }
      return;
    }

    if (recommendation.action === "upload-evidence") {
      if (targetTask) {
        uploadEvidenceFromTask(targetTask);
      } else {
        toast.info("Pilih tugas terlebih dahulu", "Bukti harus melekat pada tugas dan logbook yang jelas.");
      }
      return;
    }

    if (recommendation.action === "start-task") {
      if (targetTask) {
        await handleTaskPrimaryAction(targetTask);
      } else {
        toast.info("Pilih tugas terlebih dahulu", "Tidak ada tugas yang bisa dimulai dari saran ini.");
      }
      return;
    }

    if (recommendation.action === "open-history") {
      setIsHistoryOpen(true);
      return;
    }

    if (recommendation.action === "open-assignment") {
      navigate("/kinerja/assignment");
      return;
    }

    toast.info("Saran sudah ditandai", "Tidak ada aksi otomatis yang perlu dijalankan.");
  };

  const resetQuickTaskForm = () => {
    setQuickTaskForm({ activity: "", targetVolume: "", unitId: "", teamId: "" });
  };

  const closeQuickAdd = () => {
    setIsQuickAddOpen(false);
    setQuickAddView("actions");
  };

  const openQuickTaskForm = () => {
    setIsSwitchTaskOpen(false);
    setSwitchTaskKeyword("");
    setIsQuickAddOpen(true);
    setQuickAddView("new-task");
  };

  const openSwitchTaskDialog = () => {
    setIsQuickAddOpen(false);
    setQuickAddView("actions");
    setSwitchTaskKeyword("");
    setIsSwitchTaskOpen(true);
  };

  const closeSwitchTaskDialog = () => {
    setIsSwitchTaskOpen(false);
    setSwitchTaskKeyword("");
  };

  const handleSwitchTask = async (assignment: TimekeeperAssignmentOption) => {
    const saved = await startAssignmentFromCard(assignment);
    if (saved) closeSwitchTaskDialog();
  };

  const saveQuickTask = async (startAfterCreate = false) => {
    const activity = quickTaskForm.activity.trim();
    const targetVolume = Number(String(quickTaskForm.targetVolume).replace(",", "."));
    const unitId = numberOrNull(quickTaskForm.unitId);
    const teamId = numberOrNull(quickTaskForm.teamId);

    if (!activity) {
      toast.error("Uraian tugas wajib diisi", "Isi uraian tugas sebelum membuat penugasan cepat.");
      return;
    }

    if (!Number.isFinite(targetVolume) || targetVolume <= 0) {
      toast.error("Target belum valid", "Isi target lebih dari 0 sebelum membuat penugasan cepat.");
      return;
    }

    const saved = await runAction(
      async () => {
        if (startAfterCreate && current?.activityStatus === "berjalan" && current?.id) {
          await pauseTimekeeper({ logbookId: current.id, pauseReason: "Berpindah ke penugasan cepat dari Ruang Kerja Terpadu" });
        }

        const created = await createNativeTimekeeperAdditionalAssignment({ activity, targetVolume, unitId, teamId });
        const createdId = Number(created.data?.id || 0);

        if (startAfterCreate) {
          if (!createdId) throw new Error("Penugasan cepat belum mengembalikan ID dari server.");
          await startTimekeeper({
            assignmentId: createdId,
            unitId,
            activityDate: selectedDate || todayIso(),
            activity,
            output: String(targetVolume),
            requestKey: `workspace:quick-task:${selectedDate}:${createdId}`
          });
        }
      },
      startAfterCreate ? "Penugasan cepat dibuat dan aktivitas dimulai" : "Penugasan cepat berhasil dibuat",
      `quick-task:${startAfterCreate ? "start" : "save"}:${activity}`
    );

    if (!saved) return;

    resetQuickTaskForm();
    closeQuickAdd();
  };

  const quickStartSelectedTask = async () => {
    if (!selectedTask) {
      toast.info("Belum ada tugas dipilih", "Pilih kartu tugas terlebih dahulu atau buka menu Penugasan.");
      return;
    }

    const saved = await handleTaskPrimaryAction(selectedTask);
    if (saved) closeQuickAdd();
  };

  const quickUploadEvidence = () => {
    const task = selectedTask || taskCards.find((item) => item.isCurrent) || null;
    if (!task) {
      toast.info("Belum ada aktivitas", "Mulai kerja terlebih dahulu agar bukti melekat ke logbook yang benar.");
      return;
    }

    uploadEvidenceFromTask(task);
    closeQuickAdd();
  };

  const quickPauseCurrent = async () => {
    if (!current || current.activityStatus !== "berjalan") {
      toast.info("Tidak ada aktivitas berjalan", "Aktivitas hanya dapat dijeda jika sedang berjalan.");
      return;
    }

    await handlePause();
    closeQuickAdd();
  };

  const quickFinishCurrent = async () => {
    if (!current) {
      toast.info("Tidak ada aktivitas aktif", "Mulai kerja terlebih dahulu sebelum menandai selesai.");
      return;
    }

    const saved = await handleFinish();
    if (saved) closeQuickAdd();
  };

  const handlePause = async () => {
    await runAction(
      () => pauseTimekeeper({ logbookId: current?.id || null, pauseReason }),
      "Aktivitas berhasil dijeda",
      `pause-activity:${current?.id || "current"}`
    );
    setPauseReason("");
  };

  const handleResume = async () => {
    await runAction(
      () => resumeTimekeeper({ logbookId: current?.id || null }),
      "Aktivitas berhasil dilanjutkan",
      `resume-activity:${current?.id || "current"}`
    );
  };

  const handleFinish = async () => {
    if (!current) {
      toast.info("Tidak ada aktivitas aktif", "Mulai kerja terlebih dahulu sebelum menandai selesai.");
      return false;
    }

    if (finishButtonDisabledReason) {
      toast.info("Belum bisa selesai", finishButtonDisabledReason);
      return false;
    }

    if (willExceedTarget) {
      const confirmed = window.confirm(
        `Total realisasi akan menjadi ${formatDecimal(totalRealizationAfterInput)}, lebih tinggi dari target ${formatDecimal(targetValue)}. Data tetap dapat disimpan. Lanjutkan?`
      );
      if (!confirmed) return false;
    }

    const activity = finishForm.activity.trim() || current.activity || current.assignmentTitle || "Aktivitas kerja";
    const saved = await runAction(
      () => finishTimekeeper({
        logbookId: current.id || null,
        activity,
        output: current.output || activity,
        volume: currentRealizationValue,
        unitId: numberOrNull(effectiveFinishUnitId)
      }),
      "Aktivitas berhasil diselesaikan",
      `finish-activity:${current.id || "current"}`
    );

    if (!saved) return false;

    setFinishForm({ activity: "", volume: "", unitId: "" });
    return true;
  };

  if (isLoading) {
    return <PageState variant="loading" title="Memuat Time Keeper" description="Sedang mengambil aktivitas dari server." />;
  }

  return (
    <div className="timekeeper-page cockpit-workspace-page" aria-busy={isSaving}>
      <SectionHeader
        title="Ruang Kerja Terpadu"
        description="Cockpit kerja harian untuk melihat aktivitas saat ini, mulai tugas, dan menjaga logbook serta progres tetap terhubung."
        actions={(
          <button type="button" className="button-primary cockpit-quick-add-button" onClick={() => setIsQuickAddOpen(true)} disabled={isSaving}>
            + Tambah Cepat
          </button>
        )}
      />

      {error ? <PageState variant="error" compact title="Sebagian data belum dapat dimuat" description={error} actionLabel="Coba lagi" onAction={() => void loadData(false)} /> : null}

      <section className="timekeeper-grid timekeeper-grid-top">
        <article className={`timekeeper-card timekeeper-current status-${currentStatusClass} timer-tone-${currentTimerTone}`}>
          <div className="timekeeper-card-head">
            <div>
              <span className="eyebrow">Aktivitas saat ini</span>
              <h2>{current?.activity || "Belum ada aktivitas berjalan"}</h2>
            </div>
            <span className={`timekeeper-badge status-${currentStatusClass}`}>{currentStatusLabel}</span>
          </div>

          <div className="timekeeper-timer" aria-live="polite">{formatDuration(liveDuration)}</div>

          {current ? (
            <>
              <div className="timekeeper-current-meta">
                <span>Penugasan: <strong>{current.assignmentTitle || "Aktivitas bebas"}</strong></span>
                <span>Mulai: <strong>{current.startTime || "-"}</strong></span>
                <span>Jeda: <strong>{formatShortDuration(current.totalPausedSeconds || 0)}</strong></span>
              </div>

              <div className="timekeeper-form timekeeper-current-completion">
                <div className="timekeeper-form-row">
                  <label>
                    <span>Volume Realisasi</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={finishForm.volume}
                      onChange={(event) => setFinishForm((value) => ({ ...value, volume: event.target.value }))}
                      placeholder="Contoh: 1"
                    />
                  </label>
                  <label>
                    <span>Satuan</span>
                    <select
                      value={effectiveFinishUnitId}
                      onChange={(event) => setFinishForm((value) => ({ ...value, unitId: event.target.value }))}
                    >
                      <option value="">Pilih satuan</option>
                      {current.unitId && current.unitName && !units.some((item) => Number(item.id) === Number(current.unitId)) ? (
                        <option value={current.unitId}>{current.unitName}</option>
                      ) : null}
                      {units.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                    </select>
                  </label>
                </div>

                <div className={`global-timekeeper-realization ${willExceedTarget ? "over" : isBelowTarget ? "under" : "done"}`}>
                  <span>Total Realisasi</span>
                  <strong>{formatDecimal(totalRealizationAfterInput)} / {formatDecimal(targetValue)}</strong>
                  <small>{isBelowTarget ? `Kurang ${formatDecimal(realizationRemaining)} dari target. Tombol Selesai aktif setelah realisasi mencapai 100%.` : willExceedTarget ? "Realisasi melebihi target. Periksa kembali volume sebelum menyelesaikan." : "Realisasi sudah 100%; aktivitas dapat diselesaikan."}</small>
                </div>
              </div>
            </>
          ) : (
            <p className="muted-text">Pilih penugasan di panel sebelah kanan untuk mulai mencatat waktu. Logbook dan progres akan diperbarui otomatis.</p>
          )}

          <div className="timekeeper-actions cockpit-current-actions" aria-label="Aksi aktivitas saat ini">
            {current?.activityStatus === "berjalan" ? (
              <button type="button" className="cockpit-action-button tone-pause" disabled={isSaving} onClick={() => void handlePause()}>Jeda</button>
            ) : null}
            {current?.activityStatus === "jeda" ? (
              <button type="button" className="cockpit-action-button tone-resume" disabled={isSaving} onClick={handleResume}>Lanjutkan</button>
            ) : null}
            {current ? (
              <button type="button" className="cockpit-action-button tone-finish" disabled={!canFinishCurrent} onClick={() => void handleFinish()} title={finishButtonDisabledReason || "Selesaikan aktivitas"}>Selesai</button>
            ) : null}
            <button type="button" className="cockpit-action-button tone-switch" disabled={isSaving || visibleAssignments.length <= 0} onClick={openSwitchTaskDialog}>Pindah Tugas</button>
            <button type="button" className="cockpit-action-button tone-add" disabled={isSaving} onClick={openQuickTaskForm}>+ Tugas Baru</button>
          </div>
        </article>

        <article className="timekeeper-card cockpit-task-panel">
          <div className="timekeeper-card-head">
            <div>
              <span className="eyebrow">Tugas Saya</span>
              <h2>Pilih satu untuk mulai kerja</h2>
            </div>
            <small>{taskCards.length} tugas</small>
          </div>

          {taskCards.length ? (
            <div className="cockpit-task-list">
              {taskCards.map((task) => (
                <article key={task.assignment.id} className={`cockpit-task-card${task.isCurrent ? " is-current" : ""}${selectedTask?.assignment.id === task.assignment.id ? " is-selected" : ""}`} onClick={() => setSelectedTaskId(task.assignment.id)}>
                  <div className="cockpit-task-card-main">
                    <strong>{task.assignment.title}</strong>
                    <span>{task.assignment.teamName || task.assignment.activityName || "Tanpa tim"}</span>
                  </div>
                  <div className="cockpit-task-card-meta">
                    <span>Deadline: <b>{task.deadlineLabel}</b></span>
                    <span>Progress: <b>{task.assignment.progress || 0}%</b></span>
                    <span>Bukti: <b>{task.evidenceCount > 0 ? `${task.evidenceCount} bukti` : "Belum ada"}</b></span>
                  </div>
                  <div className="cockpit-task-progress" aria-label={`Progress ${task.assignment.progress || 0}%`}>
                    <span style={{ width: `${Math.max(0, Math.min(100, Number(task.assignment.progress || 0)))}%` }} />
                  </div>
                  <div className="cockpit-task-actions" onClick={(event) => event.stopPropagation()}>
                    <span className={`timekeeper-badge status-${task.isRunning ? "berjalan" : task.isPaused ? "jeda" : task.needsEvidence ? "jeda" : task.isCompletedToday ? "selesai" : "belum_mulai"}`}>
                      {task.statusLabel}
                    </span>
                    <button
                      type="button"
                      className="button-primary"
                      disabled={isSaving || task.isRunning || task.isCompletedToday || Number(task.assignment.progress || 0) >= 100}
                      onClick={() => void handleTaskPrimaryAction(task)}
                    >
                      {task.primaryLabel}
                    </button>
                    <button
                      type="button"
                      className="button-secondary"
                      disabled={isSaving || !(task.latestActivity || task.isCurrent)}
                      onClick={() => uploadEvidenceFromTask(task)}
                    >
                      Unggah Bukti
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <PageState variant="empty" compact title="Belum ada tugas aktif" description="Buat penugasan terlebih dahulu agar bisa mulai kerja dari cockpit." />
          )}
        </article>
      </section>

      <section className={`timekeeper-card cockpit-smart-context tone-${smartContext.tone}`}>
        <div className="timekeeper-section-toolbar">
          <div>
            <span className="eyebrow">Konteks pintar</span>
            <h2>{selectedTask?.assignment.title || "Pilih tugas"}</h2>
          </div>
          {selectedTask ? <span className="timekeeper-badge status-belum_mulai">{selectedTask.statusLabel}</span> : null}
        </div>

        <div className="cockpit-context-grid">
          <article className="cockpit-context-recommendation">
            <strong>{smartContext.title}</strong>
            <p>{smartContext.description}</p>
            {smartContext.actionLabel ? (
              <button type="button" className="button-primary" disabled={isSaving} onClick={() => void handleSmartContextAction()}>
                {smartContext.actionLabel}
              </button>
            ) : null}
          </article>

          {selectedTask ? (
            <dl className="cockpit-context-details">
              <div><dt>Deadline</dt><dd>{selectedTask.deadlineLabel}</dd></div>
              <div><dt>Progress</dt><dd>{selectedTask.assignment.progress || 0}%</dd></div>
              <div><dt>Output</dt><dd>{selectedTask.assignment.outputTarget || "-"}</dd></div>
              <div><dt>Bukti</dt><dd>{selectedTask.evidenceCount > 0 ? `${selectedTask.evidenceCount} bukti` : "Belum ada"}</dd></div>
              <div><dt>Aktivitas terakhir</dt><dd>{selectedTask.latestActivity?.activity || "-"}</dd></div>
            </dl>
          ) : null}
        </div>

        {smartRecommendations.length ? (
          <aside className="cockpit-smart-suggestions" aria-label="Saran kerja ringan">
            <div className="cockpit-smart-suggestions-head">
              <div>
                <span className="eyebrow">Saran ringan</span>
                <strong>Tidak wajib, tidak memblokir kerja</strong>
              </div>
              <small>{smartRecommendations.length} saran</small>
            </div>

            <div className="cockpit-smart-suggestion-list">
              {smartRecommendations.map((recommendation) => (
                <article key={recommendation.id} className={`cockpit-smart-suggestion tone-${recommendation.tone}`}>
                  <div>
                    <strong>{recommendation.title}</strong>
                    <p>{recommendation.description}</p>
                  </div>
                  <div className="cockpit-smart-suggestion-actions">
                    {recommendation.action !== "none" ? (
                      <button type="button" className="button-secondary" disabled={isSaving} onClick={() => void handleSmartRecommendationAction(recommendation)}>
                        {recommendation.actionLabel}
                      </button>
                    ) : null}
                    <button type="button" className="button-ghost" onClick={() => dismissSmartRecommendation(recommendation.id)}>
                      Sembunyikan
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </aside>
        ) : null}
      </section>

      <section className="timekeeper-daily-strip" aria-label="Ringkasan hari ini">
        <span>Hari ini</span>
        <strong>{dailySummaryText}</strong>
      </section>

      <section className="timekeeper-card cockpit-history-card">
        <button
          type="button"
          className="cockpit-collapse-button"
          onClick={() => setIsHistoryOpen((value) => !value)}
          aria-expanded={isHistoryOpen}
        >
          <span>{isHistoryOpen ? "Sembunyikan" : "Buka"} Riwayat Hari Ini</span>
          <strong>{activities.length} aktivitas</strong>
        </button>

        {!isHistoryOpen && activities[0] ? (
          <div className="cockpit-history-preview">
            <span>Terakhir: <b>{activities[0].activity}</b></span>
            <small>{activities[0].startTime || "-"} · {statusLabel(activities[0].activityStatus)}</small>
          </div>
        ) : null}

        {isHistoryOpen ? (
          activities.length ? (
            <>
              <div className="timekeeper-list compact cockpit-history-list">
                {visibleHistoryActivities.map((item) => (
                  <article key={item.id} className="timekeeper-list-item">
                    <div>
                      <strong>{item.activity}</strong>
                      <span>{item.assignmentTitle || "Aktivitas bebas"}</span>
                    </div>
                    <div className="timekeeper-list-meta">
                      <span>{item.startTime || "-"}–{item.endTime || "sekarang"}</span>
                      <span>{formatShortDuration(item.activeDurationSeconds || 0)}</span>
                      <span>{item.volume || 0} {item.unitName || ""}</span>
                      <span>{item.evidenceCount || 0} bukti</span>
                      <span className={`timekeeper-badge status-${item.activityStatus || "idle"}`}>{statusLabel(item.activityStatus)}</span>
                    </div>
                  </article>
                ))}
              </div>
              {hiddenHistoryCount > 0 ? (
                <p className="cockpit-history-note">
                  Menampilkan {visibleHistoryActivities.length} aktivitas terbaru. {hiddenHistoryCount} aktivitas lain tetap tersimpan di Logbook.
                </p>
              ) : null}
            </>
          ) : (
            <PageState variant="empty" compact title="Belum ada aktivitas pada tanggal ini" description="Mulai tugas untuk membuat logbook otomatis." />
          )
        ) : null}
      </section>

      {canViewTeamMonitoring && workspaceCanViewTeamMonitoring ? (
        <section className="timekeeper-card cockpit-leader-mini">
          <div className="timekeeper-section-toolbar">
            <div>
              <span className="eyebrow">Monitoring tim</span>
              <h2>Ringkasan pimpinan/admin</h2>
            </div>
          </div>
          <div className="timekeeper-summary-grid compact">
            <div className="timekeeper-summary-card"><span>Pegawai</span><strong>{monitoringSummary.totalEmployees}</strong></div>
            <div className="timekeeper-summary-card"><span>Berjalan</span><strong>{monitoringSummary.running}</strong></div>
            <div className="timekeeper-summary-card"><span>Jeda</span><strong>{monitoringSummary.paused}</strong></div>
            <div className="timekeeper-summary-card"><span>Perlu perhatian</span><strong>{monitoringSummary.warnings}</strong></div>
          </div>
          <small className="muted-text">Panel ini hanya tampil untuk role pimpinan/admin. Detail pegawai tetap berada di Monitoring Terpadu agar cockpit kerja harian tidak penuh tabel.</small>
        </section>
      ) : null}

      {isSwitchTaskOpen ? (
        <div className="timekeeper-modal-backdrop" role="presentation">
          <section className="timekeeper-modal cockpit-switch-task-modal" role="dialog" aria-modal="true" aria-labelledby="cockpit-switch-task-title">
            <div>
              <h2 id="cockpit-switch-task-title">Pindah Tugas</h2>
              <p>Pilih tugas lain. Aktivitas saat ini akan dijeda lebih dulu, lalu tugas baru langsung dimulai.</p>
            </div>

            <label className="cockpit-switch-search">
              <span>Cari tugas</span>
              <input
                type="search"
                value={switchTaskKeyword}
                onChange={(event) => setSwitchTaskKeyword(event.target.value)}
                placeholder="Cari uraian, target, tim, atau status"
                autoFocus
              />
            </label>

            <div className="cockpit-switch-task-list">
              {filteredSwitchAssignments.length ? filteredSwitchAssignments.map((item) => {
                const isFinished = Number(item.progress || 0) >= 100;
                return (
                  <article key={item.id} className={`cockpit-switch-task-item${isFinished ? " is-finished" : ""}`}>
                    <div>
                      <strong>{item.title}</strong>
                      <span>Target: {item.outputTarget || "-"}</span>
                      <span>Tim: {item.teamName || "-"}</span>
                      <span>Jadwal: {item.startDate || "-"} - {item.endDate || "-"}</span>
                      <span>Progress: {item.progress || 0}%</span>
                    </div>
                    <button type="button" className="button-primary" disabled={isSaving || isFinished} onClick={() => void handleSwitchTask(item)}>
                      {isFinished ? "Selesai" : "Pindah"}
                    </button>
                  </article>
                );
              }) : (
                <PageState variant="empty" compact title="Tidak ada tugas lain" description="Belum ada penugasan lain yang cocok dengan pencarian." />
              )}
            </div>

            <div className="timekeeper-modal-actions">
              <button type="button" className="button-secondary" onClick={closeSwitchTaskDialog} disabled={isSaving}>Tutup</button>
              <button type="button" className="button-primary" onClick={openQuickTaskForm} disabled={isSaving}>+ Tugas Baru</button>
            </div>
          </section>
        </div>
      ) : null}

      {isQuickAddOpen ? (
        <div className="timekeeper-modal-backdrop" role="presentation">
          <section className="timekeeper-modal cockpit-quick-add-modal" role="dialog" aria-modal="true" aria-labelledby="cockpit-quick-add-title">
            <div>
              <h2 id="cockpit-quick-add-title">{quickAddView === "new-task" ? "Tugas Baru" : "Tambah Cepat"}</h2>
              <p>{quickAddView === "new-task" ? "Isi tugas tambahan sesuai alur penugasan yang sama dengan Floating Activity Time Keeper." : "Pilih aksi cepat. Sistem tetap memakai tugas, logbook, dan aktivitas yang sama agar tidak ada input dobel."}</p>
            </div>

            {quickAddView === "actions" ? (
              <div className="cockpit-quick-add-list">
                <button type="button" onClick={() => void quickStartSelectedTask()} disabled={isSaving || !selectedTask || selectedTask.isRunning || selectedTask.isCompletedToday || Number(selectedTask?.assignment.progress || 0) >= 100}>
                  <strong>{selectedTask?.isPaused ? "Lanjutkan Tugas" : "Mulai Tugas Terpilih"}</strong>
                  <span>{selectedTask?.assignment.title || "Pilih kartu tugas terlebih dahulu"}</span>
                </button>

                <button type="button" onClick={quickUploadEvidence} disabled={isSaving || !(selectedTask?.latestActivity || selectedTask?.isCurrent || current)}>
                  <strong>Unggah Bukti</strong>
                  <span>Bukti akan melekat ke logbook aktivitas yang sama.</span>
                </button>

                <button type="button" onClick={() => void quickPauseCurrent()} disabled={isSaving || current?.activityStatus !== "berjalan"}>
                  <strong>Jeda Aktivitas</strong>
                  <span>Gunakan saat perlu berhenti sementara tanpa membuat logbook baru.</span>
                </button>

                <button type="button" onClick={() => void quickFinishCurrent()} disabled={!canFinishCurrent} title={finishButtonDisabledReason || "Selesaikan aktivitas"}>
                  <strong>Tandai Selesai</strong>
                  <span>Isi realisasi 100% pada blok Aktivitas Saat Ini untuk menutup aktivitas.</span>
                </button>

                <button type="button" onClick={openQuickTaskForm} disabled={isSaving}>
                  <strong>Buat Penugasan</strong>
                  <span>Buka form tugas baru seperti Floating Activity Time Keeper.</span>
                </button>
              </div>
            ) : (
              <div className="cockpit-quick-task-form">
                <label>
                  <span>Uraian Tugas</span>
                  <textarea
                    rows={3}
                    value={quickTaskForm.activity}
                    onChange={(event) => setQuickTaskForm((current) => ({ ...current, activity: event.target.value }))}
                    placeholder="Contoh: Menyusun laporan bulanan"
                  />
                </label>

                <div className="timekeeper-form-row">
                  <label>
                    <span>Target</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={quickTaskForm.targetVolume}
                      onChange={(event) => setQuickTaskForm((current) => ({ ...current, targetVolume: event.target.value }))}
                      placeholder="Contoh: 10"
                    />
                  </label>
                  <label>
                    <span>Satuan</span>
                    <select
                      value={quickTaskForm.unitId}
                      onChange={(event) => setQuickTaskForm((current) => ({ ...current, unitId: event.target.value }))}
                    >
                      <option value="">Pilih satuan</option>
                      {units.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                    </select>
                  </label>
                </div>

                <label>
                  <span>Tim</span>
                  <select
                    value={quickTaskForm.teamId}
                    onChange={(event) => setQuickTaskForm((current) => ({ ...current, teamId: event.target.value }))}
                  >
                    <option value="">Pilih tim</option>
                    {quickTaskTeamOptions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </select>
                </label>

                <small className="cockpit-quick-task-note">
                  Penyimpanan tugas baru memakai endpoint Penugasan Tambahan yang sama dengan Floating Activity Time Keeper.
                </small>
              </div>
            )}

            <div className="timekeeper-modal-actions">
              {quickAddView === "new-task" ? (
                <>
                  <button type="button" className="button-secondary" onClick={() => setQuickAddView("actions")}>Kembali</button>
                  <button type="button" className="button-secondary" onClick={() => void saveQuickTask(false)} disabled={isSaving}>Simpan</button>
                  <button type="button" className="button-primary" onClick={() => void saveQuickTask(true)} disabled={isSaving}>Simpan & Mulai</button>
                </>
              ) : (
                <button type="button" className="button-secondary" onClick={closeQuickAdd}>Tutup</button>
              )}
            </div>
          </section>
        </div>
      ) : null}

    </div>
  );
};
