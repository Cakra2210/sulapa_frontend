import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  approveKinerjaDialogAwal,
  createKinerjaDialogAwal,
  fetchKinerjaDialogAwal,
  fetchKinerjaLookups,
  updateKinerjaDialogAwal
} from "@/features/kinerja/api/kinerjaApi";
import { fetchKinerjaPeriods } from "@/features/references/api/referenceApi";
import { ActionDropdown } from "@/shared/components/ActionDropdown";
import { DataTable } from "@/shared/components/DataTable";
import { FormModal } from "@/shared/components/FormModal";
import { InlineNotice } from "@/shared/components/InlineNotice";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { useToast } from "@/shared/components/ToastProvider";
import { KinerjaDialogAwalPayload, KinerjaDialogAwalRecord, KinerjaLookupOption, KinerjaPeriod } from "@/shared/types";
import { buildYearOptions, getMonthNumberFromDate, MONTH_OPTIONS } from "@/features/kinerja/utils/filterUtils";

const initialForm: KinerjaDialogAwalPayload = {
  periodeId: 0,
  pegawaiId: 0,
  penilaiPegawaiId: 0,
  ringkasanTarget: "",
  ekspektasiHasil: "",
  ekspektasiPerilaku: "",
  risiko: "",
  dukunganDibutuhkan: "",
  catatanDialog: ""
};

const statusLabel = (value: string) => ({ draft: "Draft", diajukan: "Diajukan", disetujui: "Disetujui" }[value] || value || "-");

