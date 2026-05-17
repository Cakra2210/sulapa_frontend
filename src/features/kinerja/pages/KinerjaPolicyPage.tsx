import { FormEvent, useEffect, useMemo, useState } from "react";
import { activateKinerjaPolicy, createKinerjaPolicy, fetchKinerjaPolicies, updateKinerjaPolicy } from "@/features/kinerja/api/kinerjaEvaluationApi";
import { fetchKinerjaPeriods } from "@/features/references/api/referenceApi";
import { ActionDropdown } from "@/shared/components/ActionDropdown";
import { ConfirmationDialog } from "@/shared/components/ConfirmationDialog";
import { DataTable } from "@/shared/components/DataTable";
import { FormModal } from "@/shared/components/FormModal";
import { PageState } from "@/shared/components/PageState";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { StatsCard } from "@/shared/components/StatsCard";
import { useToast } from "@/shared/components/ToastProvider";
import { KinerjaPeriod } from "@/shared/types";
import { KinerjaPolicyPayload, KinerjaPolicyRecord } from "@/shared/types/kinerjaEvaluation";
import "@/features/kinerja/styles/kinerja.css";

const initialForm: KinerjaPolicyPayload = {
  periodeId: null,
  policyName: "",
  version: "v1.0",
  effectiveDate: new Date().toISOString().slice(0, 10),
  status: "draft",
  note: ""
};

