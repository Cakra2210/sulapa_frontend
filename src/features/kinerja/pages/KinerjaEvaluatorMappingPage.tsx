import { FormEvent, KeyboardEvent, useEffect, useMemo, useState } from "react";
import { fetchKinerjaLookups } from "@/features/kinerja/api/kinerjaApi";
import {
  createKinerjaEvaluatorMapping,
  deleteKinerjaEvaluatorMapping,
  fetchKinerjaEvaluatorMappings,
  updateKinerjaEvaluatorMapping
} from "@/features/kinerja/api/kinerjaAutomationApi";
import { fetchKinerjaPeriods } from "@/features/references/api/referenceApi";
import { ActionDropdown } from "@/shared/components/ActionDropdown";
import { ConfirmationDialog } from "@/shared/components/ConfirmationDialog";
import { DataTable } from "@/shared/components/DataTable";
import { FormModal } from "@/shared/components/FormModal";
import { InlineNotice } from "@/shared/components/InlineNotice";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { useToast } from "@/shared/components/ToastProvider";
import { KinerjaLookupOption, KinerjaPeriod } from "@/shared/types";
import {
  KinerjaEvaluatorMappingPayload,
  KinerjaEvaluatorMappingRecord
} from "@/shared/types/kinerjaAutomation";

const initialForm: KinerjaEvaluatorMappingPayload = {
  periodeId: 0,
  pegawaiId: 0,
  timKerjaId: null,
  penilaiPegawaiId: null,
  reviewerPegawaiId: null,
  sourceType: "manual",
  note: "",
  status: "aktif"
};

const formatSource = (value: string) =>
  value === "sinkron_tim" ? "Sinkron Tim" : value === "manual" ? "Manual" : value || "-";

const formatStatus = (value: string) => (value === "aktif" ? "Aktif" : value === "arsip" ? "Arsip" : value || "-");

