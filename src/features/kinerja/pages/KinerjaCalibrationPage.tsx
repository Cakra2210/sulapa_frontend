import { FormEvent, useEffect, useMemo, useState } from "react";
import { closeKinerjaCalibration, createKinerjaCalibration, createKinerjaCalibrationItem, fetchKinerjaCalibrations, fetchKinerjaFinalEvaluations, updateKinerjaCalibration, updateKinerjaCalibrationItem } from "@/features/kinerja/api/kinerjaEvaluationApi";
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
import { KinerjaLookupOption, KinerjaPeriod } from "@/shared/types";
import { KinerjaCalibrationItemPayload, KinerjaCalibrationPayload, KinerjaCalibrationRecord, KinerjaFinalEvaluationRecord } from "@/shared/types/kinerjaEvaluation";
import "@/features/kinerja/styles/kinerja.css";

const initialForm: KinerjaCalibrationPayload = {
  periodeId: 0,
  sessionName: "",
  calibrationDate: new Date().toISOString().slice(0, 10),
  chairpersonId: null,
  note: "",
  status: "draft"
};

const initialItemForm: KinerjaCalibrationItemPayload = {
  evaluationId: 0,
  employeeId: 0,
  previousScore: null,
  adjustedScore: null,
  reason: "",
  reviewerId: null
};

