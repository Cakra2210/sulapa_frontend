import { useEffect, useMemo, useState } from "react";
import {
  createKinerjaRealization,
  deleteKinerjaRealization,
  fetchKinerjaIkiPegawai,
  fetchKinerjaLookups,
  fetchKinerjaRealizations,
  fetchKinerjaTargetPeriodik,
  finalizeKinerjaRealization,
  submitKinerjaRealization,
  updateKinerjaRealization,
  verifyKinerjaRealization
} from "@/features/kinerja/api/kinerjaApi";
import { fetchKinerjaPeriods } from "@/features/references/api/referenceApi";
import { ConfirmationDialog } from "@/shared/components/ConfirmationDialog";
import { ActionDropdown } from "@/shared/components/ActionDropdown";
import { DataTable } from "@/shared/components/DataTable";
import { FormModal } from "@/shared/components/FormModal";
import { PageState } from "@/shared/components/PageState";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { StatsCard } from "@/shared/components/StatsCard";
import { useToast } from "@/shared/components/ToastProvider";
import { KinerjaIkiPegawaiRecord, KinerjaLookups, KinerjaPeriod, KinerjaRealizationPayload, KinerjaRealizationRecord, KinerjaTargetPeriodikRecord } from "@/shared/types";
import { buildYearOptions, getMonthNumberFromDate, MONTH_OPTIONS } from "@/features/kinerja/utils/filterUtils";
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

const initialForm: KinerjaRealizationPayload = {
  ikiPegawaiId: 0,
  targetPeriodikId: null,
  periodLabel: "",
  target: null,
  realization: null,
  verificationScore: null,
  reportDate: "",
  employeeNote: "",
  verifierNote: "",
  status: "draft"
};

