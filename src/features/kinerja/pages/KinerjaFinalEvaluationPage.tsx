import { FormEvent, useEffect, useMemo, useState } from "react";
import { createKinerjaCalibration, fetchKinerjaPolicies, fetchKinerjaFinalEvaluations, finalizeKinerjaFinalEvaluation, generateKinerjaFinalEvaluations, updateKinerjaFinalEvaluation } from "@/features/kinerja/api/kinerjaEvaluationApi";
import { fetchKinerjaLookups } from "@/features/kinerja/api/kinerjaApi";
import { fetchKinerjaPeriods } from "@/features/references/api/referenceApi";
import { ConfirmationDialog } from "@/shared/components/ConfirmationDialog";
import { ActionDropdown } from "@/shared/components/ActionDropdown";
import { DataTable } from "@/shared/components/DataTable";
import { FormModal } from "@/shared/components/FormModal";
import { PageState } from "@/shared/components/PageState";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { StatsCard } from "@/shared/components/StatsCard";
import { useToast } from "@/shared/components/ToastProvider";
import { useAuth } from "@/features/auth/context/AuthContext";
import { KinerjaLookupOption, KinerjaPeriod } from "@/shared/types";
import { KinerjaFinalEvaluationPayload, KinerjaFinalEvaluationRecord, KinerjaPolicyRecord } from "@/shared/types/kinerjaEvaluation";
import "@/features/kinerja/styles/kinerja.css";

const initialForm: KinerjaFinalEvaluationPayload = {
  periodeId: 0,
  employeeId: 0,
  evaluatorId: null,
  policyId: null,
  ikuScore: null,
  ikiScore: null,
  assignmentScore: null,
  activityScore: null,
  behaviorScore: null,
  finalScore: null,
  predicate: "",
  evaluatorNote: "",
  evaluationDate: new Date().toISOString().slice(0, 10),
  status: "draft"
};

const initialGenerate = { periodeId: 0, policyId: null as number | null, evaluatorId: null as number | null, evaluationDate: new Date().toISOString().slice(0, 10) };

type FinalEvaluationFilters = {
  year: number;
  periodId: number;
  employeeId: number;
  status: string;
  search: string;
};

const createDefaultFinalEvaluationFilters = (year = new Date().getFullYear()): FinalEvaluationFilters => ({
  year,
  periodId: 0,
  employeeId: 0,
  status: "semua",
  search: ""
});

