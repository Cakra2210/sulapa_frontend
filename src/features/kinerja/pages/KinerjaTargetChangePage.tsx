import { useEffect, useMemo, useState } from "react";
import {
  approveKinerjaTargetChange,
  createKinerjaTargetChange,
  fetchKinerjaIkiPegawai,
  fetchKinerjaTargetChanges,
  rejectKinerjaTargetChange
} from "@/features/kinerja/api/kinerjaApi";
import { ConfirmationDialog } from "@/shared/components/ConfirmationDialog";
import { ActionDropdown } from "@/shared/components/ActionDropdown";
import { DataTable } from "@/shared/components/DataTable";
import { FormModal } from "@/shared/components/FormModal";
import { PageState } from "@/shared/components/PageState";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { StatsCard } from "@/shared/components/StatsCard";
import { useToast } from "@/shared/components/ToastProvider";
import { KinerjaIkiPegawaiRecord, KinerjaTargetChangePayload, KinerjaTargetChangeRecord } from "@/shared/types";
import "@/features/kinerja/styles/kinerja.css";

const initialForm: KinerjaTargetChangePayload = {
  ikiPegawaiId: 0,
  oldTarget: null,
  newTarget: null,
  reason: "",
  impactNote: "",
  requestedBy: null,
  approvalNote: ""
};