export const KinerjaDialogAwalPage = () => {
  const toast = useToast();
  const currentYear = new Date().getFullYear();
  const [records, setRecords] = useState<KinerjaDialogAwalRecord[]>([]);
  const [periods, setPeriods] = useState<KinerjaPeriod[]>([]);
  const [employees, setEmployees] = useState<KinerjaLookupOption[]>([]);
  const [form, setForm] = useState<KinerjaDialogAwalPayload>(initialForm);
  const [selectedRecord, setSelectedRecord] = useState<KinerjaDialogAwalRecord | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [search, setSearch] = useState("");
  const [yearFilter, setYearFilter] = useState(currentYear);
  const [monthFilter, setMonthFilter] = useState(0);
  const [employeeFilter, setEmployeeFilter] = useState(0);
  const [statusFilter, setStatusFilter] = useState("semua");

  useEffect(() => { void loadData(); }, []);

  const yearOptions = useMemo(() => buildYearOptions(periods.map((item) => item.tahun), currentYear), [currentYear, periods]);
  const filteredRecords = useMemo(() => records.filter((item) => {
    const period = periods.find((periodItem) => periodItem.id === item.periodeId) || null;
    const itemYear = period?.tahun || 0;
    const itemMonth = getMonthNumberFromDate(period?.tanggalMulai) || 0;
    const keyword = search.trim().toLowerCase();
    if (yearFilter && itemYear && itemYear !== yearFilter) return false;
    if (monthFilter && itemMonth !== monthFilter) return false;
    if (employeeFilter && item.pegawaiId !== employeeFilter) return false;
    if (statusFilter !== "semua" && item.status !== statusFilter) return false;
    if (!keyword) return true;
    return `${item.pegawaiNama} ${item.penilaiNama} ${item.ringkasanTarget} ${item.catatanDialog}`.toLowerCase().includes(keyword);
  }), [records, periods, yearFilter, monthFilter, employeeFilter, statusFilter, search]);

  const approvedCount = useMemo(() => filteredRecords.filter((item) => item.status === "disetujui").length, [filteredRecords]);

  const loadData = async () => {
    try {
      setIsLoading(true);
      setErrorMessage("");
      const [dialogData, periodData, lookups] = await Promise.all([
        fetchKinerjaDialogAwal(),
        fetchKinerjaPeriods(),
        fetchKinerjaLookups()
      ]);
      setRecords(Array.isArray(dialogData) ? dialogData : []);
      setPeriods(Array.isArray(periodData) ? periodData : []);
      setEmployees(Array.isArray(lookups?.employees) ? lookups.employees : []);
    } catch (error: any) {
      console.error(error);
      setErrorMessage(error?.response?.data?.message || "Data dialog awal belum dapat dimuat.");
      setRecords([]);
    } finally {
      setIsLoading(false);
    }
  };

  const openAddForm = () => {
    setSelectedRecord(null);
    setForm({ ...initialForm, periodeId: periods[0]?.id || 0 });
    setIsFormOpen(true);
  };

  const resetForm = () => {
    if (!isSubmitting) {
      setSelectedRecord(null);
      setForm(initialForm);
      setIsFormOpen(false);
    }
  };

  const handleEdit = (record: KinerjaDialogAwalRecord) => {
    setSelectedRecord(record);
    setForm({
      periodeId: record.periodeId,
      pegawaiId: record.pegawaiId,
      penilaiPegawaiId: record.penilaiPegawaiId,
      ringkasanTarget: record.ringkasanTarget,
      ekspektasiHasil: record.ekspektasiHasil,
      ekspektasiPerilaku: record.ekspektasiPerilaku,
      risiko: record.risiko,
      dukunganDibutuhkan: record.dukunganDibutuhkan,
      catatanDialog: record.catatanDialog,
      status: record.status as any
    });
    setIsFormOpen(true);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    try {
      if (selectedRecord) {
        await updateKinerjaDialogAwal(selectedRecord.id, form);
        toast.success("Dialog awal diperbarui", `${selectedRecord.pegawaiNama} berhasil diperbarui.`);
      } else {
        await createKinerjaDialogAwal(form);
        toast.success("Dialog awal ditambahkan", "Dialog awal kinerja berhasil ditambahkan.");
      }
      await loadData();
      resetForm();
    } catch (error: any) {
      toast.error("Simpan dialog awal gagal", error?.response?.data?.message || "Gagal menyimpan dialog awal.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleApprove = async (record: KinerjaDialogAwalRecord) => {
    try {
      await approveKinerjaDialogAwal(record.id);
      toast.success("Dialog awal disetujui", `${record.pegawaiNama} berhasil disetujui.`);
      await loadData();
    } catch (error: any) {
      toast.error("Persetujuan dialog awal gagal", error?.response?.data?.message || "Gagal menyetujui dialog awal.");
    }
  };

  return (
    <div className="page-stack">
      <SectionHeader
        title="Dialog Awal"
        description="Catat ekspektasi hasil dan perilaku kerja di awal periode sebagai dasar dialog kinerja antara pegawai dan penilai."
        badge="Perencanaan Kinerja"
        meta="Dialog awal membantu menyamakan target, risiko, dukungan, dan catatan kinerja sejak awal periode."
        actions={<button className="button-primary" onClick={openAddForm}>Tambah Dialog Awal</button>}
      />

      {errorMessage ? <InlineNotice tone="danger" title="Data dialog awal belum dapat dimuat" actionLabel="Muat ulang" onAction={() => void loadData()}>{errorMessage}</InlineNotice> : null}

      <div className="stats-grid">
        <div className="stats-card"><span className="stats-label">Total dialog</span><strong>{records.length}</strong><small>Jumlah dialog awal yang tersimpan.</small></div>
        <div className="stats-card"><span className="stats-label">Sudah disetujui</span><strong>{approvedCount}</strong><small>Dialog awal yang sudah disetujui penilai.</small></div>
        <div className="stats-card"><span className="stats-label">Pegawai aktif</span><strong>{employees.length}</strong><small>Jumlah pegawai yang dapat mengikuti dialog awal.</small></div>
      </div>

      <div className="panel">
        <div className="panel-heading"><h3>Daftar Dialog Awal</h3><p>Gunakan filter tahun, bulan, nama pegawai, status, dan pencarian untuk menyaring dialog awal.</p></div>
        <div className="kinerja-toolbar kinerja-toolbar-wide">
          <label><span>Tahun</span><select value={yearFilter} onChange={(event) => setYearFilter(Number(event.target.value) || currentYear)}>{yearOptions.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
          <label><span>Bulan</span><select value={monthFilter} onChange={(event) => setMonthFilter(Number(event.target.value))}><option value={0}>Seluruh Bulan</option>{MONTH_OPTIONS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
          <label><span>Nama Pegawai</span><select value={employeeFilter} onChange={(event) => setEmployeeFilter(Number(event.target.value))}><option value={0}>Seluruh Pegawai</option>{employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.name}</option>)}</select></label>
          <label><span>Status</span><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="semua">Semua Status</option><option value="draft">Draft</option><option value="diajukan">Diajukan</option><option value="disetujui">Disetujui</option></select></label>
          <label><span>Pencarian</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari pegawai, penilai, target, atau catatan" /></label>
        </div>
        <DataTable headers={["Pegawai", "Penilai", "Periode", "Ringkasan Target", "Status", "Aksi"]} isLoading={isLoading} emptyMessage="Belum ada data dialog awal." errorMessage={errorMessage} onRetry={() => void loadData()}>
          {filteredRecords.map((record) => (
            <tr key={record.id}>
              <td>{record.pegawaiNama}</td>
              <td>{record.penilaiNama}</td>
              <td>{record.periodeNama || "-"}</td>
              <td>{record.ringkasanTarget || "-"}</td>
              <td>{statusLabel(record.status)}</td>
              <td>
                <ActionDropdown
                  items={[
                    { label: "Ubah Dialog", icon: "✎", tone: "primary", onClick: () => handleEdit(record) },
                    ...(record.status !== "disetujui" ? [{ label: "Setujui Dialog", icon: "✓", tone: "success" as const, onClick: () => void handleApprove(record) }] : [])
                  ]}
                />
              </td>
            </tr>
          ))}
        </DataTable>
      </div>

      <FormModal open={isFormOpen} title={selectedRecord ? "Ubah Dialog Awal" : "Tambah Dialog Awal"} description="Isi periode, pegawai, penilai, ringkasan target, ekspektasi, risiko, dukungan, dan catatan dialog." onClose={resetForm} isBlocking={isSubmitting} size="xl">
        <form className="form-grid" onSubmit={(event) => void handleSubmit(event)}>
          <label><span>Periode Kinerja</span><select value={form.periodeId} onChange={(event) => setForm((current) => ({ ...current, periodeId: Number(event.target.value) }))} required><option value="0">Pilih periode</option>{periods.map((period) => <option key={period.id} value={period.id}>{period.namaPeriode}</option>)}</select></label>
          <label><span>Pegawai</span><select value={form.pegawaiId} onChange={(event) => setForm((current) => ({ ...current, pegawaiId: Number(event.target.value) }))} required><option value="0">Pilih pegawai</option>{employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.name}</option>)}</select></label>
          <label><span>Penilai</span><select value={form.penilaiPegawaiId} onChange={(event) => setForm((current) => ({ ...current, penilaiPegawaiId: Number(event.target.value) }))} required><option value="0">Pilih penilai</option>{employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.name}</option>)}</select></label>
          <label><span>Status</span><select value={form.status || "draft"} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value as any }))}><option value="draft">Draft</option><option value="diajukan">Diajukan</option></select></label>
          <label className="field-full"><span>Ringkasan Target</span><textarea rows={3} value={form.ringkasanTarget} onChange={(event) => setForm((current) => ({ ...current, ringkasanTarget: event.target.value }))} /></label>
          <label className="field-full"><span>Ekspektasi Hasil</span><textarea rows={3} value={form.ekspektasiHasil} onChange={(event) => setForm((current) => ({ ...current, ekspektasiHasil: event.target.value }))} /></label>
          <label className="field-full"><span>Ekspektasi Perilaku</span><textarea rows={3} value={form.ekspektasiPerilaku} onChange={(event) => setForm((current) => ({ ...current, ekspektasiPerilaku: event.target.value }))} /></label>
          <label className="field-full"><span>Risiko</span><textarea rows={3} value={form.risiko} onChange={(event) => setForm((current) => ({ ...current, risiko: event.target.value }))} /></label>
          <label className="field-full"><span>Dukungan yang Dibutuhkan</span><textarea rows={3} value={form.dukunganDibutuhkan} onChange={(event) => setForm((current) => ({ ...current, dukunganDibutuhkan: event.target.value }))} /></label>
          <label className="field-full"><span>Catatan Dialog</span><textarea rows={3} value={form.catatanDialog} onChange={(event) => setForm((current) => ({ ...current, catatanDialog: event.target.value }))} /></label>
          <div className="field-full modal-actions modal-actions-inline"><button type="button" className="button-secondary" onClick={resetForm} disabled={isSubmitting}>Batal</button><button type="submit" className="button-primary" disabled={isSubmitting}>{isSubmitting ? "Menyimpan..." : selectedRecord ? "Simpan Perubahan" : "Simpan Dialog Awal"}</button></div>
        </form>
      </FormModal>
    </div>
  );
};
