import { FormEvent, useEffect, useMemo, useState } from "react";
import { createKinerjaFieldMonitoring, deleteKinerjaFieldMonitoring, fetchKinerjaFieldMonitorings, updateKinerjaFieldMonitoring } from "@/features/kinerja/api/kinerjaBpsApi";
import { fetchKinerjaLookups } from "@/features/kinerja/api/kinerjaApi";
import { fetchKinerjaPeriods, fetchPerformanceActivities } from "@/features/references/api/referenceApi";
import { ConfirmationDialog } from "@/shared/components/ConfirmationDialog";
import { ActionDropdown } from "@/shared/components/ActionDropdown";
import { DataTable } from "@/shared/components/DataTable";
import { FormModal } from "@/shared/components/FormModal";
import { PageState } from "@/shared/components/PageState";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { StatsCard } from "@/shared/components/StatsCard";
import { useToast } from "@/shared/components/ToastProvider";
import { KinerjaLookups, KinerjaPeriod, PerformanceActivity } from "@/shared/types";
import { KinerjaFieldMonitoringPayload, KinerjaFieldMonitoringRecord } from "@/shared/types/kinerjaBps";
import "@/features/kinerja/styles/kinerja.css";

const currentYear = new Date().getFullYear();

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

const toNullableNumber = (value: string) => {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
};

const initialForm: KinerjaFieldMonitoringPayload = {
  periodeId: null,
  kegiatanId: null,
  wilayah: "",
  jumlahTarget: null,
  jumlahSelesai: null,
  jumlahError: null,
  jumlahRevisit: null,
  catatan: "",
  tanggalUpdate: new Date().toISOString().slice(0, 10),
  status: "aktif"
};

