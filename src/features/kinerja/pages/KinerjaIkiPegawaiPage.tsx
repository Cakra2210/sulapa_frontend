import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  approveKinerjaIkiPegawai,
  createKinerjaIkiPegawai,
  fetchKinerjaIkiPegawai,
  fetchKinerjaLookups,
  lockKinerjaIkiPegawai,
  reviseKinerjaIkiPegawai,
  submitKinerjaIkiPegawai,
  updateKinerjaIkiPegawai
} from "@/features/kinerja/api/kinerjaApi";
import { fetchKinerjaPeriods, fetchKinerjaTeamOptions, fetchKinerjaUnits, fetchPerformanceIndicators } from "@/features/references/api/referenceApi";
import { ActionDropdown } from "@/shared/components/ActionDropdown";
import { DataTable } from "@/shared/components/DataTable";
import { FormModal } from "@/shared/components/FormModal";
import { InlineNotice } from "@/shared/components/InlineNotice";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { useToast } from "@/shared/components/ToastProvider";
import { useAuth } from "@/features/auth/context/AuthContext";
import { KinerjaIkiPegawaiPayload, KinerjaIkiPegawaiRecord, KinerjaLookupOption, KinerjaPeriod, KinerjaUnit, PerformanceIndicator } from "@/shared/types";
import { buildYearOptions, getMonthNumberFromDate, MONTH_OPTIONS } from "@/features/kinerja/utils/filterUtils";

const initialForm: KinerjaIkiPegawaiPayload = {
  periodeId: 0,
  pegawaiId: 0,
  timKerjaId: null,
  indikatorKinerjaId: null,
  namaIki: "",
  target: null,
  satuanId: null,
  bobot: null,
  metodeUkur: "",
  sumberBukti: ""
};

const statusLabel = (value: string) => ({ draft: "Draft", diajukan: "Diajukan", disetujui: "Disetujui", revisi: "Revisi", dikunci: "Dikunci" }[value] || value || "-");

type IkiFilters = {
  year: number;
  month: number;
  teamId: number;
  employeeId: number;
  status: string;
  search: string;
};

const createDefaultIkiFilters = (year = new Date().getFullYear()): IkiFilters => ({
  year,
  month: 0,
  teamId: 0,
  employeeId: 0,
  status: "semua",
  search: ""
});

