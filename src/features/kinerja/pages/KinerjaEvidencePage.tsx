import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "@/features/auth/context/AuthContext";
import {
  archiveKinerjaEvidence,
  createKinerjaEvidenceVersion,
  deleteKinerjaEvidence,
  fetchKinerjaEvidences,
  fetchKinerjaEvidenceVersions,
  fetchKinerjaLogbooks,
  fetchKinerjaLookups,
  updateKinerjaEvidence,
  uploadKinerjaEvidence,
  verifyKinerjaEvidence
} from "@/features/kinerja/api/kinerjaApi";
import { ConfirmationDialog } from "@/shared/components/ConfirmationDialog";
import { ActionDropdown } from "@/shared/components/ActionDropdown";
import { DataTable } from "@/shared/components/DataTable";
import { FormModal } from "@/shared/components/FormModal";
import { PageState } from "@/shared/components/PageState";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { StatsCard } from "@/shared/components/StatsCard";
import { useToast } from "@/shared/components/ToastProvider";
import {
  KinerjaEvidencePayload,
  KinerjaEvidenceRecord,
  KinerjaEvidenceUploadPayload,
  KinerjaEvidenceVersionRecord,
  KinerjaLogbookRecord,
  KinerjaLookups
} from "@/shared/types";
import { buildYearOptions, getMonthNumberFromDate, getYearNumberFromDate, MONTH_OPTIONS } from "@/features/kinerja/utils/filterUtils";
import "@/features/kinerja/styles/kinerja.css";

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

const initialUploadForm: KinerjaEvidenceUploadPayload = {
  activityId: 0,
  evidenceType: "link",
  fileName: "",
  evidenceUrl: "",
  note: "",
  verificationStatus: "uploaded",
  evidenceFile: null
};