export const KinerjaEvaluatorMappingPage = () => {
  const toast = useToast();
  const [records, setRecords] = useState<KinerjaEvaluatorMappingRecord[]>([]);
  const [periods, setPeriods] = useState<KinerjaPeriod[]>([]);
  const [employees, setEmployees] = useState<KinerjaLookupOption[]>([]);
  const [teams, setTeams] = useState<KinerjaLookupOption[]>([]);
  const [form, setForm] = useState<KinerjaEvaluatorMappingPayload>(initialForm);
  const [selectedRecord, setSelectedRecord] = useState<KinerjaEvaluatorMappingRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<KinerjaEvaluatorMappingRecord | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    void loadInitialData();
  }, []);

  const activeMappings = useMemo(() => records.filter((item) => item.status === "aktif").length, [records]);
  const syncedMappings = useMemo(() => records.filter((item) => item.sourceType === "sinkron_tim").length, [records]);

  const loadInitialData = async () => {
    try {
      setIsLoading(true);
      setErrorMessage("");
      const [mappingData, periodData, lookupData] = await Promise.all([
        fetchKinerjaEvaluatorMappings(),
        fetchKinerjaPeriods(),
        fetchKinerjaLookups()
      ]);
      setRecords(mappingData);
      setPeriods(periodData);
      setEmployees(lookupData?.employees || []);
      setTeams(lookupData?.teams || []);
    } catch (error: any) {
      console.error(error);
      setErrorMessage(error?.response?.data?.message || "Data pemetaan penilai belum dapat dimuat.");
    } finally {
      setIsLoading(false);
    }
  };

  const loadMappings = async (searchValue = search) => {
    try {
      setIsLoading(true);
      setErrorMessage("");
      const data = await fetchKinerjaEvaluatorMappings({ search: searchValue.trim() });
      setRecords(data);
    } catch (error: any) {
      console.error(error);
      setErrorMessage(error?.response?.data?.message || "Data pemetaan penilai belum dapat dimuat.");
    } finally {
      setIsLoading(false);
    }
  };

  const resetForm = () => {
    if (isSubmitting) return;
    setForm(initialForm);
    setSelectedRecord(null);
    setIsFormOpen(false);
  };

  const handleOpenAddForm = () => {
    setSelectedRecord(null);
    setForm(initialForm);
    setIsFormOpen(true);
  };

  const handleEdit = (record: KinerjaEvaluatorMappingRecord) => {
    setSelectedRecord(record);
    setForm({
      periodeId: record.periodeId,
      pegawaiId: record.pegawaiId,
      timKerjaId: record.timKerjaId,
      penilaiPegawaiId: record.penilaiPegawaiId,
      reviewerPegawaiId: record.reviewerPegawaiId,
      sourceType: (record.sourceType || "manual") as KinerjaEvaluatorMappingPayload["sourceType"],
      note: record.note || "",
      status: (record.status || "aktif") as KinerjaEvaluatorMappingPayload["status"]
    });
    setIsFormOpen(true);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    try {
      if (selectedRecord) {
        await updateKinerjaEvaluatorMapping(selectedRecord.id, form);
        toast.success("Pemetaan diperbarui", "Pemetaan penilai berhasil diperbarui.");
      } else {
        await createKinerjaEvaluatorMapping(form);
        toast.success("Pemetaan ditambahkan", "Pemetaan penilai berhasil ditambahkan.");
      }
      await loadMappings();
      resetForm();
    } catch (error: any) {
      toast.error("Simpan pemetaan gagal", error?.response?.data?.message || "Data belum dapat disimpan.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleApplyFilters = () => {
    void loadMappings(search);
  };

  const handleResetFilters = () => {
    setSearch("");
    void loadMappings("");
  };

  const handleFilterKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      handleApplyFilters();
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await deleteKinerjaEvaluatorMapping(deleteTarget.id);
      toast.success("Pemetaan dihapus", "Pemetaan penilai berhasil dihapus.");
      setDeleteTarget(null);
      await loadMappings();
    } catch (error: any) {
      toast.error("Hapus pemetaan gagal", error?.response?.data?.message || "Data belum dapat dihapus.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="page-stack">
      <SectionHeader
        title="Pemetaan Penilai"
        description="Tetapkan pasangan pegawai, penilai, dan reviewer per periode untuk mempercepat dialog kinerja, evaluasi, dan kalibrasi."
        badge="Fase 7"
        meta="Pemetaan ini menjadi fondasi otomatisasi evaluasi akhir dan sinkronisasi penilai dari tim kerja."
        actions={<button className="button-primary" onClick={handleOpenAddForm}>Tambah Pemetaan</button>}
      />

      {errorMessage ? (
        <InlineNotice tone="danger" title="Data pemetaan penilai belum dapat dimuat" actionLabel="Muat ulang" onAction={() => void loadInitialData()}>
          {errorMessage}
        </InlineNotice>
      ) : null}

      <div className="stats-grid">
        <div className="stats-card"><span className="stats-label">Total pemetaan</span><strong>{records.length}</strong><small>Jumlah pegawai yang sudah dipetakan ke penilai.</small></div>
        <div className="stats-card"><span className="stats-label">Status aktif</span><strong>{activeMappings}</strong><small>Pemetaan yang dipakai pada periode berjalan.</small></div>
        <div className="stats-card"><span className="stats-label">Hasil sinkron</span><strong>{syncedMappings}</strong><small>Pemetaan yang dibentuk otomatis dari struktur tim.</small></div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <h3>Daftar Pemetaan Penilai</h3>
          <p>Kelola mapping penilai per pegawai dan per periode kinerja.</p>
        </div>
        <DataTable
          headers={["Periode", "Pegawai", "Tim Kerja", "Penilai", "Reviewer", "Sumber", "Status", "Aksi"]}
          isLoading={isLoading}
          emptyMessage="Belum ada pemetaan penilai."
          errorMessage={errorMessage}
          onRetry={() => void loadInitialData()}
          toolbar={
            <div className="toolbar-row">
              <input
                type="search"
                className="table-search"
                placeholder="Cari pegawai, penilai, reviewer, atau periode"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                onKeyDown={handleFilterKeyDown}
              />
              <button type="button" className="button-secondary system-filter-reset" onClick={handleResetFilters}>Reset Filter</button>
              <button type="button" className="button-primary system-filter-apply" onClick={handleApplyFilters}>Terapkan Filter</button>
            </div>
          }
        >
          {records.map((record) => (
            <tr key={record.id}>
              <td>{record.periodeName}</td>
              <td>{record.pegawaiName}</td>
              <td>{record.timKerjaName || "-"}</td>
              <td>{record.penilaiPegawaiName || "-"}</td>
              <td>{record.reviewerPegawaiName || "-"}</td>
              <td>{formatSource(record.sourceType)}</td>
              <td>{formatStatus(record.status)}</td>
              <td>
                <ActionDropdown
                  items={[
                    { label: "Ubah Pemetaan", icon: "✎", tone: "primary", onClick: () => handleEdit(record) },
                    { label: "Hapus Pemetaan", icon: "🗑", tone: "danger", onClick: () => setDeleteTarget(record) }
                  ]}
                />
              </td>
            </tr>
          ))}
        </DataTable>
      </div>

      <FormModal
        open={isFormOpen}
        title={selectedRecord ? "Ubah Pemetaan Penilai" : "Tambah Pemetaan Penilai"}
        description="Pilih periode, pegawai, tim kerja, penilai, dan reviewer. Status aktif akan dipakai oleh otomatisasi evaluasi."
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
            <span>Pegawai</span>
            <select value={form.pegawaiId} onChange={(event) => setForm((current) => ({ ...current, pegawaiId: Number(event.target.value) }))} required>
              <option value="0">Pilih pegawai</option>
              {employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.name}</option>)}
            </select>
          </label>
          <label>
            <span>Tim Kerja</span>
            <select value={form.timKerjaId ?? ""} onChange={(event) => setForm((current) => ({ ...current, timKerjaId: event.target.value ? Number(event.target.value) : null }))}>
              <option value="">Pilih tim kerja</option>
              {teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
            </select>
          </label>
          <label>
            <span>Penilai</span>
            <select value={form.penilaiPegawaiId ?? ""} onChange={(event) => setForm((current) => ({ ...current, penilaiPegawaiId: event.target.value ? Number(event.target.value) : null }))}>
              <option value="">Pilih penilai</option>
              {employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.name}</option>)}
            </select>
          </label>
          <label>
            <span>Reviewer</span>
            <select value={form.reviewerPegawaiId ?? ""} onChange={(event) => setForm((current) => ({ ...current, reviewerPegawaiId: event.target.value ? Number(event.target.value) : null }))}>
              <option value="">Pilih reviewer</option>
              {employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.name}</option>)}
            </select>
          </label>
          <label>
            <span>Sumber</span>
            <select value={form.sourceType} onChange={(event) => setForm((current) => ({ ...current, sourceType: event.target.value as KinerjaEvaluatorMappingPayload["sourceType"] }))}>
              <option value="manual">Manual</option>
              <option value="sinkron_tim">Sinkron Tim</option>
            </select>
          </label>
          <label>
            <span>Status</span>
            <select value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value as KinerjaEvaluatorMappingPayload["status"] }))}>
              <option value="aktif">Aktif</option>
              <option value="arsip">Arsip</option>
            </select>
          </label>
          <label className="field-full">
            <span>Catatan</span>
            <textarea rows={3} value={form.note} onChange={(event) => setForm((current) => ({ ...current, note: event.target.value }))} />
          </label>
          <div className="field-full modal-actions modal-actions-inline">
            <button type="button" className="button-secondary" onClick={resetForm} disabled={isSubmitting}>Batal</button>
            <button type="submit" className="button-primary" disabled={isSubmitting}>{isSubmitting ? "Menyimpan..." : selectedRecord ? "Simpan Perubahan" : "Simpan Pemetaan"}</button>
          </div>
        </form>
      </FormModal>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        title="Hapus pemetaan penilai?"
        description={`Pemetaan untuk ${deleteTarget?.pegawaiName || "pegawai ini"} akan dihapus dari periode terkait.`}
        confirmLabel={isDeleting ? "Menghapus..." : "Hapus"}
        cancelLabel="Batal"
        tone="danger"
        isLoading={isDeleting}
        onConfirm={() => void handleDelete()}
        onClose={() => !isDeleting && setDeleteTarget(null)}
      />
    </div>
  );
};
