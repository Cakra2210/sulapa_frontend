import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  createKinerjaAssignment,
  deleteKinerjaAssignment,
  fetchKinerjaAssignments,
  fetchKinerjaLookups,
  startKinerjaTimekeeperActivity,
  updateKinerjaAssignment
} from "@/features/kinerja/api/kinerjaApi";
import { fetchKinerjaPeriods, fetchPerformanceActivities, fetchPerformanceIndicators } from "@/features/references/api/referenceApi";
import { ConfirmationDialog } from "@/shared/components/ConfirmationDialog";
import { FormModal } from "@/shared/components/FormModal";
import { PageState } from "@/shared/components/PageState";
import { useToast } from "@/shared/components/ToastProvider";
import { useAuth } from "@/features/auth/context/AuthContext";
import { useAutoRefresh } from "@/shared/hooks/useAutoRefresh";
import {
  KinerjaAssignmentPayload,
  KinerjaAssignmentRecord,
  KinerjaLookups,
  KinerjaPeriod,
  PerformanceActivity,
  PerformanceIndicator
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
  logbookStatuses: ["draft", "dikirim", "disetujui", "revisi"],
  recommendationStatuses: ["draf", "ditinjau", "direkomendasikan", "ditindaklanjuti", "ditolak"],
  years: [],
  months: []
};

const initialForm: KinerjaAssignmentPayload = {
  employeeId: 0,
  periodeId: null,
  teamId: null,
  indicatorId: null,
  activityId: null,
  taskType: "individu",
  title: "",
  startDate: "",
  endDate: "",
  priority: "sedang",
  outputTarget: "",
  workRegion: "",
  status: "draft",
  progress: 0,
  note: ""
};

const assignmentPageSize = 5;

const getEndOfDayTimestamp = (value?: string | null) => {
  if (!value) return null;
  const parsed = new Date(value.includes("T") ? value : `${value}T23:59:59.999`).getTime();
  return Number.isFinite(parsed) ? parsed : null;
};

const getStartOfDayTimestamp = (value?: string | null) => {
  if (!value) return null;
  const parsed = new Date(value.includes("T") ? value : `${value}T00:00:00`).getTime();
  return Number.isFinite(parsed) ? parsed : null;
};

const getTodayStartTimestamp = () => {
  const today = new Date();
  return new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
};

const getDateOnlyTimestamp = (value?: string | null) => {
  if (!value) return null;
  const datePart = value.includes("T") ? value.split("T")[0] : value.split(" ")[0];
  const parsed = new Date(`${datePart}T00:00:00`).getTime();
  return Number.isFinite(parsed) ? parsed : null;
};

type AssignmentDisplayStatus = "Belum Mulai" | "Berjalan" | "Selesai" | "Terlambat";

const getDateTimeTimestamp = (value?: string | null) => {
  if (!value) return null;
  const parsed = new Date(value.includes("T") ? value : `${value}T23:59:59.999`).getTime();
  return Number.isFinite(parsed) ? parsed : null;
};

const isAssignmentCompleted = (item: KinerjaAssignmentRecord) =>
  String(item.status || "").trim().toLowerCase() === "selesai" || Number(item.progress || 0) >= 100;

const getAssignmentActivityFinishedTimestamp = (item: KinerjaAssignmentRecord) =>
  getDateTimeTimestamp(item.lastActivityAt) || getDateTimeTimestamp(item.lastActivityDate);

const getAssignmentCompletionTimestamp = (item: KinerjaAssignmentRecord) =>
  getAssignmentActivityFinishedTimestamp(item) || getDateTimeTimestamp(item.completedAt);

const isTimestampAfterDeadline = (timestamp: number | null, endDate?: string | null) => {
  const endTimestamp = getEndOfDayTimestamp(endDate);
  return Boolean(endTimestamp && timestamp && timestamp > endTimestamp);
};

const isAssignmentCompletedAfterDeadline = (item: KinerjaAssignmentRecord) =>
  isTimestampAfterDeadline(getAssignmentCompletionTimestamp(item), item.endDate);

const hasFinishedActivityAfterDeadline = (item: KinerjaAssignmentRecord) =>
  isTimestampAfterDeadline(getAssignmentActivityFinishedTimestamp(item), item.endDate);

const getAssignmentDisplayStatus = (item: KinerjaAssignmentRecord): AssignmentDisplayStatus => {
  const startTimestamp = getStartOfDayTimestamp(item.startDate);
  const endTimestamp = getEndOfDayTimestamp(item.endDate);
  const now = Date.now();

  if (hasFinishedActivityAfterDeadline(item)) return "Terlambat";

  if (isAssignmentCompleted(item)) {
    return isAssignmentCompletedAfterDeadline(item) ? "Terlambat" : "Selesai";
  }

  if (endTimestamp && now > endTimestamp) return "Terlambat";
  if (startTimestamp && now < startTimestamp) return "Belum Mulai";
  return "Berjalan";
};

const getAutomaticAssignmentStatusLabel = (startDate: string, endDate: string): AssignmentDisplayStatus | string => {
  if (!startDate || !endDate) return "Menunggu tanggal mulai dan tanggal selesai";
  return getAssignmentDisplayStatus({
    id: 0,
    employeeId: 0,
    employeeName: "",
    periodeId: null,
    periodeName: "",
    teamId: null,
    teamName: "",
    indicatorId: null,
    indicatorName: "",
    activityId: null,
    activityName: "",
    taskType: "individu",
    title: "",
    startDate,
    endDate,
    priority: "sedang",
    outputTarget: "",
    workRegion: "",
    status: "draft",
    progress: 0,
    note: ""
  });
};

const getStatusTone = (status: string) => {
  switch (status) {
    case "Selesai":
      return "success";
    case "Terlambat":
      return "danger";
    case "Belum Mulai":
      return "neutral";
    default:
      return "primary";
  }
};

const parseTargetValue = (value: string | number | null | undefined) => {
  if (value === null || value === undefined) return 0;
  const normalized = String(value).replace(/[^0-9,.-]/g, "").replace(",", ".").trim();
  if (!normalized) return 0;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
};

const formatTargetValue = (value: number) =>
  value.toLocaleString("id-ID", {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2
  });

