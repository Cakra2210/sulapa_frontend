import { FormEvent, useEffect, useMemo, useState } from "react";
import { ConfirmationDialog } from "@/shared/components/ConfirmationDialog";
import { ActionDropdown } from "@/shared/components/ActionDropdown";
import { DataTable } from "@/shared/components/DataTable";
import { FormModal } from "@/shared/components/FormModal";
import { PageState } from "@/shared/components/PageState";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { StatsCard } from "@/shared/components/StatsCard";
import { useToast } from "@/shared/components/ToastProvider";
import { fetchKinerjaPeriods, fetchPerformanceActivities } from "@/features/references/api/referenceApi";
import { fetchKinerjaLookups } from "@/features/kinerja/api/kinerjaApi";
import { KinerjaLookups, KinerjaPeriod, PerformanceActivity } from "@/shared/types";
import "@/features/kinerja/styles/kinerja.css";

const defaultLookups: KinerjaLookups = {
  employees: [], workUnits: [], teams: [], teamStatuses: ["aktif", "arsip"], assignmentStatuses: ["draft", "berjalan", "selesai", "tertunda"], logbookStatuses: ["draft", "dikirim", "disetujui", "revisi"], recommendationStatuses: ["draf", "ditinjau", "direkomendasikan", "ditindaklanjuti", "ditolak"], months: []
};

const toNullableNumber = (value: string) => {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
};

import { createKinerjaPublication, deleteKinerjaPublication, fetchKinerjaPublications, updateKinerjaPublication } from "@/features/kinerja/api/kinerjaBpsApi";
import { KinerjaPublicationPayload, KinerjaPublicationRecord } from "@/shared/types/kinerjaBps";

const initialForm: KinerjaPublicationPayload = {
  periodeId: null,
  jenisOutput: "publikasi",
  namaOutput: "",
  tanggalTarget: "",
  tanggalTerbit: "",
  timKerjaId: null,
  ketuaTimId: null,
  status: "draft",
  tautanFile: "",
  catatan: ""
};

