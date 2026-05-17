import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useAuth } from "@/features/auth/context/AuthContext";
import {
  fetchKinerjaEvidences,
  fetchKinerjaLogbooks,
  fetchKinerjaLookups,
  updateKinerjaEvidence,
  verifyKinerjaEvidence,
} from "@/features/kinerja/api/kinerjaApi";
import { MonitoringEmptyState, MonitoringIconButton, MonitoringKpiCard, MonitoringStatusBadge } from "@/features/kinerja/components/monitoring/MonitoringShared";
import { FormModal } from "@/shared/components/FormModal";
import { canValidateMonitoringEvidence, isMonitoringEmployeeRole } from "@/features/kinerja/utils/monitoringAccess";
import {
  getMonthDateRange,
  getMonitoringPeriodRange,
  isDateInMonitoringRange,
  type MonitoringIntegratedPeriodProps
} from "@/features/kinerja/utils/monitoringPeriod";
import { PageState } from "@/shared/components/PageState";
import { useToast } from "@/shared/components/ToastProvider";
import type {
  KinerjaEvidencePayload,
  KinerjaEvidenceRecord,
  KinerjaEvidenceType,
  KinerjaEvidenceVerificationStatus,
  KinerjaLogbookRecord,
  KinerjaLookups,
} from "@/shared/types";
import "@/features/kinerja/styles/kinerja.css";

const openNativeDateInputPicker = (event: { currentTarget: HTMLInputElement & { showPicker?: () => void } }) => {
  const input = event.currentTarget;

  if (typeof input.showPicker !== "function") return;

  try {
    input.showPicker();
  } catch {
    // Browser can ignore this when the picker is already open.
  }
};

type EvidenceMonitoringStatus = "all" | "verified" | "waiting" | "revision" | "rejected";
type EvidenceMonitoringTone = "green" | "orange" | "pink" | "red" | "slate";
type OwnerFilterValue = "all" | `employee:${number}` | `team:${number}`;

type EvidenceMonitoringFilters = {
  period: string;
  status: EvidenceMonitoringStatus;
  documentType: "all" | KinerjaEvidenceType | string;
  owner: OwnerFilterValue;
  keyword: string;
};

type EvidenceStatusView = {
  key: Exclude<EvidenceMonitoringStatus, "all">;
  label: string;
  tone: EvidenceMonitoringTone;
};

type EvidenceMonitoringRow = {
  record: KinerjaEvidenceRecord;
  activity: KinerjaLogbookRecord | null;
  statusView: EvidenceStatusView;
  assignmentTitle: string;
  ownerName: string;
  uploadDate: string | null;
  documentLabel: string;
};

type EvidenceRecapStatus = "terverifikasi" | "menunggu" | "perlu_revisi" | "ditolak";

type EvidenceDashboardRow = {
  ownerKey: string;
  employeeName: string;
  teamName: string;
  totalDocuments: number;
  verifiedCount: number;
  waitingCount: number;
  revisionCount: number;
  rejectedCount: number;
  verificationPercentage: number;
  status: EvidenceRecapStatus;
  records: EvidenceMonitoringRow[];
  latestRecord: EvidenceMonitoringRow | null;
};

const pageSize = 8;

const defaultLookups: KinerjaLookups = {
  employees: [],
  workUnits: [],
  teams: [],
  teamStatuses: ["aktif", "arsip"],
  assignmentStatuses: ["draft", "berjalan", "selesai", "tertunda"],
  logbookStatuses: ["draft", "dikirim", "disetujui", "revisi"],
  recommendationStatuses: [
    "draf",
    "ditinjau",
    "direkomendasikan",
    "ditindaklanjuti",
    "ditolak",
  ],
  years: [],
  months: [],
};

const evidenceTypeOptions: Array<{ value: KinerjaEvidenceType; label: string }> = [
  { value: "foto", label: "Foto" },
  { value: "pdf", label: "PDF" },
  { value: "xlsx", label: "Spreadsheet" },
  { value: "link", label: "Link" },
  { value: "surat_tugas", label: "Surat Tugas" },
  { value: "draft_publikasi", label: "Draft Publikasi" },
  { value: "lainnya", label: "Lainnya" },
];

