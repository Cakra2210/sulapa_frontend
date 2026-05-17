import { FormEvent, useEffect, useMemo, useState } from "react";
import { createKinerjaMidyearEvaluation, fetchKinerjaMidyearEvaluations, fetchKinerjaPolicies, finalizeKinerjaMidyearEvaluation, updateKinerjaMidyearEvaluation } from "@/features/kinerja/api/kinerjaEvaluationApi";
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
import { KinerjaMidyearEvaluationPayload, KinerjaMidyearEvaluationRecord, KinerjaPolicyRecord } from "@/shared/types/kinerjaEvaluation";
import "@/features/kinerja/styles/kinerja.css";

const initialForm: KinerjaMidyearEvaluationPayload = {
  periodeId: 0,
  employeeId: 0,
  evaluatorId: null,
  policyId: null,
  achievementSummary: "",
  obstacles: "",
  improvementPlan: "",
  temporaryScore: null,
  evaluatorNote: "",
  evaluationDate: new Date().toISOString().slice(0, 10),
  status: "draft"
};

type EvaluationListFilters = {
  year: number;
  periodId: number;
  employeeId: number;
  status: string;
  search: string;
};

const createDefaultEvaluationFilters = (year = new Date().getFullYear()): EvaluationListFilters => ({
  year,
  periodId: 0,
  employeeId: 0,
  status: "semua",
  search: ""
});