export const KinerjaPublicationPage = () => {
  const toast = useToast();
  const [records, setRecords] = useState<KinerjaPublicationRecord[]>([]);
  const [periods, setPeriods] = useState<KinerjaPeriod[]>([]);
  const [lookups, setLookups] = useState<KinerjaLookups>(defaultLookups);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<KinerjaPublicationRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<KinerjaPublicationRecord | null>(null);
  const [form, setForm] = useState<KinerjaPublicationPayload>(initialForm);

  const loadData = async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const [publicationData, periodData, lookupData] = await Promise.all([
        fetchKinerjaPublications(),
        fetchKinerjaPeriods(),
        fetchKinerjaLookups()
      ]);
      setRecords(publicationData);
      setPeriods(periodData);
      setLookups(lookupData);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || error?.message || "Data publikasi dan BRS belum dapat dimuat.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { void loadData(); }, []);

  const summary = useMemo(() => ({
    total: records.length,
    published: records.filter((item) => item.status === "terbit").length,
    draft: records.filter((item) => item.status === "draft").length
  }), [records]);

  const openCreate = () => { setEditingItem(null); setForm(initialForm); setIsModalOpen(true); };
  const openEdit = (item: KinerjaPublicationRecord) => { setEditingItem(item); setForm({ periodeId: item.periodeId, jenisOutput: item.jenisOutput as KinerjaPublicationPayload["jenisOutput"], namaOutput: item.namaOutput, tanggalTarget: item.tanggalTarget || "", tanggalTerbit: item.tanggalTerbit || "", timKerjaId: item.timKerjaId, ketuaTimId: item.ketuaTimId, status: item.status as KinerjaPublicationPayload["status"], tautanFile: item.tautanFile, catatan: item.catatan }); setIsModalOpen(true); };
  const closeModal = () => { if (!isSaving) { setEditingItem(null); setIsModalOpen(false); setForm(initialForm); } };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      if (editingItem) {
        await updateKinerjaPublication(editingItem.id, form);
        toast.success("Publikasi diperbarui", "Perubahan publikasi atau BRS berhasil disimpan.");
      } else {
        await createKinerjaPublication(form);
        toast.success("Publikasi ditambahkan", "Data publikasi atau BRS berhasil ditambahkan.");
      }
      closeModal();
      await loadData();
    } catch (error: any) {
      toast.error("Gagal menyimpan publikasi", error?.response?.data?.message || error?.message || "Periksa kembali form publikasi.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await deleteKinerjaPublication(deleteTarget.id);
      toast.success("Publikasi dihapus", `${deleteTarget.namaOutput} berhasil dihapus.`);
      setDeleteTarget(null);
      await loadData();
    } catch (error: any) {
      toast.error("Gagal menghapus publikasi", error?.response?.data?.message || error?.message || "Data belum dapat dihapus.");
    } finally {
      setIsDeleting(false);
    }
  };

  if (isLoading && !records.length) {
    return <PageState variant="loading" title="Memuat Publikasi dan BRS" description="Sedang menyiapkan data output diseminasi dan publikasi BPS." />;
  }

  return (
    <div className="page-stack kinerja-page">
      <SectionHeader title="Publikasi dan BRS" description="Kelola daftar publikasi, BRS, dan infografis sebagai output diseminasi BPS Kabupaten Luwu." badge="Fase 6" meta="Blok khusus BPS untuk output publikasi, berita resmi statistik, dan infografis." actions={<button type="button" className="button-primary" onClick={openCreate}>Tambah Publikasi</button>} />
      <div className="stats-grid stats-grid-three">
        <StatsCard title="Total Output" value={summary.total} caption="Publikasi, BRS, dan infografis" />
        <StatsCard title="Sudah Terbit" value={summary.published} caption="Output yang telah dirilis" />
        <StatsCard title="Masih Draft" value={summary.draft} caption="Perlu ditindaklanjuti" />
      </div>
      <div className="panel">
        <div className="panel-heading panel-heading-split"><div><h3>Daftar Publikasi</h3><p>Gunakan daftar ini untuk memantau target terbit, tim kerja, ketua tim, dan tautan output.</p></div></div>
        <DataTable headers={["Output", "Periode", "Tim Kerja", "Target/Terbit", "Status", "Aksi"]} errorMessage={errorMessage} onRetry={() => void loadData()}>
          {records.map((item) => (
            <tr key={item.id}>
              <td><strong>{item.namaOutput}</strong><div className="muted-text">{item.jenisOutput}</div></td>
              <td>{item.periodeName}</td>
              <td><strong>{item.timKerjaName}</strong><div className="muted-text">{item.ketuaTimName}</div></td>
              <td><strong>{item.tanggalTarget || "-"}</strong><div className="muted-text">Terbit: {item.tanggalTerbit || "-"}</div></td>
              <td>{item.status}</td>
              <td>
                <ActionDropdown
                  items={[
                    { label: "Ubah Publikasi", icon: "✎", tone: "primary", onClick: () => openEdit(item) },
                    { label: "Hapus Publikasi", icon: "🗑", tone: "danger", onClick: () => setDeleteTarget(item) }
                  ]}
                />
              </td>
            </tr>
          ))}
        </DataTable>
      </div>
      <FormModal open={isModalOpen} title={editingItem ? "Ubah Publikasi dan BRS" : "Tambah Publikasi dan BRS"} description="Isi jenis output, nama output, tim kerja, target terbit, dan tautan file bila tersedia." onClose={closeModal} isBlocking={isSaving} size="lg">
        <form className="form-grid" onSubmit={(event) => void handleSubmit(event)}>
          <label><span>Periode Kinerja</span><select value={form.periodeId ?? 0} onChange={(event) => setForm((current) => ({ ...current, periodeId: Number(event.target.value) || null }))}><option value={0}>Tanpa periode khusus</option>{periods.map((item) => <option key={item.id} value={item.id}>{`${item.tahun} - ${item.namaPeriode}`}</option>)}</select></label>
          <label><span>Jenis Output</span><select value={form.jenisOutput} onChange={(event) => setForm((current) => ({ ...current, jenisOutput: event.target.value as KinerjaPublicationPayload["jenisOutput"] }))}><option value="publikasi">Publikasi</option><option value="brs">BRS</option><option value="infografis">Infografis</option></select></label>
          <label className="field-full"><span>Nama Output</span><input value={form.namaOutput} onChange={(event) => setForm((current) => ({ ...current, namaOutput: event.target.value }))} required /></label>
          <label><span>Tim Kerja</span><select value={form.timKerjaId ?? 0} onChange={(event) => setForm((current) => ({ ...current, timKerjaId: Number(event.target.value) || null }))}><option value={0}>Pilih tim kerja</option>{lookups.teams.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label><span>Ketua Tim</span><select value={form.ketuaTimId ?? 0} onChange={(event) => setForm((current) => ({ ...current, ketuaTimId: Number(event.target.value) || null }))}><option value={0}>Pilih ketua tim</option>{lookups.employees.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label><span>Tanggal Target</span><input type="date" value={form.tanggalTarget} onChange={(event) => setForm((current) => ({ ...current, tanggalTarget: event.target.value }))} /></label>
          <label><span>Tanggal Terbit</span><input type="date" value={form.tanggalTerbit} onChange={(event) => setForm((current) => ({ ...current, tanggalTerbit: event.target.value }))} /></label>
          <label><span>Status</span><select value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value as KinerjaPublicationPayload["status"] }))}><option value="draft">Draft</option><option value="proses">Proses</option><option value="terbit">Terbit</option><option value="arsip">Arsip</option></select></label>
          <label className="field-full"><span>Tautan File</span><input value={form.tautanFile} onChange={(event) => setForm((current) => ({ ...current, tautanFile: event.target.value }))} placeholder="https://..." /></label>
          <label className="field-full"><span>Catatan</span><textarea rows={3} value={form.catatan} onChange={(event) => setForm((current) => ({ ...current, catatan: event.target.value }))} /></label>
          <div className="form-actions field-full"><button type="button" className="button-secondary" onClick={closeModal} disabled={isSaving}>Batal</button><button type="submit" className="button-primary" disabled={isSaving}>{isSaving ? "Menyimpan..." : "Simpan"}</button></div>
        </form>
      </FormModal>
      <ConfirmationDialog open={Boolean(deleteTarget)} title="Hapus publikasi ini?" description="Data publikasi atau BRS akan dihapus dari daftar." tone="danger" confirmLabel="Hapus" isLoading={isDeleting} onConfirm={() => void handleDelete()} onClose={() => setDeleteTarget(null)} />
    </div>
  );
};
