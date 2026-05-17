import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  createKinerjaCascading,
  deleteKinerjaCascading,
  fetchKinerjaCascading,
  fetchKinerjaIkuSatker,
  fetchKinerjaLookups,
  updateKinerjaCascading
} from "@/features/kinerja/api/kinerjaApi";
import { fetchKinerjaTeamOptions, fetchPerformanceIndicators } from "@/features/references/api/referenceApi";
import { ConfirmationDialog } from "@/shared/components/ConfirmationDialog";
import { ActionDropdown } from "@/shared/components/ActionDropdown";
import { DataTable } from "@/shared/components/DataTable";
import { FormModal } from "@/shared/components/FormModal";
import { InlineNotice } from "@/shared/components/InlineNotice";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { useToast } from "@/shared/components/ToastProvider";
import { KinerjaCascadingIkuPayload, KinerjaCascadingIkuRecord, KinerjaIkuSatkerRecord, KinerjaLookupOption, PerformanceIndicator } from "@/shared/types";

const initialForm: KinerjaCascadingIkuPayload = {
  ikuSatkerId: 0,
  indikatorKinerjaId: 0,
  timKerjaId: null,
  pegawaiId: null,
  persentaseKontribusi: null,
  catatan: "",
  status: "draft"
};

const formatStatus = (value: string) => ({ draft: "Draft", aktif: "Aktif", arsip: "Arsip" }[value] || value || "-");

