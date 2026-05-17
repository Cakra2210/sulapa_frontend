import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  createKinerjaIkuSatker,
  deleteKinerjaIkuSatker,
  fetchKinerjaIkuSatker,
  fetchKinerjaLookups,
  updateKinerjaIkuSatker
} from "@/features/kinerja/api/kinerjaApi";
import { fetchKinerjaPeriods, fetchKinerjaUnits } from "@/features/references/api/referenceApi";
import { ConfirmationDialog } from "@/shared/components/ConfirmationDialog";
import { ActionDropdown } from "@/shared/components/ActionDropdown";
import { DataTable } from "@/shared/components/DataTable";
import { FormModal } from "@/shared/components/FormModal";
import { InlineNotice } from "@/shared/components/InlineNotice";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { useToast } from "@/shared/components/ToastProvider";
import { KinerjaIkuSatkerPayload, KinerjaIkuSatkerRecord, KinerjaLookupOption, KinerjaPeriod, KinerjaUnit } from "@/shared/types";
import { buildYearOptions, getMonthNumberFromDate, MONTH_OPTIONS } from "@/features/kinerja/utils/filterUtils";

const initialForm: KinerjaIkuSatkerPayload = {
  periodeId: 0,
  sasaranStrategis: "",
  namaIku: "",
  target: null,
  satuanId: null,
  bobot: null,
  sumberData: "",
  penanggungJawabPegawaiId: null,
  status: "draft"
};

const formatStatus = (value: string) => {
  const labels: Record<string, string> = { draft: "Draft", aktif: "Aktif", arsip: "Arsip" };
  return labels[value] || value || "-";
};