const formatDateLabel = (value?: string | null) => {
  if (!value) return "-";
  const parsed = new Date(value.includes("T") ? value : `${value}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
};

const formatDateTimeLabel = (value?: string | null) => {
  if (!value) return "-";
  const parsed = new Date(value.includes("T") ? value : `${value}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return value;
  const hasTime = value.includes("T") || /\d{2}:\d{2}/.test(value);

  if (!hasTime) {
    return parsed.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
  }

  return parsed.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
};

const getAssignmentFinishedActivityValue = (item: KinerjaAssignmentRecord) =>
  item.lastActivityAt || item.lastActivityDate || null;

const getAssignmentFinishedLabel = (item: KinerjaAssignmentRecord) => {
  const activityFinishedAt = getAssignmentFinishedActivityValue(item);
  return activityFinishedAt ? formatDateTimeLabel(activityFinishedAt) : "Belum ada aktivitas selesai";
};

const getActivityLateDaysFromDeadline = (item: KinerjaAssignmentRecord) => {
  const activityFinishedDate = getDateOnlyTimestamp(getAssignmentFinishedActivityValue(item));
  const deadlineDate = getDateOnlyTimestamp(item.endDate);

  if (!activityFinishedDate || !deadlineDate) return null;

  const diffDays = Math.round((activityFinishedDate - deadlineDate) / 86400000);
  return diffDays > 0 ? diffDays : null;
};

const isEmptyActivityAssignment = (item: Pick<KinerjaAssignmentRecord, "activityId" | "activityName" | "isAdditionalAssignment">) => {
  const activityId = Number(item.activityId || 0);
  const activityName = String(item.activityName || "").trim();
  const hasActivityName = Boolean(activityName && activityName !== "-" && activityName.toLowerCase() !== "tanpa kegiatan");

  return Boolean(item.isAdditionalAssignment) || !activityId || !hasActivityName;
};

const getAssignmentActivityText = (item: KinerjaAssignmentRecord) =>
  isEmptyActivityAssignment(item) ? "Kegiatan belum terhubung" : item.activityName || item.taskType || "-";

const getAssignmentSourceText = (item: KinerjaAssignmentRecord) =>
  item.isAdditionalAssignment ? "Dari Floating Activity Time Keeper atau Ruang Kerja Terpadu" : "";

const getTargetLabel = (item: KinerjaAssignmentRecord) => {
  const target = String(item.outputTarget || "").trim();
  const unit = String(item.targetUnitName || "").trim();
  if (!target) return unit || "-";
  if (!unit || target.toLowerCase().includes(unit.toLowerCase())) return target;
  return `${target} ${unit}`;
};

const getRealizationLabel = (item: KinerjaAssignmentRecord) => {
  const targetValue = parseTargetValue(item.outputTarget);
  const unit = String(item.targetUnitName || "").trim();
  if (targetValue > 0) {
    const realized = Math.min(targetValue, Math.max(0, (targetValue * Number(item.progress || 0)) / 100));
    return `${formatTargetValue(realized)} / ${formatTargetValue(targetValue)}${unit ? ` ${unit}` : ""}`;
  }
  return `${Math.max(0, Number(item.progress || 0))}%`;
};

const getDeadlineMeta = (value?: string | null) => {
  const endTimestamp = getEndOfDayTimestamp(value);
  if (!endTimestamp) return { label: "Tanpa deadline", tone: "neutral" };
  const today = getTodayStartTimestamp();
  const endDate = new Date(endTimestamp);
  const endOnly = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate()).getTime();
  const diffDays = Math.round((endOnly - today) / 86400000);

  if (diffDays < 0) return { label: `Lewat ${Math.abs(diffDays)} hari`, tone: "danger" };
  if (diffDays === 0) return { label: "Hari ini", tone: "warning" };
  return { label: `${diffDays} hari lagi`, tone: diffDays <= 3 ? "warning" : "neutral" };
};

const getWorkspaceDeadlineMeta = (item: KinerjaAssignmentRecord) => {
  const activityLateDays = getActivityLateDaysFromDeadline(item);
  if (activityLateDays) {
    return { label: `Lewat ${activityLateDays} hari`, tone: "danger" };
  }

  const deadline = getDeadlineMeta(item.endDate);
  if (isAssignmentCompleted(item) && deadline.tone === "danger" && !isAssignmentCompletedAfterDeadline(item)) {
    return { label: "Kegiatan selesai", tone: "success" };
  }
  return deadline;
};

const getPeriodLabel = (year: number, month: number) => {
  if (!month) return `Semua periode ${year}`;
  const monthName = MONTH_OPTIONS.find((item) => item.value === month)?.label || "Periode";
  return `${monthName} ${year}`;
};

type AssignmentFilters = {
  year: number;
  month: number;
  employeeId: number;
  teamId: number;
  periodId: number;
  activityId: number;
  deadline: string;
  status: string;
  search: string;
};

const createDefaultAssignmentFilters = (year = new Date().getFullYear()): AssignmentFilters => ({
  year,
  month: 0,
  employeeId: 0,
  teamId: 0,
  periodId: 0,
  activityId: 0,
  deadline: "semua",
  status: "semua",
  search: ""
});