export const KinerjaPolicyPage = () => {
  const toast = useToast();
  const [records, setRecords] = useState<KinerjaPolicyRecord[]>([]);
  const [periods, setPeriods] = useState<KinerjaPeriod[]>([]);
  const [form, setForm] = useState<KinerjaPolicyPayload>(initialForm);
  const [editing, setEditing] = useState<KinerjaPolicyRecord | null>(null);
  const [activateTarget, setActivateTarget] = useState<KinerjaPolicyRecord | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isActivating, setIsActivating] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const loadData = async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const [policyData, periodData] = await Promise.all([fetchKinerjaPolicies(), fetchKinerjaPeriods()]);
      setRecords(policyData);
      setPeriods(periodData);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || error?.message || "Kebijakan penilaian belum dapat dimuat.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { void loadData(); }, []);

  const summary = useMemo(() => ({
    total: records.length,
    active: records.filter((item) => item.status === "aktif").length,
    draft: records.filter((item) => item.status === "draft").length
  }), [records]);

  const openCreate = () => { setEditing(null); setForm(initialForm); setIsModalOpen(true); };
  const openEdit = (item: KinerjaPolicyRecord) => {
    setEditing(item);
    setForm({ periodeId: item.periodeId, policyName: item.policyName, version: item.version, effectiveDate: item.effectiveDate, status: item.status as KinerjaPolicyPayload["status"], note: item.note });
    setIsModalOpen(true);
  };
  const closeModal = () => { if (!isSaving) { setEditing(null); setForm(initialForm); setIsModalOpen(false); } };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      if (editing) {
        await updateKinerjaPolicy(editing.id, form);
        toast.success("Kebijakan diperbarui", `${form.policyName} berhasil diperbarui.`);
      } else {
        await createKinerjaPolicy(form);
        toast.success("Kebijakan ditambahkan", `${form.policyName} berhasil ditambahkan.`);
      }
      closeModal();
      await loadData();
    } catch (error: any) {
      toast.error("Simpan kebijakan gagal", error?.response?.data?.message || error?.message || "Periksa kembali data kebijakan.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleActivate = async () => {
    if (!activateTarget) return;
    setIsActivating(true);
    try {
      await activateKinerjaPolicy(activateTarget.id);
      toast.success("Kebijakan diaktifkan", `${activateTarget.policyName} sekarang menjadi kebijakan aktif.`);
      setActivateTarget(null);
      await loadData();
    } catch (error: any) {
      toast.error("Aktivasi kebijakan gagal", error?.response?.data?.message || error?.message || "Kebijakan belum dapat diaktifkan.");
    } finally {
      setIsActivating(false);
    }
  };

  if (isLoading && !records.length) {
    return <PageState variant="loading" title="Memuat Kebijakan Penilaian" description="Sedang menyiapkan daftar kebijakan dan periode kinerja." />;
  }

  return (
    <div className="page-stack kinerja-page">
      <SectionHeader
        title="Kebijakan Penilaian"
        description="Kelola versi kebijakan penilaian yang dipakai sebagai dasar evaluasi dan penetapan nilai kinerja pegawai."
        badge="Fase 5"
        meta="Aktifkan satu kebijakan per periode agar perhitungan nilai dan predikat tetap konsisten."
        actions={<button type="button" className="button-primary" onClick={openCreate}>Tambah Kebijakan</button>}
      />

      <div className="stats-grid stats-grid-three">
        <StatsCard title="Total Kebijakan" value={summary.total} caption="Seluruh versi kebijakan tersimpan" />
        <StatsCard title="Kebijakan Aktif" value={summary.active} caption="Sedang dipakai untuk evaluasi" />
        <StatsCard title="Draft" value={summary.draft} caption="Belum diaktifkan" />
      </div>

      <div className="panel">
        <div className="panel-heading panel-heading-split">
          <div>
            <h3>Daftar Kebijakan</h3>
            <p>Aktifkan kebijakan yang tepat sebelum menjalankan evaluasi akhir tahun atau kalibrasi.</p>
          </div>
        </div>
        <DataTable headers={["Periode", "Nama Kebijakan", "Versi", "Tanggal Berlaku", "Status", "Aksi"]} errorMessage={errorMessage} onRetry={() => void loadData()}>
          {records.map((item) => (
            <tr key={item.id}>
              <td>{item.periodeName}</td>
              <td><strong>{item.policyName}</strong><div className="muted-text">{item.note || "Tanpa catatan"}</div></td>
              <td>{item.version}</td>
              <td>{item.effectiveDate}</td>
              <td>{item.status}</td>
              <td>
                <ActionDropdown
                  items={[
                    { label: "Ubah Kebijakan", icon: "✎", tone: "primary", onClick: () => openEdit(item) },
                    { label: item.status === "aktif" ? "Sudah Aktif" : "Aktifkan", icon: "✓", tone: "success", disabled: item.status === "aktif", onClick: () => setActivateTarget(item) }
                  ]}
                />
              </td>
            </tr>
          ))}
        </DataTable>
      </div>

      <FormModal open={isModalOpen} title={editing ? "Ubah Kebijakan Penilaian" : "Tambah Kebijakan Penilaian"} description="Isi periode, nama kebijakan, versi, tanggal berlaku, dan status kebijakan." onClose={closeModal} isBlocking={isSaving}>
        <form className="form-grid" onSubmit={(event) => void handleSubmit(event)}>
          <label>
            <span>Periode Kinerja</span>
            <select value={form.periodeId ?? 0} onChange={(event) => setForm((current) => ({ ...current, periodeId: Number(event.target.value) || null }))}>
              <option value={0}>Tanpa periode khusus</option>
              {periods.map((period) => <option key={period.id} value={period.id}>{`${period.tahun} - ${period.namaPeriode}`}</option>)}
            </select>
          </label>
          <label>
            <span>Versi</span>
            <input value={form.version} onChange={(event) => setForm((current) => ({ ...current, version: event.target.value }))} required />
          </label>
          <label className="field-full">
            <span>Nama Kebijakan</span>
            <input value={form.policyName} onChange={(event) => setForm((current) => ({ ...current, policyName: event.target.value }))} required />
          </label>
          <label>
            <span>Tanggal Berlaku</span>
            <input type="date" value={form.effectiveDate} onChange={(event) => setForm((current) => ({ ...current, effectiveDate: event.target.value }))} required />
          </label>
          <label>
            <span>Status</span>
            <select value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value as KinerjaPolicyPayload["status"] }))}>
              <option value="draft">Draft</option>
              <option value="aktif">Aktif</option>
              <option value="nonaktif">Nonaktif</option>
            </select>
          </label>
          <label className="field-full">
            <span>Catatan</span>
            <textarea rows={3} value={form.note} onChange={(event) => setForm((current) => ({ ...current, note: event.target.value }))} />
          </label>
          <div className="form-actions field-full">
            <button type="button" className="button-secondary" onClick={closeModal} disabled={isSaving}>Batal</button>
            <button type="submit" className="button-primary" disabled={isSaving}>{isSaving ? "Menyimpan..." : "Simpan"}</button>
          </div>
        </form>
      </FormModal>

      <ConfirmationDialog
        open={Boolean(activateTarget)}
        title="Aktifkan kebijakan ini?"
        description="Kebijakan aktif pada periode yang sama akan diubah menjadi nonaktif."
        confirmLabel="Aktifkan"
        isLoading={isActivating}
        onConfirm={() => void handleActivate()}
        onClose={() => setActivateTarget(null)}
      />
    </div>
  );
};