export const KinerjaIkuSatkerPage = () => {
  const toast = useToast();
  const currentYear = new Date().getFullYear();
  const [records, setRecords] = useState<KinerjaIkuSatkerRecord[]>([]);
  const [periods, setPeriods] = useState<KinerjaPeriod[]>([]);
  const [units, setUnits] = useState<KinerjaUnit[]>([]);
  const [employees, setEmployees] = useState<KinerjaLookupOption[]>([]);
  const [form, setForm] = useState<KinerjaIkuSatkerPayload>(initialForm);
  const [selectedRecord, setSelectedRecord] = useState<KinerjaIkuSatkerRecord | null>(null);
  const [recordToDelete, setRecordToDelete] = useState<KinerjaIkuSatkerRecord | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [search, setSearch] = useState("");
  const [yearFilter, setYearFilter] = useState(currentYear);
  const [monthFilter, setMonthFilter] = useState(0);
  const [employeeFilter, setEmployeeFilter] = useState(0);
  const [statusFilter, setStatusFilter] = useState("semua");

  useEffect(() => {
    void loadData();
  }, []);

  const yearOptions = useMemo(() => buildYearOptions(periods.map((item) => item.tahun), currentYear), [currentYear, periods]);
  const filteredRecords = useMemo(() => records.filter((item) => {
    const period = periods.find((periodItem) => periodItem.id === item.periodeId) || null;
    const itemYear = period?.tahun || 0;
    const itemMonth = getMonthNumberFromDate(period?.tanggalMulai) || 0;
    const keyword = search.trim().toLowerCase();
    if (yearFilter && itemYear && itemYear !== yearFilter) return false;
    if (monthFilter && itemMonth !== monthFilter) return false;
    if (employeeFilter && (item.penanggungJawabPegawaiId || 0) !== employeeFilter) return false;
    if (statusFilter !== "semua" && item.status !== statusFilter) return false;
    if (!keyword) return true;
    return `${item.namaIku} ${item.sasaranStrategis} ${item.penanggungJawabNama} ${item.sumberData}`.toLowerCase().includes(keyword);
  }), [records, periods, yearFilter, monthFilter, employeeFilter, statusFilter, search]);

  const activeCount = useMemo(() => filteredRecords.filter((item) => item.status === "aktif").length, [filteredRecords]);

  const loadData = async () => {
    try {
      setIsLoading(true);
      setErrorMessage("");
      const [ikuData, periodData, unitData, lookups] = await Promise.all([
        fetchKinerjaIkuSatker(),
        fetchKinerjaPeriods(),
        fetchKinerjaUnits(),
        fetchKinerjaLookups()
      ]);
      setRecords(Array.isArray(ikuData) ? ikuData : []);
      setPeriods(Array.isArray(periodData) ? periodData : []);
      setUnits(Array.isArray(unitData) ? unitData : []);
      setEmployees(Array.isArray(lookups?.employees) ? lookups.employees : []);
    } catch (error: any) {
      console.error(error);
      setErrorMessage(error?.response?.data?.message || "Data IKU Satker belum dapat dimuat.");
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

  const handleEdit = (record: KinerjaIkuSatkerRecord) => {
    setSelectedRecord(record);
    setForm({
      periodeId: record.periodeId,
      sasaranStrategis: record.sasaranStrategis,
      namaIku: record.namaIku,
      target: record.target,
      satuanId: record.satuanId,
      bobot: record.bobot,
      sumberData: record.sumberData,
      penanggungJawabPegawaiId: record.penanggungJawabPegawaiId,
      status: (record.status || "draft") as KinerjaIkuSatkerPayload["status"]
    });
    setIsFormOpen(true);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    try {
      if (selectedRecord) {
        await updateKinerjaIkuSatker(selectedRecord.id, form);
        toast.success("IKU Satker diperbarui", `${form.namaIku} berhasil diperbarui.`);
      } else {
        await createKinerjaIkuSatker(form);
        toast.success("IKU Satker ditambahkan", `${form.namaIku} berhasil ditambahkan.`);
      }
      await loadData();
      resetForm();
    } catch (error: any) {
      toast.error("Simpan IKU Satker gagal", error?.response?.data?.message || "Gagal menyimpan IKU Satker.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!recordToDelete) return;
    setIsDeleting(true);
    try {
      await deleteKinerjaIkuSatker(recordToDelete.id);
      toast.success("IKU Satker dihapus", `${recordToDelete.namaIku} berhasil dihapus.`);
      await loadData();
      setRecordToDelete(null);
    } catch (error: any) {
      toast.error("Hapus IKU Satker gagal", error?.response?.data?.message || "Gagal menghapus IKU Satker.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="page-stack">
      <SectionHeader
        title="IKU Satker"
        description="Kelola Indikator Kinerja Utama satker BPS Kabupaten Luwu sebagai fondasi cascading target ke tim kerja dan pegawai."
        badge="Perencanaan Kinerja"
        meta="Mulai dari sasaran strategis, target, satuan, bobot, dan penanggung jawab IKU satker."
        actions={<button className="button-primary" onClick={openAddForm}>Tambah IKU Satker</button>}
      />

      {errorMessage ? (
        <InlineNotice tone="danger" title="Data IKU Satker belum dapat dimuat" actionLabel="Muat ulang" onAction={() => void loadData()}>
          {errorMessage}
        </InlineNotice>
      ) : null}

      <div className="stats-grid">
        <div className="stats-card"><span className="stats-label">Total IKU</span><strong>{filteredRecords.length}</strong><small>Jumlah IKU Satker pada filter aktif.</small></div>
        <div className="stats-card"><span className="stats-label">IKU aktif</span><strong>{activeCount}</strong><small>IKU yang siap dipakai untuk cascading target.</small></div>
        <div className="stats-card"><span className="stats-label">Periode siap</span><strong>{periods.length}</strong><small>Jumlah periode kinerja yang bisa dipilih.</small></div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <h3>Daftar IKU Satker</h3>
          <p>Gunakan filter tahun, bulan, penanggung jawab, status, dan pencarian untuk menyaring IKU Satker.</p>
        </div>
        <div className="kinerja-toolbar kinerja-toolbar-wide">
          <label><span>Tahun</span><select value={yearFilter} onChange={(event) => setYearFilter(Number(event.target.value) || currentYear)}>{yearOptions.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
          <label><span>Bulan</span><select value={monthFilter} onChange={(event) => setMonthFilter(Number(event.target.value))}><option value={0}>Seluruh Bulan</option>{MONTH_OPTIONS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
          <label><span>Nama Pegawai</span><select value={employeeFilter} onChange={(event) => setEmployeeFilter(Number(event.target.value))}><option value={0}>Seluruh Pegawai</option>{employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.name}</option>)}</select></label>
          <label><span>Status</span><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="semua">Semua Status</option><option value="draft">Draft</option><option value="aktif">Aktif</option><option value="arsip">Arsip</option></select></label>
          <label><span>Pencarian</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari IKU, sasaran, penanggung jawab, atau sumber data" /></label>
        </div>
        <DataTable
          headers={["Periode", "Sasaran Strategis", "Nama IKU", "Target", "Satuan", "Bobot", "Status", "Aksi"]}
          isLoading={isLoading}
          emptyMessage="Belum ada data IKU Satker."
          errorMessage={errorMessage}
          onRetry={() => void loadData()}
        >
          {filteredRecords.map((record) => (
            <tr key={record.id}>
              <td>{record.periodeNama || "-"}</td>
              <td>{record.sasaranStrategis}</td>
              <td>{record.namaIku}</td>
              <td>{record.target ?? "-"}</td>
              <td>{record.satuanNama || "-"}</td>
              <td>{record.bobot ?? "-"}</td>
              <td>{formatStatus(record.status)}</td>
              <td>
                <ActionDropdown
                  items={[
                    { label: "Ubah IKU", icon: "✎", tone: "primary", onClick: () => handleEdit(record) },
                    { label: "Hapus IKU", icon: "🗑", tone: "danger", onClick: () => setRecordToDelete(record) }
                  ]}
                />
              </td>
            </tr>
          ))}
        </DataTable>
      </div>

      <FormModal
        open={isFormOpen}
        title={selectedRecord ? "Ubah IKU Satker" : "Tambah IKU Satker"}
        description="Isi periode, sasaran strategis, nama IKU, target, bobot, sumber data, dan penanggung jawab."
        onClose={resetForm}
        isBlocking={isSubmitting}
        size="xl"
      >
        <form className="form-grid" onSubmit={(event) => void handleSubmit(event)}>
          <label>
            <span>Periode Kinerja</span>
            <select value={form.periodeId} onChange={(event) => setForm((current) => ({ ...current, periodeId: Number(event.target.value) }))} required>
              <option value="0">Pilih periode</option>
              {periods.map((period) => <option key={period.id} value={period.id}>{period.namaPeriode}</option>)}
            </select>
          </label>

          <label>
            <span>Status</span>
            <select value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value as KinerjaIkuSatkerPayload["status"] }))} required>
              <option value="draft">Draft</option>
              <option value="aktif">Aktif</option>
              <option value="arsip">Arsip</option>
            </select>
          </label>

          <label className="field-full">
            <span>Sasaran Strategis</span>
            <input type="text" value={form.sasaranStrategis} onChange={(event) => setForm((current) => ({ ...current, sasaranStrategis: event.target.value }))} required />
          </label>

          <label className="field-full">
            <span>Nama IKU</span>
            <input type="text" value={form.namaIku} onChange={(event) => setForm((current) => ({ ...current, namaIku: event.target.value }))} required />
          </label>


          <label>
            <span>Target</span>
            <input type="number" min="0" step="0.01" value={form.target ?? ""} onChange={(event) => setForm((current) => ({ ...current, target: event.target.value ? Number(event.target.value) : null }))} />
          </label>

          <label>
            <span>Satuan</span>
            <select value={form.satuanId ?? ""} onChange={(event) => setForm((current) => ({ ...current, satuanId: event.target.value ? Number(event.target.value) : null }))}>
              <option value="">Pilih satuan</option>
              {units.map((unit) => <option key={unit.id} value={unit.id}>{unit.namaSatuan}</option>)}
            </select>
          </label>

          <label>
            <span>Bobot</span>
            <input type="number" min="0" step="0.01" value={form.bobot ?? ""} onChange={(event) => setForm((current) => ({ ...current, bobot: event.target.value ? Number(event.target.value) : null }))} />
          </label>

          <label>
            <span>Penanggung Jawab</span>
            <select value={form.penanggungJawabPegawaiId ?? ""} onChange={(event) => setForm((current) => ({ ...current, penanggungJawabPegawaiId: event.target.value ? Number(event.target.value) : null }))}>
              <option value="">Pilih pegawai</option>
              {employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.name}</option>)}
            </select>
          </label>

          <label className="field-full">
            <span>Sumber Data</span>
            <input type="text" value={form.sumberData} onChange={(event) => setForm((current) => ({ ...current, sumberData: event.target.value }))} />
          </label>

          <div className="field-full modal-actions modal-actions-inline">
            <button type="button" className="button-secondary" onClick={resetForm} disabled={isSubmitting}>Batal</button>
            <button type="submit" className="button-primary" disabled={isSubmitting}>{isSubmitting ? "Menyimpan..." : selectedRecord ? "Simpan Perubahan" : "Simpan IKU Satker"}</button>
          </div>
        </form>
      </FormModal>

      <ConfirmationDialog
        open={Boolean(recordToDelete)}
        title="Hapus IKU Satker"
        description="IKU Satker yang dihapus tidak dapat dikembalikan. Lanjutkan penghapusan?"
        confirmLabel="Hapus"
        tone="danger"
        isLoading={isDeleting}
        onClose={() => !isDeleting && setRecordToDelete(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
};
