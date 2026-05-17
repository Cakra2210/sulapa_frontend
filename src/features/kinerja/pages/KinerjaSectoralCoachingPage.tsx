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

import { createKinerjaSectoralCoaching, deleteKinerjaSectoralCoaching, fetchKinerjaSectoralCoachings, updateKinerjaSectoralCoaching } from "@/features/kinerja/api/kinerjaBpsApi";
import { KinerjaSectoralCoachingPayload, KinerjaSectoralCoachingRecord } from "@/shared/types/kinerjaBps";

const initialForm: KinerjaSectoralCoachingPayload = {
  periodeId: null,
  tanggalKegiatan: new Date().toISOString().slice(0, 10),
  opdBinaan: "",
  jenisPembinaan: "",
  materi: "",
  output: "",
  pegawaiId: null,
  tindakLanjut: "",
  status: "draft"
};

export const KinerjaSectoralCoachingPage = () => {
  const toast = useToast();
  const [records, setRecords] = useState<KinerjaSectoralCoachingRecord[]>([]);
  const [periods, setPeriods] = useState<KinerjaPeriod[]>([]);
  const [lookups, setLookups] = useState<KinerjaLookups>(defaultLookups);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<KinerjaSectoralCoachingRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<KinerjaSectoralCoachingRecord | null>(null);
  const [form, setForm] = useState<KinerjaSectoralCoachingPayload>(initialForm);

  const loadData = async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const [coachingData, periodData, lookupData] = await Promise.all([
        fetchKinerjaSectoralCoachings(),
        fetchKinerjaPeriods(),
        fetchKinerjaLookups()
      ]);
      setRecords(coachingData);
      setPeriods(periodData);
      setLookups(lookupData);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || error?.message || "Data pembinaan statistik sektoral belum dapat dimuat.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { void loadData(); }, []);

  const summary = useMemo(() => ({
    total: records.length,
    finished: records.filter((item) => item.status === "selesai").length,
    followup: records.filter((item) => item.status === "tindak_lanjut").length
  }), [records]);

  const openCreate = () => { setEditingItem(null); setForm(initialForm); setIsModalOpen(true); };
  const openEdit = (item: KinerjaSectoralCoachingRecord) => { setEditingItem(item); setForm({ periodeId: item.periodeId, tanggalKegiatan: item.tanggalKegiatan, opdBinaan: item.opdBinaan, jenisPembinaan: item.jenisPembinaan, materi: item.materi, output: item.output, pegawaiId: item.pegawaiId, tindakLanjut: item.tindakLanjut, status: item.status as KinerjaSectoralCoachingPayload["status"] }); setIsModalOpen(true); };
  const closeModal = () => { if (!isSaving) { setEditingItem(null); setIsModalOpen(false); setForm(initialForm); } };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      if (editingItem) {
        await updateKinerjaSectoralCoaching(editingItem.id, form);
        toast.success("Pembinaan diperbarui", "Perubahan pembinaan statistik sektoral berhasil disimpan.");
      } else {
        await createKinerjaSectoralCoaching(form);
        toast.success("Pembinaan ditambahkan", "Data pembinaan statistik sektoral berhasil ditambahkan.");
      }
      closeModal();
      await loadData();
    } catch (error: any) {
      toast.error("Gagal menyimpan pembinaan", error?.response?.data?.message || error?.message || "Periksa kembali form pembinaan statistik sektoral.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await deleteKinerjaSectoralCoaching(deleteTarget.id);
      toast.success("Pembinaan dihapus", `${deleteTarget.opdBinaan} berhasil dihapus.`);
      setDeleteTarget(null);
      await loadData();
    } catch (error: any) {
      toast.error("Gagal menghapus pembinaan", error?.response?.data?.message || error?.message || "Data belum dapat dihapus.");
    } finally {
      setIsDeleting(false);
    }
  };

  if (isLoading && !records.length) {
    return <PageState variant="loading" title="Memuat Pembinaan Statistik Sektoral" description="Sedang menyiapkan data pembinaan untuk OPD binaan." />;
  }

  return (
    <div className="page-stack kinerja-page">
      <SectionHeader title="Pembinaan Statistik Sektoral" description="Kelola kegiatan pembinaan statistik sektoral kepada OPD binaan sebagai bagian fungsi pembinaan BPS Kabupaten Luwu." badge="Fase 6" meta="Blok khusus BPS untuk koordinasi, pembinaan, dan tindak lanjut statistik sektoral di daerah." actions={<button type="button" className="button-primary" onClick={openCreate}>Tambah Pembinaan</button>} />
      <div className="stats-grid stats-grid-three">
        <StatsCard title="Total Kegiatan" value={summary.total} caption="Seluruh pembinaan statistik sektoral" />
        <StatsCard title="Selesai" value={summary.finished} caption="Kegiatan yang telah selesai" />
        <StatsCard title="Perlu Tindak Lanjut" value={summary.followup} caption="Masih perlu aksi lanjutan" />
      </div>
      <div className="panel">
        <div className="panel-heading panel-heading-split"><div><h3>Daftar Pembinaan Statistik Sektoral</h3><p>Catat OPD binaan, materi, output, pegawai pelaksana, dan tindak lanjut tiap kegiatan pembinaan.</p></div></div>
        <DataTable headers={["Tanggal", "OPD Binaan", "Jenis", "Pegawai", "Status", "Aksi"]} errorMessage={errorMessage} onRetry={() => void loadData()}>
          {records.map((item) => (
            <tr key={item.id}>
              <td>{item.tanggalKegiatan}<div className="muted-text">{item.periodeName}</div></td>
              <td><strong>{item.opdBinaan}</strong><div className="muted-text">{item.output || "Tanpa output"}</div></td>
              <td><strong>{item.jenisPembinaan}</strong><div className="muted-text">{item.materi || "Tanpa materi"}</div></td>
              <td>{item.pegawaiName}</td>
              <td>{item.status}</td>
              <td>
                <ActionDropdown
                  items={[
                    { label: "Ubah Pembinaan", icon: "✎", tone: "primary", onClick: () => openEdit(item) },
                    { label: "Hapus Pembinaan", icon: "🗑", tone: "danger", onClick: () => setDeleteTarget(item) }
                  ]}
                />
              </td>
            </tr>
          ))}
        </DataTable>
      </div>
      <FormModal open={isModalOpen} title={editingItem ? "Ubah Pembinaan Statistik Sektoral" : "Tambah Pembinaan Statistik Sektoral"} description="Isi tanggal kegiatan, OPD binaan, materi, output, pegawai pelaksana, dan status kegiatan." onClose={closeModal} isBlocking={isSaving} size="lg">
        <form className="form-grid" onSubmit={(event) => void handleSubmit(event)}>
          <label><span>Periode Kinerja</span><select value={form.periodeId ?? 0} onChange={(event) => setForm((current) => ({ ...current, periodeId: Number(event.target.value) || null }))}><option value={0}>Tanpa periode khusus</option>{periods.map((item) => <option key={item.id} value={item.id}>{`${item.tahun} - ${item.namaPeriode}`}</option>)}</select></label>
          <label><span>Tanggal Kegiatan</span><input type="date" value={form.tanggalKegiatan} onChange={(event) => setForm((current) => ({ ...current, tanggalKegiatan: event.target.value }))} required /></label>
          <label className="field-full"><span>OPD Binaan</span><input value={form.opdBinaan} onChange={(event) => setForm((current) => ({ ...current, opdBinaan: event.target.value }))} required /></label>
          <label><span>Jenis Pembinaan</span><input value={form.jenisPembinaan} onChange={(event) => setForm((current) => ({ ...current, jenisPembinaan: event.target.value }))} required /></label>
          <label><span>Pegawai Pelaksana</span><select value={form.pegawaiId ?? 0} onChange={(event) => setForm((current) => ({ ...current, pegawaiId: Number(event.target.value) || null }))}><option value={0}>Pilih pegawai</option>{lookups.employees.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label className="field-full"><span>Materi</span><textarea rows={3} value={form.materi} onChange={(event) => setForm((current) => ({ ...current, materi: event.target.value }))} /></label>
          <label className="field-full"><span>Output</span><textarea rows={2} value={form.output} onChange={(event) => setForm((current) => ({ ...current, output: event.target.value }))} /></label>
          <label className="field-full"><span>Tindak Lanjut</span><textarea rows={3} value={form.tindakLanjut} onChange={(event) => setForm((current) => ({ ...current, tindakLanjut: event.target.value }))} /></label>
          <label><span>Status</span><select value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value as KinerjaSectoralCoachingPayload["status"] }))}><option value="draft">Draft</option><option value="selesai">Selesai</option><option value="tindak_lanjut">Tindak Lanjut</option></select></label>
          <div className="form-actions field-full"><button type="button" className="button-secondary" onClick={closeModal} disabled={isSaving}>Batal</button><button type="submit" className="button-primary" disabled={isSaving}>{isSaving ? "Menyimpan..." : "Simpan"}</button></div>
        </form>
      </FormModal>
      <ConfirmationDialog open={Boolean(deleteTarget)} title="Hapus pembinaan ini?" description="Data pembinaan statistik sektoral akan dihapus dari daftar." tone="danger" confirmLabel="Hapus" isLoading={isDeleting} onConfirm={() => void handleDelete()} onClose={() => setDeleteTarget(null)} />
    </div>
  );
};