export const KinerjaCalibrationPage = () => {
  const toast = useToast();
  const [records, setRecords] = useState<KinerjaCalibrationRecord[]>([]);
  const [finalEvaluations, setFinalEvaluations] = useState<KinerjaFinalEvaluationRecord[]>([]);
  const [periods, setPeriods] = useState<KinerjaPeriod[]>([]);
  const [employees, setEmployees] = useState<KinerjaLookupOption[]>([]);
  const [selectedSession, setSelectedSession] = useState<KinerjaCalibrationRecord | null>(null);
  const [form, setForm] = useState<KinerjaCalibrationPayload>(initialForm);
  const [itemForm, setItemForm] = useState<KinerjaCalibrationItemPayload>(initialItemForm);
  const [editing, setEditing] = useState<KinerjaCalibrationRecord | null>(null);
  const [editingItem, setEditingItem] = useState<number | null>(null);
  const [closeTarget, setCloseTarget] = useState<KinerjaCalibrationRecord | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isItemModalOpen, setIsItemModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const loadData = async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const [calibrationData, evaluationData, periodData, lookupData] = await Promise.all([
        fetchKinerjaCalibrations(),
        fetchKinerjaFinalEvaluations(),
        fetchKinerjaPeriods(),
        fetchKinerjaLookups()
      ]);
      setRecords(calibrationData);
      setFinalEvaluations(evaluationData);
      setPeriods(periodData);
      setEmployees(lookupData.employees || []);
      setSelectedSession((current) => current ? calibrationData.find((item) => item.id === current.id) || null : calibrationData[0] || null);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || error?.message || "Data kalibrasi belum dapat dimuat.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { void loadData(); }, []);

  const summary = useMemo(() => ({
    total: records.length,
    closed: records.filter((item) => item.status === "closed").length,
    items: records.reduce((sum, item) => sum + item.totalItems, 0)
  }), [records]);

  const selectedItemOptions = useMemo(() => finalEvaluations.filter((item) => !selectedSession || item.periodeId === selectedSession.periodeId), [finalEvaluations, selectedSession]);

  const openCreate = () => { setEditing(null); setForm({ ...initialForm, periodeId: periods[0]?.id || 0 }); setIsModalOpen(true); };
  const openEdit = (item: KinerjaCalibrationRecord) => { setEditing(item); setForm({ periodeId: item.periodeId, sessionName: item.sessionName, calibrationDate: item.calibrationDate, chairpersonId: item.chairpersonId, note: item.note, status: item.status as KinerjaCalibrationPayload["status"] }); setIsModalOpen(true); };
  const closeModal = () => { if (!isSaving) { setEditing(null); setForm(initialForm); setIsModalOpen(false); } };

  const openItemCreate = () => { setEditingItem(null); setItemForm(initialItemForm); setIsItemModalOpen(true); };
  const openItemEdit = (itemId: number) => {
    if (!selectedSession) return;
    const item = selectedSession.items.find((current) => current.id === itemId);
    if (!item) return;
    setEditingItem(itemId);
    setItemForm({ evaluationId: item.evaluationId, employeeId: item.employeeId, previousScore: item.previousScore, adjustedScore: item.adjustedScore, reason: item.reason, reviewerId: item.reviewerId });
    setIsItemModalOpen(true);
  };
  const closeItemModal = () => { if (!isSaving) { setEditingItem(null); setItemForm(initialItemForm); setIsItemModalOpen(false); } };

  useEffect(() => {
    const selectedEvaluation = selectedItemOptions.find((item) => item.id === itemForm.evaluationId);
    if (!selectedEvaluation) return;
    setItemForm((current) => ({ ...current, employeeId: selectedEvaluation.employeeId, previousScore: current.previousScore == null ? selectedEvaluation.finalScore : current.previousScore }));
  }, [itemForm.evaluationId, selectedItemOptions]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      if (editing) {
        await updateKinerjaCalibration(editing.id, form);
        toast.success("Sesi kalibrasi diperbarui", "Perubahan sesi kalibrasi berhasil disimpan.");
      } else {
        await createKinerjaCalibration(form);
        toast.success("Sesi kalibrasi ditambahkan", "Sesi kalibrasi baru berhasil dibuat.");
      }
      closeModal();
      await loadData();
    } catch (error: any) {
      toast.error("Simpan sesi kalibrasi gagal", error?.response?.data?.message || error?.message || "Periksa kembali data sesi kalibrasi.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleItemSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedSession) return;
    setIsSaving(true);
    try {
      if (editingItem) {
        await updateKinerjaCalibrationItem(selectedSession.id, editingItem, itemForm);
        toast.success("Item kalibrasi diperbarui", "Perubahan item kalibrasi berhasil disimpan.");
      } else {
        await createKinerjaCalibrationItem(selectedSession.id, itemForm);
        toast.success("Item kalibrasi ditambahkan", "Item kalibrasi baru berhasil ditambahkan.");
      }
      closeItemModal();
      await loadData();
    } catch (error: any) {
      toast.error("Simpan item kalibrasi gagal", error?.response?.data?.message || error?.message || "Periksa kembali data item kalibrasi.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleCloseSession = async () => {
    if (!closeTarget) return;
    setIsClosing(true);
    try {
      await closeKinerjaCalibration(closeTarget.id);
      toast.success("Sesi kalibrasi ditutup", `${closeTarget.sessionName} berhasil ditutup dan nilai akhir diperbarui.`);
      setCloseTarget(null);
      await loadData();
    } catch (error: any) {
      toast.error("Tutup sesi kalibrasi gagal", error?.response?.data?.message || error?.message || "Sesi kalibrasi belum dapat ditutup.");
    } finally {
      setIsClosing(false);
    }
  };

  if (isLoading && !records.length) return <PageState variant="loading" title="Memuat Kalibrasi Nilai" description="Sedang menyiapkan sesi kalibrasi dan daftar evaluasi akhir tahun." />;

  return (
    <div className="page-stack kinerja-page">
      <SectionHeader
        title="Kalibrasi Nilai"
        description="Kelola sesi kalibrasi untuk meninjau ulang nilai akhir pegawai agar konsisten antar penilai dan tim kerja."
        badge="Fase 5"
        meta="Penutupan sesi kalibrasi akan memperbarui nilai akhir dan predikat pada evaluasi akhir tahun yang terkait."
        actions={<button type="button" className="button-primary" onClick={openCreate}>Tambah Sesi Kalibrasi</button>}
      />
      <div className="stats-grid stats-grid-three">
        <StatsCard title="Total Sesi" value={summary.total} caption="Seluruh sesi kalibrasi yang tersimpan" />
        <StatsCard title="Ditutup" value={summary.closed} caption="Sesi yang sudah diberlakukan" />
        <StatsCard title="Total Item" value={summary.items} caption="Item kalibrasi yang dibahas" />
      </div>
      <div className="panel">
        <div className="panel-heading panel-heading-split">
          <div>
            <h3>Daftar Sesi Kalibrasi</h3>
            <p>Pilih sesi untuk melihat item yang dibahas dan lakukan penutupan sesi saat keputusan sudah final.</p>
          </div>
        </div>
        <DataTable headers={["Nama Sesi", "Periode", "Ketua", "Status", "Item", "Aksi"]} errorMessage={errorMessage} onRetry={() => void loadData()}>
          {records.map((item) => (
            <tr key={item.id}>
              <td><strong>{item.sessionName}</strong><div className="muted-text">{item.calibrationDate}</div></td>
              <td>{item.periodeName}</td>
              <td>{item.chairpersonName}</td>
              <td>{item.status}</td>
              <td>{item.totalItems}</td>
              <td>
                <ActionDropdown
                  items={[
                    { label: "Lihat Sesi", icon: "👁", onClick: () => setSelectedSession(item) },
                    { label: "Ubah Sesi", icon: "✎", tone: "primary", onClick: () => openEdit(item) },
                    { label: "Tutup Sesi", icon: "✓", tone: "success", disabled: item.status === "closed", onClick: () => setCloseTarget(item) }
                  ]}
                />
              </td>
            </tr>
          ))}
        </DataTable>
      </div>

      {selectedSession ? (
        <div className="panel">
          <div className="panel-heading panel-heading-split">
            <div>
              <h3>Item Sesi: {selectedSession.sessionName}</h3>
              <p>{selectedSession.note || "Tanpa catatan sesi."}</p>
            </div>
            <div className="action-buttons"><button type="button" className="button-primary" onClick={openItemCreate} disabled={selectedSession.status === "closed"}>Tambah Item</button></div>
          </div>
          <DataTable headers={["Pegawai", "Nilai Sebelum", "Nilai Sesudah", "Alasan", "Reviewer", "Aksi"]}>
            {selectedSession.items.map((item) => (
              <tr key={item.id}>
                <td><strong>{item.employeeName}</strong><div className="muted-text">Predikat: {item.predicate}</div></td>
                <td>{item.previousScore ?? "-"}</td>
                <td>{item.adjustedScore ?? "-"}</td>
                <td>{item.reason || "-"}</td>
                <td>{item.reviewerName}</td>
                <td>
                  <ActionDropdown
                    items={[{ label: "Ubah Item", icon: "✎", tone: "primary", disabled: selectedSession.status === "closed", onClick: () => openItemEdit(item.id) }]}
                  />
                </td>
              </tr>
            ))}
          </DataTable>
        </div>
      ) : null}

      <FormModal open={isModalOpen} title={editing ? "Ubah Sesi Kalibrasi" : "Tambah Sesi Kalibrasi"} description="Isi periode, nama sesi, ketua sesi, catatan, dan tanggal kalibrasi." onClose={closeModal} isBlocking={isSaving}>
        <form className="form-grid" onSubmit={(event) => void handleSubmit(event)}>
          <label><span>Periode</span><select value={form.periodeId} onChange={(event) => setForm((current) => ({ ...current, periodeId: Number(event.target.value) }))} required><option value={0}>Pilih periode</option>{periods.map((item) => <option key={item.id} value={item.id}>{`${item.tahun} - ${item.namaPeriode}`}</option>)}</select></label>
          <label><span>Ketua Sesi</span><select value={form.chairpersonId ?? 0} onChange={(event) => setForm((current) => ({ ...current, chairpersonId: Number(event.target.value) || null }))} required><option value={0}>Pilih ketua</option>{employees.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label className="field-full"><span>Nama Sesi</span><input value={form.sessionName} onChange={(event) => setForm((current) => ({ ...current, sessionName: event.target.value }))} required /></label>
          <label><span>Tanggal Kalibrasi</span><input type="date" value={form.calibrationDate} onChange={(event) => setForm((current) => ({ ...current, calibrationDate: event.target.value }))} required /></label>
          <label><span>Status</span><select value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value as KinerjaCalibrationPayload["status"] }))}><option value="draft">Draft</option><option value="closed">Closed</option></select></label>
          <label className="field-full"><span>Catatan</span><textarea rows={3} value={form.note} onChange={(event) => setForm((current) => ({ ...current, note: event.target.value }))} /></label>
          <div className="form-actions field-full"><button type="button" className="button-secondary" onClick={closeModal} disabled={isSaving}>Batal</button><button type="submit" className="button-primary" disabled={isSaving}>{isSaving ? "Menyimpan..." : "Simpan"}</button></div>
        </form>
      </FormModal>

      <FormModal open={isItemModalOpen} title={editingItem ? "Ubah Item Kalibrasi" : "Tambah Item Kalibrasi"} description="Pilih evaluasi akhir tahun, lalu isi nilai sesudah kalibrasi dan alasan perubahan." onClose={closeItemModal} isBlocking={isSaving}>
        <form className="form-grid" onSubmit={(event) => void handleItemSubmit(event)}>
          <label className="field-full"><span>Evaluasi Akhir Tahun</span><select value={itemForm.evaluationId} onChange={(event) => setItemForm((current) => ({ ...current, evaluationId: Number(event.target.value), employeeId: 0, previousScore: null }))} required><option value={0}>Pilih evaluasi akhir tahun</option>{selectedItemOptions.map((item) => <option key={item.id} value={item.id}>{`${item.employeeName} - ${item.finalScore ?? 0}`}</option>)}</select></label>
          <label><span>Nilai Sebelum</span><input type="number" value={itemForm.previousScore ?? ""} onChange={(event) => setItemForm((current) => ({ ...current, previousScore: event.target.value === "" ? null : Number(event.target.value) }))} /></label>
          <label><span>Nilai Sesudah</span><input type="number" value={itemForm.adjustedScore ?? ""} onChange={(event) => setItemForm((current) => ({ ...current, adjustedScore: event.target.value === "" ? null : Number(event.target.value) }))} /></label>
          <label><span>Reviewer</span><select value={itemForm.reviewerId ?? 0} onChange={(event) => setItemForm((current) => ({ ...current, reviewerId: Number(event.target.value) || null }))}><option value={0}>Pilih reviewer</option>{employees.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label className="field-full"><span>Alasan Perubahan</span><textarea rows={3} value={itemForm.reason} onChange={(event) => setItemForm((current) => ({ ...current, reason: event.target.value }))} /></label>
          <div className="form-actions field-full"><button type="button" className="button-secondary" onClick={closeItemModal} disabled={isSaving}>Batal</button><button type="submit" className="button-primary" disabled={isSaving}>{isSaving ? "Menyimpan..." : "Simpan"}</button></div>
        </form>
      </FormModal>

      <ConfirmationDialog open={Boolean(closeTarget)} title="Tutup sesi kalibrasi?" description="Nilai akhir pegawai yang ada di sesi ini akan diperbarui sesuai hasil kalibrasi." confirmLabel="Tutup Sesi" isLoading={isClosing} onConfirm={() => void handleCloseSession()} onClose={() => setCloseTarget(null)} />
    </div>
  );
};