export const KinerjaAssignmentPage = () => {
  const toast = useToast();
  const { user } = useAuth();
  const isPegawaiRole = user?.role === "pegawai";
  const currentEmployeeId = Number(user?.employeeId || 0);
  const currentYear = new Date().getFullYear();
  const [lookups, setLookups] = useState<KinerjaLookups>(defaultLookups);
  const [periods, setPeriods] = useState<KinerjaPeriod[]>([]);
  const [indicators, setIndicators] = useState<PerformanceIndicator[]>([]);
  const [activities, setActivities] = useState<PerformanceActivity[]>([]);
  const [records, setRecords] = useState<KinerjaAssignmentRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isStartingWork, setIsStartingWork] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [draftFilters, setDraftFilters] = useState<AssignmentFilters>(() => createDefaultAssignmentFilters(currentYear));
  const [appliedFilters, setAppliedFilters] = useState<AssignmentFilters>(() => createDefaultAssignmentFilters(currentYear));
  const [activeView, setActiveView] = useState<"table" | "card">("table");
  const [sortBy, setSortBy] = useState("deadline");
  const [currentPage, setCurrentPage] = useState(1);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<KinerjaAssignmentRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<KinerjaAssignmentRecord | null>(null);
  const [form, setForm] = useState<KinerjaAssignmentPayload>(initialForm);
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<number[]>([]);
  const [employeeTargets, setEmployeeTargets] = useState<Record<number, string>>({});
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<number | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(true);
  const hasLoadedRef = useRef(false);

  const loadData = useCallback(async (silent = false) => {
    if (!silent || !hasLoadedRef.current) setIsLoading(true);
    setErrorMessage("");
    try {
      const [lookupData, rows, periodData, indicatorData, activityData] = await Promise.all([
        fetchKinerjaLookups(),
        fetchKinerjaAssignments(isPegawaiRole && currentEmployeeId ? { employeeId: currentEmployeeId } : {}),
        fetchKinerjaPeriods(),
        fetchPerformanceIndicators(),
        fetchPerformanceActivities()
      ]);
      const visibleRows = isPegawaiRole && currentEmployeeId
        ? rows.filter((item) => item.employeeId === currentEmployeeId)
        : rows;
      setLookups({
        ...lookupData,
        employees: isPegawaiRole && currentEmployeeId
          ? lookupData.employees.filter((item) => item.id === currentEmployeeId)
          : lookupData.employees
      });
      setRecords(visibleRows);
      setPeriods(periodData);
      setIndicators(indicatorData);
      setActivities(activityData);
      hasLoadedRef.current = true;
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || error?.message || "Data penugasan gagal dimuat. Silakan coba segarkan halaman.");
    } finally {
      setIsLoading(false);
    }
  }, [currentEmployeeId, isPegawaiRole]);

  const { refresh: refreshAssignments } = useAutoRefresh(
    () => loadData(true),
    10000,
    { deps: [user?.role, user?.employeeId] }
  );

  const yearOptions = useMemo(
    () => buildYearOptions([...(lookups.years || []), ...periods.map((item) => item.tahun), ...records.map((item) => getYearNumberFromDate(item.startDate))], currentYear),
    [currentYear, lookups.years, periods, records]
  );

  const filteredRecords = useMemo(() => {
    const keyword = appliedFilters.search.trim().toLowerCase();
    const now = Date.now();
    return records.filter((item) => {
      const period = periods.find((periodItem) => periodItem.id === item.periodeId) || null;
      const itemYear = getYearNumberFromDate(item.startDate) || period?.tahun || 0;
      const itemMonth = getMonthNumberFromDate(item.startDate) || getMonthNumberFromDate(period?.tanggalMulai) || 0;
      const displayStatus = getAssignmentDisplayStatus(item);
      const endTimestamp = getEndOfDayTimestamp(item.endDate);

      if (isPegawaiRole && currentEmployeeId && item.employeeId !== currentEmployeeId) return false;
      if (appliedFilters.year && itemYear && itemYear !== appliedFilters.year) return false;
      if (appliedFilters.month && itemMonth !== appliedFilters.month) return false;
      if (!isPegawaiRole && appliedFilters.employeeId && item.employeeId !== appliedFilters.employeeId) return false;
      if (!isPegawaiRole && appliedFilters.teamId && (item.teamId || 0) !== appliedFilters.teamId) return false;
      if (appliedFilters.periodId && (item.periodeId || 0) !== appliedFilters.periodId) return false;
      if (appliedFilters.activityId && (item.activityId || 0) !== appliedFilters.activityId) return false;
      if (appliedFilters.status !== "semua" && displayStatus !== appliedFilters.status) return false;
      if (appliedFilters.deadline === "overdue" && displayStatus !== "Terlambat") return false;
      if (appliedFilters.deadline === "today" && (!endTimestamp || Math.abs(getEndOfDayTimestamp(new Date().toISOString().slice(0, 10))! - endTimestamp) >= 86400000)) return false;
      if (appliedFilters.deadline === "week" && (!endTimestamp || endTimestamp < now || endTimestamp > now + 7 * 86400000)) return false;
      if (!keyword) return true;
      return `${item.title} ${item.employeeName} ${item.teamName} ${item.indicatorName} ${item.activityName} ${isEmptyActivityAssignment(item) ? "Kegiatan Kosong" : ""} ${getAssignmentSourceText(item)} ${item.outputTarget} ${item.workRegion} ${item.note}`
        .toLowerCase()
        .includes(keyword);
    });
  }, [records, periods, appliedFilters, isPegawaiRole, currentEmployeeId]);

  const sortedRecords = useMemo(() => {
    const next = [...filteredRecords];
    return next.sort((a, b) => {
      if (sortBy === "progress") return Number(b.progress || 0) - Number(a.progress || 0);
      if (sortBy === "status") return getAssignmentDisplayStatus(a).localeCompare(getAssignmentDisplayStatus(b), "id-ID");
      const deadlineA = getEndOfDayTimestamp(a.endDate) || Number.MAX_SAFE_INTEGER;
      const deadlineB = getEndOfDayTimestamp(b.endDate) || Number.MAX_SAFE_INTEGER;
      return deadlineA - deadlineB;
    });
  }, [filteredRecords, sortBy]);

  const totalPages = Math.max(1, Math.ceil(sortedRecords.length / assignmentPageSize));
  const paginatedRecords = useMemo(() => {
    const start = (currentPage - 1) * assignmentPageSize;
    return sortedRecords.slice(start, start + assignmentPageSize);
  }, [currentPage, sortedRecords]);

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  const selectedAssignment = useMemo(() => {
    if (!isDetailOpen) return null;
    return sortedRecords.find((item) => item.id === selectedAssignmentId) || sortedRecords[0] || null;
  }, [isDetailOpen, selectedAssignmentId, sortedRecords]);

  const summary = useMemo(() => {
    const countByStatus = (status: string) => filteredRecords.filter((item) => getAssignmentDisplayStatus(item) === status).length;
    return {
      total: filteredRecords.length,
      running: countByStatus("Berjalan"),
      notStarted: countByStatus("Belum Mulai"),
      completed: countByStatus("Selesai"),
      late: countByStatus("Terlambat")
    };
  }, [filteredRecords]);

  const handleApplyFilters = () => {
    setAppliedFilters({
      ...draftFilters,
      search: draftFilters.search.trim(),
      employeeId: isPegawaiRole ? 0 : draftFilters.employeeId,
      teamId: isPegawaiRole ? 0 : draftFilters.teamId
    });
    setCurrentPage(1);
  };

  const handleResetFilters = () => {
    const nextFilters = createDefaultAssignmentFilters(currentYear);
    setDraftFilters(nextFilters);
    setAppliedFilters(nextFilters);
    setCurrentPage(1);
  };

  const selectedActivity = useMemo(
    () => activities.find((item) => item.id === form.activityId) || null,
    [activities, form.activityId]
  );

  const targetEmployeeIds = editingItem
    ? [form.employeeId].filter(Boolean)
    : selectedEmployeeIds;

  const totalEmployeeTarget = useMemo(
    () => targetEmployeeIds.reduce((sum, employeeId) => sum + parseTargetValue(employeeTargets[employeeId]), 0),
    [employeeTargets, targetEmployeeIds]
  );

  const applyActivitySelection = (activityId: number | null) => {
    const activity = activities.find((item) => item.id === activityId) || null;

    setForm((current) => ({
      ...current,
      activityId,
      indicatorId: activity?.indicatorId ?? null,
      teamId: activity?.teamId ?? null,
      title: current.title || activity?.name || "",
      startDate: current.startDate || activity?.startDate || "",
      endDate: current.endDate || activity?.endDate || "",
      outputTarget: current.outputTarget || activity?.target || ""
    }));
  };

  const toggleSelectedEmployee = (employeeId: number, checked: boolean) => {
    setSelectedEmployeeIds((current) => {
      if (checked) {
        return current.includes(employeeId) ? current : [...current, employeeId];
      }

      return current.filter((item) => item !== employeeId);
    });

    setEmployeeTargets((current) => {
      if (checked) {
        return { ...current, [employeeId]: current[employeeId] ?? "" };
      }

      const next = { ...current };
      delete next[employeeId];
      return next;
    });
  };

  const updateEmployeeTarget = (employeeId: number, value: string) => {
    setEmployeeTargets((current) => ({ ...current, [employeeId]: value }));
  };

  const openCreateModal = () => {
    if (isPegawaiRole) {
      toast.error("Akses dibatasi", "Role pegawai hanya dapat melihat penugasan yang ditugaskan kepadanya.");
      return;
    }

    const today = new Date().toISOString().slice(0, 10);
    setEditingItem(null);
    setSelectedEmployeeIds([]);
    setEmployeeTargets({});
    setForm({ ...initialForm, startDate: today, endDate: today, periodeId: periods[0]?.id || null });
    setIsModalOpen(true);
  };

  const openEditModal = (item: KinerjaAssignmentRecord) => {
    if (isPegawaiRole) {
      toast.error("Akses dibatasi", "Role pegawai tidak dapat mengubah penugasan.");
      return;
    }

    setEditingItem(item);
    setSelectedEmployeeIds([item.employeeId]);
    setEmployeeTargets({ [item.employeeId]: item.outputTarget || "" });
    setForm({
      employeeId: item.employeeId,
      periodeId: item.periodeId,
      teamId: item.teamId,
      indicatorId: item.indicatorId,
      activityId: item.activityId,
      taskType: (item.taskType || "individu") as KinerjaAssignmentPayload["taskType"],
      title: item.title,
      startDate: item.startDate || "",
      endDate: item.endDate || "",
      priority: (item.priority || "sedang") as KinerjaAssignmentPayload["priority"],
      outputTarget: item.outputTarget || "",
      workRegion: item.workRegion || "",
      status: (item.status || "draft") as KinerjaAssignmentPayload["status"],
      progress: item.progress,
      note: item.note || ""
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    if (isSaving) return;
    setIsModalOpen(false);
    setEditingItem(null);
    setSelectedEmployeeIds([]);
    setEmployeeTargets({});
    setForm(initialForm);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!form.activityId) {
      toast.error("Kegiatan belum dipilih", "Pilih kegiatan sebagai dasar penugasan.");
      return;
    }

    if (!editingItem && !selectedEmployeeIds.length) {
      toast.error("Pegawai belum dipilih", "Pilih minimal satu pegawai untuk kegiatan yang sama.");
      return;
    }

    const targetIds = editingItem ? [form.employeeId || editingItem.employeeId] : selectedEmployeeIds;
    const invalidTargets = targetIds.filter((employeeId) => parseTargetValue(employeeTargets[employeeId]) <= 0);

    if (invalidTargets.length) {
      toast.error("Target pegawai belum lengkap", "Isi target lebih dari 0 untuk setiap pegawai yang dipilih.");
      return;
    }

    const basePayload: KinerjaAssignmentPayload = {
      ...form,
      teamId: selectedActivity?.teamId ?? form.teamId,
      indicatorId: selectedActivity?.indicatorId ?? form.indicatorId,
      taskType: "individu",
      outputTarget: formatTargetValue(totalEmployeeTarget)
    };

    setIsSaving(true);
    try {
      if (editingItem) {
        const employeeId = form.employeeId || editingItem.employeeId;
        await updateKinerjaAssignment(editingItem.id, {
          ...basePayload,
          employeeId,
          outputTarget: employeeTargets[employeeId] || form.outputTarget
        });
        toast.success("Penugasan diperbarui", `${form.title} berhasil disimpan.`);
      } else {
        await Promise.all(
          selectedEmployeeIds.map((employeeId) =>
            createKinerjaAssignment({
              ...basePayload,
              employeeId,
              outputTarget: employeeTargets[employeeId] || "0"
            })
          )
        );
        toast.success("Penugasan ditambahkan", `${selectedEmployeeIds.length} pegawai berhasil ditugaskan. Total target ${formatTargetValue(totalEmployeeTarget)}.`);
      }
      closeModal();
      await refreshAssignments();
    } catch (error: any) {
      toast.error("Gagal menyimpan penugasan", error?.response?.data?.message || error?.message || "Periksa kembali isian penugasan.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (isPegawaiRole) {
      toast.error("Akses dibatasi", "Role pegawai tidak dapat menghapus penugasan.");
      setDeleteTarget(null);
      return;
    }

    if (!deleteTarget) return;
    try {
      await deleteKinerjaAssignment(deleteTarget.id);
      toast.success("Penugasan dihapus", `${deleteTarget.title} berhasil dihapus.`);
      setDeleteTarget(null);
      await refreshAssignments();
    } catch (error: any) {
      toast.error("Gagal menghapus penugasan", error?.response?.data?.message || error?.message || "Penugasan belum dapat dihapus.");
    }
  };

  const handleStartWork = async (item: KinerjaAssignmentRecord) => {
    if (!currentEmployeeId || item.employeeId !== currentEmployeeId) {
      toast.error("Tidak dapat memulai aktivitas", "Mulai kerja hanya dapat dilakukan oleh pegawai yang menerima penugasan.");
      return;
    }

    setIsStartingWork(true);
    try {
      await startKinerjaTimekeeperActivity(item.id);
      toast.success("Aktivitas dimulai", `${item.title} sudah aktif di Time Keeper.`);
      await refreshAssignments();
    } catch (error: any) {
      toast.error("Gagal memulai kerja", error?.response?.data?.message || error?.message || "Coba mulai dari Floating Activity Time Keeper.");
    } finally {
      setIsStartingWork(false);
    }
  };

  const handleMarkComplete = async (item: KinerjaAssignmentRecord) => {
    if (isPegawaiRole) {
      toast.error("Akses dibatasi", "Selesaikan aktivitas melalui Floating Activity Time Keeper agar realisasi tercatat lengkap.");
      return;
    }

    setIsSaving(true);
    try {
      await updateKinerjaAssignment(item.id, {
        employeeId: item.employeeId,
        periodeId: item.periodeId,
        teamId: item.teamId,
        indicatorId: item.indicatorId,
        activityId: item.activityId,
        taskType: (item.taskType || "individu") as KinerjaAssignmentPayload["taskType"],
        title: item.title,
        startDate: item.startDate || "",
        endDate: item.endDate || "",
        priority: (item.priority || "sedang") as KinerjaAssignmentPayload["priority"],
        outputTarget: item.outputTarget || "0",
        workRegion: item.workRegion || "",
        status: "selesai",
        progress: 100,
        note: item.note || ""
      });
      toast.success("Penugasan diselesaikan", `${item.title} ditandai selesai.`);
      await refreshAssignments();
    } catch (error: any) {
      toast.error("Gagal menyelesaikan penugasan", error?.response?.data?.message || error?.message || "Penugasan belum dapat diselesaikan.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleExport = () => {
    const header = ["Penugasan", "Pegawai/Tim", "Deadline", "Target", "Realisasi", "Progress", "Status"];
    const rows = sortedRecords.map((item) => [
      item.title,
      `${item.employeeName || "-"} / ${item.teamName || "-"}`,
      formatDateLabel(item.endDate),
      getTargetLabel(item),
      getRealizationLabel(item),
      `${item.progress || 0}%`,
      getAssignmentDisplayStatus(item)
    ]);
    const csv = [header, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `penugasan-sulapa-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const renderProgress = (item: KinerjaAssignmentRecord) => {
    const status = getAssignmentDisplayStatus(item);
    const tone = getStatusTone(status);
    const progress = Math.max(0, Math.min(100, Number(item.progress || 0)));

    return (
      <div className="assignment-progress-cell">
        <strong>{progress}%</strong>
        <span className="assignment-progress-track">
          <span className={`assignment-progress-fill ${tone}`} style={{ width: `${progress}%` }} />
        </span>
      </div>
    );
  };

  const renderStatusBadge = (item: KinerjaAssignmentRecord) => {
    const status = getAssignmentDisplayStatus(item);
    return <span className={`assignment-status-badge ${getStatusTone(status)}`}>{status}</span>;
  };

  const renderEmptyActivityBadge = (item: KinerjaAssignmentRecord) =>
    isEmptyActivityAssignment(item) ? <span className="assignment-empty-activity-badge">Kegiatan Kosong</span> : null;

  const openDetail = (item: KinerjaAssignmentRecord) => {
    setSelectedAssignmentId(item.id);
    setIsDetailOpen(true);
  };

  const selectedDeadlineMeta = selectedAssignment ? getWorkspaceDeadlineMeta(selectedAssignment) : null;

  return (
    <div className="page-stack kinerja-page kinerja-assignment-dashboard-page">
      <section className="assignment-hero-card">
        <div>
          <div className="assignment-breadcrumb" aria-label="Breadcrumb">
            <span>⌂</span>
            <span>Manajemen Kinerja</span>
            <span>›</span>
            <strong>Penugasan</strong>
          </div>
          <h1>Penugasan (Assignment)</h1>
          <p>Kelola daftar penugasan, progres realisasi, deadline, dan status pelaksanaan tugas.</p>
        </div>
        <div className="assignment-hero-actions">
          {!isPegawaiRole ? (
            <button type="button" className="assignment-btn primary" onClick={openCreateModal}>
              <span>＋</span>
              Tambah Penugasan
            </button>
          ) : null}
          <button type="button" className="assignment-btn outline" onClick={handleExport} disabled={!sortedRecords.length}>
            <span>⇩</span>
            Export
          </button>
          <button type="button" className="assignment-btn outline" onClick={() => void refreshAssignments()}>
            <span>↻</span>
            Segarkan
          </button>
        </div>
      </section>

      <section className="assignment-summary-grid" aria-label="Ringkasan penugasan">
        {[
          { label: "Total Penugasan", value: summary.total, hint: "Semua tugas", tone: "primary", icon: "▣" },
          { label: "Sedang Berjalan", value: summary.running, hint: "Sedang dikerjakan", tone: "info", icon: "▶" },
          { label: "Belum Mulai", value: summary.notStarted, hint: "Belum dikerjakan", tone: "neutral", icon: "◷" },
          { label: "Selesai", value: summary.completed, hint: "Selesai 100%", tone: "success", icon: "✓" },
          { label: "Terlambat", value: summary.late, hint: "Lewat deadline", tone: "danger", icon: "!" }
        ].map((item) => (
          <article key={item.label} className={`assignment-summary-card ${item.tone}`}>
            <span className="assignment-summary-icon">{item.icon}</span>
            <div>
              <p>{item.label}</p>
              <strong>{item.value}</strong>
              <small>{item.hint}</small>
            </div>
          </article>
        ))}
      </section>

      <section className="assignment-filter-card">
        <div className="assignment-filter-grid">
          <label>
            <span>Periode</span>
            <select value={`${draftFilters.year}-${draftFilters.month}`} onChange={(event) => {
              const [year, month] = event.target.value.split("-").map(Number);
              setDraftFilters((current) => ({ ...current, year: year || currentYear, month: month || 0, periodId: 0 }));
            }}>
              {yearOptions.map((year) => (
                <option key={`${year}-0`} value={`${year}-0`}>{getPeriodLabel(year, 0)}</option>
              ))}
              {yearOptions.flatMap((year) => MONTH_OPTIONS.map((month) => (
                <option key={`${year}-${month.value}`} value={`${year}-${month.value}`}>{getPeriodLabel(year, month.value)}</option>
              )))}
            </select>
          </label>
          <label>
            <span>Status</span>
            <select value={draftFilters.status} onChange={(event) => setDraftFilters((current) => ({ ...current, status: event.target.value }))}>
              <option value="semua">Semua Status</option>
              <option value="Berjalan">Berjalan</option>
              <option value="Belum Mulai">Belum Mulai</option>
              <option value="Selesai">Selesai</option>
              <option value="Terlambat">Terlambat</option>
            </select>
          </label>
          {!isPegawaiRole ? (
            <label>
              <span>Pegawai</span>
              <select value={draftFilters.employeeId} onChange={(event) => setDraftFilters((current) => ({ ...current, employeeId: Number(event.target.value) }))}>
                <option value={0}>Semua Pegawai</option>
                {lookups.employees.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>
          ) : (
            <div className="assignment-filter-identity">
              <span>Pegawai</span>
              <strong>{user?.fullName || "Pegawai login"}</strong>
            </div>
          )}
          {!isPegawaiRole ? (
            <label>
              <span>Tim</span>
              <select value={draftFilters.teamId} onChange={(event) => setDraftFilters((current) => ({ ...current, teamId: Number(event.target.value) }))}>
                <option value={0}>Semua Tim</option>
                {lookups.teams.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>
          ) : null}
          <label>
            <span>Jenis Aktivitas</span>
            <select value={draftFilters.activityId} onChange={(event) => setDraftFilters((current) => ({ ...current, activityId: Number(event.target.value) }))}>
              <option value={0}>Semua Jenis</option>
              {activities.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label>
            <span>Deadline</span>
            <select value={draftFilters.deadline} onChange={(event) => setDraftFilters((current) => ({ ...current, deadline: event.target.value }))}>
              <option value="semua">Semua Deadline</option>
              <option value="today">Hari Ini</option>
              <option value="week">7 Hari Ke Depan</option>
              <option value="overdue">Lewat Deadline</option>
            </select>
          </label>
          <label className="assignment-filter-search">
            <span>Pencarian</span>
            <input
              value={draftFilters.search}
              onChange={(event) => setDraftFilters((current) => ({ ...current, search: event.target.value }))}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  handleApplyFilters();
                }
              }}
              placeholder="Cari judul penugasan..."
            />
          </label>
        </div>
        <div className="assignment-filter-actions">
          <button type="button" className="assignment-btn soft" onClick={handleResetFilters}>↺ Reset</button>
          <button type="button" className="assignment-btn primary" onClick={handleApplyFilters}>⌁ Terapkan Filter</button>
        </div>
      </section>

      {errorMessage ? (
        <div className="assignment-alert error">
          <strong>Data penugasan gagal dimuat.</strong>
          <span>{errorMessage}</span>
        </div>
      ) : null}

      <section className={`assignment-workspace ${selectedAssignment ? "with-detail" : ""}`}>
        <div className="assignment-main-card">
          <div className="assignment-table-toolbar">
            <div className="assignment-tabs" role="tablist" aria-label="Tampilan penugasan">
              <button type="button" className={activeView === "table" ? "active" : ""} onClick={() => setActiveView("table")}>Tabel</button>
              <button type="button" className={activeView === "card" ? "active" : ""} onClick={() => setActiveView("card")}>Kartu</button>
            </div>
            <label className="assignment-sorter">
              <span>Urutkan:</span>
              <select value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
                <option value="deadline">Deadline Terdekat</option>
                <option value="progress">Progres Tertinggi</option>
                <option value="status">Status</option>
              </select>
            </label>
          </div>

          {isLoading ? (
            <div className="assignment-skeleton-list" aria-label="Memuat data penugasan">
              {Array.from({ length: 5 }).map((_, index) => <span key={index} />)}
            </div>
          ) : activeView === "table" ? (
            <div className="assignment-table-scroll">
              <table className="assignment-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Penugasan</th>
                    <th>Pegawai / Tim</th>
                    <th>Deadline</th>
                    <th>Target</th>
                    <th>Realisasi</th>
                    <th>Progres</th>
                    <th>Status</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedRecords.length ? paginatedRecords.map((item, index) => {
                    const deadline = getWorkspaceDeadlineMeta(item);
                    return (
                      <tr key={item.id} onClick={() => openDetail(item)}>
                        <td><span className="assignment-row-number">{(currentPage - 1) * assignmentPageSize + index + 1}</span></td>
                        <td>
                          <strong>{item.title}</strong>
                          <div className="assignment-title-meta">
                            {renderEmptyActivityBadge(item)}
                            {getAssignmentSourceText(item) ? <span className="assignment-muted">{getAssignmentSourceText(item)}</span> : null}
                          </div>
                          <div className="assignment-muted">{item.note || getAssignmentActivityText(item) || "Tanpa catatan"}</div>
                        </td>
                        <td>{item.employeeName || "-"}<div className="assignment-muted">{item.teamName || "Tanpa tim"}</div></td>
                        <td>{formatDateLabel(item.endDate)}<div className={`assignment-deadline-note ${deadline.tone}`}>{deadline.label}</div></td>
                        <td>{getTargetLabel(item)}<div className="assignment-muted">{item.workRegion || "Wilayah belum diisi"}</div></td>
                        <td>{getRealizationLabel(item)}</td>
                        <td>{renderProgress(item)}</td>
                        <td>{renderStatusBadge(item)}</td>
                        <td onClick={(event) => event.stopPropagation()}>
                          <div className="assignment-row-actions">
                            <button type="button" title="Lihat detail" onClick={() => openDetail(item)}>👁</button>
                            <button type="button" title="Mulai kerja" onClick={() => void handleStartWork(item)} disabled={isStartingWork || getAssignmentDisplayStatus(item) === "Selesai"}>▶</button>
                            {!isPegawaiRole ? <button type="button" title="Edit" onClick={() => openEditModal(item)}>✎</button> : null}
                            {!isPegawaiRole ? <button type="button" title="Hapus" onClick={() => setDeleteTarget(item)}>⋮</button> : null}
                          </div>
                        </td>
                      </tr>
                    );
                  }) : (
                    <tr>
                      <td colSpan={9}>
                        <div className="assignment-empty-state">
                          <span>▢</span>
                          <strong>Belum ada penugasan</strong>
                          <p>Silakan tambah penugasan baru untuk mulai memantau progres kerja.</p>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="assignment-card-grid">
              {paginatedRecords.length ? paginatedRecords.map((item) => {
                const deadline = getWorkspaceDeadlineMeta(item);
                return (
                  <article key={item.id} className="assignment-task-card" onClick={() => openDetail(item)}>
                    <div className="assignment-task-card-head">
                      <div className="assignment-task-badges">
                        {renderStatusBadge(item)}
                        {renderEmptyActivityBadge(item)}
                      </div>
                      <span className={`assignment-deadline-note ${deadline.tone}`}>{deadline.label}</span>
                    </div>
                    <h3>{item.title}</h3>
                    <p>{item.note || getAssignmentActivityText(item) || "Tanpa catatan"}</p>
                    <div className="assignment-task-meta">
                      <span>{item.employeeName || "-"}</span>
                      <span>{formatDateLabel(item.endDate)}</span>
                    </div>
                    {renderProgress(item)}
                  </article>
                );
              }) : (
                <div className="assignment-empty-state">
                  <span>▢</span>
                  <strong>Belum ada penugasan</strong>
                  <p>Silakan tambah penugasan baru untuk mulai memantau progres kerja.</p>
                </div>
              )}
            </div>
          )}

          <div className="assignment-pagination">
            <span>Menampilkan {sortedRecords.length ? (currentPage - 1) * assignmentPageSize + 1 : 0} - {Math.min(currentPage * assignmentPageSize, sortedRecords.length)} dari {sortedRecords.length} data</span>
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

        {selectedAssignment ? (
          <aside className="assignment-detail-panel" aria-label="Detail penugasan">
            <div className="assignment-detail-head">
              <h2>Detail Penugasan</h2>
              <button type="button" onClick={() => setIsDetailOpen(false)} aria-label="Tutup detail">×</button>
            </div>
            <div className="assignment-detail-badges">
              {renderStatusBadge(selectedAssignment)}
              {renderEmptyActivityBadge(selectedAssignment)}
            </div>
            <h3>{selectedAssignment.title}</h3>
            <p>{selectedAssignment.note || getAssignmentActivityText(selectedAssignment) || "Belum ada deskripsi singkat."}</p>

            <div className="assignment-detail-list">
              <span><strong>Pegawai / Tim</strong>{selectedAssignment.employeeName || "-"}<small>{selectedAssignment.teamName || "Tanpa tim"}</small></span>
              <span><strong>Jenis Aktivitas</strong>{getAssignmentActivityText(selectedAssignment)}{getAssignmentSourceText(selectedAssignment) ? <small>{getAssignmentSourceText(selectedAssignment)}</small> : null}</span>
              <span><strong>Tanggal Mulai</strong>{formatDateLabel(selectedAssignment.startDate)}</span>
              <span><strong>Deadline</strong>{formatDateLabel(selectedAssignment.endDate)}<small className={selectedDeadlineMeta?.tone}>{selectedDeadlineMeta?.label}</small></span>
              <span><strong>Selesai Penugasan</strong>{getAssignmentFinishedLabel(selectedAssignment)}<small>Dari tanggal selesai aktivitas</small></span>
              <span><strong>Target</strong>{getTargetLabel(selectedAssignment)}</span>
              <span><strong>Realisasi</strong>{getRealizationLabel(selectedAssignment)}</span>
            </div>

            <div className="assignment-detail-progress">
              {renderProgress(selectedAssignment)}
            </div>

            <div className="assignment-detail-section">
              <strong>Deskripsi</strong>
              <p>{selectedAssignment.note || "Melakukan aktivitas sesuai target dan periode penugasan."}</p>
            </div>
            <div className="assignment-detail-links">
              <button type="button" onClick={() => toast.info("Bukti dukung", "Buka menu Bukti Dukung untuk melihat dokumen penugasan ini.")}>⌘ Lihat Bukti</button>
              <button type="button" onClick={() => toast.info("Logbook aktivitas", "Buka menu Logbook Aktivitas untuk melihat catatan kerja penugasan ini.")}>▣ Lihat Logbook</button>
              <button type="button" onClick={() => toast.info("Riwayat aktivitas", "Riwayat aktivitas mengikuti pembaruan status dan logbook penugasan.")}>◷ Lihat Riwayat</button>
            </div>
            <div className="assignment-detail-section compact">
              <strong>Catatan Terakhir</strong>
              <p>{selectedAssignment.updatedAt ? `Diperbarui ${formatDateLabel(selectedAssignment.updatedAt)}` : "Belum ada pembaruan terakhir."}</p>
            </div>

            <div className="assignment-detail-actions">
              <button type="button" className="assignment-btn primary" onClick={() => void handleStartWork(selectedAssignment)} disabled={isStartingWork || getAssignmentDisplayStatus(selectedAssignment) === "Selesai"}>▶ Mulai Kerja</button>
              {!isPegawaiRole ? <button type="button" className="assignment-btn purple" onClick={() => openEditModal(selectedAssignment)}>✎ Edit</button> : null}
              {!isPegawaiRole ? <button type="button" className="assignment-btn success" onClick={() => void handleMarkComplete(selectedAssignment)} disabled={isSaving}>✓ Selesai</button> : null}
              {!isPegawaiRole ? <button type="button" className="assignment-btn danger" onClick={() => setDeleteTarget(selectedAssignment)}>🗑 Hapus</button> : null}
            </div>
          </aside>
        ) : null}
      </section>

      <FormModal
        open={isModalOpen}
        title={editingItem ? "Ubah Penugasan" : "Tambah Penugasan"}
        description="Pilih kegiatan, lalu pilih satu atau beberapa pegawai untuk kegiatan yang sama. Tim kerja, jenis penugasan, dan indikator kinerja mengikuti data kegiatan."
        onClose={closeModal}
        isBlocking={isSaving}
        size="xl"
      >
        <form className="form-grid" onSubmit={(event) => void handleSubmit(event)}>
          <label>
            <span>Periode Kinerja</span>
            <select value={form.periodeId ?? ""} onChange={(event) => setForm((current) => ({ ...current, periodeId: event.target.value ? Number(event.target.value) : null }))}>
              <option value="">Pilih periode</option>
              {periods.map((item) => <option key={item.id} value={item.id}>{item.namaPeriode}</option>)}
            </select>
          </label>
          <label>
            <span>Kegiatan</span>
            <select value={form.activityId ?? ""} onChange={(event) => applyActivitySelection(event.target.value ? Number(event.target.value) : null)} required>
              <option value="">Pilih kegiatan</option>
              {activities.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          {selectedActivity ? (
            <div className="field-full kinerja-assignment-context">
              <strong>Data kegiatan terpilih</strong>
              <span>Tim kerja: {selectedActivity.teamName || "-"}</span>
              <span>Indikator: {selectedActivity.indicatorName || "-"}</span>
              <span>Target kegiatan: {selectedActivity.target || "-"}</span>
            </div>
          ) : null}
          <div className="field-full">
            <div className="kinerja-assignment-employee-head">
              <span className="field-label">Pegawai dan Target</span>
              <strong>Total target: {formatTargetValue(totalEmployeeTarget)}</strong>
            </div>
            {editingItem ? (
              <div className="kinerja-assignment-single-target">
                <select value={form.employeeId} onChange={(event) => {
                  const nextEmployeeId = Number(event.target.value);
                  setSelectedEmployeeIds(nextEmployeeId ? [nextEmployeeId] : []);
                  setEmployeeTargets((current) => ({ [nextEmployeeId]: current[nextEmployeeId] ?? form.outputTarget ?? "" }));
                  setForm((current) => ({ ...current, employeeId: nextEmployeeId }));
                }} required>
                  <option value={0}>Pilih pegawai</option>
                  {lookups.employees.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={employeeTargets[form.employeeId] ?? ""}
                  onChange={(event) => updateEmployeeTarget(form.employeeId, event.target.value)}
                  placeholder="Target pegawai"
                  required
                />
              </div>
            ) : (
              <div className="kinerja-assignment-employee-list simple">
                {lookups.employees.map((item) => {
                  const checked = selectedEmployeeIds.includes(item.id);
                  return (
                    <div key={item.id} className={`kinerja-assignment-employee-row ${checked ? "selected" : ""}`}>
                      <label className="kinerja-assignment-employee-check">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(event) => toggleSelectedEmployee(item.id, event.target.checked)}
                        />
                        <span>{item.name}</span>
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={employeeTargets[item.id] ?? ""}
                        onChange={(event) => updateEmployeeTarget(item.id, event.target.value)}
                        placeholder="Target"
                        disabled={!checked}
                        required={checked}
                      />
                    </div>
                  );
                })}
              </div>
            )}
            <small>{editingItem ? "Target ini disimpan untuk pegawai pada penugasan yang sedang diubah." : `${selectedEmployeeIds.length} pegawai dipilih untuk kegiatan yang sama.`}</small>
          </div>
          <label className="field-full">
            <span>Penugasan</span>
            <input
              type="text"
              value={form.title}
              onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
              placeholder="Contoh: Penugasan Tambahan / Entri data kegiatan"
              required
            />
          </label>
          <label>
            <span>Tanggal Mulai</span>
            <input type="date" value={form.startDate} onChange={(event) => setForm((current) => ({ ...current, startDate: event.target.value }))} required />
          </label>
          <label>
            <span>Tanggal Selesai</span>
            <input type="date" value={form.endDate} onChange={(event) => setForm((current) => ({ ...current, endDate: event.target.value }))} required />
          </label>
          <label>
            <span>Prioritas</span>
            <select value={form.priority} onChange={(event) => setForm((current) => ({ ...current, priority: event.target.value as KinerjaAssignmentPayload["priority"] }))}>
              <option value="rendah">Rendah</option>
              <option value="sedang">Sedang</option>
              <option value="tinggi">Tinggi</option>
            </select>
          </label>
          <div className="kinerja-assignment-status-preview">
            <span>Status otomatis</span>
            <strong>{getAutomaticAssignmentStatusLabel(form.startDate, form.endDate)}</strong>
            <small>Dihitung dari tanggal mulai dan tanggal selesai.</small>
          </div>
          <label>
            <span>Progres</span>
            <input type="number" min={0} max={100} value={form.progress} onChange={(event) => setForm((current) => ({ ...current, progress: Number(event.target.value) || 0 }))} />
          </label>
          <div className="kinerja-assignment-target-total">
            <span>Output Target</span>
            <strong>{formatTargetValue(totalEmployeeTarget)}</strong>
            <small>Jumlah otomatis dari seluruh target pegawai yang dipilih.</small>
          </div>
          <label>
            <span>Wilayah Kerja</span>
            <input type="text" value={form.workRegion} onChange={(event) => setForm((current) => ({ ...current, workRegion: event.target.value }))} placeholder="Contoh: Belopa Utara / Kecamatan Bua" />
          </label>
          <label className="field-full">
            <span>Catatan</span>
            <textarea rows={3} value={form.note} onChange={(event) => setForm((current) => ({ ...current, note: event.target.value }))} />
          </label>
          <div className="modal-actions field-full kinerja-lux-actions kinerja-lux-modal-actions">
            <button type="button" className="button-secondary kinerja-lux-button kinerja-lux-button-muted" onClick={closeModal} disabled={isSaving}>
              <span className="kinerja-lux-button-icon" aria-hidden="true">×</span>
              <span>Batal</span>
            </button>
            <button type="submit" className="button-primary kinerja-lux-button kinerja-lux-button-primary" disabled={isSaving}>
              <span className="kinerja-lux-button-icon" aria-hidden="true">✓</span>
              <span>{isSaving ? "Menyimpan..." : editingItem ? "Simpan Perubahan" : "Simpan Penugasan"}</span>
            </button>
          </div>
        </form>
      </FormModal>

      <ConfirmationDialog
        open={!!deleteTarget}
        title="Hapus Penugasan"
        description={deleteTarget ? `Penugasan ${deleteTarget.title} akan dihapus dari daftar.` : ""}
        confirmLabel="Hapus"
        tone="danger"
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
};
