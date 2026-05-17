import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  createKinerjaTargetPeriodik,
  fetchKinerjaIkiPegawai,
  fetchKinerjaTargetPeriodik,
  generateKinerjaTargetPeriodik,
  updateKinerjaTargetPeriodik
} from "@/features/kinerja/api/kinerjaApi";
import { fetchKinerjaPeriods } from "@/features/references/api/referenceApi";
import { ActionDropdown } from "@/shared/components/ActionDropdown";
import { DataTable } from "@/shared/components/DataTable";
import { FormModal } from "@/shared/components/FormModal";
import { InlineNotice } from "@/shared/components/InlineNotice";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { useToast } from "@/shared/components/ToastProvider";
import { KinerjaIkiPegawaiRecord, KinerjaPeriod, KinerjaTargetPeriodikPayload, KinerjaTargetPeriodikRecord } from "@/shared/types";
import { buildYearOptions, getMonthNumberFromDate, MONTH_OPTIONS } from "@/features/kinerja/utils/filterUtils";

const initialForm: KinerjaTargetPeriodikPayload = {
  ikiPegawaiId: 0,
  jenisPeriode: "bulanan",
  periodeKe: 1,
  tanggalMulai: "",
  tanggalSelesai: "",
  target: null,
  milestone: ""
};

const statusLabel = (value: string) => ({ draft: "Draft", aktif: "Aktif", dikunci: "Dikunci" }[value] || value || "-");
const jenisLabel = (value: string) => ({ bulanan: "Bulanan", triwulan: "Triwulan", semester: "Semester" }[value] || value || "-");