export const KinerjaFinalEvaluationPage = () => {
  const toast = useToast();
  const { user } = useAuth();
  const isPegawaiRole = user?.role === "pegawai";
  const currentEmployeeId = Number(user?.employeeId || 0);
  const currentYear = new Date().getFullYear();
  const [records, setRecords] = useState<KinerjaFinalEvaluationRecord[]>([]);
  const [periods, setPeriods] = useState<KinerjaPeriod[]>([]);
  const [employees, setEmployees] = useState<KinerjaLookupOption[]>([]);
  const [policies, setPolicies] = useState<KinerjaPolicyRecord[]>([]);
  const [form, setForm] = useState<KinerjaFinalEvaluationPayload>(initialForm);
  const [generateForm, setGenerateForm] = useState(initialGenerate);
  const [editing, setEditing] = useState<KinerjaFinalEvaluationRecord | null>(null);
  const [finalizeTarget, setFinalizeTarget] = useState<KinerjaFinalEvaluationRecord | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isGenerateOpen, setIsGenerateOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [draftFilters, setDraftFilters] = useState<FinalEvaluationFilters>(() => createDefaultFinalEvaluationFilters(currentYear));
  const [appliedFilters, setAppliedFilters] = useState<FinalEvaluationFilters>(() => createDefaultFinalEvaluationFilters(currentYear));

  const loadData = async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const [evaluationData, periodData, lookupData, policyData] = await Promise.all([
        fetchKinerjaFinalEvaluations(),
        fetchKinerjaPeriods(),
        fetchKinerjaLookups(),
        fetchKinerjaPolicies()
      ]);
      setRecords(evaluationData);
      setPeriods(periodData);
      setEmployees(lookupData.employees || []);
      setPolicies(policyData);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || error?.message || "Evaluasi akhir tahun belum dapat dimuat.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { void loadData(); }, []);

  const filteredRecords = useMemo(() => {
    const keyword = appliedFilters.search.trim().toLowerCase();
    return records.filter((item) => {
      const period = periods.find((periodItem) => periodItem.id === item.periodeId) || null;
      if (isPegawaiRole && currentEmployeeId && item.employeeId !== currentEmployeeId) return false;
      if (appliedFilters.year && period?.tahun && period.tahun !== appliedFilters.year) return false;
      if (appliedFilters.periodId && item.periodeId !== appliedFilters.periodId) return false;
      if (!isPegawaiRole && appliedFilters.employeeId && item.employeeId !== appliedFilters.employeeId) return false;
      if (appliedFilters.status !== "semua" && item.status !== appliedFilters.status) return false;
      if (!keyword) return true;
      return `${item.employeeName} ${item.evaluatorName} ${item.periodeName} ${item.predicate} ${item.evaluatorNote}`.toLowerCase().includes(keyword);
    });
  }, [records, periods, appliedFilters, isPegawaiRole, currentEmployeeId]);

  const summary = useMemo(() => ({
    total: filteredRecords.length,
    finalized: filteredRecords.filter((item) => item.status === "finalized").length,
    generated: filteredRecords.filter((item) => item.status === "generated").length,
    average: filteredRecords.length ? Math.round((filteredRecords.reduce((sum, item) => sum + Number(item.finalScore || 0), 0) / filteredRecords.length) * 100) / 100 : 0
  }), [filteredRecords]);

  const yearOptions = useMemo(() => {
    const years = Array.from(new Set(periods.map((item) => item.tahun).filter(Boolean))).sort((a, b) => b - a);
    return years.length ? years : [currentYear];
  }, [periods, currentYear]);

  const handleApplyFilters = () => {
    setAppliedFilters({
      ...draftFilters,
      search: draftFilters.search.trim(),
      employeeId: isPegawaiRole ? 0 : draftFilters.employeeId
    });
  };

  const handleResetFilters = () => {
    const nextFilters = createDefaultFinalEvaluationFilters(currentYear);
    setDraftFilters(nextFilters);
    setAppliedFilters(nextFilters);
  };

  const openEdit = (item: KinerjaFinalEvaluationRecord) => { setEditing(item); setForm({ periodeId: item.periodeId, employeeId: item.employeeId, evaluatorId: item.evaluatorId, policyId: item.policyId, ikuScore: item.ikuScore, ikiScore: item.ikiScore, assignmentScore: item.assignmentScore, activityScore: item.activityScore, behaviorScore: item.behaviorScore, finalScore: item.finalScore, predicate: item.predicate, evaluatorNote: item.evaluatorNote, evaluationDate: item.evaluationDate, status: item.status as KinerjaFinalEvaluationPayload["status"] }); setIsModalOpen(true); };
  const closeModal = () => { if (!isSaving) { setEditing(null); setForm(initialForm); setIsModalOpen(false); } };
  const closeGenerate = () => { if (!isGenerating) { setGenerateForm(initialGenerate); setIsGenerateOpen(false); } };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editing) return;
    setIsSaving(true);
    try {
      await updateKinerjaFinalEvaluation(editing.id, form);
      toast.success("Evaluasi diperbarui", "Evaluasi akhir tahun berhasil diperbarui.");
      closeModal();
      await loadData();
    } catch (error: any) {
      toast.error("Simpan evaluasi gagal", error?.response?.data?.message || error?.message || "Periksa kembali komponen nilai evaluasi akhir tahun.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleGenerate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsGenerating(true);
    try {
      const result = await generateKinerjaFinalEvaluations(generateForm);
      toast.success("Evaluasi dihasilkan", `${result.data?.processed || 0} evaluasi akhir tahun berhasil dibuat.`);
      closeGenerate();
      await loadData();
    } catch (error: any) {
      toast.error("Generate evaluasi gagal", error?.response?.data?.message || error?.message || "Pastikan periode dan kebijakan sudah siap.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleFinalize = async () => {
    if (!finalizeTarget) return;
    setIsFinalizing(true);
    try {
      await finalizeKinerjaFinalEvaluation(finalizeTarget.id);
      toast.success("Evaluasi difinalkan", `${finalizeTarget.employeeName} berhasil difinalkan.`);
      setFinalizeTarget(null);
      await loadData();
    } catch (error: any) {
      toast.error("Finalisasi evaluasi gagal", error?.response?.data?.message || error?.message || "Evaluasi belum dapat difinalkan.");
    } finally {
      setIsFinalizing(false);
    }
  };

  if (isLoading && !records.length) return <PageState variant="loading" title="Memuat Evaluasi Akhir Tahun" description="Sedang menyiapkan daftar evaluasi akhir tahun, periode, dan kebijakan penilaian." />;

  return (
    <div className="page-stack kinerja-page">
      <SectionHeader
        title="Evaluasi Akhir Tahun"
        description="Tinjau hasil generate evaluasi akhir tahun, koreksi bila perlu, lalu finalkan sebagai nilai resmi pegawai."
        badge="Fase 5"
        meta="Generate otomatis membaca data capaian Fase 1 sampai 4, lalu menerapkan bobot kebijakan penilaian yang aktif."
        actions={<div className="action-buttons"><button type="button" className="button-primary" onClick={() => setIsGenerateOpen(true)}>Generate Evaluasi</button></div>}
      />
      <div className="stats-grid stats-grid-four">
        <StatsCard title="Total Evaluasi" value={summary.total} caption="Seluruh evaluasi akhir tahun" />
        <StatsCard title="Generated" value={summary.generated} caption="Dihasilkan otomatis sistem" />
        <StatsCard title="Finalized" value={summary.finalized} caption="Nilai akhir resmi" />
        <StatsCard title="Rata-rata" value={summary.average} caption="Rerata nilai akhir" />
      </div>
      <div className="panel">
        <div className="panel-heading"><h3>Daftar Evaluasi Akhir Tahun</h3><p>Gunakan filter tahun, periode, pegawai, status, dan pencarian untuk memeriksa kesiapan finalisasi.</p></div>
        <div className="kinerja-toolbar kinerja-toolbar-wide kinerja-filter-grid">
          <label><span>Tahun</span><select value={draftFilters.year} onChange={(event) => setDraftFilters((current) => ({ ...current, year: Number(event.target.value) || currentYear }))}>{yearOptions.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
          <label><span>Periode</span><select value={draftFilters.periodId} onChange={(event) => setDraftFilters((current) => ({ ...current, periodId: Number(event.target.value) }))}><option value={0}>Semua Periode</option>{periods.map((item) => <option key={item.id} value={item.id}>{`${item.tahun} - ${item.namaPeriode}`}</option>)}</select></label>
          {!isPegawaiRole ? <label><span>Pegawai</span><select value={draftFilters.employeeId} onChange={(event) => setDraftFilters((current) => ({ ...current, employeeId: Number(event.target.value) }))}><option value={0}>Seluruh Pegawai</option>{employees.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label> : <div className="kinerja-filter-identity"><span>Pegawai aktif</span><strong>{user?.fullName || "Pegawai login"}</strong></div>}
          <label><span>Status</span><select value={draftFilters.status} onChange={(event) => setDraftFilters((current) => ({ ...current, status: event.target.value }))}><option value="semua">Semua Status</option><option value="draft">Draft</option><option value="generated">Generated</option><option value="reviewed">Reviewed</option><option value="calibrated">Calibrated</option><option value="finalized">Finalized</option></select></label>
          <label><span>Pencarian</span><input value={draftFilters.search} onChange={(event) => setDraftFilters((current) => ({ ...current, search: event.target.value }))} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); handleApplyFilters(); } }} placeholder="Cari pegawai, penilai, predikat, atau catatan" /></label>
          <div className="kinerja-filter-actions"><button type="button" className="button-secondary kinerja-action-reset" onClick={handleResetFilters}>Reset Filter</button><button type="button" className="button-primary kinerja-action-apply" onClick={handleApplyFilters}>Terapkan Filter</button></div>
        </div>
        <DataTable headers={["Pegawai", "Periode", "Nilai Akhir", "Predikat", "Status", "Aksi"]} errorMessage={errorMessage} onRetry={() => void loadData()}>
          {filteredRecords.map((item) => (
            <tr key={item.id}>
              <td><strong>{item.employeeName}</strong><div className="muted-text">Penilai: {item.evaluatorName}</div></td>
              <td>{item.periodeName}</td>
              <td>{item.finalScore ?? "-"}</td>
              <td>{item.predicate || "-"}</td>
              <td>{item.status}</td>
              <td>
                <ActionDropdown
                  items={[
                    { label: "Ubah Evaluasi", icon: "✎", tone: "primary", onClick: () => openEdit(item) },
                    { label: "Finalkan", icon: "✓", tone: "success", disabled: item.status === "finalized", onClick: () => setFinalizeTarget(item) }
                  ]}
                />
              </td>
            </tr>
          ))}
        </DataTable>
      </div>
      <FormModal open={isModalOpen} title="Ubah Evaluasi Akhir Tahun" description="Sesuaikan komponen nilai, catatan penilai, dan predikat sebelum finalisasi." onClose={closeModal} isBlocking={isSaving} size="xl">
        <form className="form-grid" onSubmit={(event) => void handleSubmit(event)}>
          <label><span>Periode</span><select value={form.periodeId} onChange={(event) => setForm((current) => ({ ...current, periodeId: Number(event.target.value) }))} required><option value={0}>Pilih periode</option>{periods.map((item) => <option key={item.id} value={item.id}>{`${item.tahun} - ${item.namaPeriode}`}</option>)}</select></label>
          <label><span>Kebijakan</span><select value={form.policyId ?? 0} onChange={(event) => setForm((current) => ({ ...current, policyId: Number(event.target.value) || null }))}><option value={0}>Tanpa kebijakan</option>{policies.map((item) => <option key={item.id} value={item.id}>{item.policyName}</option>)}</select></label>
          <label><span>Pegawai</span><select value={form.employeeId} onChange={(event) => setForm((current) => ({ ...current, employeeId: Number(event.target.value) }))} required><option value={0}>Pilih pegawai</option>{employees.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label><span>Penilai</span><select value={form.evaluatorId ?? 0} onChange={(event) => setForm((current) => ({ ...current, evaluatorId: Number(event.target.value) || null }))} required><option value={0}>Pilih penilai</option>{employees.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label><span>Nilai IKU</span><input type="number" value={form.ikuScore ?? ""} onChange={(event) => setForm((current) => ({ ...current, ikuScore: event.target.value === "" ? null : Number(event.target.value) }))} /></label>
          <label><span>Nilai IKI</span><input type="number" value={form.ikiScore ?? ""} onChange={(event) => setForm((current) => ({ ...current, ikiScore: event.target.value === "" ? null : Number(event.target.value) }))} /></label>
          <label><span>Nilai Penugasan</span><input type="number" value={form.assignmentScore ?? ""} onChange={(event) => setForm((current) => ({ ...current, assignmentScore: event.target.value === "" ? null : Number(event.target.value) }))} /></label>
          <label><span>Nilai Aktivitas</span><input type="number" value={form.activityScore ?? ""} onChange={(event) => setForm((current) => ({ ...current, activityScore: event.target.value === "" ? null : Number(event.target.value) }))} /></label>
          <label><span>Nilai Perilaku</span><input type="number" value={form.behaviorScore ?? ""} onChange={(event) => setForm((current) => ({ ...current, behaviorScore: event.target.value === "" ? null : Number(event.target.value) }))} /></label>
          <label><span>Nilai Akhir</span><input type="number" value={form.finalScore ?? ""} onChange={(event) => setForm((current) => ({ ...current, finalScore: event.target.value === "" ? null : Number(event.target.value) }))} /></label>
          <label><span>Predikat</span><input value={form.predicate} onChange={(event) => setForm((current) => ({ ...current, predicate: event.target.value }))} /></label>
          <label><span>Tanggal Evaluasi</span><input type="date" value={form.evaluationDate} onChange={(event) => setForm((current) => ({ ...current, evaluationDate: event.target.value }))} required /></label>
          <label><span>Status</span><select value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value as KinerjaFinalEvaluationPayload["status"] }))}><option value="draft">Draft</option><option value="generated">Generated</option><option value="reviewed">Reviewed</option><option value="calibrated">Calibrated</option><option value="finalized">Finalized</option></select></label>
          <label className="field-full"><span>Catatan Penilai</span><textarea rows={3} value={form.evaluatorNote} onChange={(event) => setForm((current) => ({ ...current, evaluatorNote: event.target.value }))} /></label>
          <div className="form-actions field-full"><button type="button" className="button-secondary" onClick={closeModal} disabled={isSaving}>Batal</button><button type="submit" className="button-primary" disabled={isSaving}>{isSaving ? "Menyimpan..." : "Simpan"}</button></div>
        </form>
      </FormModal>
      <FormModal open={isGenerateOpen} title="Generate Evaluasi Akhir Tahun" description="Pilih periode, kebijakan, penilai, dan tanggal evaluasi. Sistem akan menghitung nilai awal berdasarkan data capaian yang sudah ada." onClose={closeGenerate} isBlocking={isGenerating}>
        <form className="form-grid" onSubmit={(event) => void handleGenerate(event)}>
          <label><span>Periode</span><select value={generateForm.periodeId} onChange={(event) => setGenerateForm((current) => ({ ...current, periodeId: Number(event.target.value) }))} required><option value={0}>Pilih periode</option>{periods.map((item) => <option key={item.id} value={item.id}>{`${item.tahun} - ${item.namaPeriode}`}</option>)}</select></label>
          <label><span>Kebijakan</span><select value={generateForm.policyId ?? 0} onChange={(event) => setGenerateForm((current) => ({ ...current, policyId: Number(event.target.value) || null }))}><option value={0}>Tanpa kebijakan</option>{policies.map((item) => <option key={item.id} value={item.id}>{item.policyName}</option>)}</select></label>
          <label><span>Penilai</span><select value={generateForm.evaluatorId ?? 0} onChange={(event) => setGenerateForm((current) => ({ ...current, evaluatorId: Number(event.target.value) || null }))}><option value={0}>Pilih penilai</option>{employees.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label><span>Tanggal Evaluasi</span><input type="date" value={generateForm.evaluationDate} onChange={(event) => setGenerateForm((current) => ({ ...current, evaluationDate: event.target.value }))} /></label>
          <div className="form-actions field-full"><button type="button" className="button-secondary" onClick={closeGenerate} disabled={isGenerating}>Batal</button><button type="submit" className="button-primary" disabled={isGenerating}>{isGenerating ? "Memproses..." : "Generate"}</button></div>
        </form>
      </FormModal>
      <ConfirmationDialog open={Boolean(finalizeTarget)} title="Finalkan evaluasi akhir tahun?" description="Setelah difinalkan, nilai akan menjadi hasil resmi sampai ada sesi kalibrasi." confirmLabel="Finalkan" isLoading={isFinalizing} onConfirm={() => void handleFinalize()} onClose={() => setFinalizeTarget(null)} />
    </div>
  );
};
