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

import { createKinerjaPstService, deleteKinerjaPstService, fetchKinerjaPstServices, updateKinerjaPstService } from "@/features/kinerja/api/kinerjaBpsApi";
import { KinerjaPstServicePayload, KinerjaPstServiceRecord } from "@/shared/types/kinerjaBps";

const initialForm: KinerjaPstServicePayload = {
  periodeId: null,
  tanggalLayanan: new Date().toISOString().slice(0, 10),
  pegawaiId: null,
  jenisLayanan: "Layanan data",
  namaPengguna: "",
  instansi: "",
  topikData: "",
  kanalLayanan: "Tatap muka",
  durasiMenit: null,
  statusSelesai: "draft",
  catatan: ""
};

export const KinerjaPstServicePage = () => {
  const toast = useToast();
  const [records, setRecords] = useState<KinerjaPstServiceRecord[]>([]);
  const [periods, setPeriods] = useState<KinerjaPeriod[]>([]);
  const [lookups, setLookups] = useState<KinerjaLookups>(defaultLookups);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<KinerjaPstServiceRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<KinerjaPstServiceRecord | null>(null);
  const [form, setForm] = useState<KinerjaPstServicePayload>(initialForm);

  const loadData = async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const [pstData, periodData, lookupData] = await Promise.all([
        fetchKinerjaPstServices(),
        fetchKinerjaPeriods(),
        fetchKinerjaLookups()
      ]);
      setRecords(pstData);
      setPeriods(periodData);
      setLookups(lookupData);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || error?.message || "Data layanan PST belum dapat dimuat.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { void loadData(); }, []);

  const summary = useMemo(() => ({
    total: records.length,
    closed: records.filter((item) => item.statusSelesai === "selesai" || item.statusSelesai === "ditutup").length,
    avgDuration: records.length ? Math.round(records.reduce((total, item) => total + (item.durasiMenit || 0), 0) / records.length) : 0
  }), [records]);

  const openCreate = () => { setEditingItem(null); setForm(initialForm); setIsModalOpen(true); };
  const openEdit = (item: KinerjaPstServiceRecord) => { setEditingItem(item); setForm({ periodeId: item.periodeId, tanggalLayanan: item.tanggalLayanan, pegawaiId: item.pegawaiId, jenisLayanan: item.jenisLayanan, namaPengguna: item.namaPengguna, instansi: item.instansi, topikData: item.topikData, kanalLayanan: item.kanalLayanan, durasiMenit: item.durasiMenit, statusSelesai: item.statusSelesai as KinerjaPstServicePayload["statusSelesai"], catatan: item.catatan }); setIsModalOpen(true); };
  const closeModal = () => { if (!isSaving) { setIsModalOpen(false); setEditingItem(null); setForm(initialForm); } };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      if (editingItem) {
        await updateKinerjaPstService(editingItem.id, form);
        toast.success("Layanan PST diperbarui", "Perubahan layanan PST berhasil disimpan.");
      } else {
        await createKinerjaPstService(form);
        toast.success("Layanan PST ditambahkan", "Data layanan PST berhasil dicatat.");
      }
      closeModal();
      await loadData();
    } catch (error: any) {
      toast.error("Gagal menyimpan layanan PST", error?.response?.data?.message || error?.message || "Periksa kembali form layanan PST.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await deleteKinerjaPstService(deleteTarget.id);
      toast.success("Layanan PST dihapus", `${deleteTarget.namaPengguna} berhasil dihapus.`);
      setDeleteTarget(null);
      await loadData();
    } catch (error: any) {
      toast.error("Gagal menghapus layanan PST", error?.response?.data?.message || error?.message || "Data belum dapat dihapus.");
    } finally {
      setIsDeleting(false);
    }
  };

  if (isLoading && !records.length) {
    return <PageState variant="loading" title="Memuat Layanan PST" description="Sedang menyiapkan data layanan PST BPS Kabupaten Luwu." />;
  }

  return (
    <div className="page-stack kinerja-page">
      <SectionHeader title="Layanan PST" description="Kelola catatan layanan Pelayanan Statistik Terpadu untuk permintaan data, konsultasi statistik, dan layanan pengguna data." badge="Fase 6" meta="Blok khusus BPS untuk layanan data, konsultasi statistik, dan interaksi pengguna di PST." actions={<button type="button" className="button-primary" onClick={openCreate}>Tambah Layanan PST</button>} />
      <div className="stats-grid stats-grid-three">
        <StatsCard title="Total Layanan" value={summary.total} caption="Seluruh catatan layanan PST" />
        <StatsCard title="Selesai/Ditutup" value={summary.closed} caption="Layanan yang sudah final" />
        <StatsCard title="Rata-rata Durasi" value={summary.avgDuration} caption="Menit per layanan" />
      </div>
      <div className="panel">
        <div className="panel-heading panel-heading-split"><div><h3>Daftar Layanan PST</h3><p>Pantau jenis layanan, topik data, durasi, dan status penyelesaian tiap layanan.</p></div></div>
        <DataTable headers={["Tanggal", "Petugas", "Pengguna", "Topik", "Kanal", "Status", "Aksi"]} errorMessage={errorMessage} onRetry={() => void loadData()}>
          {records.map((item) => (
            <tr key={item.id}>
              <td>{item.tanggalLayanan}<div className="muted-text">{item.periodeName}</div></td>
              <td><strong>{item.pegawaiName}</strong><div className="muted-text">{item.jenisLayanan}</div></td>
              <td><strong>{item.namaPengguna}</strong><div className="muted-text">{item.instansi || "-"}</div></td>
              <td><strong>{item.topikData || "-"}</strong><div className="muted-text">{item.catatan || "Tanpa catatan"}</div></td>
              <td>{item.kanalLayanan || "-"}<div className="muted-text">{item.durasiMenit ?? 0} menit</div></td>
              <td>{item.statusSelesai}</td>
              <td>
                <ActionDropdown
                  items={[
                    { label: "Ubah Layanan", icon: "✎", tone: "primary", onClick: () => openEdit(item) },
                    { label: "Hapus Layanan", icon: "🗑", tone: "danger", onClick: () => setDeleteTarget(item) }
                  ]}
                />
              </td>
            </tr>
          ))}
        </DataTable>
      </div>
      <FormModal open={isModalOpen} title={editingItem ? "Ubah Layanan PST" : "Tambah Layanan PST"} description="Isi tanggal layanan, petugas, jenis layanan, pengguna data, serta detail topik dan kanal layanan." onClose={closeModal} isBlocking={isSaving} size="lg">
        <form className="form-grid" onSubmit={(event) => void handleSubmit(event)}>
          <label><span>Periode Kinerja</span><select value={form.periodeId ?? 0} onChange={(event) => setForm((current) => ({ ...current, periodeId: Number(event.target.value) || null }))}><option value={0}>Tanpa periode khusus</option>{periods.map((item) => <option key={item.id} value={item.id}>{`${item.tahun} - ${item.namaPeriode}`}</option>)}</select></label>
          <label><span>Tanggal Layanan</span><input type="date" value={form.tanggalLayanan} onChange={(event) => setForm((current) => ({ ...current, tanggalLayanan: event.target.value }))} required /></label>
          <label><span>Petugas PST</span><select value={form.pegawaiId ?? 0} onChange={(event) => setForm((current) => ({ ...current, pegawaiId: Number(event.target.value) || null }))}><option value={0}>Pilih petugas</option>{lookups.employees.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label><span>Jenis Layanan</span><input value={form.jenisLayanan} onChange={(event) => setForm((current) => ({ ...current, jenisLayanan: event.target.value }))} required /></label>
          <label><span>Nama Pengguna</span><input value={form.namaPengguna} onChange={(event) => setForm((current) => ({ ...current, namaPengguna: event.target.value }))} required /></label>
          <label><span>Instansi</span><input value={form.instansi} onChange={(event) => setForm((current) => ({ ...current, instansi: event.target.value }))} /></label>
          <label className="field-full"><span>Topik Data</span><input value={form.topikData} onChange={(event) => setForm((current) => ({ ...current, topikData: event.target.value }))} /></label>
          <label><span>Kanal Layanan</span><input value={form.kanalLayanan} onChange={(event) => setForm((current) => ({ ...current, kanalLayanan: event.target.value }))} /></label>
          <label><span>Durasi (menit)</span><input type="number" min={0} value={form.durasiMenit ?? ""} onChange={(event) => setForm((current) => ({ ...current, durasiMenit: toNullableNumber(event.target.value) }))} /></label>
          <label><span>Status</span><select value={form.statusSelesai} onChange={(event) => setForm((current) => ({ ...current, statusSelesai: event.target.value as KinerjaPstServicePayload["statusSelesai"] }))}><option value="draft">Draft</option><option value="selesai">Selesai</option><option value="ditutup">Ditutup</option></select></label>
          <label className="field-full"><span>Catatan</span><textarea rows={3} value={form.catatan} onChange={(event) => setForm((current) => ({ ...current, catatan: event.target.value }))} /></label>
          <div className="form-actions field-full"><button type="button" className="button-secondary" onClick={closeModal} disabled={isSaving}>Batal</button><button type="submit" className="button-primary" disabled={isSaving}>{isSaving ? "Menyimpan..." : "Simpan"}</button></div>
        </form>
      </FormModal>
      <ConfirmationDialog open={Boolean(deleteTarget)} title="Hapus layanan PST ini?" description="Data yang dihapus tidak bisa dikembalikan dari halaman ini." tone="danger" confirmLabel="Hapus" isLoading={isDeleting} onConfirm={() => void handleDelete()} onClose={() => setDeleteTarget(null)} />
    </div>
  );
};