export const KinerjaIkiPegawaiPage = () => {
  const toast = useToast();
  const { user } = useAuth();
  const isPegawaiRole = user?.role === "pegawai";
  const currentEmployeeId = Number(user?.employeeId || 0);
  const currentYear = new Date().getFullYear();
  const [records, setRecords] = useState<KinerjaIkiPegawaiRecord[]>([]);
  const [periods, setPeriods] = useState<KinerjaPeriod[]>([]);
  const [employees, setEmployees] = useState<KinerjaLookupOption[]>([]);
  const [teams, setTeams] = useState<KinerjaLookupOption[]>([]);
  const [indicators, setIndicators] = useState<PerformanceIndicator[]>([]);
  const [units, setUnits] = useState<KinerjaUnit[]>([]);
  const [form, setForm] = useState<KinerjaIkiPegawaiPayload>(initialForm);
  const [selectedRecord, setSelectedRecord] = useState<KinerjaIkiPegawaiRecord | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [draftFilters, setDraftFilters] = useState<IkiFilters>(() => createDefaultIkiFilters(currentYear));
  const [appliedFilters, setAppliedFilters] = useState<IkiFilters>(() => createDefaultIkiFilters(currentYear));

  useEffect(() => { void loadData(); }, []);

  const yearOptions = useMemo(() => buildYearOptions(periods.map((item) => item.tahun), currentYear), [currentYear, periods]);

  const filteredRecords = useMemo(() => records.filter((item) => {
    const period = periods.find((periodItem) => periodItem.id === item.periodeId) || null;
    const itemYear = period?.tahun || 0;
    const itemMonth = getMonthNumberFromDate(period?.tanggalMulai) || 0;
    const keyword = appliedFilters.search.trim().toLowerCase();
    if (isPegawaiRole && currentEmployeeId && item.pegawaiId !== currentEmployeeId) return false;
    if (appliedFilters.year && itemYear && itemYear !== appliedFilters.year) return false;
    if (appliedFilters.month && itemMonth !== appliedFilters.month) return false;
    if (!isPegawaiRole && appliedFilters.teamId && (item.timKerjaId || 0) !== appliedFilters.teamId) return false;
    if (!isPegawaiRole && appliedFilters.employeeId && item.pegawaiId !== appliedFilters.employeeId) return false;
    if (appliedFilters.status !== "semua" && item.status !== appliedFilters.status) return false;
    if (!keyword) return true;
    return `${item.pegawaiNama} ${item.namaIki} ${item.indikatorKinerjaNama} ${item.sumberBukti}`.toLowerCase().includes(keyword);
  }), [records, periods, appliedFilters, isPegawaiRole, currentEmployeeId]);

  const approvedCount = useMemo(() => filteredRecords.filter((item) => item.status === "disetujui" || item.status === "dikunci").length, [filteredRecords]);

  const handleApplyFilters = () => {
    setAppliedFilters({
      ...draftFilters,
      search: draftFilters.search.trim(),
      teamId: isPegawaiRole ? 0 : draftFilters.teamId,
      employeeId: isPegawaiRole ? 0 : draftFilters.employeeId
    });
  };

  const handleResetFilters = () => {
    const nextFilters = createDefaultIkiFilters(currentYear);
    setDraftFilters(nextFilters);
    setAppliedFilters(nextFilters);
  };

  const loadData = async () => {
    try {
      setIsLoading(true);
      setErrorMessage("");
      const [ikiData, periodData, lookups, teamData, indicatorData, unitData] = await Promise.all([
        fetchKinerjaIkiPegawai(),
        fetchKinerjaPeriods(),
        fetchKinerjaLookups(),
        fetchKinerjaTeamOptions(),
        fetchPerformanceIndicators(),
        fetchKinerjaUnits()
      ]);
      setRecords(Array.isArray(ikiData) ? ikiData : []);
      setPeriods(Array.isArray(periodData) ? periodData : []);
      setEmployees(Array.isArray(lookups?.employees) ? lookups.employees : []);
      setTeams(Array.isArray(teamData) ? teamData : []);
      setIndicators(Array.isArray(indicatorData) ? indicatorData : []);
      setUnits(Array.isArray(unitData) ? unitData : []);
    } catch (error: any) {
      console.error(error);
      setErrorMessage(error?.response?.data?.message || "Data IKI pegawai belum dapat dimuat.");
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

  const handleEdit = (record: KinerjaIkiPegawaiRecord) => {
    setSelectedRecord(record);
    setForm({
      periodeId: record.periodeId,
      pegawaiId: record.pegawaiId,
      timKerjaId: record.timKerjaId,
      indikatorKinerjaId: record.indikatorKinerjaId,
      namaIki: record.namaIki,
      target: record.target,
      satuanId: record.satuanId,
      bobot: record.bobot,
      metodeUkur: record.metodeUkur,
      sumberBukti: record.sumberBukti,
      status: record.status as any
    });
    setIsFormOpen(true);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    try {
      if (selectedRecord) {
        await updateKinerjaIkiPegawai(selectedRecord.id, form);
        toast.success("IKI pegawai diperbarui", `${form.namaIki} berhasil diperbarui.`);
      } else {
        await createKinerjaIkiPegawai(form);
        toast.success("IKI pegawai ditambahkan", `${form.namaIki} berhasil ditambahkan.`);
      }
      await loadData();
      resetForm();
    } catch (error: any) {
      toast.error("Simpan IKI pegawai gagal", error?.response?.data?.message || "Gagal menyimpan IKI pegawai.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAction = async (record: KinerjaIkiPegawaiRecord, action: "submit" | "approve" | "revise" | "lock") => {
    try {
      if (action === "submit") await submitKinerjaIkiPegawai(record.id);
      if (action === "approve") await approveKinerjaIkiPegawai(record.id);
      if (action === "revise") await reviseKinerjaIkiPegawai(record.id);
      if (action === "lock") await lockKinerjaIkiPegawai(record.id);
      toast.success("Status IKI diperbarui", `${record.namaIki} berhasil diproses.`);
      await loadData();
    } catch (error: any) {
      toast.error("Proses status IKI gagal", error?.response?.data?.message || "Gagal memproses status IKI.");
    }
  };

  return (
    <div className="page-stack">
      <SectionHeader
        title="IKI Pegawai"
        description="Susun Indikator Kinerja Individu pegawai berdasarkan indikator tim kerja dan IKU satker yang sudah ditetapkan."
        badge="Perencanaan Kinerja"
        meta="IKI pegawai dipakai sebagai dasar target periodik, dialog awal, realisasi, dan evaluasi kinerja."
        actions={<button className="button-primary" onClick={openAddForm}>Tambah IKI Pegawai</button>}
      />

      {errorMessage ? <InlineNotice tone="danger" title="Data IKI pegawai belum dapat dimuat" actionLabel="Muat ulang" onAction={() => void loadData()}>{errorMessage}</InlineNotice> : null}

      <div className="stats-grid">
        <div className="stats-card"><span className="stats-label">Total IKI</span><strong>{filteredRecords.length}</strong><small>Jumlah IKI pegawai pada filter aktif.</small></div>
        <div className="stats-card"><span className="stats-label">Sudah disetujui</span><strong>{approvedCount}</strong><small>IKI yang telah disetujui atau dikunci.</small></div>
        <div className="stats-card"><span className="stats-label">Pegawai tersedia</span><strong>{employees.length}</strong><small>Jumlah pegawai aktif yang dapat diberi target IKI.</small></div>
      </div>

      <div className="panel">
        <div className="panel-heading"><h3>Daftar IKI Pegawai</h3><p>Gunakan filter tahun, bulan, tim kerja, nama pegawai, dan status untuk menyaring daftar IKI pegawai.</p></div>
        <div className="kinerja-toolbar kinerja-toolbar-wide kinerja-filter-grid">
          <label><span>Tahun</span><select value={draftFilters.year} onChange={(event) => setDraftFilters((current) => ({ ...current, year: Number(event.target.value) || currentYear }))}>{yearOptions.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
          <label><span>Bulan</span><select value={draftFilters.month} onChange={(event) => setDraftFilters((current) => ({ ...current, month: Number(event.target.value) }))}><option value={0}>Seluruh Bulan</option>{MONTH_OPTIONS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
          {!isPegawaiRole ? (
            <>
              <label><span>Tim Kerja</span><select value={draftFilters.teamId} onChange={(event) => setDraftFilters((current) => ({ ...current, teamId: Number(event.target.value) }))}><option value={0}>Seluruh Tim Kerja</option>{teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}</select></label>
              <label><span>Nama Pegawai</span><select value={draftFilters.employeeId} onChange={(event) => setDraftFilters((current) => ({ ...current, employeeId: Number(event.target.value) }))}><option value={0}>Seluruh Pegawai</option>{employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.name}</option>)}</select></label>
            </>
          ) : (
            <div className="kinerja-filter-identity"><span>Pegawai aktif</span><strong>{user?.fullName || "Pegawai login"}</strong></div>
          )}
          <label><span>Status</span><select value={draftFilters.status} onChange={(event) => setDraftFilters((current) => ({ ...current, status: event.target.value }))}><option value="semua">Semua Status</option><option value="draft">Draft</option><option value="diajukan">Diajukan</option><option value="disetujui">Disetujui</option><option value="revisi">Revisi</option><option value="dikunci">Dikunci</option></select></label>
          <label><span>Pencarian</span><input
            value={draftFilters.search}
            onChange={(event) => setDraftFilters((current) => ({ ...current, search: event.target.value }))}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                handleApplyFilters();
              }
            }}
            placeholder="Cari pegawai, IKI, indikator, atau bukti"
          /></label>
          <div className="kinerja-filter-actions"><button type="button" className="button-secondary kinerja-action-reset" onClick={handleResetFilters}>Reset Filter</button><button type="button" className="button-primary kinerja-action-apply" onClick={handleApplyFilters}>Terapkan Filter</button></div>
        </div>
        <DataTable headers={["Pegawai", "Periode", "Nama IKI", "Target", "Satuan", "Bobot", "Status", "Aksi"]} isLoading={isLoading} emptyMessage="Belum ada data IKI pegawai." errorMessage={errorMessage} onRetry={() => void loadData()}>
          {filteredRecords.map((record) => (
            <tr key={record.id}>
              <td>{record.pegawaiNama}</td>
              <td>{record.periodeNama || "-"}</td>
              <td>{record.namaIki}</td>
              <td>{record.target ?? "-"}</td>
              <td>{record.satuanNama || "-"}</td>
              <td>{record.bobot ?? "-"}</td>
              <td>{statusLabel(record.status)}</td>
              <td>
                <ActionDropdown
                  items={[
                    { label: "Ubah IKI", icon: "✎", tone: "primary", onClick: () => handleEdit(record) },
                    ...(record.status === "draft" || record.status === "revisi" ? [{ label: "Ajukan IKI", icon: "↗", tone: "primary" as const, onClick: () => void handleAction(record, "submit") }] : []),
                    ...(record.status === "diajukan" ? [{ label: "Setujui IKI", icon: "✓", tone: "success" as const, onClick: () => void handleAction(record, "approve") }] : []),
                    ...(record.status === "diajukan" ? [{ label: "Minta Revisi", icon: "↺", onClick: () => void handleAction(record, "revise") }] : []),
                    ...(record.status === "disetujui" ? [{ label: "Kunci IKI", icon: "🔒", tone: "success" as const, onClick: () => void handleAction(record, "lock") }] : [])
                  ]}
                />
              </td>
            </tr>
          ))}
        </DataTable>
      </div>

      <FormModal open={isFormOpen} title={selectedRecord ? "Ubah IKI Pegawai" : "Tambah IKI Pegawai"} description="Isi pegawai, periode, indikator terkait, target, satuan, bobot, metode ukur, dan sumber bukti." onClose={resetForm} isBlocking={isSubmitting} size="xl">
        <form className="form-grid" onSubmit={(event) => void handleSubmit(event)}>
          <label><span>Periode Kinerja</span><select value={form.periodeId} onChange={(event) => setForm((current) => ({ ...current, periodeId: Number(event.target.value) }))} required><option value="0">Pilih periode</option>{periods.map((period) => <option key={period.id} value={period.id}>{period.namaPeriode}</option>)}</select></label>
          <label><span>Pegawai</span><select value={form.pegawaiId} onChange={(event) => setForm((current) => ({ ...current, pegawaiId: Number(event.target.value) }))} required><option value="0">Pilih pegawai</option>{employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.name}</option>)}</select></label>
          <label><span>Tim Kerja</span><select value={form.timKerjaId ?? ""} onChange={(event) => setForm((current) => ({ ...current, timKerjaId: event.target.value ? Number(event.target.value) : null }))}><option value="">Pilih tim kerja</option>{teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}</select></label>
          <label><span>Indikator Kinerja</span><select value={form.indikatorKinerjaId ?? ""} onChange={(event) => setForm((current) => ({ ...current, indikatorKinerjaId: event.target.value ? Number(event.target.value) : null }))}><option value="">Pilih indikator</option>{indicators.map((indicator) => <option key={indicator.id} value={indicator.id}>{indicator.teamName ? `${indicator.teamName} - ${indicator.name}` : indicator.name}</option>)}</select></label>
          <label className="field-full"><span>Nama IKI</span><input type="text" value={form.namaIki} onChange={(event) => setForm((current) => ({ ...current, namaIki: event.target.value }))} required /></label>
          <label><span>Target</span><input type="number" min="0" step="0.01" value={form.target ?? ""} onChange={(event) => setForm((current) => ({ ...current, target: event.target.value ? Number(event.target.value) : null }))} /></label>
          <label><span>Satuan</span><select value={form.satuanId ?? ""} onChange={(event) => setForm((current) => ({ ...current, satuanId: event.target.value ? Number(event.target.value) : null }))}><option value="">Pilih satuan</option>{units.map((unit) => <option key={unit.id} value={unit.id}>{unit.namaSatuan}</option>)}</select></label>
          <label><span>Bobot</span><input type="number" min="0" step="0.01" value={form.bobot ?? ""} onChange={(event) => setForm((current) => ({ ...current, bobot: event.target.value ? Number(event.target.value) : null }))} /></label>
          <label><span>Status Awal</span><select value={form.status || "draft"} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value as any }))}><option value="draft">Draft</option><option value="revisi">Revisi</option></select></label>
          <label className="field-full"><span>Metode Ukur</span><textarea rows={3} value={form.metodeUkur} onChange={(event) => setForm((current) => ({ ...current, metodeUkur: event.target.value }))} /></label>
          <label className="field-full"><span>Sumber Bukti</span><textarea rows={3} value={form.sumberBukti} onChange={(event) => setForm((current) => ({ ...current, sumberBukti: event.target.value }))} /></label>
          <div className="field-full modal-actions modal-actions-inline"><button type="button" className="button-secondary" onClick={resetForm} disabled={isSubmitting}>Batal</button><button type="submit" className="button-primary" disabled={isSubmitting}>{isSubmitting ? "Menyimpan..." : selectedRecord ? "Simpan Perubahan" : "Simpan IKI Pegawai"}</button></div>
        </form>
      </FormModal>
    </div>
  );
};