const padDatePart = (value: number) => String(value).padStart(2, "0");

const getCurrentMonthValue = () => {
  const now = new Date();
  return `${now.getFullYear()}-${padDatePart(now.getMonth() + 1)}`;
};

const defaultFilters = (): EvidenceMonitoringFilters => ({
  period: getCurrentMonthValue(),
  status: "all",
  documentType: "all",
  owner: "all",
  keyword: "",
});

const normalizeText = (value: string | null | undefined) =>
  String(value || "")
    .trim()
    .toLowerCase();

const getMonthValueFromDate = (value: string | null | undefined) => {
  if (!value) return "";

  const date = new Date(value.includes("T") ? value : `${value}T00:00:00`);
  const timestamp = date.getTime();

  if (!Number.isFinite(timestamp)) return "";

  return `${date.getFullYear()}-${padDatePart(date.getMonth() + 1)}`;
};

const formatDisplayDate = (value: string | null | undefined) => {
  if (!value) return "-";

  const date = new Date(value.includes("T") ? value : `${value}T00:00:00`);
  const timestamp = date.getTime();

  if (!Number.isFinite(timestamp)) return "-";

  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
};

const formatDocumentType = (value: string | null | undefined) => {
  const option = evidenceTypeOptions.find((item) => item.value === value);
  if (option) return option.label;

  return String(value || "Dokumen")
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
};

const getDocumentLabel = (item: KinerjaEvidenceRecord) =>
  item.fileName || item.originalFileName || item.evidenceUrl || "Dokumen tanpa nama";

const getEvidenceStatusView = (item: KinerjaEvidenceRecord): EvidenceStatusView => {
  const status = normalizeText(item.verificationStatus);
  const note = normalizeText(item.note);

  if (status === "verified" || status === "terverifikasi" || status === "approved" || status === "disetujui") {
    return { key: "verified", label: "Terverifikasi", tone: "green" };
  }

  if (
    status.includes("revisi") ||
    status.includes("revision") ||
    note.includes("[perlu revisi]") ||
    note.includes("perlu revisi") ||
    note.includes("revision")
  ) {
    return { key: "revision", label: "Perlu Revisi", tone: "pink" };
  }

  if (
    status === "invalid" ||
    status.includes("ditolak") ||
    status.includes("rejected") ||
    note.includes("[ditolak]") ||
    note.includes("ditolak") ||
    note.includes("rejected")
  ) {
    return { key: "rejected", label: "Ditolak", tone: "red" };
  }

  return { key: "waiting", label: "Menunggu Verifikasi", tone: "orange" };
};

const getAssignmentTitle = (record: KinerjaEvidenceRecord, activity: KinerjaLogbookRecord | null) =>
  activity?.assignmentTitle || record.activityName || "Penugasan belum tersedia";

const getOwnerName = (record: KinerjaEvidenceRecord, activity: KinerjaLogbookRecord | null) => {
  const employeeName = activity?.employeeName || record.employeeName || "Pegawai belum tersedia";
  const teamName = activity?.teamName || "";

  if (teamName) return `${employeeName} / ${teamName}`;
  return employeeName;
};

const getUploadDate = (record: KinerjaEvidenceRecord, activity: KinerjaLogbookRecord | null) =>
  record.createdAt || record.updatedAt || record.activityDate || activity?.activityDate || null;

const removeValidationPrefix = (value: string | null | undefined) =>
  String(value || "")
    .replace(/^\[PERLU REVISI\]\s*/i, "")
    .replace(/^\[DITOLAK\]\s*/i, "")
    .trim();

const buildEvidencePayload = (
  item: KinerjaEvidenceRecord,
  verificationStatus: KinerjaEvidenceVerificationStatus,
  notePrefix?: "PERLU REVISI" | "DITOLAK",
): KinerjaEvidencePayload => {
  const baseNote = removeValidationPrefix(item.note);
  const nextNote = notePrefix ? `[${notePrefix}]${baseNote ? ` ${baseNote}` : ""}` : baseNote;

  return {
    activityId: item.activityId,
    evidenceType: (item.evidenceType || "link") as KinerjaEvidenceType,
    fileName: getDocumentLabel(item),
    evidenceUrl: item.evidenceUrl || "",
    note: nextNote,
    verificationStatus,
  };
};

