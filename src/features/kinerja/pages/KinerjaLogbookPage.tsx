import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  createKinerjaLogbook,
  deleteKinerjaLogbook,
  fetchKinerjaAssignments,
  fetchKinerjaLogbooks,
  fetchKinerjaLookups,
  updateKinerjaLogbook
} from "@/features/kinerja/api/kinerjaApi";
import {
  fetchActivityCategories,
  fetchKinerjaPeriods,
  fetchKinerjaUnits
} from "@/features/references/api/referenceApi";
import { ConfirmationDialog } from "@/shared/components/ConfirmationDialog";
import { FormModal } from "@/shared/components/FormModal";
import { PageState } from "@/shared/components/PageState";
import { useToast } from "@/shared/components/ToastProvider";
import { useAuth } from "@/features/auth/context/AuthContext";
import { useAutoRefresh } from "@/shared/hooks/useAutoRefresh";
import {
  ActivityCategory,
  KinerjaAssignmentRecord,
  KinerjaLogbookPayload,
  KinerjaLogbookRecord,
  KinerjaLookups,
  KinerjaPeriod,
  KinerjaUnit,
} from "@/shared/types";
import { buildYearOptions, getMonthNumberFromDate, getYearNumberFromDate, MONTH_OPTIONS } from "@/features/kinerja/utils/filterUtils";
import "@/features/kinerja/styles/kinerja.css";
import "@/features/kinerja/styles/kinerja-button-polish.css";

const defaultLookups: KinerjaLookups = {
  employees: [],
  workUnits: [],
  teams: [],
  teamStatuses: ["aktif", "arsip"],
  assignmentStatuses: ["draft", "berjalan", "selesai", "tertunda"],
  logbookStatuses: ["draft", "berjalan", "jeda", "selesai", "dikirim", "disetujui", "revisi"],
  recommendationStatuses: ["draf", "ditinjau", "direkomendasikan", "ditindaklanjuti", "ditolak"],
  years: [],
  months: []
};

const initialForm: KinerjaLogbookPayload = {
  employeeId: 0,
  periodeId: null,
  assignmentId: null,
  teamId: null,
  indicatorId: null,
  activityId: null,
  categoryId: null,
  unitId: null,
  activityDate: "",
  startTime: "",
  endTime: "",
  activity: "",
  volume: null,
  durationMinutes: null,
  output: "",
  status: "draft"
};

const TIMEKEEPER_ACTIVE_STORAGE_KEY = "bps-kinerja-global-activity-timekeeper-v1";
const TIMEKEEPER_PAUSED_STORAGE_KEY = "bps-kinerja-global-activity-timekeeper-paused-v1";
const TIMEKEEPER_EVENT = "bps-kinerja-timekeeper-updated";
const activityPageSize = 5;

type TimekeeperSessionSnapshot = {
  logbookId?: number | null;
  assignmentId: number;
  assignmentTitle: string;
  employeeId: number;
  startedAt: string;
  currentStartedAt: string | null;
  accumulatedSeconds: number;
  status: "running" | "paused" | "idle";
  startTime: string;
  activityDate: string;
};

type ActivityFilters = {
  year: number;
  month: number;
  employeeId: number;
  teamId: number;
  periodId: number;
  categoryId: number;
  status: string;
  search: string;
};

const createDefaultActivityFilters = (year = new Date().getFullYear()): ActivityFilters => ({
  year,
  month: 0,
  employeeId: 0,
  teamId: 0,
  periodId: 0,
  categoryId: 0,
  status: "semua",
  search: ""
});

const readStoredJson = <T,>(key: string, fallback: T): T => {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

const getTimekeeperElapsedSeconds = (session: TimekeeperSessionSnapshot | null, nowTimestamp = Date.now()) => {
  if (!session) return 0;

  if (session.status === "running" && session.currentStartedAt) {
    return session.accumulatedSeconds + Math.max(0, Math.floor((nowTimestamp - new Date(session.currentStartedAt).getTime()) / 1000));
  }

  return session.accumulatedSeconds;
};

const createTimekeeperRows = (
  activeSession: TimekeeperSessionSnapshot | null,
  pausedSessions: Record<number, TimekeeperSessionSnapshot>,
  assignments: KinerjaAssignmentRecord[],
  currentEmployeeId: number,
  nowTimestamp: number
): KinerjaLogbookRecord[] => {
  const snapshots = [
    ...(activeSession && activeSession.employeeId === currentEmployeeId ? [activeSession] : []),
    ...Object.values(pausedSessions).filter((item) => item.employeeId === currentEmployeeId)
  ];

  return snapshots.map((session, index) => {
    const assignment = assignments.find((item) => item.id === session.assignmentId) || null;
    const isPaused = session.status === "paused";

    return {
      id: session.logbookId || (-100000 - session.assignmentId - index),
      employeeId: session.employeeId,
      employeeName: assignment?.employeeName || "Pegawai login",
      periodeId: assignment?.periodeId ?? null,
      periodeName: assignment?.periodeName || "-",
      assignmentId: session.assignmentId,
      assignmentTitle: session.assignmentTitle,
      teamId: assignment?.teamId ?? null,
      teamName: assignment?.teamName || "-",
      indicatorId: assignment?.indicatorId ?? null,
      indicatorName: assignment?.indicatorName || "-",
      activityId: assignment?.activityId ?? null,
      activityName: assignment?.activityName || "-",
      categoryId: null,
      categoryName: "Time Keeper",
      unitId: null,
      unitName: "",
      activityDate: session.activityDate,
      startTime: session.startTime,
      endTime: null,
      activity: session.assignmentTitle,
      volume: null,
      durationMinutes: Math.max(1, Math.round(getTimekeeperElapsedSeconds(session, nowTimestamp) / 60)),
      output: assignment?.outputTarget || "Target dari penugasan",
      evidenceCount: 0,
      status: isPaused ? "jeda" : "berjalan",
      createdAt: session.startedAt,
      updatedAt: null
    };
  });
};

const normalizeStatusKey = (status?: string | null) => String(status || "draft").trim().toLowerCase();

const normalizeActivityStatusKey = (status?: string | null) => {
  const key = normalizeStatusKey(status);
  if (key === "running") return "berjalan";
  if (key === "paused" || key === "dijeda") return "jeda";
  if (key === "finished") return "selesai";
  if (key === "approved") return "disetujui";
  if (key === "revision") return "revisi";
  if (key === "submitted") return "dikirim";
  return key;
};

const getActivityStatusKey = (item: Pick<KinerjaLogbookRecord, "activityStatus" | "status" | "administrativeStatus">) => (
  normalizeActivityStatusKey(item.activityStatus || item.status || item.administrativeStatus)
);

const getActivityDisplayStatus = (item: KinerjaLogbookRecord) => {
  const status = getActivityStatusKey(item);

  if (status === "berjalan") return "Berjalan";
  if (status === "jeda") return "Jeda";
  if (status === "selesai") return "Selesai";
  if (status === "disetujui") return "Disetujui";
  if (status === "revisi") return "Perlu Revisi";
  if (status === "dikirim") return "Dikirim";
  if (status === "draft") return "Draft";

  return status ? status.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase()) : "Draft";
};