export const KinerjaTargetPeriodikPage = () => {
  const toast = useToast();
  const currentYear = new Date().getFullYear();
  const [records, setRecords] = useState<KinerjaTargetPeriodikRecord[]>([]);
  const [periods, setPeriods] = useState<KinerjaPeriod[]>([]);
  const [ikiRecords, setIkiRecords] = useState<KinerjaIkiPegawaiRecord[]>([]);
  const [form, setForm] = useState<KinerjaTargetPeriodikPayload>(initialForm);
  const [selectedRecord, setSelectedRecord] = useState<KinerjaTargetPeriodikRecord | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generateIkiId, setGenerateIkiId] = useState<number>(0);
  const [generateType, setGenerateType] = useState<"bulanan" | "triwulan" | "semester">("bulanan");
  const [errorMessage, setErrorMessage] = useState("");
  const [search, setSearch] = useState("");
  const [yearFilter, setYearFilter] = useState(currentYear);
  const [monthFilter, setMonthFilter] = useState(0);
  const [teamFilter, setTeamFilter] = useState(0);
  const [employeeFilter, setEmployeeFilter] = useState(0);

  useEffect(() => { void loadData(); }, []);

  const ikiMap = useMemo(() => new Map(ikiRecords.map((item) => [item.id, item])), [ikiRecords]);
  const periodMap = useMemo(() => new Map(periods.map((item) => [item.id, item])), [periods]);
  const teamOptions = useMemo(() => Array.from(new Map(ikiRecords.filter((item) => item.timKerjaId).map((item) => [item.timKerjaId, { id: item.timKerjaId || 0, name: item.timKerjaNama || "-" }])).values()), [ikiRecords]);
  const employeeOptions = useMemo(() => Array.from(new Map(ikiRecords.map((item) => [item.pegawaiId, { id: item.pegawaiId, name: item.pegawaiNama }])).values()), [ikiRecords]);
  const yearOptions = useMemo(() => buildYearOptions(periods.map((item) => item.tahun), currentYear), [currentYear, periods]);
  const filteredRecords = useMemo(() => records.filter((item) => {
    const ikiRecord = ikiMap.get(item.ikiPegawaiId) || null;
    const period = periodMap.get(ikiRecord?.periodeId || 0) || null;
    const itemYear = period?.tahun || 0;
    const itemMonth = getMonthNumberFromDate(item.tanggalMulai) || getMonthNumberFromDate(period?.tanggalMulai) || 0;
    const keyword = search.trim().toLowerCase();
    if (yearFilter && itemYear && itemYear !== yearFilter) return false;
    if (monthFilter && itemMonth !== monthFilter) return false;
    if (teamFilter && (ikiRecord?.timKerjaId || 0) !== teamFilter) return false;
    if (employeeFilter && (ikiRecord?.pegawaiId || 0) !== employeeFilter) return false;
    if (!keyword) return true;
    return `${item.ikiNama} ${item.pegawaiNama} ${item.milestone} ${item.jenisPeriode}`.toLowerCase().includes(keyword);
  }), [records, ikiMap, periodMap, yearFilter, monthFilter, teamFilter, employeeFilter, search]);

  const activeCount = useMemo(() => filteredRecords.filter((item) => item.status === "aktif").length, [filteredRecords]);

  const loadData = async () => {
    try {
      setIsLoading(true);
      setErrorMessage("");
      const [targetData, ikiData, periodData] = await Promise.all([fetchKinerjaTargetPeriodik(), fetchKinerjaIkiPegawai(), fetchKinerjaPeriods()]);
      setRecords(Array.isArray(targetData) ? targetData : []);
      setIkiRecords(Array.isArray(ikiData) ? ikiData : []);
      setPeriods(Array.isArray(periodData) ? periodData : []);
      if (!generateIkiId && ikiData[0]) setGenerateIkiId(ikiData[0].id);
    } catch (error: any) {
      console.error(error);
      setErrorMessage(error?.response?.data?.message || "Data target periodik belum dapat dimuat.");
      setRecords([]);
    } finally {
      setIsLoading(false);
    }
  };

  const openAddForm = () => {
    setSelectedRecord(null);
    setForm({ ...initialForm, ikiPegawaiId: ikiRecords[0]?.id || 0 });
    setIsFormOpen(true);
  };

  const resetForm = () => {
    if (!isSubmitting) {
      setSelectedRecord(null);
      setForm(initialForm);
      setIsFormOpen(false);
    }
  };

  const handleEdit = (record: KinerjaTargetPeriodikRecord) => {
    setSelectedRecord(record);
    setForm({
      ikiPegawaiId: record.ikiPegawaiId,
      jenisPeriode: record.jenisPeriode as any,
      periodeKe: record.periodeKe,
      tanggalMulai: record.tanggalMulai,
      tanggalSelesai: record.tanggalSelesai,
      target: record.target,
      milestone: record.milestone,
      status: record.status as any
    });
    setIsFormOpen(true);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    try {
      if (selectedRecord) {
        await updateKinerjaTargetPeriodik(selectedRecord.id, form);
        toast.success("Target periodik diperbarui", `${selectedRecord.ikiNama} berhasil diperbarui.`);
      } else {
        await createKinerjaTargetPeriodik(form);
        toast.success("Target periodik ditambahkan", "Target periodik berhasil ditambahkan.");
      }
      await loadData();
      resetForm();
    } catch (error: any) {
      toast.error("Simpan target periodik gagal", error?.response?.data?.message || "Gagal menyimpan target periodik.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGenerate = async () => {
    if (!generateIkiId) {
      toast.error("Generate target periodik gagal", "Pilih IKI pegawai terlebih dahulu.");
      return;
    }
    setIsGenerating(true);
    try {
      await generateKinerjaTargetPeriodik({ ikiPegawaiId: generateIkiId, jenisPeriode: generateType });
      toast.success("Target periodik dihasilkan", "Target periodik otomatis berhasil dibuat.");
      await loadData();
    } catch (error: any) {
      toast.error("Generate target periodik gagal", error?.response?.data?.message || "Gagal menghasilkan target periodik otomatis.");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="page-stack">
      <SectionHeader
        title="Target Periodik"
        description="Pecah target IKI pegawai menjadi target bulanan, triwulanan, atau semester agar monitoring progres lebih terarah."
        badge="Perencanaan Kinerja"
        meta="Gunakan generate otomatis untuk membagi target IKI ke periode yang lebih kecil, lalu sesuaikan bila dibutuhkan."
        actions={<button className="button-primary" onClick={openAddForm}>Tambah Target Periodik</button>}
      />

      {errorMessage ? <InlineNotice tone="danger" title="Data target periodik belum dapat dimuat" actionLabel="Muat ulang" onAction={() => void loadData()}>{errorMessage}</InlineNotice> : null}

      <div className="stats-grid">
        <div className="stats-card"><span className="stats-label">Total target periodik</span><strong>{filteredRecords.length}</strong><small>Jumlah target periodik pada filter aktif.</small></div>
        <div className="stats-card"><span className="stats-label">Target aktif</span><strong>{activeCount}</strong><small>Target periodik aktif yang siap dipantau.</small></div>
        <div className="stats-card"><span className="stats-label">IKI tersedia</span><strong>{ikiRecords.length}</strong><small>IKI pegawai yang bisa dipecah ke target periodik.</small></div>
      </div>

      <div className="panel">
        <div className="panel-heading"><h3>Generate Otomatis</h3><p>Pilih IKI pegawai dan jenis periode untuk membuat target periodik secara otomatis.</p></div>
        <div className="form-grid">
          <label className="field-full">
            <span>IKI Pegawai</span>
            <select value={generateIkiId} onChange={(event) => setGenerateIkiId(Number(event.target.value))}>
              <option value="0">Pilih IKI pegawai</option>
              {ikiRecords.map((record) => <option key={record.id} value={record.id}>{`${record.pegawaiNama} - ${record.namaIki}`}</option>)}
            </select>
          </label>
          <label>
            <span>Jenis Periode</span>
            <select value={generateType} onChange={(event) => setGenerateType(event.target.value as typeof generateType)}>
              <option value="bulanan">Bulanan</option>
              <option value="triwulan">Triwulan</option>
              <option value="semester">Semester</option>
            </select>
          </label>
          <div className="field-full modal-actions modal-actions-inline">
            <button className="button-primary" onClick={() => void handleGenerate()} disabled={isGenerating}>{isGenerating ? "Memproses..." : "Generate Target Periodik"}</button>
          </div>
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading"><h3>Daftar Target Periodik</h3><p>Gunakan filter tahun, bulan, tim kerja, nama pegawai, dan pencarian untuk menyaring target periodik.</p></div>
        <div className="kinerja-toolbar kinerja-toolbar-wide">
          <label><span>Tahun</span><select value={yearFilter} onChange={(event) => setYearFilter(Number(event.target.value) || currentYear)}>{yearOptions.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
          <label><span>Bulan</span><select value={monthFilter} onChange={(event) => setMonthFilter(Number(event.target.value))}><option value={0}>Seluruh Bulan</option>{MONTH_OPTIONS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
          <label><span>Tim Kerja</span><select value={teamFilter} onChange={(event) => setTeamFilter(Number(event.target.value))}><option value={0}>Seluruh Tim Kerja</option>{teamOptions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label><span>Nama Pegawai</span><select value={employeeFilter} onChange={(event) => setEmployeeFilter(Number(event.target.value))}><option value={0}>Seluruh Pegawai</option>{employeeOptions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label><span>Pencarian</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari IKI, pegawai, milestone, atau jenis periode" /></label>
        </div>
        <DataTable headers={["IKI Pegawai", "Jenis", "Periode Ke", "Tanggal Mulai", "Tanggal Selesai", "Target", "Status", "Aksi"]} isLoading={isLoading} emptyMessage="Belum ada data target periodik." errorMessage={errorMessage} onRetry={() => void loadData()}>
          {filteredRecords.map((record) => (
            <tr key={record.id}>
              <td>{`${record.pegawaiNama} - ${record.ikiNama}`}</td>
              <td>{jenisLabel(record.jenisPeriode)}</td>
              <td>{record.periodeKe}</td>
              <td>{record.tanggalMulai}</td>
              <td>{record.tanggalSelesai}</td>
              <td>{record.target ?? "-"}</td>
              <td>{statusLabel(record.status)}</td>
              <td>
                <ActionDropdown
                  items={[{ label: "Ubah Target", icon: "✎", tone: "primary", onClick: () => handleEdit(record) }]}
                />
              </td>
            </tr>
          ))}
        </DataTable>
      </div>

      <FormModal open={isFormOpen} title={selectedRecord ? "Ubah Target Periodik" : "Tambah Target Periodik"} description="Isi IKI pegawai, jenis periode, urutan periode, rentang tanggal, target, dan milestone." onClose={resetForm} isBlocking={isSubmitting} size="lg">
        <form className="form-grid" onSubmit={(event) => void handleSubmit(event)}>
          <label className="field-full"><span>IKI Pegawai</span><select value={form.ikiPegawaiId} onChange={(event) => setForm((current) => ({ ...current, ikiPegawaiId: Number(event.target.value) }))} required><option value="0">Pilih IKI pegawai</option>{ikiRecords.map((record) => <option key={record.id} value={record.id}>{`${record.pegawaiNama} - ${record.namaIki}`}</option>)}</select></label>
          <label><span>Jenis Periode</span><select value={form.jenisPeriode} onChange={(event) => setForm((current) => ({ ...current, jenisPeriode: event.target.value as any }))}><option value="bulanan">Bulanan</option><option value="triwulan">Triwulan</option><option value="semester">Semester</option></select></label>
          <label><span>Periode Ke</span><input type="number" min="1" step="1" value={form.periodeKe} onChange={(event) => setForm((current) => ({ ...current, periodeKe: Number(event.target.value) }))} required /></label>
          <label><span>Tanggal Mulai</span><input type="date" value={form.tanggalMulai} onChange={(event) => setForm((current) => ({ ...current, tanggalMulai: event.target.value }))} required /></label>
          <label><span>Tanggal Selesai</span><input type="date" value={form.tanggalSelesai} onChange={(event) => setForm((current) => ({ ...current, tanggalSelesai: event.target.value }))} required /></label>
          <label><span>Target</span><input type="number" min="0" step="0.01" value={form.target ?? ""} onChange={(event) => setForm((current) => ({ ...current, target: event.target.value ? Number(event.target.value) : null }))} /></label>
          <label><span>Status</span><select value={form.status || "draft"} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value as any }))}><option value="draft">Draft</option><option value="aktif">Aktif</option><option value="dikunci">Dikunci</option></select></label>
          <label className="field-full"><span>Milestone</span><textarea rows={3} value={form.milestone} onChange={(event) => setForm((current) => ({ ...current, milestone: event.target.value }))} /></label>
          <div className="field-full modal-actions modal-actions-inline"><button type="button" className="button-secondary" onClick={resetForm} disabled={isSubmitting}>Batal</button><button type="submit" className="button-primary" disabled={isSubmitting}>{isSubmitting ? "Menyimpan..." : selectedRecord ? "Simpan Perubahan" : "Simpan Target Periodik"}</button></div>
        </form>
      </FormModal>
    </div>
  );
};