export const KinerjaRealizationPage = () => {
  const toast = useToast();
  const currentYear = new Date().getFullYear();
  const [lookups, setLookups] = useState<KinerjaLookups>(defaultLookups);
  const [periods, setPeriods] = useState<KinerjaPeriod[]>([]);
  const [ikiRecords, setIkiRecords] = useState<KinerjaIkiPegawaiRecord[]>([]);
  const [targetPeriodikRecords, setTargetPeriodikRecords] = useState<KinerjaTargetPeriodikRecord[]>([]);
  const [records, setRecords] = useState<KinerjaRealizationRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [yearFilter, setYearFilter] = useState(currentYear);
  const [monthFilter, setMonthFilter] = useState(0);
  const [teamFilter, setTeamFilter] = useState(0);
  const [employeeFilter, setEmployeeFilter] = useState(0);
  const [statusFilter, setStatusFilter] = useState("semua");
  const [errorMessage, setErrorMessage] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<KinerjaRealizationRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<KinerjaRealizationRecord | null>(null);
  const [form, setForm] = useState<KinerjaRealizationPayload>(initialForm);

  const loadData = async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const [realizationData, ikiData, targetData, lookupData, periodData] = await Promise.all([
        fetchKinerjaRealizations({}),
        fetchKinerjaIkiPegawai(),
        fetchKinerjaTargetPeriodik(),
        fetchKinerjaLookups(),
        fetchKinerjaPeriods()
      ]);
      setRecords(realizationData);
      setIkiRecords(ikiData);
      setTargetPeriodikRecords(targetData);
      setLookups(lookupData);
      setPeriods(periodData);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || error?.message || "Data realisasi belum dapat dimuat");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const ikiMap = useMemo(() => new Map(ikiRecords.map((item) => [item.id, item])), [ikiRecords]);
  const periodMap = useMemo(() => new Map(periods.map((item) => [item.id, item])), [periods]);

  const yearOptions = useMemo(
    () => buildYearOptions([...(lookups.years || []), ...periods.map((item) => item.tahun)], currentYear),
    [currentYear, lookups.years, periods]
  );

  const filteredRecords = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return records.filter((item) => {
      const ikiRecord = ikiMap.get(item.ikiPegawaiId) || null;
      const period = periodMap.get(ikiRecord?.periodeId || 0) || null;
      const itemYear = period?.tahun || 0;
      const itemMonth = getMonthNumberFromDate(period?.tanggalMulai) || 0;

      if (yearFilter && itemYear && itemYear !== yearFilter) return false;
      if (monthFilter && itemMonth !== monthFilter) return false;
      if (teamFilter && (ikiRecord?.timKerjaId || 0) !== teamFilter) return false;
      if (employeeFilter && item.pegawaiId !== employeeFilter) return false;
      if (statusFilter !== "semua" && item.status !== statusFilter) return false;
      if (!keyword) return true;
      return `${item.pegawaiName} ${item.ikiName} ${item.periodLabel} ${item.employeeNote}`.toLowerCase().includes(keyword);
    });
  }, [records, ikiMap, periodMap, yearFilter, monthFilter, teamFilter, employeeFilter, statusFilter, search]);

  const summary = useMemo(
    () => ({
      total: filteredRecords.length,
      submitted: filteredRecords.filter((item) => item.status === "submitted").length,
      verified: filteredRecords.filter((item) => item.status === "verified").length,
      finalized: filteredRecords.filter((item) => item.status === "finalized").length
    }),
    [filteredRecords]
  );

  const openCreateModal = () => {
    const today = new Date().toISOString().slice(0, 10);
    setEditingItem(null);
    setForm({ ...initialForm, reportDate: today });
    setIsModalOpen(true);
  };

  const openEditModal = (item: KinerjaRealizationRecord) => {
    setEditingItem(item);
    setForm({
      ikiPegawaiId: item.ikiPegawaiId,
      targetPeriodikId: item.targetPeriodikId,
      periodLabel: item.periodLabel,
      target: item.target,
      realization: item.realization,
      verificationScore: item.verificationScore,
      reportDate: item.reportDate,
      employeeNote: item.employeeNote,
      verifierNote: item.verifierNote,
      status: (item.status || "draft") as KinerjaRealizationPayload["status"]
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    if (isSaving) return;
    setIsModalOpen(false);
    setEditingItem(null);
    setForm(initialForm);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      if (editingItem) {
        await updateKinerjaRealization(editingItem.id, form);
        toast.success("Realisasi diperbarui", `${form.periodLabel || "Periode realisasi"} berhasil disimpan.`);
      } else {
        await createKinerjaRealization(form);
        toast.success("Realisasi ditambahkan", `${form.periodLabel || "Periode realisasi"} berhasil dibuat.`);
      }
      closeModal();
      await loadData();
    } catch (error: any) {
      toast.error("Gagal menyimpan realisasi", error?.response?.data?.message || error?.message || "Periksa kembali isian realisasi.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteKinerjaRealization(deleteTarget.id);
      toast.success("Realisasi dihapus", `${deleteTarget.ikiName} berhasil dihapus.`);
      setDeleteTarget(null);
      await loadData();
    } catch (error: any) {
      toast.error("Gagal menghapus realisasi", error?.response?.data?.message || error?.message || "Realisasi belum dapat dihapus.");
    }
  };

  const handleSubmitStatus = async (record: KinerjaRealizationRecord) => {
    try {
      await submitKinerjaRealization(record.id);
      toast.success("Realisasi dikirim", `${record.ikiName} berhasil dikirim.`);
      await loadData();
    } catch (error: any) {
      toast.error("Gagal mengirim realisasi", error?.response?.data?.message || error?.message || "Realisasi belum dapat dikirim.");
    }
  };

  const handleVerify = async (record: KinerjaRealizationRecord) => {
    try {
      await verifyKinerjaRealization(record.id, {
        verificationScore: record.verificationScore ?? record.initialScore,
        verifierNote: record.verifierNote
      });
      toast.success("Realisasi diverifikasi", `${record.ikiName} berhasil diverifikasi.`);
      await loadData();
    } catch (error: any) {
      toast.error("Gagal memverifikasi realisasi", error?.response?.data?.message || error?.message || "Realisasi belum dapat diverifikasi.");
    }
  };

  const handleFinalize = async (record: KinerjaRealizationRecord) => {
    try {
      await finalizeKinerjaRealization(record.id);
      toast.success("Realisasi difinalkan", `${record.ikiName} berhasil difinalkan.`);
      await loadData();
    } catch (error: any) {
      toast.error("Gagal memfinalkan realisasi", error?.response?.data?.message || error?.message || "Realisasi belum dapat difinalkan.");
    }
  };

  if (isLoading && !records.length) {
    return <PageState variant="loading" title="Memuat Realisasi" description="Sedang menyiapkan form realisasi indikator." />;
  }

  return (
    <div className="page-stack kinerja-page">
      <SectionHeader
        title="Realisasi"
        description="Catat realisasi indikator pegawai berdasarkan IKI dan target periodik sebagai dasar penilaian capaian."
        badge="Fase 3"
        meta="Realisasi sudah memuat target, realisasi, persentase capaian, nilai awal, dan nilai verifikasi."
      />

      <div className="stats-grid stats-grid-four">
        <StatsCard title="Total Realisasi" value={summary.total} caption="Seluruh catatan realisasi indikator" />
        <StatsCard title="Dikirim" value={summary.submitted} caption="Realisasi yang sudah dikirim" />
        <StatsCard title="Diverifikasi" value={summary.verified} caption="Realisasi yang sudah diverifikasi" />
        <StatsCard title="Final" value={summary.finalized} caption="Realisasi yang sudah final" />
      </div>

      <div className="panel">
        <div className="panel-heading panel-heading-split">
          <div>
            <h3>Daftar Realisasi</h3>
            <p>Gunakan filter tahun, bulan, tim kerja, nama pegawai, dan status untuk memantau capaian target periodik setiap pegawai.</p>
          </div>
          <div className="action-buttons">
            <button type="button" className="button-primary" onClick={openCreateModal}>Tambah Realisasi</button>
          </div>
        </div>

        <div className="kinerja-toolbar kinerja-toolbar-wide">
          <label>
            <span>Tahun</span>
            <select value={yearFilter} onChange={(event) => setYearFilter(Number(event.target.value) || currentYear)}>
              {yearOptions.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label>
            <span>Bulan</span>
            <select value={monthFilter} onChange={(event) => setMonthFilter(Number(event.target.value))}>
              <option value={0}>Seluruh Bulan</option>
              {(lookups.months.length ? lookups.months : MONTH_OPTIONS).map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </label>
          <label>
            <span>Tim Kerja</span>
            <select value={teamFilter} onChange={(event) => setTeamFilter(Number(event.target.value))}>
              <option value={0}>Seluruh Tim Kerja</option>
              {lookups.teams.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label>
            <span>Nama Pegawai</span>
            <select value={employeeFilter} onChange={(event) => setEmployeeFilter(Number(event.target.value))}>
              <option value={0}>Seluruh Pegawai</option>
              {lookups.employees.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label>
            <span>Status</span>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="semua">Semua Status</option>
              <option value="draft">Draft</option>
              <option value="submitted">Submitted</option>
              <option value="verified">Verified</option>
              <option value="corrected">Corrected</option>
              <option value="finalized">Finalized</option>
            </select>
          </label>
          <label>
            <span>Pencarian</span>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari pegawai, IKI, atau periode" />
          </label>
        </div>

        <DataTable headers={["Pegawai / IKI", "Target Periodik", "Target", "Realisasi", "Capaian", "Status", "Aksi"]} errorMessage={errorMessage} onRetry={() => void loadData()}>
          {filteredRecords.map((item) => (
            <tr key={item.id}>
              <td>{item.pegawaiName}<div className="muted-text">{item.ikiName}</div></td>
              <td>{item.targetPeriodikLabel}<div className="muted-text">{item.periodLabel || "-"}</div></td>
              <td>{item.target ?? "-"}</td>
              <td>{item.realization ?? "-"}</td>
              <td>{item.achievementPercentage}%<div className="muted-text">Nilai awal: {item.initialScore}</div></td>
              <td>{item.status}</td>
              <td>
                <ActionDropdown
                  items={[
                    { label: "Ubah Realisasi", icon: "✎", tone: "primary", onClick: () => openEditModal(item) },
                    { label: "Kirim Realisasi", icon: "↗", onClick: () => void handleSubmitStatus(item) },
                    { label: "Verifikasi", icon: "✓", tone: "success", onClick: () => void handleVerify(item) },
                    { label: "Finalkan", icon: "★", tone: "success", onClick: () => void handleFinalize(item) },
                    { label: "Hapus Realisasi", icon: "🗑", tone: "danger", onClick: () => setDeleteTarget(item) }
                  ]}
                />
              </td>
            </tr>
          ))}
        </DataTable>
      </div>

      <FormModal
        open={isModalOpen}
        title={editingItem ? "Ubah Realisasi" : "Tambah Realisasi"}
        description="Pilih IKI pegawai, target periodik, lalu isi target, realisasi, dan catatan pelaporan."
        onClose={closeModal}
        isBlocking={isSaving}
        size="xl"
      >
        <form className="form-grid" onSubmit={(event) => void handleSubmit(event)}>
          <label className="field-full">
            <span>IKI Pegawai</span>
            <select value={form.ikiPegawaiId} onChange={(event) => setForm((current) => ({ ...current, ikiPegawaiId: Number(event.target.value) }))} required>
              <option value={0}>Pilih IKI Pegawai</option>
              {ikiRecords.map((item) => <option key={item.id} value={item.id}>{`${item.pegawaiNama} - ${item.namaIki}`}</option>)}
            </select>
          </label>
          <label>
            <span>Target Periodik</span>
            <select value={form.targetPeriodikId ?? ""} onChange={(event) => setForm((current) => ({ ...current, targetPeriodikId: event.target.value ? Number(event.target.value) : null }))}>
              <option value="">Pilih target periodik</option>
              {targetPeriodikRecords.map((item) => <option key={item.id} value={item.id}>{`${item.ikiNama} - ${item.jenisPeriode} ${item.periodeKe}`}</option>)}
            </select>
          </label>
          <label>
            <span>Tanggal Lapor</span>
            <input type="date" value={form.reportDate} onChange={(event) => setForm((current) => ({ ...current, reportDate: event.target.value }))} required />
          </label>
          <label className="field-full">
            <span>Label Periode Lapor</span>
            <input type="text" value={form.periodLabel} onChange={(event) => setForm((current) => ({ ...current, periodLabel: event.target.value }))} placeholder="Contoh: Maret 2026 / Triwulan I" />
          </label>
          <label>
            <span>Target</span>
            <input type="number" min={0} step="0.01" value={form.target ?? ""} onChange={(event) => setForm((current) => ({ ...current, target: event.target.value ? Number(event.target.value) : null }))} />
          </label>
          <label>
            <span>Realisasi</span>
            <input type="number" min={0} step="0.01" value={form.realization ?? ""} onChange={(event) => setForm((current) => ({ ...current, realization: event.target.value ? Number(event.target.value) : null }))} />
          </label>
          <label>
            <span>Nilai Verifikasi</span>
            <input type="number" min={0} step="0.01" value={form.verificationScore ?? ""} onChange={(event) => setForm((current) => ({ ...current, verificationScore: event.target.value ? Number(event.target.value) : null }))} />
          </label>
          <label>
            <span>Status</span>
            <select value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value as KinerjaRealizationPayload["status"] }))}>
              <option value="draft">Draft</option>
              <option value="submitted">Submitted</option>
              <option value="verified">Verified</option>
              <option value="corrected">Corrected</option>
              <option value="finalized">Finalized</option>
            </select>
          </label>
          <label className="field-full">
            <span>Catatan Pegawai</span>
            <textarea rows={3} value={form.employeeNote} onChange={(event) => setForm((current) => ({ ...current, employeeNote: event.target.value }))} />
          </label>
          <label className="field-full">
            <span>Catatan Verifikator</span>
            <textarea rows={3} value={form.verifierNote} onChange={(event) => setForm((current) => ({ ...current, verifierNote: event.target.value }))} />
          </label>
          <div className="modal-actions field-full">
            <button type="button" className="button-secondary" onClick={closeModal} disabled={isSaving}>Batal</button>
            <button type="submit" className="button-primary" disabled={isSaving}>{isSaving ? "Menyimpan..." : editingItem ? "Simpan Perubahan" : "Simpan Realisasi"}</button>
          </div>
        </form>
      </FormModal>

      <ConfirmationDialog
        open={!!deleteTarget}
        title="Hapus Realisasi"
        description={deleteTarget ? `Realisasi untuk ${deleteTarget.ikiName} akan dihapus dari daftar.` : ""}
        confirmLabel="Hapus"
        tone="danger"
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
};