export const KinerjaTargetChangePage = () => {
  const toast = useToast();
  const [ikiRecords, setIkiRecords] = useState<KinerjaIkiPegawaiRecord[]>([]);
  const [records, setRecords] = useState<KinerjaTargetChangeRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("semua");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [approveTarget, setApproveTarget] = useState<KinerjaTargetChangeRecord | null>(null);
  const [rejectTarget, setRejectTarget] = useState<KinerjaTargetChangeRecord | null>(null);
  const [form, setForm] = useState<KinerjaTargetChangePayload>(initialForm);

  const loadData = async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const [changeData, ikiData] = await Promise.all([
        fetchKinerjaTargetChanges({ status: statusFilter === "semua" ? undefined : statusFilter, search: search || undefined }),
        fetchKinerjaIkiPegawai()
      ]);
      setRecords(changeData);
      setIkiRecords(ikiData);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || error?.message || "Usulan perubahan target belum dapat dimuat");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [statusFilter]);

  const filteredRecords = useMemo(() => {
    if (!search.trim()) return records;
    const keyword = search.toLowerCase();
    return records.filter((item) => `${item.pegawaiName} ${item.ikiName} ${item.reason}`.toLowerCase().includes(keyword));
  }, [records, search]);

  const summary = useMemo(() => ({
    total: records.length,
    pending: records.filter((item) => item.status === "diajukan").length,
    approved: records.filter((item) => item.status === "disetujui").length,
    rejected: records.filter((item) => item.status === "ditolak").length
  }), [records]);

  const selectedIki = useMemo(
    () => ikiRecords.find((item) => item.id === form.ikiPegawaiId) || null,
    [ikiRecords, form.ikiPegawaiId]
  );

  useEffect(() => {
    if (!selectedIki) return;
    setForm((current) => ({
      ...current,
      oldTarget: current.oldTarget == null ? selectedIki.target : current.oldTarget
    }));
  }, [selectedIki]);

  const openCreateModal = () => {
    setForm(initialForm);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    if (isSaving) return;
    setIsModalOpen(false);
    setForm(initialForm);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      await createKinerjaTargetChange(form);
      toast.success("Usulan perubahan target ditambahkan", "Usulan berhasil dicatat dan siap diproses.");
      closeModal();
      await loadData();
    } catch (error: any) {
      toast.error("Gagal menambahkan usulan", error?.response?.data?.message || error?.message || "Periksa kembali data usulan.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleApprove = async () => {
    if (!approveTarget) return;
    try {
      await approveKinerjaTargetChange(approveTarget.id);
      toast.success("Usulan disetujui", `${approveTarget.ikiName} berhasil diperbarui.`);
      setApproveTarget(null);
      await loadData();
    } catch (error: any) {
      toast.error("Gagal menyetujui usulan", error?.response?.data?.message || error?.message || "Usulan belum dapat diproses.");
    }
  };

  const handleReject = async () => {
    if (!rejectTarget) return;
    try {
      await rejectKinerjaTargetChange(rejectTarget.id);
      toast.success("Usulan ditolak", `${rejectTarget.ikiName} ditandai ditolak.`);
      setRejectTarget(null);
      await loadData();
    } catch (error: any) {
      toast.error("Gagal menolak usulan", error?.response?.data?.message || error?.message || "Usulan belum dapat diproses.");
    }
  };

  if (isLoading && !records.length) {
    return <PageState variant="loading" title="Memuat Perubahan Target" description="Sedang menyiapkan daftar usulan perubahan target." />;
  }

  return (
    <div className="page-stack kinerja-page">
      <SectionHeader
        title="Perubahan Target"
        description="Kelola usulan perubahan target IKI agar perubahan beban kerja atau jadwal dapat terdokumentasi dengan baik."
        badge="Fase 4"
        meta="Usulan yang disetujui akan langsung memperbarui target IKI pada master perencanaan kinerja."
      />

      <div className="stats-grid stats-grid-four">
        <StatsCard title="Total Usulan" value={summary.total} caption="Seluruh usulan perubahan target" />
        <StatsCard title="Menunggu" value={summary.pending} caption="Menunggu keputusan penilai" />
        <StatsCard title="Disetujui" value={summary.approved} caption="Target IKI sudah diperbarui" />
        <StatsCard title="Ditolak" value={summary.rejected} caption="Perlu penyesuaian ulang dari pengaju" />
      </div>

      <div className="panel">
        <div className="panel-heading panel-heading-split">
          <div>
            <h3>Daftar Perubahan Target</h3>
            <p>Gunakan daftar ini untuk meninjau usulan target baru sebelum evaluasi berkala dilakukan.</p>
          </div>
          <div className="action-buttons">
            <button type="button" className="button-primary" onClick={openCreateModal}>Tambah Usulan</button>
          </div>
        </div>

        <div className="kinerja-toolbar kinerja-toolbar-wide">
          <label>
            <span>Pencarian</span>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari pegawai, IKI, atau alasan usulan" />
          </label>
          <label>
            <span>Status</span>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="semua">Semua Status</option>
              <option value="diajukan">Diajukan</option>
              <option value="disetujui">Disetujui</option>
              <option value="ditolak">Ditolak</option>
            </select>
          </label>
          <div className="action-buttons">
            <button type="button" className="button-secondary" onClick={() => void loadData()}>Terapkan</button>
          </div>
        </div>

        <DataTable headers={["Pegawai / IKI", "Target Lama", "Target Baru", "Alasan", "Status", "Aksi"]} errorMessage={errorMessage} onRetry={() => void loadData()}>
          {filteredRecords.map((item) => (
            <tr key={item.id}>
              <td>
                <strong>{item.pegawaiName}</strong>
                <div className="muted-text">{item.ikiName}</div>
                <div className="muted-text">{item.periodeName}</div>
              </td>
              <td>{item.oldTarget ?? "-"}</td>
              <td>{item.newTarget ?? "-"}</td>
              <td>{item.reason}<div className="muted-text">{item.impactNote || "Tanpa catatan dampak"}</div></td>
              <td>{item.status}</td>
              <td>
                <ActionDropdown
                  items={[
                    { label: "Setujui Usulan", icon: "✓", tone: "success", disabled: item.status !== "diajukan", onClick: () => setApproveTarget(item) },
                    { label: "Tolak Usulan", icon: "×", tone: "danger", disabled: item.status !== "diajukan", onClick: () => setRejectTarget(item) }
                  ]}
                />
              </td>
            </tr>
          ))}
        </DataTable>
      </div>

      <FormModal
        open={isModalOpen}
        title="Tambah Usulan Perubahan Target"
        description="Pilih IKI, isi target lama dan target baru, lalu jelaskan alasan perubahan target."
        onClose={closeModal}
        isBlocking={isSaving}
        size="lg"
      >
        <form className="form-grid" onSubmit={(event) => void handleSubmit(event)}>
          <label className="field-full">
            <span>IKI Pegawai</span>
            <select value={form.ikiPegawaiId} onChange={(event) => setForm((current) => ({ ...current, ikiPegawaiId: Number(event.target.value), oldTarget: null }))} required>
              <option value={0}>Pilih IKI pegawai</option>
              {ikiRecords.map((item) => <option key={item.id} value={item.id}>{`${item.pegawaiNama} - ${item.namaIki}`}</option>)}
            </select>
          </label>
          <label>
            <span>Target Lama</span>
            <input type="number" value={form.oldTarget ?? ""} onChange={(event) => setForm((current) => ({ ...current, oldTarget: event.target.value === "" ? null : Number(event.target.value) }))} required />
          </label>
          <label>
            <span>Target Baru</span>
            <input type="number" value={form.newTarget ?? ""} onChange={(event) => setForm((current) => ({ ...current, newTarget: event.target.value === "" ? null : Number(event.target.value) }))} required />
          </label>
          <label className="field-full">
            <span>Alasan Perubahan</span>
            <textarea value={form.reason} onChange={(event) => setForm((current) => ({ ...current, reason: event.target.value }))} rows={3} required />
          </label>
          <label className="field-full">
            <span>Dampak ke Nilai</span>
            <textarea value={form.impactNote} onChange={(event) => setForm((current) => ({ ...current, impactNote: event.target.value }))} rows={3} />
          </label>
          <div className="modal-actions field-full">
            <button type="button" className="button-secondary" onClick={closeModal} disabled={isSaving}>Batal</button>
            <button type="submit" className="button-primary" disabled={isSaving}>{isSaving ? "Menyimpan..." : "Simpan"}</button>
          </div>
        </form>
      </FormModal>

      <ConfirmationDialog
        open={Boolean(approveTarget)}
        title="Setujui usulan perubahan target?"
        description={approveTarget ? `Target baru untuk ${approveTarget.ikiName} akan diterapkan.` : ""}
        confirmLabel="Ya, setujui"
        cancelLabel="Batal"
        onClose={() => setApproveTarget(null)}
        onConfirm={() => void handleApprove()}
      />

      <ConfirmationDialog
        open={Boolean(rejectTarget)}
        title="Tolak usulan perubahan target?"
        description={rejectTarget ? `Usulan untuk ${rejectTarget.ikiName} akan ditandai ditolak.` : ""}
        confirmLabel="Ya, tolak"
        cancelLabel="Batal"
        onClose={() => setRejectTarget(null)}
        onConfirm={() => void handleReject()}
      />
    </div>
  );
};