const formatFileSize = (value?: number | null) => {
  if (!value) return "-";
  if (value >= 1024 * 1024) return `${(value / (1024 * 1024)).toFixed(2)} MB`;
  if (value >= 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${value} B`;
};

type EvidenceFilters = {
  year: number;
  month: number;
  teamId: number;
  employeeId: number;
  status: string;
  search: string;
};

const createDefaultEvidenceFilters = (year = new Date().getFullYear()): EvidenceFilters => ({
  year,
  month: 0,
  teamId: 0,
  employeeId: 0,
  status: "semua",
  search: ""
});

export const KinerjaEvidencePage = () => {
  const toast = useToast();
  const { user } = useAuth();
  const isPegawaiRole = user?.role === "pegawai";
  const currentEmployeeId = Number(user?.employeeId || 0);
  const [searchParams, setSearchParams] = useSearchParams();
  const currentYear = new Date().getFullYear();
  const [lookups, setLookups] = useState<KinerjaLookups>(defaultLookups);
  const [activities, setActivities] = useState<KinerjaLogbookRecord[]>([]);
  const [records, setRecords] = useState<KinerjaEvidenceRecord[]>([]);
  const [versions, setVersions] = useState<KinerjaEvidenceVersionRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [draftFilters, setDraftFilters] = useState<EvidenceFilters>(() => createDefaultEvidenceFilters(currentYear));
  const [appliedFilters, setAppliedFilters] = useState<EvidenceFilters>(() => createDefaultEvidenceFilters(currentYear));
  const [errorMessage, setErrorMessage] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"upload" | "edit" | "version">("upload");
  const [editingItem, setEditingItem] = useState<KinerjaEvidenceRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<KinerjaEvidenceRecord | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<KinerjaEvidenceRecord | null>(null);
  const [versionTarget, setVersionTarget] = useState<KinerjaEvidenceRecord | null>(null);
  const [isVersionHistoryOpen, setIsVersionHistoryOpen] = useState(false);
  const [versionLoading, setVersionLoading] = useState(false);
  const [form, setForm] = useState<KinerjaEvidenceUploadPayload>(initialUploadForm);
  const [queryUploadApplied, setQueryUploadApplied] = useState(false);

  const loadData = async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const [evidenceData, activityData, lookupData] = await Promise.all([
        fetchKinerjaEvidences({}),
        fetchKinerjaLogbooks({}),
        fetchKinerjaLookups()
      ]);
      setRecords(evidenceData);
      setActivities(activityData);
      setLookups(lookupData);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || error?.message || "Data bukti dukung belum dapat dimuat");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  useEffect(() => {
    const activityId = Number(searchParams.get("activityId") || 0);
    if (!activityId || queryUploadApplied || isLoading) return;

    const activityExists = activities.some((item) => Number(item.id) === activityId);
    if (!activityExists && activities.length > 0) {
      toast.warning("Aktivitas tidak ditemukan", "Pilih aktivitas/logbook secara manual pada form unggah bukti.");
      setQueryUploadApplied(true);
      setSearchParams({}, { replace: true });
      return;
    }

    if (!activityExists) return;

    setModalMode("upload");
    setEditingItem(null);
    setForm({ ...initialUploadForm, activityId });
    setIsModalOpen(true);
    setQueryUploadApplied(true);
    setSearchParams({}, { replace: true });
  }, [activities, isLoading, queryUploadApplied, searchParams, setSearchParams, toast]);

  const activityMap = useMemo(() => new Map(activities.map((item) => [item.id, item])), [activities]);

  const yearOptions = useMemo(
    () => buildYearOptions([...(lookups.years || []), ...activities.map((item) => getYearNumberFromDate(item.activityDate)), ...records.map((item) => getYearNumberFromDate(item.activityDate))], currentYear),
    [activities, currentYear, lookups.years, records]
  );

  const filteredRecords = useMemo(() => {
    const keyword = appliedFilters.search.trim().toLowerCase();
    return records.filter((item) => {
      const activity = activityMap.get(item.activityId);
      const itemYear = getYearNumberFromDate(item.activityDate) || getYearNumberFromDate(activity?.activityDate) || 0;
      const itemMonth = getMonthNumberFromDate(item.activityDate) || getMonthNumberFromDate(activity?.activityDate) || 0;
      const teamId = activity?.teamId || 0;
      const recordEmployeeId = activity?.employeeId || 0;

      if (isPegawaiRole && currentEmployeeId && recordEmployeeId && recordEmployeeId !== currentEmployeeId) return false;
      if (appliedFilters.year && itemYear && itemYear !== appliedFilters.year) return false;
      if (appliedFilters.month && itemMonth !== appliedFilters.month) return false;
      if (!isPegawaiRole && appliedFilters.teamId && teamId !== appliedFilters.teamId) return false;
      if (!isPegawaiRole && appliedFilters.employeeId && recordEmployeeId !== appliedFilters.employeeId) return false;
      if (appliedFilters.status !== "semua" && item.verificationStatus !== appliedFilters.status) return false;
      if (!keyword) return true;
      return `${item.fileName} ${item.originalFileName || ""} ${item.activityName} ${item.employeeName} ${item.note}`
        .toLowerCase()
        .includes(keyword);
    });
  }, [records, activityMap, appliedFilters, isPegawaiRole, currentEmployeeId]);

  const handleApplyFilters = () => {
    setAppliedFilters({
      ...draftFilters,
      search: draftFilters.search.trim(),
      teamId: isPegawaiRole ? 0 : draftFilters.teamId,
      employeeId: isPegawaiRole ? 0 : draftFilters.employeeId
    });
  };

  const handleResetFilters = () => {
    const nextFilters = createDefaultEvidenceFilters(currentYear);
    setDraftFilters(nextFilters);
    setAppliedFilters(nextFilters);
  };

  const summary = useMemo(
    () => ({
      total: filteredRecords.length,
      uploaded: filteredRecords.filter((item) => item.verificationStatus === "uploaded").length,
      verified: filteredRecords.filter((item) => item.verificationStatus === "verified").length,
      uploads: filteredRecords.filter((item) => item.isUpload).length
    }),
    [filteredRecords]
  );

  const openUploadModal = () => {
    setModalMode("upload");
    setEditingItem(null);
    setForm(initialUploadForm);
    setIsModalOpen(true);
  };

  const openEditModal = (item: KinerjaEvidenceRecord) => {
    setModalMode("edit");
    setEditingItem(item);
    setForm({
      activityId: item.activityId,
      evidenceType: (item.evidenceType || "link") as KinerjaEvidenceUploadPayload["evidenceType"],
      fileName: item.fileName,
      evidenceUrl: item.evidenceUrl,
      note: item.note,
      verificationStatus: (item.verificationStatus || "uploaded") as KinerjaEvidenceUploadPayload["verificationStatus"],
      evidenceFile: null
    });
    setIsModalOpen(true);
  };

  const openVersionModal = (item: KinerjaEvidenceRecord) => {
    setModalMode("version");
    setEditingItem(item);
    setForm({
      activityId: item.activityId,
      evidenceType: (item.evidenceType || "link") as KinerjaEvidenceUploadPayload["evidenceType"],
      fileName: item.fileName,
      evidenceUrl: "",
      note: item.note,
      verificationStatus: (item.verificationStatus || "uploaded") as KinerjaEvidenceUploadPayload["verificationStatus"],
      evidenceFile: null
    });
    setIsModalOpen(true);
  };

  const openVersionHistory = async (item: KinerjaEvidenceRecord) => {
    setVersionTarget(item);
    setIsVersionHistoryOpen(true);
    setVersionLoading(true);
    try {
      const data = await fetchKinerjaEvidenceVersions(item.id);
      setVersions(data);
    } catch (error: any) {
      toast.error("Gagal memuat riwayat versi", error?.response?.data?.message || error?.message || "Riwayat versi belum dapat ditampilkan.");
      setIsVersionHistoryOpen(false);
      setVersionTarget(null);
    } finally {
      setVersionLoading(false);
    }
  };

  const closeModal = () => {
    if (isSaving) return;
    setIsModalOpen(false);
    setEditingItem(null);
    setForm(initialUploadForm);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      if (modalMode === "edit" && editingItem) {
        const payload: KinerjaEvidencePayload = {
          activityId: form.activityId,
          evidenceType: form.evidenceType,
          fileName: form.fileName,
          evidenceUrl: form.evidenceUrl,
          note: form.note,
          verificationStatus: form.verificationStatus
        };
        await updateKinerjaEvidence(editingItem.id, payload);
        toast.success("Metadata bukti diperbarui", `${form.fileName} berhasil disimpan.`);
      } else if (modalMode === "version" && editingItem) {
        await createKinerjaEvidenceVersion(editingItem.id, form);
        toast.success("Versi baru berhasil disimpan", `${form.fileName || editingItem.fileName} kini memiliki versi baru.`);
      } else {
        await uploadKinerjaEvidence(form);
        toast.success("Bukti dukung diunggah", `${form.fileName || form.evidenceFile?.name || "File"} berhasil disimpan.`);
      }
      closeModal();
      await loadData();
    } catch (error: any) {
      toast.error("Gagal menyimpan bukti dukung", error?.response?.data?.message || error?.message || "Periksa kembali isian bukti dukung.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteKinerjaEvidence(deleteTarget.id);
      toast.success("Bukti dukung dihapus", `${deleteTarget.fileName} berhasil dihapus.`);
      setDeleteTarget(null);
      await loadData();
    } catch (error: any) {
      toast.error("Gagal menghapus bukti dukung", error?.response?.data?.message || error?.message || "Bukti dukung belum dapat dihapus.");
    }
  };

  const handleArchive = async () => {
    if (!archiveTarget) return;
    try {
      await archiveKinerjaEvidence(archiveTarget.id);
      toast.success("Bukti dukung diarsipkan", `${archiveTarget.fileName} dipindahkan ke arsip.`);
      setArchiveTarget(null);
      await loadData();
    } catch (error: any) {
      toast.error("Gagal mengarsipkan bukti", error?.response?.data?.message || error?.message || "Bukti dukung belum dapat diarsipkan.");
    }
  };

  const handleVerify = async (record: KinerjaEvidenceRecord, verificationStatus: KinerjaEvidenceUploadPayload["verificationStatus"]) => {
    try {
      await verifyKinerjaEvidence(record.id, verificationStatus);
      toast.success("Status bukti diperbarui", `${record.fileName} sekarang ${verificationStatus}.`);
      await loadData();
    } catch (error: any) {
      toast.error("Gagal memperbarui status bukti", error?.response?.data?.message || error?.message || "Status bukti belum dapat diubah.");
    }
  };

  if (isLoading && !records.length) {
    return <PageState variant="loading" title="Memuat Bukti Dukung" description="Sedang menyiapkan data bukti aktivitas." />;
  }

  return (
    <div className="page-stack kinerja-page">
      <SectionHeader
        title="Bukti Dukung"
        description="Kelola dokumen bukti kegiatan lengkap dengan unggah file, versi dokumen, pratinjau, dan arsip bukti."
        badge="Fase 8"
        meta="File yang didukung: PDF, DOC, DOCX, XLS, XLSX, CSV, JPG, PNG, dan WEBP."
        actions={
          <div className="action-buttons">
            <a className="button-secondary" href="/kinerja/evidence-archive">Lihat Arsip</a>
            <button type="button" className="button-primary" onClick={openUploadModal}>Unggah Bukti</button>
          </div>
        }
      />

      <div className="stats-grid stats-grid-four">
        <StatsCard title="Total Bukti" value={summary.total} caption="Seluruh bukti aktif" />
        <StatsCard title="Menunggu" value={summary.uploaded} caption="Status uploaded" />
        <StatsCard title="Terverifikasi" value={summary.verified} caption="Status verified" />
        <StatsCard title="Upload File" value={summary.uploads} caption="Bukti yang tersimpan sebagai file" />
      </div>

      <div className="panel">
        <div className="panel-heading panel-heading-split">
          <div>
            <h3>Daftar Bukti Dukung</h3>
            <p>Gunakan filter tahun, bulan, tim kerja, nama pegawai, dan status verifikasi untuk mengelola bukti dukung serta riwayat versinya.</p>
          </div>
        </div>

        <div className="kinerja-toolbar kinerja-toolbar-wide kinerja-filter-grid">
          <label>
            <span>Tahun</span>
            <select value={draftFilters.year} onChange={(event) => setDraftFilters((current) => ({ ...current, year: Number(event.target.value) || currentYear }))}>
              {yearOptions.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label>
            <span>Bulan</span>
            <select value={draftFilters.month} onChange={(event) => setDraftFilters((current) => ({ ...current, month: Number(event.target.value) }))}>
              <option value={0}>Seluruh Bulan</option>
              {(lookups.months.length ? lookups.months : MONTH_OPTIONS).map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </label>
          {!isPegawaiRole ? (
            <>
              <label>
                <span>Tim Kerja</span>
                <select value={draftFilters.teamId} onChange={(event) => setDraftFilters((current) => ({ ...current, teamId: Number(event.target.value) }))}>
                  <option value={0}>Seluruh Tim Kerja</option>
                  {lookups.teams.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </label>
              <label>
                <span>Nama Pegawai</span>
                <select value={draftFilters.employeeId} onChange={(event) => setDraftFilters((current) => ({ ...current, employeeId: Number(event.target.value) }))}>
                  <option value={0}>Seluruh Pegawai</option>
                  {lookups.employees.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </label>
            </>
          ) : (
            <div className="kinerja-filter-identity">
              <span>Pegawai aktif</span>
              <strong>{user?.fullName || "Pegawai login"}</strong>
            </div>
          )}
          <label>
            <span>Status Verifikasi</span>
            <select value={draftFilters.status} onChange={(event) => setDraftFilters((current) => ({ ...current, status: event.target.value }))}>
              <option value="semua">Semua Status</option>
              <option value="uploaded">Uploaded</option>
              <option value="verified">Verified</option>
              <option value="invalid">Invalid</option>
            </select>
          </label>
          <label>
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
              placeholder="Cari nama file, aktivitas, atau pegawai"
            />
          </label>
          <div className="kinerja-filter-actions">
            <button type="button" className="button-secondary kinerja-action-reset" onClick={handleResetFilters}>Reset Filter</button>
            <button type="button" className="button-primary kinerja-action-apply" onClick={handleApplyFilters}>Terapkan Filter</button>
          </div>
        </div>

        <DataTable headers={["Dokumen", "Aktivitas", "File", "Status", "Aksi"]} errorMessage={errorMessage} onRetry={() => void loadData()}>
          {filteredRecords.map((item) => (
            <tr key={item.id}>
              <td>
                <strong>{item.fileName}</strong>
                <div className="muted-text">{item.employeeName}</div>
                <div className="muted-text">Versi {item.currentVersion || 1}</div>
              </td>
              <td>
                {item.activityName}
                <div className="muted-text">{item.activityDate}</div>
              </td>
              <td>
                <div>{item.originalFileName || item.evidenceUrl || "Tanpa file"}</div>
                <div className="muted-text">{item.mimeType || item.evidenceType} • {formatFileSize(item.fileSize)}</div>
                {item.fileUrl || item.evidenceUrl ? (
                  <a href={item.fileUrl || item.evidenceUrl} target="_blank" rel="noreferrer">Buka dokumen</a>
                ) : null}
              </td>
              <td>{item.verificationStatus}</td>
              <td>
                <ActionDropdown
                  items={[
                    { label: "Ubah Metadata", icon: "✎", tone: "primary", onClick: () => openEditModal(item) },
                    { label: "Versi Baru", icon: "＋", onClick: () => openVersionModal(item) },
                    { label: "Riwayat Versi", icon: "⏱", onClick: () => void openVersionHistory(item) },
                    { label: "Verifikasi", icon: "✓", tone: "success", onClick: () => void handleVerify(item, "verified") },
                    { label: "Tandai Invalid", icon: "!", onClick: () => void handleVerify(item, "invalid") },
                    { label: "Arsipkan", icon: "↧", onClick: () => setArchiveTarget(item) },
                    { label: "Hapus Bukti", icon: "🗑", tone: "danger", onClick: () => setDeleteTarget(item) }
                  ]}
                />
              </td>
            </tr>
          ))}
        </DataTable>
      </div>

      <FormModal
        open={isModalOpen}
        title={modalMode === "edit" ? "Ubah Metadata Bukti" : modalMode === "version" ? "Unggah Versi Baru" : "Unggah Bukti Dukung"}
        description={modalMode === "edit" ? "Perbarui informasi bukti tanpa mengganti file utama." : "Pilih aktivitas lalu unggah file atau isi tautan bukti. Untuk versi baru, riwayat versi lama tetap tersimpan."}
        onClose={closeModal}
        isBlocking={isSaving}
        size="lg"
      >
        <form className="form-grid" onSubmit={(event) => void handleSubmit(event)}>
          <label className="field-full">
            <span>Aktivitas</span>
            <select value={form.activityId} onChange={(event) => setForm((current) => ({ ...current, activityId: Number(event.target.value) }))} required>
              <option value={0}>Pilih aktivitas</option>
              {activities.map((item) => <option key={item.id} value={item.id}>{`${item.activityDate} - ${item.activity}`}</option>)}
            </select>
          </label>
          <label>
            <span>Jenis Bukti</span>
            <select value={form.evidenceType} onChange={(event) => setForm((current) => ({ ...current, evidenceType: event.target.value as KinerjaEvidenceUploadPayload["evidenceType"] }))}>
              <option value="link">Link</option>
              <option value="foto">Foto</option>
              <option value="pdf">PDF</option>
              <option value="xlsx">Spreadsheet</option>
              <option value="surat_tugas">Surat Tugas</option>
              <option value="draft_publikasi">Draft Publikasi</option>
              <option value="lainnya">Lainnya</option>
            </select>
          </label>
          <label>
            <span>Status Verifikasi</span>
            <select value={form.verificationStatus} onChange={(event) => setForm((current) => ({ ...current, verificationStatus: event.target.value as KinerjaEvidenceUploadPayload["verificationStatus"] }))}>
              <option value="uploaded">Uploaded</option>
              <option value="verified">Verified</option>
              <option value="invalid">Invalid</option>
            </select>
          </label>
          <label className="field-full">
            <span>Nama Bukti</span>
            <input value={form.fileName} onChange={(event) => setForm((current) => ({ ...current, fileName: event.target.value }))} placeholder="Contoh: Surat tugas lapangan" required={modalMode === "edit"} />
          </label>
          <label className="field-full">
            <span>Unggah File</span>
            <input
              type="file"
              accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.jpg,.jpeg,.png,.webp"
              onChange={(event) => {
                const file = event.target.files?.[0] || null;
                setForm((current) => ({
                  ...current,
                  evidenceFile: file,
                  fileName: current.fileName || file?.name || current.fileName
                }));
              }}
              disabled={modalMode === "edit"}
            />
          </label>
          <label className="field-full">
            <span>Tautan Bukti</span>
            <input value={form.evidenceUrl} onChange={(event) => setForm((current) => ({ ...current, evidenceUrl: event.target.value }))} placeholder="Isi bila bukti berupa tautan" />
          </label>
          <label className="field-full">
            <span>Catatan</span>
            <textarea rows={4} value={form.note} onChange={(event) => setForm((current) => ({ ...current, note: event.target.value }))} placeholder="Catatan tambahan, konteks revisi, atau sumber dokumen" />
          </label>
          <div className="modal-actions field-full">
            <button type="button" className="button-secondary" onClick={closeModal} disabled={isSaving}>Batal</button>
            <button type="submit" className="button-primary" disabled={isSaving}>{isSaving ? "Menyimpan..." : "Simpan"}</button>
          </div>
        </form>
      </FormModal>

      <FormModal
        open={isVersionHistoryOpen}
        title={`Riwayat Versi${versionTarget ? ` • ${versionTarget.fileName}` : ""}`}
        description="Versi aktif ditampilkan paling atas. Versi lama tetap bisa dibuka untuk kebutuhan audit."
        onClose={() => {
          if (versionLoading) return;
          setIsVersionHistoryOpen(false);
          setVersions([]);
          setVersionTarget(null);
        }}
        size="lg"
      >
        {versionLoading ? (
          <PageState variant="loading" title="Memuat Riwayat Versi" description="Sedang menyiapkan histori dokumen." compact />
        ) : (
          <DataTable headers={["Versi", "Nama File", "Status", "Akses"]}>
            {versions.map((item) => (
              <tr key={`${item.id}-${item.versionNumber}-${item.isCurrent ? "current" : "history"}`}>
                <td>
                  <strong>Versi {item.versionNumber}</strong>
                  <div className="muted-text">{item.isCurrent ? "Versi aktif" : item.createdAt || "Riwayat"}</div>
                </td>
                <td>
                  {item.fileName}
                  <div className="muted-text">{item.originalFileName || item.evidenceUrl || "Tanpa file"}</div>
                </td>
                <td>{item.verificationStatus}</td>
                <td>
                  {item.fileUrl || item.evidenceUrl ? (
                    <a href={item.fileUrl || item.evidenceUrl} target="_blank" rel="noreferrer">Buka</a>
                  ) : (
                    <span className="muted-text">Tidak ada file</span>
                  )}
                </td>
              </tr>
            ))}
          </DataTable>
        )}
      </FormModal>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        title="Hapus Bukti Dukung"
        description={deleteTarget ? `Bukti ${deleteTarget.fileName} akan dihapus permanen dari aplikasi.` : ""}
        confirmLabel="Hapus"
        cancelLabel="Batal"
        tone="danger"
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
      />

      <ConfirmationDialog
        open={Boolean(archiveTarget)}
        title="Arsipkan Bukti Dukung"
        description={archiveTarget ? `Bukti ${archiveTarget.fileName} akan dipindahkan ke arsip, tetapi masih bisa dipulihkan.` : ""}
        confirmLabel="Arsipkan"
        cancelLabel="Batal"
        onClose={() => setArchiveTarget(null)}
        onConfirm={() => void handleArchive()}
      />
    </div>
  );
};
