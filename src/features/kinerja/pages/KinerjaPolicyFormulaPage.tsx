import { FormEvent, useEffect, useMemo, useState } from "react";
import { createKinerjaPolicyFormula, fetchKinerjaPolicies, fetchKinerjaPolicyFormulas, updateKinerjaPolicyFormula } from "@/features/kinerja/api/kinerjaEvaluationApi";
import { ActionDropdown } from "@/shared/components/ActionDropdown";
import { DataTable } from "@/shared/components/DataTable";
import { FormModal } from "@/shared/components/FormModal";
import { PageState } from "@/shared/components/PageState";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { StatsCard } from "@/shared/components/StatsCard";
import { useToast } from "@/shared/components/ToastProvider";
import { KinerjaPolicyFormulaPayload, KinerjaPolicyFormulaRecord, KinerjaPolicyRecord } from "@/shared/types/kinerjaEvaluation";
import "@/features/kinerja/styles/kinerja.css";

const initialForm: KinerjaPolicyFormulaPayload = {
  policyId: 0,
  component: "iki",
  jobType: "umum",
  weight: 0,
  formula: "",
  minScore: null,
  maxScore: null,
  roundingType: "normal",
  penalty: null,
  bonus: null,
  status: "aktif"
};

export const KinerjaPolicyFormulaPage = () => {
  const toast = useToast();
  const [records, setRecords] = useState<KinerjaPolicyFormulaRecord[]>([]);
  const [policies, setPolicies] = useState<KinerjaPolicyRecord[]>([]);
  const [policyFilter, setPolicyFilter] = useState("semua");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<KinerjaPolicyFormulaRecord | null>(null);
  const [form, setForm] = useState<KinerjaPolicyFormulaPayload>(initialForm);

  const loadData = async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const [policyData, formulaData] = await Promise.all([
        fetchKinerjaPolicies(),
        fetchKinerjaPolicyFormulas(policyFilter === "semua" ? {} : { policyId: Number(policyFilter) })
      ]);
      setPolicies(policyData);
      setRecords(formulaData);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || error?.message || "Formula penilaian belum dapat dimuat.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { void loadData(); }, [policyFilter]);

  const summary = useMemo(() => ({
    total: records.length,
    active: records.filter((item) => item.status === "aktif").length,
    components: new Set(records.map((item) => item.component)).size
  }), [records]);

  const handleResetFilters = () => {
    setPolicyFilter("semua");
  };

  const openCreate = () => { setEditing(null); setForm({ ...initialForm, policyId: policies[0]?.id || 0 }); setIsModalOpen(true); };
  const openEdit = (item: KinerjaPolicyFormulaRecord) => {
    setEditing(item);
    setForm({ policyId: item.policyId, component: item.component as KinerjaPolicyFormulaPayload["component"], jobType: item.jobType, weight: item.weight, formula: item.formula, minScore: item.minScore, maxScore: item.maxScore, roundingType: item.roundingType as KinerjaPolicyFormulaPayload["roundingType"], penalty: item.penalty, bonus: item.bonus, status: item.status as KinerjaPolicyFormulaPayload["status"] });
    setIsModalOpen(true);
  };
  const closeModal = () => { if (!isSaving) { setEditing(null); setForm(initialForm); setIsModalOpen(false); } };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      if (editing) {
        await updateKinerjaPolicyFormula(editing.id, form);
        toast.success("Formula diperbarui", "Perubahan formula berhasil disimpan.");
      } else {
        await createKinerjaPolicyFormula(form);
        toast.success("Formula ditambahkan", "Formula penilaian baru berhasil ditambahkan.");
      }
      closeModal();
      await loadData();
    } catch (error: any) {
      toast.error("Simpan formula gagal", error?.response?.data?.message || error?.message || "Periksa kembali data formula.");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading && !records.length && !policies.length) {
    return <PageState variant="loading" title="Memuat Formula Penilaian" description="Sedang menyiapkan daftar formula dan kebijakan aktif." />;
  }

  return (
    <div className="page-stack kinerja-page">
      <SectionHeader
        title="Formula Penilaian"
        description="Kelola bobot, formula, batas nilai, pembulatan, penalti, dan bonus untuk setiap komponen penilaian."
        badge="Fase 5"
        meta="Formula aktif akan dipakai saat sistem menghasilkan evaluasi akhir tahun secara otomatis."
        actions={<button type="button" className="button-primary" onClick={openCreate}>Tambah Formula</button>}
      />
      <div className="stats-grid stats-grid-three">
        <StatsCard title="Total Formula" value={summary.total} caption="Seluruh formula yang tersimpan" />
        <StatsCard title="Aktif" value={summary.active} caption="Siap dipakai oleh engine penilaian" />
        <StatsCard title="Komponen" value={summary.components} caption="Komponen yang sudah memiliki formula" />
      </div>
      <div className="panel">
        <div className="panel-heading panel-heading-split">
          <div>
            <h3>Daftar Formula</h3>
            <p>Pastikan bobot antar komponen seimbang dan formula tiap komponen terdokumentasi dengan jelas.</p>
          </div>
          <div className="system-filter-grid">
            <label>
              <span>Kebijakan</span>
              <select value={policyFilter} onChange={(event) => setPolicyFilter(event.target.value)}>
                <option value="semua">Semua Kebijakan</option>
                {policies.map((item) => <option key={item.id} value={item.id}>{item.policyName}</option>)}
              </select>
            </label>
            <div className="system-filter-actions">
              <button type="button" className="button-secondary system-filter-reset" onClick={handleResetFilters}>Reset Filter</button>
            </div>
          </div>
        </div>
        <DataTable headers={["Kebijakan", "Komponen", "Jenis Jabatan", "Bobot", "Batas Nilai", "Status", "Aksi"]} errorMessage={errorMessage} onRetry={() => void loadData()}>
          {records.map((item) => (
            <tr key={item.id}>
              <td>{item.policyName}</td>
              <td><strong>{item.component}</strong><div className="muted-text">{item.formula || "Tanpa formula teks"}</div></td>
              <td>{item.jobType}</td>
              <td>{item.weight ?? 0}</td>
              <td>{item.minScore ?? "-"} s.d. {item.maxScore ?? "-"}</td>
              <td>{item.status}</td>
              <td>
                <ActionDropdown
                  items={[{ label: "Ubah Formula", icon: "✎", tone: "primary", onClick: () => openEdit(item) }]}
                />
              </td>
            </tr>
          ))}
        </DataTable>
      </div>
      <FormModal open={isModalOpen} title={editing ? "Ubah Formula Penilaian" : "Tambah Formula Penilaian"} description="Pilih kebijakan, komponen, bobot, dan aturan formula yang ingin dipakai." onClose={closeModal} isBlocking={isSaving} size="xl">
        <form className="form-grid" onSubmit={(event) => void handleSubmit(event)}>
          <label>
            <span>Kebijakan</span>
            <select value={form.policyId} onChange={(event) => setForm((current) => ({ ...current, policyId: Number(event.target.value) }))} required>
              <option value={0}>Pilih kebijakan</option>
              {policies.map((item) => <option key={item.id} value={item.id}>{item.policyName}</option>)}
            </select>
          </label>
          <label>
            <span>Komponen</span>
            <select value={form.component} onChange={(event) => setForm((current) => ({ ...current, component: event.target.value as KinerjaPolicyFormulaPayload["component"] }))}>
              <option value="iku">IKU</option>
              <option value="iki">IKI</option>
              <option value="penugasan">Penugasan</option>
              <option value="aktivitas">Aktivitas</option>
              <option value="perilaku">Perilaku</option>
            </select>
          </label>
          <label>
            <span>Jenis Jabatan</span>
            <input value={form.jobType} onChange={(event) => setForm((current) => ({ ...current, jobType: event.target.value }))} required />
          </label>
          <label>
            <span>Bobot</span>
            <input type="number" value={form.weight ?? ""} onChange={(event) => setForm((current) => ({ ...current, weight: event.target.value === "" ? null : Number(event.target.value) }))} />
          </label>
          <label>
            <span>Batas Minimum</span>
            <input type="number" value={form.minScore ?? ""} onChange={(event) => setForm((current) => ({ ...current, minScore: event.target.value === "" ? null : Number(event.target.value) }))} />
          </label>
          <label>
            <span>Batas Maksimum</span>
            <input type="number" value={form.maxScore ?? ""} onChange={(event) => setForm((current) => ({ ...current, maxScore: event.target.value === "" ? null : Number(event.target.value) }))} />
          </label>
          <label>
            <span>Pembulatan</span>
            <select value={form.roundingType} onChange={(event) => setForm((current) => ({ ...current, roundingType: event.target.value as KinerjaPolicyFormulaPayload["roundingType"] }))}>
              <option value="normal">Normal</option>
              <option value="ke_atas">Ke Atas</option>
              <option value="ke_bawah">Ke Bawah</option>
            </select>
          </label>
          <label>
            <span>Penalti</span>
            <input type="number" value={form.penalty ?? ""} onChange={(event) => setForm((current) => ({ ...current, penalty: event.target.value === "" ? null : Number(event.target.value) }))} />
          </label>
          <label>
            <span>Bonus</span>
            <input type="number" value={form.bonus ?? ""} onChange={(event) => setForm((current) => ({ ...current, bonus: event.target.value === "" ? null : Number(event.target.value) }))} />
          </label>
          <label>
            <span>Status</span>
            <select value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value as KinerjaPolicyFormulaPayload["status"] }))}>
              <option value="aktif">Aktif</option>
              <option value="arsip">Arsip</option>
            </select>
          </label>
          <label className="field-full">
            <span>Formula</span>
            <textarea rows={4} value={form.formula} onChange={(event) => setForm((current) => ({ ...current, formula: event.target.value }))} placeholder="Contoh: skor = capaian x bobot / 100" />
          </label>
          <div className="form-actions field-full">
            <button type="button" className="button-secondary" onClick={closeModal} disabled={isSaving}>Batal</button>
            <button type="submit" className="button-primary" disabled={isSaving}>{isSaving ? "Menyimpan..." : "Simpan"}</button>
          </div>
        </form>
      </FormModal>
    </div>
  );
};
