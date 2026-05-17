import { FormEvent, useEffect, useMemo, useState } from "react";
import { createKinerjaPredicate, fetchKinerjaPolicies, fetchKinerjaPredicates, updateKinerjaPredicate } from "@/features/kinerja/api/kinerjaEvaluationApi";
import { ActionDropdown } from "@/shared/components/ActionDropdown";
import { DataTable } from "@/shared/components/DataTable";
import { FormModal } from "@/shared/components/FormModal";
import { PageState } from "@/shared/components/PageState";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { StatsCard } from "@/shared/components/StatsCard";
import { useToast } from "@/shared/components/ToastProvider";
import { KinerjaPolicyRecord, KinerjaPredicatePayload, KinerjaPredicateRecord } from "@/shared/types/kinerjaEvaluation";
import "@/features/kinerja/styles/kinerja.css";

const initialForm: KinerjaPredicatePayload = {
  policyId: 0,
  minScore: 0,
  maxScore: 100,
  predicateName: "",
  recommendation: "",
  status: "aktif"
};

export const KinerjaPredicatePage = () => {
  const toast = useToast();
  const [records, setRecords] = useState<KinerjaPredicateRecord[]>([]);
  const [policies, setPolicies] = useState<KinerjaPolicyRecord[]>([]);
  const [policyFilter, setPolicyFilter] = useState("semua");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<KinerjaPredicateRecord | null>(null);
  const [form, setForm] = useState<KinerjaPredicatePayload>(initialForm);

  const loadData = async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const [policyData, predicateData] = await Promise.all([
        fetchKinerjaPolicies(),
        fetchKinerjaPredicates(policyFilter === "semua" ? {} : { policyId: Number(policyFilter) })
      ]);
      setPolicies(policyData);
      setRecords(predicateData);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || error?.message || "Predikat kinerja belum dapat dimuat.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { void loadData(); }, [policyFilter]);

  const summary = useMemo(() => ({
    total: records.length,
    active: records.filter((item) => item.status === "aktif").length,
    min: records.length ? Math.min(...records.map((item) => item.minScore)) : 0
  }), [records]);

  const handleResetFilters = () => {
    setPolicyFilter("semua");
  };

  const openCreate = () => { setEditing(null); setForm({ ...initialForm, policyId: policies[0]?.id || 0 }); setIsModalOpen(true); };
  const openEdit = (item: KinerjaPredicateRecord) => { setEditing(item); setForm({ policyId: item.policyId, minScore: item.minScore, maxScore: item.maxScore, predicateName: item.predicateName, recommendation: item.recommendation, status: item.status as KinerjaPredicatePayload["status"] }); setIsModalOpen(true); };
  const closeModal = () => { if (!isSaving) { setEditing(null); setForm(initialForm); setIsModalOpen(false); } };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      if (editing) {
        await updateKinerjaPredicate(editing.id, form);
        toast.success("Predikat diperbarui", "Perubahan rentang predikat berhasil disimpan.");
      } else {
        await createKinerjaPredicate(form);
        toast.success("Predikat ditambahkan", "Predikat kinerja baru berhasil ditambahkan.");
      }
      closeModal();
      await loadData();
    } catch (error: any) {
      toast.error("Simpan predikat gagal", error?.response?.data?.message || error?.message || "Periksa kembali rentang predikat.");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading && !records.length && !policies.length) {
    return <PageState variant="loading" title="Memuat Predikat Kinerja" description="Sedang menyiapkan daftar predikat dan kebijakan penilaian." />;
  }

  return (
    <div className="page-stack kinerja-page">
      <SectionHeader
        title="Predikat Kinerja"
        description="Kelola rentang nilai dan nama predikat yang akan dipakai saat evaluasi akhir tahun dan kalibrasi."
        badge="Fase 5"
        meta="Predikat membantu pimpinan membaca nilai akhir menjadi keputusan pembinaan atau penghargaan yang lebih mudah dipahami."
        actions={<button type="button" className="button-primary" onClick={openCreate}>Tambah Predikat</button>}
      />
      <div className="stats-grid stats-grid-three">
        <StatsCard title="Total Predikat" value={summary.total} caption="Rentang predikat yang tersedia" />
        <StatsCard title="Aktif" value={summary.active} caption="Dipakai saat evaluasi otomatis" />
        <StatsCard title="Nilai Awal" value={summary.min} caption="Rentang terendah yang terdefinisi" />
      </div>
      <div className="panel">
        <div className="panel-heading panel-heading-split">
          <div>
            <h3>Daftar Predikat</h3>
            <p>Atur rentang nilai akhir agar penetapan predikat konsisten di seluruh periode dan tim kerja.</p>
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
        <DataTable headers={["Kebijakan", "Predikat", "Rentang", "Rekomendasi", "Status", "Aksi"]} errorMessage={errorMessage} onRetry={() => void loadData()}>
          {records.map((item) => (
            <tr key={item.id}>
              <td>{item.policyName}</td>
              <td>{item.predicateName}</td>
              <td>{item.minScore} - {item.maxScore}</td>
              <td>{item.recommendation || "-"}</td>
              <td>{item.status}</td>
              <td>
                <ActionDropdown
                  items={[{ label: "Ubah Predikat", icon: "✎", tone: "primary", onClick: () => openEdit(item) }]}
                />
              </td>
            </tr>
          ))}
        </DataTable>
      </div>
      <FormModal open={isModalOpen} title={editing ? "Ubah Predikat Kinerja" : "Tambah Predikat Kinerja"} description="Isi kebijakan, rentang nilai, nama predikat, dan rekomendasi tindak lanjut." onClose={closeModal} isBlocking={isSaving}>
        <form className="form-grid" onSubmit={(event) => void handleSubmit(event)}>
          <label>
            <span>Kebijakan</span>
            <select value={form.policyId} onChange={(event) => setForm((current) => ({ ...current, policyId: Number(event.target.value) }))} required>
              <option value={0}>Pilih kebijakan</option>
              {policies.map((item) => <option key={item.id} value={item.id}>{item.policyName}</option>)}
            </select>
          </label>
          <label>
            <span>Status</span>
            <select value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value as KinerjaPredicatePayload["status"] }))}>
              <option value="aktif">Aktif</option>
              <option value="arsip">Arsip</option>
            </select>
          </label>
          <label>
            <span>Nilai Minimum</span>
            <input type="number" value={form.minScore} onChange={(event) => setForm((current) => ({ ...current, minScore: Number(event.target.value) }))} required />
          </label>
          <label>
            <span>Nilai Maksimum</span>
            <input type="number" value={form.maxScore} onChange={(event) => setForm((current) => ({ ...current, maxScore: Number(event.target.value) }))} required />
          </label>
          <label className="field-full">
            <span>Nama Predikat</span>
            <input value={form.predicateName} onChange={(event) => setForm((current) => ({ ...current, predicateName: event.target.value }))} required />
          </label>
          <label className="field-full">
            <span>Rekomendasi</span>
            <textarea rows={3} value={form.recommendation} onChange={(event) => setForm((current) => ({ ...current, recommendation: event.target.value }))} />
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