const getOwnerFilterMeta = (value: OwnerFilterValue) => {
  if (value.startsWith("employee:")) return { type: "employee", id: Number(value.replace("employee:", "")) || 0 };
  if (value.startsWith("team:")) return { type: "team", id: Number(value.replace("team:", "")) || 0 };
  return { type: "all", id: 0 };
};

const buildEvidenceRows = (
  records: KinerjaEvidenceRecord[],
  activities: KinerjaLogbookRecord[],
): EvidenceMonitoringRow[] => {
  const activityMap = new Map(activities.map((item) => [item.id, item]));

  return records.map((record) => {
    const activity = activityMap.get(record.activityId) || null;

    return {
      record,
      activity,
      statusView: getEvidenceStatusView(record),
      assignmentTitle: getAssignmentTitle(record, activity),
      ownerName: getOwnerName(record, activity),
      uploadDate: getUploadDate(record, activity),
      documentLabel: getDocumentLabel(record),
    };
  });
};

const getEvidenceOwnerKey = (item: EvidenceMonitoringRow) => {
  const employeeId = Number(item.activity?.employeeId || 0);
  if (employeeId) return `employee:${employeeId}`;

  return `name:${normalizeText(item.ownerName) || normalizeText(item.record.employeeName) || item.record.id}`;
};

const getEvidenceRecapStatusMeta = (status: EvidenceRecapStatus): { label: string; tone: EvidenceMonitoringTone } => {
  if (status === "ditolak") return { label: "Ditolak", tone: "red" };
  if (status === "perlu_revisi") return { label: "Perlu Revisi", tone: "pink" };
  if (status === "menunggu") return { label: "Menunggu", tone: "orange" };
  return { label: "Terverifikasi", tone: "green" };
};

const formatPercent = (value: number) => `${Math.round(Math.min(100, Math.max(0, value)))}%`;

const sanitizeFileName = (value: string) =>
  normalizeText(value)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "bukti-dukung";