const getActivityStatusTone = (statusLabel: string) => {
  switch (statusLabel) {
    case "Selesai":
    case "Disetujui":
      return "success";
    case "Jeda":
      return "warning";
    case "Perlu Revisi":
      return "danger";
    case "Draft":
      return "neutral";
    default:
      return "primary";
  }
};

const formatDateLabel = (value?: string | null) => {
  if (!value) return "-";
  const parsed = new Date(value.includes("T") ? value : `${value}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
};

const formatTimeLabel = (value?: string | null) => {
  if (!value) return "-";
  const parts = String(value).split(":");
  if (parts.length >= 2) return `${parts[0].padStart(2, "0")}:${parts[1].padStart(2, "0")}`;
  return value;
};

const getTimeRangeLabel = (item: KinerjaLogbookRecord) => {
  const start = formatTimeLabel(item.startTime);
  const end = formatTimeLabel(item.endTime);
  if (start === "-" && end === "-") return "Belum dicatat";
  if (end === "-") return `${start} sampai berjalan`;
  return `${start} sampai ${end}`;
};

const formatDurationLabel = (minutes?: number | null) => {
  const safeMinutes = Math.max(0, Number(minutes || 0));
  if (!safeMinutes) return "-";
  const hours = Math.floor(safeMinutes / 60);
  const rest = safeMinutes % 60;
  if (!hours) return `${rest} menit`;
  if (!rest) return `${hours} jam`;
  return `${hours} jam ${rest} menit`;
};

const getDurationProgress = (item: KinerjaLogbookRecord) => {
  const minutes = Math.max(0, Number(item.durationMinutes || 0));
  return Math.min(100, Math.round((minutes / 480) * 100));
};

const getVolumeLabel = (item: KinerjaLogbookRecord) => {
  if (item.volume === null || item.volume === undefined) return "-";
  const formatted = Number(item.volume).toLocaleString("id-ID", { maximumFractionDigits: 2 });
  return `${formatted}${item.unitName ? ` ${item.unitName}` : ""}`;
};

const toLogbookPayload = (item: KinerjaLogbookRecord, status?: KinerjaLogbookPayload["status"]): KinerjaLogbookPayload => ({
  employeeId: item.employeeId,
  periodeId: item.periodeId,
  assignmentId: item.assignmentId,
  teamId: item.teamId,
  indicatorId: item.indicatorId,
  activityId: item.activityId,
  categoryId: item.categoryId,
  unitId: item.unitId,
  activityDate: item.activityDate || new Date().toISOString().slice(0, 10),
  startTime: item.startTime || "",
  endTime: item.endTime || "",
  activity: item.activity || item.assignmentTitle || "Aktivitas",
  volume: item.volume,
  durationMinutes: item.durationMinutes,
  output: item.output || "",
  status: status || ((item.status || "draft") as KinerjaLogbookPayload["status"])
});

export const KinerjaLogbookPage = () => {
  const toast = useToast();
  const { user } = useAuth();
  const currentEmployeeId = Number(user?.employeeId || 0);
  const currentYear = new Date().getFullYear();
  const [lookups, setLookups] = useState<KinerjaLookups>(defaultLookups);
  const [periods, setPeriods] = useState<KinerjaPeriod[]>([]);
  const [units, setUnits] = useState<KinerjaUnit[]>([]);
  const [categories, setCategories] = useState<ActivityCategory[]>([]);
  const [assignments, setAssignments] = useState<KinerjaAssignmentRecord[]>([]);
  const [records, setRecords] = useState<KinerjaLogbookRecord[]>([]);
  const [timekeeperRows, setTimekeeperRows] = useState<KinerjaLogbookRecord[]>([]);
  const [timekeeperTick, setTimekeeperTick] = useState(Date.now());
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [draftFilters, setDraftFilters] = useState<ActivityFilters>(() => createDefaultActivityFilters(currentYear));
  const [appliedFilters, setAppliedFilters] = useState<ActivityFilters>(() => createDefaultActivityFilters(currentYear));
  const [activeView, setActiveView] = useState<"table" | "card">("table");
  const [sortBy, setSortBy] = useState("date-desc");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedActivityId, setSelectedActivityId] = useState<number | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<KinerjaLogbookRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<KinerjaLogbookRecord | null>(null);
  const [form, setForm] = useState<KinerjaLogbookPayload>(initialForm);
  const hasLoadedRef = useRef(false);

  const loadData = useCallback(async (silent = false) => {
    if (!silent || !hasLoadedRef.current) setIsLoading(true);
    setErrorMessage("");
    try {
      const [lookupData, rows, periodData, unitData, categoryData, assignmentData] = await Promise.all([
        fetchKinerjaLookups(),
        fetchKinerjaLogbooks({}),
        fetchKinerjaPeriods(),
        fetchKinerjaUnits(),
        fetchActivityCategories(),
        fetchKinerjaAssignments({})
      ]);

      setLookups(lookupData);
      setRecords(rows);
      setPeriods(periodData);
      setUnits(unitData);
      setCategories(categoryData);
      setAssignments(assignmentData);
      hasLoadedRef.current = true;
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || error?.message || "Data aktivitas belum dapat dimuat");
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, [currentEmployeeId]);

  const { refresh: refreshLogbook } = useAutoRefresh(
    () => loadData(true),
    10000,
    { deps: [currentEmployeeId] }
  );

  useEffect(() => {
    const syncTimekeeperRows = () => {
      const activeSession = readStoredJson<TimekeeperSessionSnapshot | null>(TIMEKEEPER_ACTIVE_STORAGE_KEY, null);
      const pausedSessions = readStoredJson<Record<number, TimekeeperSessionSnapshot>>(TIMEKEEPER_PAUSED_STORAGE_KEY, {});
      setTimekeeperRows(createTimekeeperRows(activeSession, pausedSessions, assignments, currentEmployeeId, Date.now()));
      setTimekeeperTick(Date.now());
    };

    const syncAndReloadFromDatabase = () => {
      syncTimekeeperRows();
      void refreshLogbook();
    };

    syncTimekeeperRows();
    const intervalId = window.setInterval(syncTimekeeperRows, 1000);
    window.addEventListener(TIMEKEEPER_EVENT, syncAndReloadFromDatabase);
    window.addEventListener("storage", syncAndReloadFromDatabase);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener(TIMEKEEPER_EVENT, syncAndReloadFromDatabase);
      window.removeEventListener("storage", syncAndReloadFromDatabase);
    };
  }, [assignments, currentEmployeeId, refreshLogbook]);

  const displayRecords = useMemo(() => {
    const liveLogbookIds = new Set(timekeeperRows.filter((item) => item.id > 0).map((item) => item.id));
    return [
      ...timekeeperRows,
      ...records.filter((item) => !liveLogbookIds.has(item.id))
    ];
  }, [records, timekeeperRows, timekeeperTick]);

  const yearOptions = useMemo(
    () => buildYearOptions([...(lookups.years || []), ...periods.map((item) => item.tahun), ...displayRecords.map((item) => getYearNumberFromDate(item.activityDate))], currentYear),
    [currentYear, displayRecords, lookups.years, periods]
  );

  const filteredRecords = useMemo(() => {
    const keyword = appliedFilters.search.trim().toLowerCase();
    return displayRecords.filter((item) => {
      const period = periods.find((periodItem) => periodItem.id === item.periodeId) || null;
      const itemYear = getYearNumberFromDate(item.activityDate) || period?.tahun || 0;
      const itemMonth = getMonthNumberFromDate(item.activityDate) || getMonthNumberFromDate(period?.tanggalMulai) || 0;

      if (appliedFilters.year && itemYear && itemYear !== appliedFilters.year) return false;
      if (appliedFilters.month && itemMonth !== appliedFilters.month) return false;
      if (appliedFilters.employeeId && item.employeeId !== appliedFilters.employeeId) return false;
      if (appliedFilters.teamId && (item.teamId || 0) !== appliedFilters.teamId) return false;
      if (appliedFilters.periodId && (item.periodeId || 0) !== appliedFilters.periodId) return false;
      if (appliedFilters.categoryId && (item.categoryId || 0) !== appliedFilters.categoryId) return false;
      if (appliedFilters.status !== "semua" && getActivityStatusKey(item) !== appliedFilters.status) return false;
      if (!keyword) return true;
      return `${item.activity} ${item.employeeName} ${item.teamName} ${item.indicatorName} ${item.activityName} ${item.assignmentTitle} ${item.output}`.toLowerCase().includes(keyword);
    });
  }, [appliedFilters, displayRecords, periods]);

  const summary = useMemo(
    () => ({
      total: filteredRecords.length,
      running: filteredRecords.filter((item) => getActivityDisplayStatus(item) === "Berjalan").length,
      paused: filteredRecords.filter((item) => getActivityDisplayStatus(item) === "Jeda").length,
      completed: filteredRecords.filter((item) => ["Selesai", "Disetujui"].includes(getActivityDisplayStatus(item))).length,
      revision: filteredRecords.filter((item) => getActivityDisplayStatus(item) === "Perlu Revisi").length,
      evidence: filteredRecords.reduce((sum, item) => sum + item.evidenceCount, 0)
    }),
    [filteredRecords]
  );

  const sortedRecords = useMemo(() => {
    const dateValue = (item: KinerjaLogbookRecord) => new Date(item.activityDate ? `${item.activityDate}T00:00:00` : 0).getTime() || 0;
    const rows = [...filteredRecords];

    rows.sort((a, b) => {
      if (sortBy === "date-asc") return dateValue(a) - dateValue(b);
      if (sortBy === "duration-desc") return Number(b.durationMinutes || 0) - Number(a.durationMinutes || 0);
      if (sortBy === "evidence-desc") return Number(b.evidenceCount || 0) - Number(a.evidenceCount || 0);
      if (sortBy === "status") return getActivityDisplayStatus(a).localeCompare(getActivityDisplayStatus(b), "id-ID");
      return dateValue(b) - dateValue(a);
    });

    return rows;
  }, [filteredRecords, sortBy]);

  const totalPages = Math.max(1, Math.ceil(sortedRecords.length / activityPageSize));
  const paginatedRecords = sortedRecords.slice((currentPage - 1) * activityPageSize, currentPage * activityPageSize);
  const selectedActivity = sortedRecords.find((item) => item.id === selectedActivityId) || sortedRecords[0] || null;
  const selectedIsTimekeeper = selectedActivity ? selectedActivity.id < 0 : false;

  const employeeFilterOptions = useMemo(() => {
    const options = new Map<number, { id: number; name: string }>();

    lookups.employees.forEach((item) => {
      if (item.id) options.set(item.id, { id: item.id, name: item.name });
    });

    [...records, ...timekeeperRows].forEach((item) => {
      if (item.employeeId && item.employeeName) options.set(item.employeeId, { id: item.employeeId, name: item.employeeName });
    });

    assignments.forEach((item) => {
      if (item.employeeId && item.employeeName) options.set(item.employeeId, { id: item.employeeId, name: item.employeeName });
    });

    return Array.from(options.values()).sort((a, b) => a.name.localeCompare(b.name, "id-ID"));
  }, [assignments, lookups.employees, records, timekeeperRows]);

  const visibleAssignments = useMemo(
    () => currentEmployeeId ? assignments.filter((item) => item.employeeId === currentEmployeeId) : assignments,
    [assignments, currentEmployeeId]
  );

  const statusFilterOptions = useMemo(() => {
    const keys = new Set([
      ...lookups.logbookStatuses.map((item) => normalizeActivityStatusKey(item)),
      ...displayRecords.map((item) => getActivityStatusKey(item)),
      "berjalan",
      "jeda",
      "selesai"
    ]);

    return Array.from(keys).filter(Boolean);
  }, [displayRecords, lookups.logbookStatuses]);

  const selectedAssignment = useMemo(
    () => assignments.find((item) => item.id === form.assignmentId) || null,
    [assignments, form.assignmentId]
  );

  useEffect(() => {
    setCurrentPage((page) => Math.min(Math.max(1, page), totalPages));
  }, [totalPages]);

  const updateDraftFilter = <K extends keyof ActivityFilters>(key: K, value: ActivityFilters[K]) => {
    setDraftFilters((current) => ({ ...current, [key]: value }));
  };

  const applyFilters = () => {
    setAppliedFilters(draftFilters);
    setCurrentPage(1);
  };

  const resetFilters = () => {
    const next = createDefaultActivityFilters(currentYear);
    setDraftFilters(next);
    setAppliedFilters(next);
    setCurrentPage(1);
  };

  const applyAssignmentSelection = (assignmentId: number | null) => {
    const assignment = assignments.find((item) => item.id === assignmentId) || null;

    setForm((current) => ({
      ...current,
      employeeId: currentEmployeeId || assignment?.employeeId || current.employeeId,
      periodeId: assignment?.periodeId ?? current.periodeId,
      assignmentId,
      teamId: assignment?.teamId ?? current.teamId,
      indicatorId: assignment?.indicatorId ?? current.indicatorId,
      activityId: assignment?.activityId ?? current.activityId,
      activity: current.activity || assignment?.title || assignment?.activityName || "",
      output: current.output || assignment?.outputTarget || ""
    }));
  };

  const openCreateModal = () => {
    const today = new Date().toISOString().slice(0, 10);
    const firstAssignment = visibleAssignments[0] || null;
    setEditingItem(null);
    setForm({
      ...initialForm,
      employeeId: currentEmployeeId,
      activityDate: today,
      periodeId: firstAssignment?.periodeId ?? periods[0]?.id ?? null,
      assignmentId: firstAssignment?.id ?? null,
      teamId: firstAssignment?.teamId ?? null,
      indicatorId: firstAssignment?.indicatorId ?? null,
      activityId: firstAssignment?.activityId ?? null,
      activity: firstAssignment?.title || firstAssignment?.activityName || "",
      output: firstAssignment?.outputTarget || ""
    });
    setIsModalOpen(true);
  };

  const openEditModal = (item: KinerjaLogbookRecord) => {
    if (item.id < 0) {
      toast.info("Aktivitas Time Keeper", "Aktivitas berjalan atau jeda dikelola melalui Floating Activity Time Keeper.");
      return;
    }

    setEditingItem(item);
    setForm({
      employeeId: item.employeeId,
      periodeId: item.periodeId,
      assignmentId: item.assignmentId,
      teamId: item.teamId,
      indicatorId: item.indicatorId,
      activityId: item.activityId,
      categoryId: item.categoryId,
      unitId: item.unitId,
      activityDate: item.activityDate,
      startTime: item.startTime || "",
      endTime: item.endTime || "",
      activity: item.activity,
      volume: item.volume,
      durationMinutes: item.durationMinutes,
      output: item.output,
      status: (item.status || "draft") as KinerjaLogbookPayload["status"]
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    if (isSaving) return;
    setIsModalOpen(false);
    setEditingItem(null);
    setForm(initialForm);
  };

  const openDetail = (item: KinerjaLogbookRecord) => {
    setSelectedActivityId(item.id);
    setIsDetailOpen(true);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();

    if (!form.assignmentId) {
      toast.error("Kegiatan penugasan belum dipilih", "Pilih kegiatan yang ditugaskan sebelum menyimpan aktivitas.");
      return;
    }

    const selected = assignments.find((item) => item.id === form.assignmentId) || null;
    const payload: KinerjaLogbookPayload = {
      ...form,
      employeeId: currentEmployeeId || selected?.employeeId || form.employeeId,
      periodeId: selected?.periodeId ?? form.periodeId,
      teamId: selected?.teamId ?? form.teamId,
      indicatorId: selected?.indicatorId ?? form.indicatorId,
      activityId: selected?.activityId ?? form.activityId
    };

    setIsSaving(true);
    try {
      if (editingItem) {
        await updateKinerjaLogbook(editingItem.id, payload);
        toast.success("Aktivitas diperbarui", `${payload.activity} berhasil disimpan.`);
      } else {
        await createKinerjaLogbook(payload);
        toast.success("Aktivitas ditambahkan", `${payload.activity} berhasil dibuat.`);
      }
      closeModal();
      await refreshLogbook();
    } catch (error: any) {
      toast.error("Gagal menyimpan aktivitas", error?.response?.data?.message || error?.message || "Periksa kembali isian aktivitas.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleMarkActivityComplete = async (item: KinerjaLogbookRecord) => {
    if (item.id < 0) {
      toast.info("Gunakan Time Keeper", "Selesaikan aktivitas aktif melalui Floating Activity Time Keeper agar durasi dan realisasi tersimpan lengkap.");
      return;
    }

    setIsSaving(true);
    try {
      await updateKinerjaLogbook(item.id, toLogbookPayload(item, "selesai"));
      toast.success("Aktivitas selesai", `${item.activity} ditandai selesai.`);
      await refreshLogbook();
    } catch (error: any) {
      toast.error("Gagal menyelesaikan aktivitas", error?.response?.data?.message || error?.message || "Aktivitas belum dapat diselesaikan.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteKinerjaLogbook(deleteTarget.id);
      toast.success("Aktivitas dihapus", `${deleteTarget.activity} berhasil dihapus.`);
      setDeleteTarget(null);
      await refreshLogbook();
    } catch (error: any) {
      toast.error("Gagal menghapus aktivitas", error?.response?.data?.message || error?.message || "Aktivitas belum dapat dihapus.");
    }
  };

  const handleExport = () => {
    const header = ["Tanggal", "Aktivitas", "Pegawai/Tim", "Penugasan", "Waktu", "Durasi", "Volume", "Bukti", "Status"];
    const rows = sortedRecords.map((item) => [
      formatDateLabel(item.activityDate),
      item.activity,
      `${item.employeeName || "-"} / ${item.teamName || "-"}`,
      item.assignmentTitle || "-",
      getTimeRangeLabel(item),
      formatDurationLabel(item.durationMinutes),
      getVolumeLabel(item),
      item.evidenceCount,
      getActivityDisplayStatus(item)
    ]);
    const csv = [header, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `aktivitas-sulapa-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const renderStatusBadge = (item: KinerjaLogbookRecord) => {
    const label = getActivityDisplayStatus(item);
    return <span className={`assignment-status-badge ${getActivityStatusTone(label)}`}>{label}</span>;
  };

  const renderDurationProgress = (item: KinerjaLogbookRecord) => {
    const label = getActivityDisplayStatus(item);
    const tone = getActivityStatusTone(label);
    const progress = getDurationProgress(item);

    return (
      <div className="assignment-progress-cell activity-duration-cell">
        <strong>{formatDurationLabel(item.durationMinutes)}</strong>
        <span className="assignment-progress-track">
          <span className={`assignment-progress-fill ${tone}`} style={{ width: `${progress}%` }} />
        </span>
      </div>
    );
  };

  const summaryCards = [
    { label: "Total Aktivitas", value: summary.total, hint: "Semua catatan", tone: "primary", icon: "▣" },
    { label: "Sedang Berjalan", value: summary.running, hint: "Aktif di Time Keeper", tone: "info", icon: "▶" },
    { label: "Jeda", value: summary.paused, hint: "Sementara berhenti", tone: "warning", icon: "Ⅱ" },
    { label: "Selesai/Disetujui", value: summary.completed, hint: "Aktivitas tuntas", tone: "success", icon: "✓" },
    { label: "Perlu Revisi", value: summary.revision, hint: "Butuh perbaikan", tone: "danger", icon: "!" },
    { label: "Bukti Dukung", value: summary.evidence, hint: "Total dokumen", tone: "neutral", icon: "⌘" }
  ];

  if (isLoading && !hasLoadedRef.current) {
    return <PageState variant="loading" title="Memuat Aktivitas" description="Sedang menyiapkan daftar aktivitas dan data Time Keeper." />;
  }

  return (
    <div className="page-stack kinerja-page kinerja-activity-dashboard-page">
      <section className="assignment-hero-card activity-hero-card">
        <div>
          <div className="assignment-breadcrumb">
            <span>⌂</span>
            <span>Manajemen Kinerja</span>
            <span>›</span>
            <strong>Aktivitas</strong>
          </div>
          <h1>Aktivitas</h1>
          <p>Kelola aktivitas harian, durasi kerja, volume realisasi, bukti dukung, dan status pelaksanaan dari setiap penugasan.</p>
        </div>
        <div className="assignment-hero-actions">
          <button type="button" className="assignment-btn primary" onClick={openCreateModal}>
            <span>＋</span>
            Tambah Aktivitas
          </button>
          <button type="button" className="assignment-btn outline" onClick={handleExport} disabled={!sortedRecords.length}>
            <span>⇩</span>
            Export
          </button>
          <button type="button" className="assignment-btn outline" onClick={() => void refreshLogbook()} disabled={isLoading}>
            <span>↻</span>
            Segarkan
          </button>
        </div>
      </section>

      <section className="assignment-summary-grid activity-summary-grid" aria-label="Ringkasan aktivitas">
        {summaryCards.map((item) => (
          <article key={item.label} className={`assignment-summary-card ${item.tone}`}>
            <span className="assignment-summary-icon" aria-hidden="true">{item.icon}</span>
            <div>
              <p>{item.label}</p>
              <strong>{item.value}</strong>
              <small>{item.hint}</small>
            </div>
          </article>
        ))}
      </section>

      <section className="assignment-filter-card activity-filter-card">
        <div className="assignment-filter-grid">
          <label>
            <span>Tahun</span>
            <select value={draftFilters.year} onChange={(event) => updateDraftFilter("year", Number(event.target.value) || currentYear)}>
              {yearOptions.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label>
            <span>Bulan</span>
            <select value={draftFilters.month} onChange={(event) => updateDraftFilter("month", Number(event.target.value))}>
              <option value={0}>Seluruh Bulan</option>
              {(lookups.months.length ? lookups.months : MONTH_OPTIONS).map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </label>
          <label>
            <span>Status</span>
            <select value={draftFilters.status} onChange={(event) => updateDraftFilter("status", event.target.value)}>
              <option value="semua">Semua Status</option>
              {statusFilterOptions.map((item) => <option key={item} value={item}>{getActivityDisplayStatus({ status: item } as KinerjaLogbookRecord)}</option>)}
            </select>
          </label>
          <label>
            <span>Pegawai</span>
            <select value={draftFilters.employeeId} onChange={(event) => updateDraftFilter("employeeId", Number(event.target.value))}>
              <option value={0}>Seluruh Pegawai</option>
              {employeeFilterOptions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label>
            <span>Tim Kerja</span>
            <select value={draftFilters.teamId} onChange={(event) => updateDraftFilter("teamId", Number(event.target.value))}>
              <option value={0}>Seluruh Tim Kerja</option>
              {lookups.teams.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label>
            <span>Periode</span>
            <select value={draftFilters.periodId} onChange={(event) => updateDraftFilter("periodId", Number(event.target.value))}>
              <option value={0}>Semua Periode</option>
              {periods.map((item) => <option key={item.id} value={item.id}>{item.namaPeriode}</option>)}
            </select>
          </label>
          <label>
            <span>Kategori</span>
            <select value={draftFilters.categoryId} onChange={(event) => updateDraftFilter("categoryId", Number(event.target.value))}>
              <option value={0}>Semua Kategori</option>
              {categories.map((item) => <option key={item.id} value={item.id}>{item.namaKategori}</option>)}
            </select>
          </label>
          <label className="assignment-filter-search">
            <span>Pencarian</span>
            <input value={draftFilters.search} onChange={(event) => updateDraftFilter("search", event.target.value)} placeholder="Cari aktivitas, penugasan, output, atau indikator" />
          </label>
        </div>
        <div className="assignment-filter-actions">
          <button type="button" className="assignment-btn soft" onClick={resetFilters}>↺ Reset</button>
          <button type="button" className="assignment-btn primary" onClick={applyFilters}>⚑ Terapkan Filter</button>
        </div>
      </section>

      {errorMessage ? (
        <div className="assignment-alert error">
          <strong>Data aktivitas gagal dimuat.</strong>
          <span>{errorMessage}</span>
        </div>
      ) : null}

      <section className={`assignment-workspace ${selectedActivity && isDetailOpen ? "with-detail" : ""}`}>
        <div className="assignment-main-card activity-main-card">
          <div className="assignment-table-toolbar">
            <div className="assignment-tabs" role="tablist" aria-label="Tampilan aktivitas">
              <button type="button" className={activeView === "table" ? "active" : ""} onClick={() => setActiveView("table")}>Tabel</button>
              <button type="button" className={activeView === "card" ? "active" : ""} onClick={() => setActiveView("card")}>Kartu</button>
            </div>
            <label className="assignment-sorter">
              <span>Urutkan</span>
              <select value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
                <option value="date-desc">Tanggal Terbaru</option>
                <option value="date-asc">Tanggal Terlama</option>
                <option value="duration-desc">Durasi Terlama</option>
                <option value="evidence-desc">Bukti Terbanyak</option>
                <option value="status">Status</option>
              </select>
            </label>
          </div>

          {activeView === "table" ? (
            <div className="assignment-table-scroll activity-table-scroll">
              <table className="assignment-table activity-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Aktivitas</th>
                    <th>Pegawai / Tim</th>
                    <th>Waktu & Durasi</th>
                    <th>Penugasan</th>
                    <th>Volume</th>
                    <th>Bukti</th>
                    <th>Status</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedRecords.length ? paginatedRecords.map((item, index) => {
                    const isTimekeeperRow = item.id < 0;
                    return (
                      <tr key={item.id} className={isTimekeeperRow ? "kinerja-logbook-timekeeper-row" : undefined} onClick={() => openDetail(item)}>
                        <td><span className="assignment-row-number">{(currentPage - 1) * activityPageSize + index + 1}</span></td>
                        <td>
                          <strong>{item.activity || "Aktivitas tanpa uraian"}</strong>
                          <div className="assignment-muted">{formatDateLabel(item.activityDate)}</div>
                          <div className="assignment-muted">{item.output || "Tanpa output"}</div>
                        </td>
                        <td>{item.employeeName || "-"}<div className="assignment-muted">{item.teamName || "Tanpa tim"}</div></td>
                        <td>{getTimeRangeLabel(item)}<div>{renderDurationProgress(item)}</div></td>
                        <td>{item.assignmentTitle || "-"}<div className="assignment-muted">{item.indicatorName || item.activityName || "Tanpa indikator"}</div></td>
                        <td>{getVolumeLabel(item)}</td>
                        <td>{item.evidenceCount}</td>
                        <td>{renderStatusBadge(item)}</td>
                        <td>
                          <div className="assignment-row-actions" onClick={(event) => event.stopPropagation()}>
                            <button type="button" title="Lihat detail" onClick={() => openDetail(item)}>👁</button>
                            <button type="button" title="Ubah" onClick={() => openEditModal(item)} disabled={isTimekeeperRow}>✎</button>
                            <button type="button" title="Selesai" onClick={() => void handleMarkActivityComplete(item)} disabled={isSaving || getActivityDisplayStatus(item) === "Selesai" || getActivityDisplayStatus(item) === "Disetujui"}>✓</button>
                            <button type="button" title="Hapus" onClick={() => setDeleteTarget(item)} disabled={isTimekeeperRow}>⋮</button>
                          </div>
                        </td>
                      </tr>
                    );
                  }) : (
                    <tr>
                      <td colSpan={9}>
                        <div className="assignment-empty-state">
                          <span>▢</span>
                          <strong>Belum ada aktivitas</strong>
                          <p>Silakan tambah aktivitas baru atau mulai pekerjaan dari Floating Activity Time Keeper.</p>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="assignment-card-grid activity-card-grid">
              {paginatedRecords.length ? paginatedRecords.map((item) => (
                <article key={item.id} className="assignment-task-card activity-task-card" onClick={() => openDetail(item)}>
                  <div className="assignment-task-card-head">
                    {renderStatusBadge(item)}
                    <span className="assignment-deadline-note neutral">{formatDateLabel(item.activityDate)}</span>
                  </div>
                  <h3>{item.activity || "Aktivitas tanpa uraian"}</h3>
                  <p>{item.output || item.assignmentTitle || "Belum ada output."}</p>
                  <div className="assignment-task-meta">
                    <span>{item.employeeName || "-"}</span>
                    <span>{getVolumeLabel(item)}</span>
                  </div>
                  {renderDurationProgress(item)}
                </article>
              )) : (
                <div className="assignment-empty-state">
                  <span>▢</span>
                  <strong>Belum ada aktivitas</strong>
                  <p>Silakan tambah aktivitas baru atau mulai pekerjaan dari Floating Activity Time Keeper.</p>
                </div>
              )}
            </div>
          )}

          <div className="assignment-pagination">
            <span>Menampilkan {sortedRecords.length ? (currentPage - 1) * activityPageSize + 1 : 0} - {Math.min(currentPage * activityPageSize, sortedRecords.length)} dari {sortedRecords.length} data</span>
            <div>
              <button type="button" onClick={() => setCurrentPage((page) => Math.max(1, page - 1))} disabled={currentPage <= 1}>‹</button>
              {Array.from({ length: Math.min(totalPages, 5) }).map((_, index) => {
                const page = index + 1;
                return <button key={page} type="button" className={page === currentPage ? "active" : ""} onClick={() => setCurrentPage(page)}>{page}</button>;
              })}
              <button type="button" onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))} disabled={currentPage >= totalPages}>›</button>
            </div>
          </div>
        </div>

        {selectedActivity && isDetailOpen ? (
          <aside className="assignment-detail-panel activity-detail-panel" aria-label="Detail aktivitas">
            <div className="assignment-detail-head">
              <h2>Detail Aktivitas</h2>
              <button type="button" onClick={() => setIsDetailOpen(false)} aria-label="Tutup detail">×</button>
            </div>
            {renderStatusBadge(selectedActivity)}
            <h3>{selectedActivity.activity || "Aktivitas tanpa uraian"}</h3>
            <p>{selectedActivity.output || selectedActivity.assignmentTitle || "Belum ada deskripsi singkat."}</p>

            <div className="assignment-detail-list">
              <span><strong>Pegawai / Tim</strong>{selectedActivity.employeeName || "-"}<small>{selectedActivity.teamName || "Tanpa tim"}</small></span>
              <span><strong>Penugasan</strong>{selectedActivity.assignmentTitle || "-"}<small>{selectedActivity.periodeName || "Tanpa periode"}</small></span>
              <span><strong>Kategori</strong>{selectedActivity.categoryName || "-"}</span>
              <span><strong>Tanggal Aktivitas</strong>{formatDateLabel(selectedActivity.activityDate)}</span>
              <span><strong>Waktu</strong>{getTimeRangeLabel(selectedActivity)}</span>
              <span><strong>Durasi</strong>{formatDurationLabel(selectedActivity.durationMinutes)}</span>
              <span><strong>Volume</strong>{getVolumeLabel(selectedActivity)}</span>
              <span><strong>Bukti Dukung</strong>{selectedActivity.evidenceCount} dokumen</span>
            </div>

            <div className="assignment-detail-progress">
              {renderDurationProgress(selectedActivity)}
            </div>

            <div className="assignment-detail-section">
              <strong>Output</strong>
              <p>{selectedActivity.output || "Belum ada output yang dicatat."}</p>
            </div>
            <div className="assignment-detail-section compact">
              <strong>Indikator / Kegiatan</strong>
              <p>{selectedActivity.indicatorName || "-"}</p>
              <p>{selectedActivity.activityName || "-"}</p>
            </div>
            <div className="assignment-detail-links">
              <button type="button" onClick={() => toast.info("Bukti dukung", "Buka menu Bukti Dukung untuk melihat dokumen aktivitas ini.")}>⌘ Lihat Bukti</button>
              <button type="button" onClick={() => toast.info("Logbook aktivitas", "Aktivitas yang dipilih sedang ditampilkan pada panel detail kanan.")}>▣ Lihat Logbook</button>
              <button type="button" onClick={() => toast.info("Riwayat aktivitas", "Riwayat mengikuti pembaruan status, durasi, dan bukti dukung aktivitas.")}>◷ Lihat Riwayat</button>
            </div>
            <div className="assignment-detail-section compact">
              <strong>Catatan Terakhir</strong>
              <p>{selectedActivity.updatedAt ? `Diperbarui ${formatDateLabel(selectedActivity.updatedAt)}` : selectedActivity.createdAt ? `Dibuat ${formatDateLabel(selectedActivity.createdAt)}` : "Belum ada pembaruan terakhir."}</p>
            </div>

            <div className="assignment-detail-actions">
              {selectedIsTimekeeper ? (
                <button type="button" className="assignment-btn primary" onClick={() => toast.info("Time Keeper aktif", "Kelola aktivitas ini melalui Floating Activity Time Keeper.")}>▶ Time Keeper</button>
              ) : null}
              {!selectedIsTimekeeper ? <button type="button" className="assignment-btn purple" onClick={() => openEditModal(selectedActivity)}>✎ Edit</button> : null}
              {!selectedIsTimekeeper ? <button type="button" className="assignment-btn success" onClick={() => void handleMarkActivityComplete(selectedActivity)} disabled={isSaving || ["Selesai", "Disetujui"].includes(getActivityDisplayStatus(selectedActivity))}>✓ Selesai</button> : null}
              {!selectedIsTimekeeper ? <button type="button" className="assignment-btn danger" onClick={() => setDeleteTarget(selectedActivity)}>🗑 Hapus</button> : null}
            </div>
          </aside>
        ) : null}
      </section>

      <FormModal
        open={isModalOpen}
        title={editingItem ? "Ubah Aktivitas" : "Tambah Aktivitas"}
        description="Pilih judul penugasan dari menu Penugasan. Data pegawai, periode, tim kerja, indikator, dan kegiatan master mengikuti penugasan tersebut."
        onClose={closeModal}
        isBlocking={isSaving}
        size="xl"
      >
        <form className="form-grid" onSubmit={(event) => void handleSubmit(event)}>
          <div className="field-full kinerja-logbook-employee-context">
            <strong>Pegawai</strong>
            <span>{lookups.employees.find((item) => item.id === (currentEmployeeId || form.employeeId))?.name || "Pegawai login"}</span>
          </div>
          <label className="field-full">
            <span>Judul Penugasan</span>
            <select value={form.assignmentId ?? ""} onChange={(event) => applyAssignmentSelection(event.target.value ? Number(event.target.value) : null)} required>
              <option value="">Pilih judul penugasan</option>
              {visibleAssignments.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title} · {item.startDate || "-"} s.d. {item.endDate || "-"}
                </option>
              ))}
            </select>
          </label>
          {selectedAssignment ? (
            <div className="field-full kinerja-logbook-assignment-context">
              <strong>Data penugasan</strong>
              <span>Judul: {selectedAssignment.title || "-"}</span>
              <span>Periode: {selectedAssignment.periodeName || "-"}</span>
              <span>Tim: {selectedAssignment.teamName || "-"}</span>
              <span>Indikator: {selectedAssignment.indicatorName || "-"}</span>
              <span>Kegiatan master: {selectedAssignment.activityName || "-"}</span>
            </div>
          ) : (
            <div className="field-full kinerja-logbook-empty-assignment">
              Belum ada judul penugasan yang dipilih. Jika daftar kosong, pastikan pegawai yang sedang login sudah memiliki penugasan aktif.
            </div>
          )}
          <label>
            <span>Kategori Aktivitas</span>
            <select value={form.categoryId ?? ""} onChange={(event) => setForm((current) => ({ ...current, categoryId: event.target.value ? Number(event.target.value) : null }))}>
              <option value="">Pilih kategori</option>
              {categories.map((item) => <option key={item.id} value={item.id}>{item.namaKategori}</option>)}
            </select>
          </label>
          <label>
            <span>Tanggal Aktivitas</span>
            <input type="date" value={form.activityDate} onChange={(event) => setForm((current) => ({ ...current, activityDate: event.target.value }))} required />
          </label>
          <label>
            <span>Jam Mulai</span>
            <input type="time" value={form.startTime} onChange={(event) => setForm((current) => ({ ...current, startTime: event.target.value }))} />
          </label>
          <label>
            <span>Jam Selesai</span>
            <input type="time" value={form.endTime} onChange={(event) => setForm((current) => ({ ...current, endTime: event.target.value }))} />
          </label>
          <label className="field-full">
            <span>Uraian Aktivitas</span>
            <textarea rows={3} value={form.activity} onChange={(event) => setForm((current) => ({ ...current, activity: event.target.value }))} required />
          </label>
          <label>
            <span>Volume</span>
            <input type="number" min={0} step="0.01" value={form.volume ?? ""} onChange={(event) => setForm((current) => ({ ...current, volume: event.target.value ? Number(event.target.value) : null }))} />
          </label>
          <label>
            <span>Satuan</span>
            <select value={form.unitId ?? ""} onChange={(event) => setForm((current) => ({ ...current, unitId: event.target.value ? Number(event.target.value) : null }))}>
              <option value="">Pilih satuan</option>
              {units.map((item) => <option key={item.id} value={item.id}>{item.namaSatuan}</option>)}
            </select>
          </label>
          <label>
            <span>Durasi (menit)</span>
            <input type="number" min={0} value={form.durationMinutes ?? ""} onChange={(event) => setForm((current) => ({ ...current, durationMinutes: event.target.value ? Number(event.target.value) : null }))} />
          </label>
          <label>
            <span>Status</span>
            <select value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value as KinerjaLogbookPayload["status"] }))}>
              <option value="draft">Draft</option>
              <option value="dikirim">Dikirim</option>
              <option value="disetujui">Disetujui</option>
              <option value="revisi">Revisi</option>
              <option value="selesai">Selesai</option>
            </select>
          </label>
          <label className="field-full">
            <span>Output</span>
            <textarea rows={2} value={form.output} onChange={(event) => setForm((current) => ({ ...current, output: event.target.value }))} />
          </label>
          <div className="modal-actions field-full kinerja-lux-actions kinerja-lux-modal-actions">
            <button type="button" className="button-secondary kinerja-lux-button kinerja-lux-button-muted" onClick={closeModal} disabled={isSaving}>
              <span className="kinerja-lux-button-icon" aria-hidden="true">×</span>
              <span>Batal</span>
            </button>
            <button type="submit" className="button-primary kinerja-lux-button kinerja-lux-button-primary" disabled={isSaving}>
              <span className="kinerja-lux-button-icon" aria-hidden="true">✓</span>
              <span>{isSaving ? "Menyimpan..." : editingItem ? "Simpan Perubahan" : "Simpan Aktivitas"}</span>
            </button>
          </div>
        </form>
      </FormModal>

      <ConfirmationDialog
        open={!!deleteTarget}
        title="Hapus Aktivitas"
        description={deleteTarget ? `Aktivitas ${deleteTarget.activity} akan dihapus dari daftar.` : ""}
        confirmLabel="Hapus"
        tone="danger"
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
};