export const KinerjaCascadingPage = () => {
  const toast = useToast();
  const [records, setRecords] = useState<KinerjaCascadingIkuRecord[]>([]);
  const [ikus, setIkus] = useState<KinerjaIkuSatkerRecord[]>([]);
  const [indicators, setIndicators] = useState<PerformanceIndicator[]>([]);
  const [teams, setTeams] = useState<KinerjaLookupOption[]>([]);
  const [employees, setEmployees] = useState<KinerjaLookupOption[]>([]);
  const [form, setForm] = useState<KinerjaCascadingIkuPayload>(initialForm);
  const [selectedRecord, setSelectedRecord] = useState<KinerjaCascadingIkuRecord | null>(null);
  const [recordToDelete, setRecordToDelete] = useState<KinerjaCascadingIkuRecord | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => { void loadData(); }, []);

  const activeCount = useMemo(() => records.filter((item) => item.status === "aktif").length, [records]);

  const loadData = async () => {
    try {
      setIsLoading(true);
      setErrorMessage("");
      const [cascadingData, ikuData, indicatorData, teamData, lookups] = await Promise.all([
        fetchKinerjaCascading(),
        fetchKinerjaIkuSatker(),
        fetchPerformanceIndicators(),
        fetchKinerjaTeamOptions(),
        fetchKinerjaLookups()
      ]);
      setRecords(Array.isArray(cascadingData) ? cascadingData : []);
      setIkus(Array.isArray(ikuData) ? ikuData : []);
      setIndicators(Array.isArray(indicatorData) ? indicatorData : []);
      setTeams(Array.isArray(teamData) ? teamData : []);
      setEmployees(Array.isArray(lookups?.employees) ? lookups.employees : []);
    } catch (error: any) {
      console.error(error);
      setErrorMessage(error?.response?.data?.message || "Data cascading IKU belum dapat dimuat.");
      setRecords([]);
    } finally {
      setIsLoading(false);
    }
  };

  const openAddForm = () => {
    setSelectedRecord(null);
    setForm(initialForm);
    setIsFormOpen(true);
  };

  const resetForm = () => {
    if (!isSubmitting) {
      setSelectedRecord(null);
      setForm(initialForm);
      setIsFormOpen(false);
    }
  };

  const handleEdit = (record: KinerjaCascadingIkuRecord) => {
    setSelectedRecord(record);
    setForm({
      ikuSatkerId: record.ikuSatkerId,
      indikatorKinerjaId: record.indikatorKinerjaId,
      timKerjaId: record.timKerjaId,
      pegawaiId: record.pegawaiId,
      persentaseKontribusi: record.persentaseKontribusi,
      catatan: record.catatan,
      status: (record.status || "draft") as KinerjaCascadingIkuPayload["status"]
    });
    setIsFormOpen(true);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    try {
      if (selectedRecord) {
        await updateKinerjaCascading(selectedRecord.id, form);
        toast.success("Cascading IKU diperbarui", "Relasi cascading berhasil diperbarui.");
      } else {
        await createKinerjaCascading(form);
        toast.success("Cascading IKU ditambahkan", "Relasi cascading berhasil ditambahkan.");
      }
      await loadData();
      resetForm();
    } catch (error: any) {
      toast.error("Simpan cascading gagal", error?.response?.data?.message || "Gagal menyimpan cascading IKU.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!recordToDelete) return;
    setIsDeleting(true);
    try {
      await deleteKinerjaCascading(recordToDelete.id);
      toast.success("Cascading IKU dihapus", "Relasi cascading berhasil dihapus.");
      await loadData();
      setRecordToDelete(null);
    } catch (error: any) {
      toast.error("Hapus cascading gagal", error?.response?.data?.message || "Gagal menghapus cascading IKU.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="page-stack">
      <SectionHeader
        title="Cascading IKU"
        description="Hubungkan IKU satker dengan indikator tim atau pegawai agar target satker dapat diturunkan secara terukur."
        badge="Perencanaan Kinerja"
        meta="Relasi cascading dipakai untuk memetakan kontribusi indikator dan tim kerja terhadap IKU satker."
        actions={<button className="button-primary" onClick={openAddForm}>Tambah Cascading IKU</button>}
      />

      {errorMessage ? (
        <InlineNotice tone="danger" title="Data cascading IKU belum dapat dimuat" actionLabel="Muat ulang" onAction={() => void loadData()}>
          {errorMessage}
        </InlineNotice>
      ) : null}

      <div className="stats-grid">
        <div className="stats-card"><span className="stats-label">Total relasi</span><strong>{records.length}</strong><small>Jumlah relasi IKU ke indikator yang tersimpan.</small></div>
        <div className="stats-card"><span className="stats-label">Relasi aktif</span><strong>{activeCount}</strong><small>Relasi aktif yang siap dipakai untuk perencanaan.</small></div>
        <div className="stats-card"><span className="stats-label">Indikator tersedia</span><strong>{indicators.length}</strong><small>Indikator master yang bisa dihubungkan ke IKU satker.</small></div>
      </div>

      <div className="panel">
        <div className="panel-heading"><h3>Daftar Cascading IKU</h3><p>Total {records.length} relasi tersimpan.</p></div>
        <DataTable headers={["IKU Satker", "Indikator", "Tim Kerja", "Pegawai", "Kontribusi", "Status", "Aksi"]} isLoading={isLoading} emptyMessage="Belum ada data cascading IKU." errorMessage={errorMessage} onRetry={() => void loadData()}>
          {records.map((record) => (
            <tr key={record.id}>
              <td>{record.ikuSatkerNama}</td>
              <td>{record.indikatorKinerjaNama}</td>
              <td>{record.timKerjaNama || "-"}</td>
              <td>{record.pegawaiNama || "-"}</td>
              <td>{record.persentaseKontribusi ?? "-"}</td>
              <td>{formatStatus(record.status)}</td>
              <td>
                <ActionDropdown
                  items={[
                    { label: "Ubah Cascading", icon: "✎", tone: "primary", onClick: () => handleEdit(record) },
                    { label: "Hapus Cascading", icon: "🗑", tone: "danger", onClick: () => setRecordToDelete(record) }
                  ]}
                />
              </td>
            </tr>
          ))}
        </DataTable>
      </div>

      <FormModal open={isFormOpen} title={selectedRecord ? "Ubah Cascading IKU" : "Tambah Cascading IKU"} description="Pilih IKU satker, indikator turunan, tim kerja atau pegawai, lalu isi kontribusi dan catatan." onClose={resetForm} isBlocking={isSubmitting} size="lg">
        <form className="form-grid" onSubmit={(event) => void handleSubmit(event)}>
          <label>
            <span>IKU Satker</span>
            <select value={form.ikuSatkerId} onChange={(event) => setForm((current) => ({ ...current, ikuSatkerId: Number(event.target.value) }))} required>
              <option value="0">Pilih IKU Satker</option>
              {ikus.map((iku) => <option key={iku.id} value={iku.id}>{iku.namaIku}</option>)}
            </select>
          </label>
          <label>
            <span>Indikator Kinerja</span>
            <select value={form.indikatorKinerjaId} onChange={(event) => setForm((current) => ({ ...current, indikatorKinerjaId: Number(event.target.value) }))} required>
              <option value="0">Pilih indikator</option>
              {indicators.map((indicator) => <option key={indicator.id} value={indicator.id}>{indicator.teamName ? `${indicator.teamName} - ${indicator.name}` : indicator.name}</option>)}
            </select>
          </label>
          <label>
            <span>Tim Kerja</span>
            <select value={form.timKerjaId ?? ""} onChange={(event) => setForm((current) => ({ ...current, timKerjaId: event.target.value ? Number(event.target.value) : null }))}>
              <option value="">Pilih tim kerja</option>
              {teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
            </select>
          </label>
          <label>
            <span>Pegawai</span>
            <select value={form.pegawaiId ?? ""} onChange={(event) => setForm((current) => ({ ...current, pegawaiId: event.target.value ? Number(event.target.value) : null }))}>
              <option value="">Pilih pegawai</option>
              {employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.name}</option>)}
            </select>
          </label>
          <label>
            <span>Persentase Kontribusi</span>
            <input type="number" min="0" max="100" step="0.01" value={form.persentaseKontribusi ?? ""} onChange={(event) => setForm((current) => ({ ...current, persentaseKontribusi: event.target.value ? Number(event.target.value) : null }))} />
          </label>
          <label>
            <span>Status</span>
            <select value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value as KinerjaCascadingIkuPayload["status"] }))}>
              <option value="draft">Draft</option>
              <option value="aktif">Aktif</option>
              <option value="arsip">Arsip</option>
            </select>
          </label>
          <label className="field-full">
            <span>Catatan</span>
            <textarea rows={3} value={form.catatan} onChange={(event) => setForm((current) => ({ ...current, catatan: event.target.value }))} />
          </label>
          <div className="field-full modal-actions modal-actions-inline"><button type="button" className="button-secondary" onClick={resetForm} disabled={isSubmitting}>Batal</button><button type="submit" className="button-primary" disabled={isSubmitting}>{isSubmitting ? "Menyimpan..." : selectedRecord ? "Simpan Perubahan" : "Simpan Cascading"}</button></div>
        </form>
      </FormModal>

      <ConfirmationDialog open={Boolean(recordToDelete)} title="Hapus Cascading IKU" description="Relasi cascading yang dihapus tidak dapat dikembalikan. Lanjutkan penghapusan?" confirmLabel="Hapus" tone="danger" isLoading={isDeleting} onClose={() => !isDeleting && setRecordToDelete(null)} onConfirm={handleDelete} />
    </div>
  );
};