export const KinerjaFieldMonitoringPage = () => {
  const toast = useToast();
  const [lookups, setLookups] = useState<KinerjaLookups>(defaultLookups);
  const [records, setRecords] = useState<KinerjaFieldMonitoringRecord[]>([]);
  const [periods, setPeriods] = useState<KinerjaPeriod[]>([]);
  const [activities, setActivities] = useState<PerformanceActivity[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<KinerjaFieldMonitoringRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<KinerjaFieldMonitoringRecord | null>(null);
  const [form, setForm] = useState<KinerjaFieldMonitoringPayload>(initialForm);
  const [yearFilter, setYearFilter] = useState(currentYear);
  const [monthFilter, setMonthFilter] = useState(0);
  const [teamFilter, setTeamFilter] = useState(0);
  const [employeeFilter, setEmployeeFilter] = useState(0);

  const yearOptions = useMemo(() => {
    const years = Array.isArray(lookups.years) ? lookups.years.filter((item) => Number.isFinite(item)) : [];
    return years.length ? years : [currentYear];
  }, [lookups.years]);

  const loadLookups = async () => {
    try {
      const lookupData = await fetchKinerjaLookups();
      setLookups(lookupData);
      if (Array.isArray(lookupData.years) && lookupData.years.length && !lookupData.years.includes(yearFilter)) {
        setYearFilter(lookupData.years[0]);
      }
    } catch {
      setLookups(defaultLookups);
    }
  };

  const loadReferenceData = async () => {
    try {
      const [periodData, activityData] = await Promise.all([fetchKinerjaPeriods(), fetchPerformanceActivities()]);
      setPeriods(periodData);
      setActivities(activityData);
    } catch {
      setPeriods([]);
      setActivities([]);
    }
  };

  const loadData = async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const monitoringData = await fetchKinerjaFieldMonitorings({
        year: yearFilter || undefined,
        month: monthFilter || undefined,
        teamId: teamFilter || undefined,
        employeeId: employeeFilter || undefined
      });
      setRecords(monitoringData);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || error?.message || "Data monitoring pendataan belum dapat dimuat.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void Promise.all([loadLookups(), loadReferenceData()]);
  }, []);

  useEffect(() => {
    void loadData();
  }, [yearFilter, monthFilter, teamFilter, employeeFilter]);

  const summary = useMemo(() => {
    const totalTarget = records.reduce((total, item) => total + (item.jumlahTarget || 0), 0);
    const totalDone = records.reduce((total, item) => total + (item.jumlahSelesai || 0), 0);
    const totalError = records.reduce((total, item) => total + (item.jumlahError || 0), 0);
    return { total: records.length, totalTarget, totalDone, totalError };
  }, [records]);

  const openCreate = () => {
    setEditingItem(null);
    setForm(initialForm);
    setIsModalOpen(true);
  };

  const openEdit = (item: KinerjaFieldMonitoringRecord) => {
    setEditingItem(item);
    setForm({
      periodeId: item.periodeId,
      kegiatanId: item.kegiatanId,
      wilayah: item.wilayah,
      jumlahTarget: item.jumlahTarget,
      jumlahSelesai: item.jumlahSelesai,
      jumlahError: item.jumlahError,
      jumlahRevisit: item.jumlahRevisit,
      catatan: item.catatan,
      tanggalUpdate: item.tanggalUpdate,
      status: item.status as KinerjaFieldMonitoringPayload["status"]
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    if (!isSaving) {
      setEditingItem(null);
      setForm(initialForm);
      setIsModalOpen(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      if (editingItem) {
        await updateKinerjaFieldMonitoring(editingItem.id, form);
        toast.success("Monitoring pendataan diperbarui", "Perubahan monitoring pendataan berhasil disimpan.");
      } else {
        await createKinerjaFieldMonitoring(form);
        toast.success("Monitoring pendataan ditambahkan", "Data monitoring pendataan berhasil ditambahkan.");
      }
      closeModal();
      await loadData();
    } catch (error: any) {
      toast.error("Gagal menyimpan monitoring pendataan", error?.response?.data?.message || error?.message || "Periksa kembali form monitoring pendataan.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await deleteKinerjaFieldMonitoring(deleteTarget.id);
      toast.success("Monitoring pendataan dihapus", `${deleteTarget.wilayah} berhasil dihapus.`);
      setDeleteTarget(null);
      await loadData();
    } catch (error: any) {
      toast.error("Gagal menghapus monitoring pendataan", error?.response?.data?.message || error?.message || "Data belum dapat dihapus.");
    } finally {
      setIsDeleting(false);
    }
  };

  if (isLoading && !records.length) {
    return <PageState variant="loading" title="Memuat Monitoring Pendataan" description="Sedang menyiapkan data monitoring kegiatan pendataan lapangan." />;
  }

  return (
    <div className="page-stack kinerja-page">
      <SectionHeader
        title="Monitoring Pendataan"
        description="Pantau progres pendataan lapangan per kegiatan, wilayah, dan update pelaksanaan sebagai bagian kontrol kualitas statistik lapangan."
        badge="Fase 6"
        meta="Filter utama disamakan dengan dashboard. Pemilahan tim kerja dan pegawai mengikuti penugasan yang terhubung dengan kegiatan monitoring."
        actions={<button type="button" className="button-primary" onClick={openCreate}>Tambah Monitoring</button>}
      />
      <div className="stats-grid stats-grid-four">
        <StatsCard title="Total Baris" value={summary.total} caption="Seluruh catatan monitoring" />
        <StatsCard title="Target" value={summary.totalTarget} caption="Akumulasi target pendataan" />
        <StatsCard title="Selesai" value={summary.totalDone} caption="Akumulasi realisasi pendataan" />
        <StatsCard title="Error" value={summary.totalError} caption="Akumulasi temuan error" />
      </div>
      <div className="panel">
        <div className="panel-heading panel-heading-split">
          <div>
            <h3>Filter Monitoring Pendataan</h3>
            <p>Gunakan filter tahun, bulan, tim kerja, dan nama pegawai untuk menyamakan pola penyaringan dengan halaman monitoring lain.</p>
          </div>
        </div>
        <div className="kinerja-toolbar kinerja-toolbar-wide">
          <label>
            <span>Tahun</span>
            <select value={yearFilter} onChange={(event) => setYearFilter(Number(event.target.value) || currentYear)}>
              {yearOptions.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </label>
          <label>
            <span>Bulan</span>
            <select value={monthFilter} onChange={(event) => setMonthFilter(Number(event.target.value))}>
              <option value={0}>Seluruh Bulan</option>
              {lookups.months.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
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
        </div>
        <DataTable headers={["Tanggal", "Kegiatan", "Wilayah", "Target/Selesai", "Error/Revisit", "Status", "Aksi"]} errorMessage={errorMessage} onRetry={() => void loadData()}>
          {records.map((item) => (
            <tr key={item.id}>
              <td>{item.tanggalUpdate}<div className="muted-text">{item.periodeName}</div></td>
              <td><strong>{item.kegiatanName}</strong><div className="muted-text">{item.catatan || "Tanpa catatan"}</div></td>
              <td>{item.wilayah}</td>
              <td><strong>{item.jumlahSelesai ?? 0}</strong><div className="muted-text">Target: {item.jumlahTarget ?? 0}</div></td>
              <td><strong>{item.jumlahError ?? 0}</strong><div className="muted-text">Revisit: {item.jumlahRevisit ?? 0}</div></td>
              <td>{item.status}</td>
              <td>
                <ActionDropdown
                  items={[
                    { label: "Ubah Monitoring", icon: "✎", tone: "primary", onClick: () => openEdit(item) },
                    { label: "Hapus Monitoring", icon: "🗑", tone: "danger", onClick: () => setDeleteTarget(item) }
                  ]}
                />
              </td>
            </tr>
          ))}
        </DataTable>
      </div>
      <FormModal open={isModalOpen} title={editingItem ? "Ubah Monitoring Pendataan" : "Tambah Monitoring Pendataan"} description="Isi kegiatan, wilayah, target, realisasi, error, revisit, dan tanggal update lapangan." onClose={closeModal} isBlocking={isSaving} size="lg">
        <form className="form-grid" onSubmit={(event) => void handleSubmit(event)}>
          <label><span>Periode Kinerja</span><select value={form.periodeId ?? 0} onChange={(event) => setForm((current) => ({ ...current, periodeId: Number(event.target.value) || null }))}><option value={0}>Tanpa periode khusus</option>{periods.map((item) => <option key={item.id} value={item.id}>{`${item.tahun} - ${item.namaPeriode}`}</option>)}</select></label>
          <label><span>Tanggal Update</span><input type="date" value={form.tanggalUpdate} onChange={(event) => setForm((current) => ({ ...current, tanggalUpdate: event.target.value }))} required /></label>
          <label className="field-full"><span>Kegiatan</span><select value={form.kegiatanId ?? 0} onChange={(event) => setForm((current) => ({ ...current, kegiatanId: Number(event.target.value) || null }))}><option value={0}>Pilih kegiatan</option>{activities.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label className="field-full"><span>Wilayah</span><input value={form.wilayah} onChange={(event) => setForm((current) => ({ ...current, wilayah: event.target.value }))} required /></label>
          <label><span>Jumlah Target</span><input type="number" min={0} value={form.jumlahTarget ?? ""} onChange={(event) => setForm((current) => ({ ...current, jumlahTarget: toNullableNumber(event.target.value) }))} /></label>
          <label><span>Jumlah Selesai</span><input type="number" min={0} value={form.jumlahSelesai ?? ""} onChange={(event) => setForm((current) => ({ ...current, jumlahSelesai: toNullableNumber(event.target.value) }))} /></label>
          <label><span>Jumlah Error</span><input type="number" min={0} value={form.jumlahError ?? ""} onChange={(event) => setForm((current) => ({ ...current, jumlahError: toNullableNumber(event.target.value) }))} /></label>
          <label><span>Jumlah Revisit</span><input type="number" min={0} value={form.jumlahRevisit ?? ""} onChange={(event) => setForm((current) => ({ ...current, jumlahRevisit: toNullableNumber(event.target.value) }))} /></label>
          <label><span>Status</span><select value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value as KinerjaFieldMonitoringPayload["status"] }))}><option value="aktif">Aktif</option><option value="selesai">Selesai</option><option value="arsip">Arsip</option></select></label>
          <label className="field-full"><span>Catatan</span><textarea rows={3} value={form.catatan} onChange={(event) => setForm((current) => ({ ...current, catatan: event.target.value }))} /></label>
          <div className="form-actions field-full"><button type="button" className="button-secondary" onClick={closeModal} disabled={isSaving}>Batal</button><button type="submit" className="button-primary" disabled={isSaving}>{isSaving ? "Menyimpan..." : "Simpan"}</button></div>
        </form>
      </FormModal>
      <ConfirmationDialog open={Boolean(deleteTarget)} title="Hapus monitoring pendataan ini?" description="Data monitoring pendataan akan dihapus dari daftar." tone="danger" confirmLabel="Hapus" isLoading={isDeleting} onConfirm={() => void handleDelete()} onClose={() => setDeleteTarget(null)} />
    </div>
  );
};