export const KinerjaMidYearEvaluationPage = () => {
  const toast = useToast();
  const { user } = useAuth();
  const isPegawaiRole = user?.role === "pegawai";
  const currentEmployeeId = Number(user?.employeeId || 0);
  const currentYear = new Date().getFullYear();
  const [records, setRecords] = useState<KinerjaMidyearEvaluationRecord[]>([]);
  const [periods, setPeriods] = useState<KinerjaPeriod[]>([]);
  const [employees, setEmployees] = useState<KinerjaLookupOption[]>([]);
  const [policies, setPolicies] = useState<KinerjaPolicyRecord[]>([]);
  const [form, setForm] = useState<KinerjaMidyearEvaluationPayload>(initialForm);
  const [editing, setEditing] = useState<KinerjaMidyearEvaluationRecord | null>(null);
  const [finalizeTarget, setFinalizeTarget] = useState<KinerjaMidyearEvaluationRecord | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [draftFilters, setDraftFilters] = useState<EvaluationListFilters>(() => createDefaultEvaluationFilters(currentYear));
  const [appliedFilters, setAppliedFilters] = useState<EvaluationListFilters>(() => createDefaultEvaluationFilters(currentYear));

  const loadData = async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const [evaluationData, periodData, lookupData, policyData] = await Promise.all([
        fetchKinerjaMidyearEvaluations(),
        fetchKinerjaPeriods(),
        fetchKinerjaLookups(),
        fetchKinerjaPolicies()
      ]);
      setRecords(evaluationData);
      setPeriods(periodData);
      setEmployees(lookupData.employees || []);
      setPolicies(policyData);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || error?.message || "Evaluasi tengah tahun belum dapat dimuat.");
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
      return `${item.employeeName} ${item.evaluatorName} ${item.periodeName} ${item.achievementSummary} ${item.obstacles} ${item.improvementPlan}`.toLowerCase().includes(keyword);
    });
  }, [records, periods, appliedFilters, isPegawaiRole, currentEmployeeId]);

  const summary = useMemo(() => ({
    total: filteredRecords.length,
    final: filteredRecords.filter((item) => item.status === "final").length,
    average: filteredRecords.length ? Math.round((filteredRecords.reduce((sum, item) => sum + Number(item.temporaryScore || 0), 0) / filteredRecords.length) * 100) / 100 : 0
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
    const nextFilters = createDefaultEvaluationFilters(currentYear);
    setDraftFilters(nextFilters);
    setAppliedFilters(nextFilters);
  };

  const openCreate = () => { setEditing(null); setForm({ ...initialForm, periodeId: periods[0]?.id || 0 }); setIsModalOpen(true); };
  const openEdit = (item: KinerjaMidyearEvaluationRecord) => { setEditing(item); setForm({ periodeId: item.periodeId, employeeId: item.employeeId, evaluatorId: item.evaluatorId, policyId: item.policyId, achievementSummary: item.achievementSummary, obstacles: item.obstacles, improvementPlan: item.improvementPlan, temporaryScore: item.temporaryScore, evaluatorNote: item.evaluatorNote, evaluationDate: item.evaluationDate, status: item.status as KinerjaMidyearEvaluationPayload["status"] }); setIsModalOpen(true); };
  const closeModal = () => { if (!isSaving) { setEditing(null); setForm(initialForm); setIsModalOpen(false); } };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      if (editing) {
        await updateKinerjaMidyearEvaluation(editing.id, form);
        toast.success("Evaluasi diperbarui", "Evaluasi tengah tahun berhasil diperbarui.");
      } else {
        await createKinerjaMidyearEvaluation(form);
        toast.success("Evaluasi ditambahkan", "Evaluasi tengah tahun berhasil ditambahkan.");
      }
      closeModal();
      await loadData();
    } catch (error: any) {
      toast.error("Simpan evaluasi gagal", error?.response?.data?.message || error?.message || "Periksa kembali data evaluasi tengah tahun.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleFinalize = async () => {
    if (!finalizeTarget) return;
    setIsFinalizing(true);
    try {
      await finalizeKinerjaMidyearEvaluation(finalizeTarget.id);
      toast.success("Evaluasi difinalkan", `${finalizeTarget.employeeName} berhasil difinalkan.`);
      setFinalizeTarget(null);
      await loadData();
    } catch (error: any) {
      toast.error("Finalisasi evaluasi gagal", error?.response?.data?.message || error?.message || "Evaluasi belum dapat difinalkan.");
    } finally {
      setIsFinalizing(false);
    }
  };

  if (isLoading && !records.length) return <PageState variant="loading" title="Memuat Evaluasi Tengah Tahun" description="Sedang menyiapkan daftar evaluasi, pegawai, dan periode." />;

  return (
    <div className="page-stack kinerja-page">
      <SectionHeader
        title="Evaluasi Tengah Tahun"
        description="Catat progres capaian, hambatan, dan rencana perbaikan pegawai pada pertengahan periode penilaian."
        badge="Fase 5"
        meta="Evaluasi tengah tahun membantu atasan melakukan coaching sebelum evaluasi akhir tahun dijalankan."
        actions={<button type="button" className="button-primary" onClick={openCreate}>Tambah Evaluasi</button>}
      />
      <div className="stats-grid stats-grid-three">
        <StatsCard title="Total Evaluasi" value={summary.total} caption="Seluruh evaluasi tengah tahun" />
        <StatsCard title="Final" value={summary.final} caption="Sudah dikunci sebagai hasil tengah tahun" />
        <StatsCard title="Rata-rata" value={summary.average} caption="Nilai sementara rata-rata" />
      </div>
      <div className="panel">
        <div className="panel-heading"><h3>Daftar Evaluasi Tengah Tahun</h3><p>Gunakan filter tahun, periode, pegawai, status, dan pencarian untuk menyiapkan bahan coaching.</p></div>
        <div className="kinerja-toolbar kinerja-toolbar-wide kinerja-filter-grid">
          <label><span>Tahun</span><select value={draftFilters.year} onChange={(event) => setDraftFilters((current) => ({ ...current, year: Number(event.target.value) || currentYear }))}>{yearOptions.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
          <label><span>Periode</span><select value={draftFilters.periodId} onChange={(event) => setDraftFilters((current) => ({ ...current, periodId: Number(event.target.value) }))}><option value={0}>Semua Periode</option>{periods.map((item) => <option key={item.id} value={item.id}>{`${item.tahun} - ${item.namaPeriode}`}</option>)}</select></label>
          {!isPegawaiRole ? <label><span>Pegawai</span><select value={draftFilters.employeeId} onChange={(event) => setDraftFilters((current) => ({ ...current, employeeId: Number(event.target.value) }))}><option value={0}>Seluruh Pegawai</option>{employees.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label> : <div className="kinerja-filter-identity"><span>Pegawai aktif</span><strong>{user?.fullName || "Pegawai login"}</strong></div>}
          <label><span>Status</span><select value={draftFilters.status} onChange={(event) => setDraftFilters((current) => ({ ...current, status: event.target.value }))}><option value="semua">Semua Status</option><option value="draft">Draft</option><option value="ditinjau">Ditinjau</option><option value="final">Final</option></select></label>
          <label><span>Pencarian</span><input value={draftFilters.search} onChange={(event) => setDraftFilters((current) => ({ ...current, search: event.target.value }))} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); handleApplyFilters(); } }} placeholder="Cari pegawai, penilai, atau ringkasan" /></label>
          <div className="kinerja-filter-actions"><button type="button" className="button-secondary kinerja-action-reset" onClick={handleResetFilters}>Reset Filter</button><button type="button" className="button-primary kinerja-action-apply" onClick={handleApplyFilters}>Terapkan Filter</button></div>
        </div>
        <DataTable headers={["Pegawai", "Periode", "Nilai", "Status", "Tanggal", "Aksi"]} errorMessage={errorMessage} onRetry={() => void loadData()}>
          {filteredRecords.map((item) => (
            <tr key={item.id}>
              <td><strong>{item.employeeName}</strong><div className="muted-text">Penilai: {item.evaluatorName}</div></td>
              <td>{item.periodeName}</td>
              <td>{item.temporaryScore ?? "-"}</td>
              <td>{item.status}</td>
              <td>{item.evaluationDate}</td>
              <td>
                <ActionDropdown
                  items={[
                    { label: "Ubah Evaluasi", icon: "✎", tone: "primary", onClick: () => openEdit(item) },
                    { label: "Finalkan", icon: "✓", tone: "success", disabled: item.status === "final", onClick: () => setFinalizeTarget(item) }
                  ]}
                />
              </td>
            </tr>
          ))}
        </DataTable>
      </div>
      <FormModal open={isModalOpen} title={editing ? "Ubah Evaluasi Tengah Tahun" : "Tambah Evaluasi Tengah Tahun"} description="Pilih pegawai, periode, dan isi ringkasan capaian beserta rencana perbaikan." onClose={closeModal} isBlocking={isSaving} size="xl">
        <form className="form-grid" onSubmit={(event) => void handleSubmit(event)}>
          <label><span>Periode</span><select value={form.periodeId} onChange={(event) => setForm((current) => ({ ...current, periodeId: Number(event.target.value) }))} required><option value={0}>Pilih periode</option>{periods.map((item) => <option key={item.id} value={item.id}>{`${item.tahun} - ${item.namaPeriode}`}</option>)}</select></label>
          <label><span>Kebijakan</span><select value={form.policyId ?? 0} onChange={(event) => setForm((current) => ({ ...current, policyId: Number(event.target.value) || null }))}><option value={0}>Tanpa kebijakan</option>{policies.map((item) => <option key={item.id} value={item.id}>{item.policyName}</option>)}</select></label>
          <label><span>Pegawai</span><select value={form.employeeId} onChange={(event) => setForm((current) => ({ ...current, employeeId: Number(event.target.value) }))} required><option value={0}>Pilih pegawai</option>{employees.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label><span>Penilai</span><select value={form.evaluatorId ?? 0} onChange={(event) => setForm((current) => ({ ...current, evaluatorId: Number(event.target.value) || null }))} required><option value={0}>Pilih penilai</option>{employees.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label><span>Nilai Sementara</span><input type="number" value={form.temporaryScore ?? ""} onChange={(event) => setForm((current) => ({ ...current, temporaryScore: event.target.value === "" ? null : Number(event.target.value) }))} /></label>
          <label><span>Tanggal Evaluasi</span><input type="date" value={form.evaluationDate} onChange={(event) => setForm((current) => ({ ...current, evaluationDate: event.target.value }))} required /></label>
          <label><span>Status</span><select value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value as KinerjaMidyearEvaluationPayload["status"] }))}><option value="draft">Draft</option><option value="ditinjau">Ditinjau</option><option value="final">Final</option></select></label>
          <label className="field-full"><span>Ringkasan Capaian</span><textarea rows={3} value={form.achievementSummary} onChange={(event) => setForm((current) => ({ ...current, achievementSummary: event.target.value }))} /></label>
          <label className="field-full"><span>Hambatan</span><textarea rows={3} value={form.obstacles} onChange={(event) => setForm((current) => ({ ...current, obstacles: event.target.value }))} /></label>
          <label className="field-full"><span>Rencana Perbaikan</span><textarea rows={3} value={form.improvementPlan} onChange={(event) => setForm((current) => ({ ...current, improvementPlan: event.target.value }))} /></label>
          <label className="field-full"><span>Catatan Penilai</span><textarea rows={3} value={form.evaluatorNote} onChange={(event) => setForm((current) => ({ ...current, evaluatorNote: event.target.value }))} /></label>
          <div className="form-actions field-full"><button type="button" className="button-secondary" onClick={closeModal} disabled={isSaving}>Batal</button><button type="submit" className="button-primary" disabled={isSaving}>{isSaving ? "Menyimpan..." : "Simpan"}</button></div>
        </form>
      </FormModal>
      <ConfirmationDialog open={Boolean(finalizeTarget)} title="Finalkan evaluasi tengah tahun?" description="Setelah difinalkan, evaluasi ini menjadi hasil resmi untuk pertengahan periode." confirmLabel="Finalkan" isLoading={isFinalizing} onConfirm={() => void handleFinalize()} onClose={() => setFinalizeTarget(null)} />
    </div>
  );
};