const escapeCsvValue = (value: unknown) => {
  const text = String(value ?? "").replace(/"/g, '""');
  return `"${text}"`;
};

export const KinerjaMonitoringEvidencePage = ({
  externalPeriodType,
  externalPeriodFilters,
  hidePeriodControls = false,
}: MonitoringIntegratedPeriodProps = {}) => {
  const toast = useToast();
  const { user } = useAuth();
  const isEmployeeRole = isMonitoringEmployeeRole(user?.role);
  const currentEmployeeId = Number(user?.employeeId || 0);
  const canValidateEvidence = canValidateMonitoringEvidence(user?.role);
  const [lookups, setLookups] = useState<KinerjaLookups>(defaultLookups);
  const [activities, setActivities] = useState<KinerjaLogbookRecord[]>([]);
  const [records, setRecords] = useState<KinerjaEvidenceRecord[]>([]);
  const [draftFilters, setDraftFilters] = useState<EvidenceMonitoringFilters>(() => defaultFilters());
  const [appliedFilters, setAppliedFilters] = useState<EvidenceMonitoringFilters>(() => defaultFilters());
  const [isLoading, setIsLoading] = useState(true);
  const [isMutating, setIsMutating] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedEvidenceRow, setSelectedEvidenceRow] = useState<EvidenceDashboardRow | null>(null);

  const effectivePeriodRange = useMemo(
    () => externalPeriodType && externalPeriodFilters
      ? getMonitoringPeriodRange(externalPeriodType, externalPeriodFilters)
      : getMonthDateRange(appliedFilters.period),
    [appliedFilters.period, externalPeriodFilters, externalPeriodType]
  );

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");

    try {
      const [evidenceData, activityData, lookupData] = await Promise.all([
        fetchKinerjaEvidences({}),
        fetchKinerjaLogbooks({}),
        fetchKinerjaLookups(),
      ]);

      setRecords(evidenceData);
      setActivities(activityData);
      setLookups(lookupData);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || error?.message || "Data bukti dukung belum dapat dimuat.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    setAppliedFilters({
      ...draftFilters,
      owner: isEmployeeRole ? "all" : draftFilters.owner,
      keyword: draftFilters.keyword.trim(),
    });
    setCurrentPage(1);
  }, [draftFilters, isEmployeeRole]);

  const rows = useMemo(() => buildEvidenceRows(records, activities), [records, activities]);

  const filteredRows = useMemo(() => {
    const keyword = normalizeText(appliedFilters.keyword);
    const ownerMeta = getOwnerFilterMeta(appliedFilters.owner);

    return rows.filter((item) => {
      const activity = item.activity;
      const record = item.record;
      const recordDate = item.uploadDate || record.activityDate || activity?.activityDate || null;
      const recordMonth = getMonthValueFromDate(recordDate);
      const employeeId = activity?.employeeId || 0;
      const teamId = activity?.teamId || 0;

      if (isEmployeeRole && currentEmployeeId && employeeId && employeeId !== currentEmployeeId) return false;
      if (effectivePeriodRange && recordDate && !isDateInMonitoringRange(recordDate, effectivePeriodRange)) return false;
      if (!effectivePeriodRange && appliedFilters.period && recordMonth && recordMonth !== appliedFilters.period) return false;
      if (appliedFilters.status !== "all" && item.statusView.key !== appliedFilters.status) return false;
      if (appliedFilters.documentType !== "all" && record.evidenceType !== appliedFilters.documentType) return false;
      if (!isEmployeeRole && ownerMeta.type === "employee" && employeeId !== ownerMeta.id) return false;
      if (!isEmployeeRole && ownerMeta.type === "team" && teamId !== ownerMeta.id) return false;

      if (!keyword) return true;

      return `${item.documentLabel} ${record.originalFileName || ""} ${item.assignmentTitle} ${item.ownerName} ${record.note || ""} ${record.evidenceType || ""}`
        .toLowerCase()
        .includes(keyword);
    });
  }, [appliedFilters, currentEmployeeId, effectivePeriodRange, isEmployeeRole, rows]);

  useEffect(() => {
    setCurrentPage(1);
  }, [appliedFilters]);

  const summary = useMemo(() => {
    const verified = filteredRows.filter((item) => item.statusView.key === "verified").length;
    const waiting = filteredRows.filter((item) => item.statusView.key === "waiting").length;
    const revision = filteredRows.filter((item) => item.statusView.key === "revision").length;
    const rejected = filteredRows.filter((item) => item.statusView.key === "rejected").length;

    return {
      total: filteredRows.length,
      verified,
      waiting,
      revision,
      rejected,
    };
  }, [filteredRows]);

  const dashboardRows = useMemo<EvidenceDashboardRow[]>(() => {
    const grouped = new Map<string, EvidenceMonitoringRow[]>();

    filteredRows.forEach((item) => {
      const ownerKey = getEvidenceOwnerKey(item);
      const records = grouped.get(ownerKey) || [];
      records.push(item);
      grouped.set(ownerKey, records);
    });

    return Array.from(grouped.entries())
      .map(([ownerKey, records]) => {
        const sortedRecords = [...records].sort((a, b) => {
          const aTime = new Date(a.uploadDate || a.record.updatedAt || a.record.createdAt || 0).getTime() || 0;
          const bTime = new Date(b.uploadDate || b.record.updatedAt || b.record.createdAt || 0).getTime() || 0;
          return bTime - aTime;
        });
        const verifiedCount = sortedRecords.filter((item) => item.statusView.key === "verified").length;
        const waitingCount = sortedRecords.filter((item) => item.statusView.key === "waiting").length;
        const revisionCount = sortedRecords.filter((item) => item.statusView.key === "revision").length;
        const rejectedCount = sortedRecords.filter((item) => item.statusView.key === "rejected").length;
        const teamNames = Array.from(new Set(sortedRecords.map((item) => item.activity?.teamName).filter(Boolean)));
        const status: EvidenceRecapStatus = rejectedCount > 0
          ? "ditolak"
          : revisionCount > 0
            ? "perlu_revisi"
            : waitingCount > 0
              ? "menunggu"
              : "terverifikasi";

        return {
          ownerKey,
          employeeName: sortedRecords[0]?.activity?.employeeName || sortedRecords[0]?.record.employeeName || sortedRecords[0]?.ownerName || "Pegawai belum tersedia",
          teamName: teamNames.length ? teamNames.slice(0, 2).join(", ") : "Tim belum tersedia",
          totalDocuments: sortedRecords.length,
          verifiedCount,
          waitingCount,
          revisionCount,
          rejectedCount,
          verificationPercentage: sortedRecords.length ? Math.round((verifiedCount / sortedRecords.length) * 100) : 0,
          status,
          records: sortedRecords,
          latestRecord: sortedRecords[0] || null,
        } satisfies EvidenceDashboardRow;
      })
      .sort((a, b) => {
        if (a.status !== b.status) {
          const order: Record<EvidenceRecapStatus, number> = { ditolak: 1, perlu_revisi: 2, menunggu: 3, terverifikasi: 4 };
          return order[a.status] - order[b.status];
        }
        return a.employeeName.localeCompare(b.employeeName, "id-ID");
      });
  }, [filteredRows]);

  const pageCount = Math.max(1, Math.ceil(dashboardRows.length / pageSize));
  const safePage = Math.min(currentPage, pageCount);
  const paginatedRows = dashboardRows.slice((safePage - 1) * pageSize, safePage * pageSize);


  const handleResetFilters = () => {
    const resetFilters = defaultFilters();

    setDraftFilters(resetFilters);
    setAppliedFilters({
      ...resetFilters,
      owner: isEmployeeRole ? "all" : resetFilters.owner,
    });
    setSelectedEvidenceRow(null);
    setCurrentPage(1);
  };

  const handleOpenDocument = (item: KinerjaEvidenceRecord) => {
    const documentUrl = item.fileUrl || item.evidenceUrl;

    if (!documentUrl) {
      toast.warning("Dokumen tidak tersedia", "Bukti dukung ini belum memiliki file atau tautan yang dapat dibuka.");
      return;
    }

    window.open(documentUrl, "_blank", "noopener,noreferrer");
  };

  const handleVerify = async (item: KinerjaEvidenceRecord) => {
    if (!canValidateEvidence || isMutating) return;

    setIsMutating(true);
    try {
      await verifyKinerjaEvidence(item.id, "verified");
      toast.success("Dokumen terverifikasi", `${getDocumentLabel(item)} berhasil ditandai terverifikasi.`);
      await loadData();
    } catch (error: any) {
      toast.error("Gagal verifikasi dokumen", error?.response?.data?.message || error?.message || "Status dokumen belum dapat diperbarui.");
    } finally {
      setIsMutating(false);
    }
  };

  const handleRequestRevision = async (item: KinerjaEvidenceRecord) => {
    if (!canValidateEvidence || isMutating) return;

    setIsMutating(true);
    try {
      await updateKinerjaEvidence(item.id, buildEvidencePayload(item, "invalid", "PERLU REVISI"));
      toast.success("Revisi diminta", `${getDocumentLabel(item)} ditandai perlu revisi.`);
      await loadData();
    } catch (error: any) {
      toast.error("Gagal meminta revisi", error?.response?.data?.message || error?.message || "Status dokumen belum dapat diperbarui.");
    } finally {
      setIsMutating(false);
    }
  };

  const handleReject = async (item: KinerjaEvidenceRecord) => {
    if (!canValidateEvidence || isMutating) return;

    setIsMutating(true);
    try {
      await updateKinerjaEvidence(item.id, buildEvidencePayload(item, "invalid", "DITOLAK"));
      toast.success("Dokumen ditolak", `${getDocumentLabel(item)} berhasil ditandai ditolak.`);
      await loadData();
    } catch (error: any) {
      toast.error("Gagal menolak dokumen", error?.response?.data?.message || error?.message || "Status dokumen belum dapat diperbarui.");
    } finally {
      setIsMutating(false);
    }
  };

  const handleExportEvidenceRecap = (row: EvidenceDashboardRow) => {
    if (!row.records.length) return;

    const header = ["Pegawai", "Tim", "Dokumen", "Penugasan", "Tanggal Upload", "Jenis", "Status", "Catatan"];
    const body = row.records.map((item) => [
      row.employeeName,
      item.activity?.teamName || row.teamName,
      item.documentLabel,
      item.assignmentTitle,
      item.uploadDate || "",
      formatDocumentType(item.record.evidenceType),
      item.statusView.label,
      item.record.note || "",
    ]);
    const csv = [header, ...body].map((line) => line.map(escapeCsvValue).join(",")).join("\n");
    const blob = new Blob([`﻿${csv}`], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `rekap-bukti-dukung-${sanitizeFileName(row.employeeName)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading && !records.length) {
    return <PageState variant="loading" title="Memuat Monitoring Bukti Dukung" description="Sedang menyiapkan data dokumen dan status verifikasi." compact />;
  }

  return (
    <div className="monitoring-evidence-dashboard">
      <header className="monitoring-evidence-hero">
        <div>
          <div className="monitoring-evidence-breadcrumb">
            <span>Monitoring Terpadu</span>
            <strong>Bukti Dukung</strong>
          </div>
          <h3>Monitoring Bukti Dukung</h3>
          <p>Pantau dokumen bukti, status validasi, dan tindak lanjut verifikasi tanpa mengubah alur upload atau download.</p>
        </div>
        <div className="monitoring-evidence-hero-meta">
          <span>Akses validasi</span>
          <strong>{canValidateEvidence ? "Aktif" : "Lihat dokumen"}</strong>
        </div>
      </header>

      <section className="monitoring-evidence-filter-card" aria-label="Filter monitoring bukti dukung">
        <div className="monitoring-evidence-filter-grid">
          {!hidePeriodControls ? (
            <label>
              <span>Periode</span>
              <input
                type="month"
                onClick={openNativeDateInputPicker}
                value={draftFilters.period}
                onChange={(event) => setDraftFilters((current) => ({ ...current, period: event.target.value }))}
              />
            </label>
          ) : null}
          <label>
            <span>Status dokumen</span>
            <select value={draftFilters.status} onChange={(event) => setDraftFilters((current) => ({ ...current, status: event.target.value as EvidenceMonitoringStatus }))}>
              <option value="all">Semua Status</option>
              <option value="verified">Terverifikasi</option>
              <option value="waiting">Menunggu Verifikasi</option>
              <option value="revision">Perlu Revisi</option>
              <option value="rejected">Ditolak</option>
            </select>
          </label>
          <label>
            <span>Jenis dokumen</span>
            <select value={draftFilters.documentType} onChange={(event) => setDraftFilters((current) => ({ ...current, documentType: event.target.value }))}>
              <option value="all">Semua Jenis</option>
              {evidenceTypeOptions.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </label>
          {!isEmployeeRole ? (
            <label>
              <span>Pegawai / Tim</span>
              <select value={draftFilters.owner} onChange={(event) => setDraftFilters((current) => ({ ...current, owner: event.target.value as OwnerFilterValue }))}>
                <option value="all">Semua Pegawai / Tim</option>
                {lookups.employees.length ? <option disabled>──── Pegawai ────</option> : null}
                {lookups.employees.map((item) => <option key={`employee-${item.id}`} value={`employee:${item.id}`}>{item.name}</option>)}
                {lookups.teams.length ? <option disabled>──── Tim ────</option> : null}
                {lookups.teams.map((item) => <option key={`team-${item.id}`} value={`team:${item.id}`}>{item.name}</option>)}
              </select>
            </label>
          ) : (
            <div className="monitoring-evidence-filter-identity">
              <span>Pegawai / Tim</span>
              <strong>{user?.fullName || "Pegawai login"}</strong>
            </div>
          )}
          <label className="monitoring-evidence-search-field">
            <span>Search</span>
            <input
              value={draftFilters.keyword}
              onChange={(event) => setDraftFilters((current) => ({ ...current, keyword: event.target.value }))}
              placeholder="Cari dokumen, penugasan, pegawai, atau tim"
            />
          </label>
        </div>
      </section>

       <section className="monitoring-evidence-kpi-grid" aria-label="Ringkasan bukti dukung">
        {[
          { key: "total", label: "Total Dokumen", value: summary.total, tone: "slate" as const, icon: "□" },
          { key: "verified", label: "Terverifikasi", value: summary.verified, tone: "green" as const, icon: "✓" },
          { key: "waiting", label: "Menunggu Verifikasi", value: summary.waiting, tone: "orange" as const, icon: "◷" },
          { key: "revision", label: "Perlu Revisi", value: summary.revision, tone: "pink" as const, icon: "↺" },
          { key: "rejected", label: "Ditolak", value: summary.rejected, tone: "red" as const, icon: "!" }
        ].map((item) => (
          <MonitoringKpiCard
            key={item.key}
            className="monitoring-evidence-kpi-card"
            tone={item.tone}
            icon={item.icon}
            label={item.label}
            value={item.value}
          />
        ))}
      </section>

      <section className="monitoring-logbook-table-card monitoring-evidence-table-card">
        <div className="monitoring-logbook-table-head monitoring-evidence-table-head">
          <div>
            <h3>Tabel Bukti Dukung</h3>
            <p>Menampilkan rekap bukti dukung per pegawai. Detail dokumen dibuka dari tombol rincian.</p>
          </div>
          <span>{dashboardRows.length} pegawai</span>
        </div>

        {errorMessage ? (
          <div className="monitoring-logbook-alert monitoring-evidence-alert">
            <span>!</span>
            <div>
              <strong>Data belum dapat dimuat</strong>
              <p>{errorMessage}</p>
              <button type="button" className="button-secondary" onClick={() => void loadData()}>Muat ulang</button>
            </div>
          </div>
        ) : null}

        <div className="monitoring-logbook-table-wrap monitoring-evidence-table-wrap">
          <table className="monitoring-logbook-modern-table monitoring-evidence-modern-table">
            <thead>
              <tr>
                <th>Pegawai</th>
                <th>Total Dokumen</th>
                <th>Terverifikasi</th>
                <th>Menunggu</th>
                <th>Perlu Revisi / Ditolak</th>
                <th>Persentase</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {paginatedRows.length ? (
                paginatedRows.map((item) => {
                  const statusMeta = getEvidenceRecapStatusMeta(item.status);
                  return (
                    <tr key={item.ownerKey} className={item.status === "terverifikasi" ? undefined : "is-incomplete"}>
                      <td>
                        <div className="monitoring-logbook-employee-cell">
                          <strong>{item.employeeName}</strong>
                          <span>{item.teamName}</span>
                          <MonitoringStatusBadge className="monitoring-evidence-status-badge" tone={statusMeta.tone}>{statusMeta.label}</MonitoringStatusBadge>
                        </div>
                      </td>
                      <td>{item.totalDocuments}</td>
                      <td>{item.verifiedCount}</td>
                      <td>{item.waitingCount}</td>
                      <td>
                        <span className={item.revisionCount + item.rejectedCount > 0 ? "monitoring-logbook-late-pill" : "monitoring-logbook-muted-pill"}>
                          {item.revisionCount + item.rejectedCount}
                        </span>
                      </td>
                      <td>
                        <div className="monitoring-logbook-progress-cell">
                          <strong>{formatPercent(item.verificationPercentage)}</strong>
                          <div className={`monitoring-logbook-progress-track ${statusMeta.tone === "pink" ? "orange" : statusMeta.tone}`}>
                            <span style={{ width: `${Math.min(100, Math.max(0, item.verificationPercentage))}%` }} />
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="monitoring-logbook-actions" aria-label={`Aksi bukti dukung ${item.employeeName}`}>
                          <MonitoringIconButton icon="⌕" label={`Lihat rincian bukti dukung ${item.employeeName}`} title="Lihat rincian" onClick={() => setSelectedEvidenceRow(item)} />
                          {item.latestRecord ? <MonitoringIconButton icon="□" label={`Buka dokumen terbaru ${item.employeeName}`} title="Buka dokumen terbaru" onClick={() => handleOpenDocument(item.latestRecord!.record)} /> : null}
                          {item.records.length ? <MonitoringIconButton icon="⇩" label={`Export bukti dukung ${item.employeeName}`} title="Export rekap" onClick={() => handleExportEvidenceRecap(item)} /> : null}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7}>
                    <MonitoringEmptyState
                      icon="□"
                      title="Bukti dukung tidak ditemukan"
                      message="Belum ada dokumen bukti dukung sesuai filter aktif."
                    />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="monitoring-logbook-pagination monitoring-evidence-pagination">
          <span>Halaman {safePage} dari {pageCount} · {dashboardRows.length} pegawai</span>
          <div>
            <button type="button" className="button-secondary" disabled={safePage <= 1} onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}>Sebelumnya</button>
            <button type="button" className="button-secondary" disabled={safePage >= pageCount} onClick={() => setCurrentPage((page) => Math.min(pageCount, page + 1))}>Berikutnya</button>
          </div>
        </div>
      </section>

      <FormModal
        open={Boolean(selectedEvidenceRow)}
        title="Rincian Bukti Dukung Pegawai"
        description="Daftar dokumen bukti dukung pegawai pada periode dan filter aktif."
        onClose={() => setSelectedEvidenceRow(null)}
        size="lg"
        actions={<button type="button" className="button-primary" onClick={() => setSelectedEvidenceRow(null)}>Tutup</button>}
      >
        {selectedEvidenceRow ? (
          <div className="monitoring-detail-content">
            <div className="monitoring-logbook-daily-summary">
              <strong>{selectedEvidenceRow.employeeName}</strong>
              <span>{selectedEvidenceRow.totalDocuments} dokumen · {selectedEvidenceRow.verifiedCount} terverifikasi · {selectedEvidenceRow.waitingCount} menunggu verifikasi.</span>
            </div>
            <div className="monitoring-evidence-table-wrap">
              <table className="monitoring-evidence-modern-table">
                <thead>
                  <tr>
                    <th>Dokumen</th>
                    <th>Penugasan</th>
                    <th>Tanggal Upload</th>
                    <th>Status</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedEvidenceRow.records.map((item) => (
                    <tr key={item.record.id}>
                      <td>
                        <div className="monitoring-evidence-document-cell">
                          <strong>{item.documentLabel}</strong>
                          <span>{formatDocumentType(item.record.evidenceType)} · Versi {item.record.currentVersion || 1}</span>
                        </div>
                      </td>
                      <td>
                        <strong>{item.assignmentTitle}</strong>
                        <span className="monitoring-evidence-muted">{item.record.activityName || item.activity?.activity || "Aktivitas belum tersedia"}</span>
                      </td>
                      <td>{formatDisplayDate(item.uploadDate)}</td>
                      <td>
                        <MonitoringStatusBadge className="monitoring-evidence-status-badge" tone={item.statusView.tone}>{item.statusView.label}</MonitoringStatusBadge>
                      </td>
                      <td>
                        <div className="monitoring-evidence-actions" aria-label={`Aksi ${item.documentLabel}`}>
                          <MonitoringIconButton icon="⌕" label={`Lihat dokumen ${item.documentLabel}`} title="Lihat dokumen" onClick={() => handleOpenDocument(item.record)} />
                          {canValidateEvidence ? (
                            <>
                              <MonitoringIconButton icon="✓" label={`Verifikasi ${item.documentLabel}`} title="Verifikasi" disabled={isMutating} onClick={() => void handleVerify(item.record)} />
                              <MonitoringIconButton icon="↺" label={`Minta revisi ${item.documentLabel}`} title="Minta revisi" disabled={isMutating} onClick={() => void handleRequestRevision(item.record)} />
                              <MonitoringIconButton icon="!" label={`Tolak ${item.documentLabel}`} title="Tolak" disabled={isMutating} onClick={() => void handleReject(item.record)} />
                            </>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
      </FormModal>
    </div>
  );
};
