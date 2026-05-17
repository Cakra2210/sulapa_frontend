import { useEffect, useMemo, useState } from "react";
import {
  createKinerjaFeedback,
  fetchKinerjaAssignments,
  fetchKinerjaFeedbacks,
  fetchKinerjaLookups,
  markKinerjaFeedbackRead,
  updateKinerjaFeedback
} from "@/features/kinerja/api/kinerjaApi";
import { fetchKinerjaPeriods, fetchPerformanceIndicators } from "@/features/references/api/referenceApi";
import { ConfirmationDialog } from "@/shared/components/ConfirmationDialog";
import { ActionDropdown } from "@/shared/components/ActionDropdown";
import { DataTable } from "@/shared/components/DataTable";
import { FormModal } from "@/shared/components/FormModal";
import { PageState } from "@/shared/components/PageState";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { StatsCard } from "@/shared/components/StatsCard";
import { useToast } from "@/shared/components/ToastProvider";
import { KinerjaFeedbackPayload, KinerjaFeedbackRecord, KinerjaLookups, KinerjaPeriod, KinerjaAssignmentRecord, PerformanceIndicator } from "@/shared/types";
import "@/features/kinerja/styles/kinerja.css";

const defaultLookups: KinerjaLookups = {
  employees: [], workUnits: [], teams: [], teamStatuses: ["aktif", "arsip"], assignmentStatuses: ["draft", "berjalan", "selesai", "tertunda"], logbookStatuses: ["draft", "dikirim", "disetujui", "revisi"], recommendationStatuses: ["draf", "ditinjau", "direkomendasikan", "ditindaklanjuti", "ditolak"], months: []
};

const initialForm: KinerjaFeedbackPayload = {
  periodeId: null,
  pegawaiId: 0,
  pemberiFeedbackId: 0,
  indikatorKinerjaId: null,
  assignmentId: null,
  feedbackType: "koreksi",
  content: "",
  feedbackDate: new Date().toISOString().slice(0, 10),
  readStatus: "baru"
};

export const KinerjaFeedbackPage = () => {
  const toast = useToast();
  const [records, setRecords] = useState<KinerjaFeedbackRecord[]>([]);
  const [lookups, setLookups] = useState<KinerjaLookups>(defaultLookups);
  const [periods, setPeriods] = useState<KinerjaPeriod[]>([]);
  const [assignments, setAssignments] = useState<KinerjaAssignmentRecord[]>([]);
  const [indicators, setIndicators] = useState<PerformanceIndicator[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("semua");
  const [readStatusFilter, setReadStatusFilter] = useState("semua");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<KinerjaFeedbackRecord | null>(null);
  const [readTarget, setReadTarget] = useState<KinerjaFeedbackRecord | null>(null);
  const [form, setForm] = useState<KinerjaFeedbackPayload>(initialForm);

  const loadData = async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const [feedbackData, lookupData, periodData, assignmentData, indicatorData] = await Promise.all([
        fetchKinerjaFeedbacks({
          feedbackType: typeFilter === "semua" ? undefined : typeFilter,
          readStatus: readStatusFilter === "semua" ? undefined : readStatusFilter,
          search: search || undefined
        }),
        fetchKinerjaLookups(),
        fetchKinerjaPeriods(),
        fetchKinerjaAssignments({}),
        fetchPerformanceIndicators()
      ]);
      setRecords(feedbackData);
      setLookups(lookupData);
      setPeriods(periodData);
      setAssignments(assignmentData);
      setIndicators(indicatorData);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || error?.message || "Data umpan balik belum dapat dimuat");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [typeFilter, readStatusFilter]);

  const filteredRecords = useMemo(() => {
    if (!search.trim()) return records;
    const keyword = search.toLowerCase();
    return records.filter((item) => `${item.pegawaiName} ${item.pemberiFeedbackName} ${item.content}`.toLowerCase().includes(keyword));
  }, [records, search]);

  const summary = useMemo(() => ({
    total: records.length,
    unread: records.filter((item) => item.readStatus === "baru").length,
    corrections: records.filter((item) => item.feedbackType === "koreksi").length,
    coaching: records.filter((item) => item.feedbackType === "pembinaan").length
  }), [records]);

  const openCreateModal = () => {
    setEditingItem(null);
    setForm({ ...initialForm, feedbackDate: new Date().toISOString().slice(0, 10) });
    setIsModalOpen(true);
  };

  const openEditModal = (item: KinerjaFeedbackRecord) => {
    setEditingItem(item);
    setForm({
      periodeId: item.periodeId,
      pegawaiId: item.pegawaiId,
      pemberiFeedbackId: item.pemberiFeedbackId,
      indikatorKinerjaId: item.indikatorKinerjaId,
      assignmentId: item.assignmentId,
      feedbackType: item.feedbackType as KinerjaFeedbackPayload["feedbackType"],
      content: item.content,
      feedbackDate: item.feedbackDate,
      readStatus: item.readStatus as KinerjaFeedbackPayload["readStatus"]
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    if (isSaving) return;
    setIsModalOpen(false);
    setEditingItem(null);
    setForm(initialForm);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      if (editingItem) {
        await updateKinerjaFeedback(editingItem.id, form);
        toast.success("Umpan balik diperbarui", "Perubahan berhasil disimpan.");
      } else {
        await createKinerjaFeedback(form);
        toast.success("Umpan balik ditambahkan", "Umpan balik baru berhasil dicatat.");
      }
      closeModal();
      await loadData();
    } catch (error: any) {
      toast.error("Gagal menyimpan umpan balik", error?.response?.data?.message || error?.message || "Periksa kembali form umpan balik.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleRead = async () => {
    if (!readTarget) return;
    try {
      await markKinerjaFeedbackRead(readTarget.id);
      toast.success("Umpan balik ditandai dibaca", `${readTarget.pegawaiName} sudah ditandai.`);
      setReadTarget(null);
      await loadData();
    } catch (error: any) {
      toast.error("Gagal memperbarui status baca", error?.response?.data?.message || error?.message || "Status baca belum dapat diubah.");
    }
  };

  if (isLoading && !records.length) {
    return <PageState variant="loading" title="Memuat Umpan Balik" description="Sedang menyiapkan daftar umpan balik dan pilihan referensi." />;
  }

  return (
    <div className="page-stack kinerja-page">
      <SectionHeader
        title="Umpan Balik"
        description="Kelola umpan balik, koreksi, dan pembinaan yang diberikan kepada pegawai sebagai bahan coaching dan evaluasi."
        badge="Fase 4"
        meta="Umpan balik yang tercatat akan muncul sebagai notifikasi tindak lanjut bagi pegawai terkait."
      />

      <div className="stats-grid stats-grid-four">
        <StatsCard title="Total Umpan Balik" value={summary.total} caption="Seluruh catatan umpan balik" />
        <StatsCard title="Belum Dibaca" value={summary.unread} caption="Perlu ditindaklanjuti pegawai" />
        <StatsCard title="Koreksi" value={summary.corrections} caption="Catatan perbaikan kerja" />
        <StatsCard title="Pembinaan" value={summary.coaching} caption="Arah pembinaan dan coaching" />
      </div>

      <div className="panel">
        <div className="panel-heading panel-heading-split">
          <div>
            <h3>Daftar Umpan Balik</h3>
            <p>Gunakan daftar ini untuk menyimpan riwayat feedback yang berkaitan dengan indikator, penugasan, atau perilaku kerja.</p>
          </div>
          <div className="action-buttons">
            <button type="button" className="button-primary" onClick={openCreateModal}>Tambah Umpan Balik</button>
          </div>
        </div>

        <div className="kinerja-toolbar kinerja-toolbar-wide">
          <label>
            <span>Pencarian</span>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari pegawai, pemberi feedback, atau isi catatan" />
          </label>
          <label>
            <span>Jenis</span>
            <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
              <option value="semua">Semua Jenis</option>
              <option value="apresiasi">Apresiasi</option>
              <option value="koreksi">Koreksi</option>
              <option value="pembinaan">Pembinaan</option>
            </select>
          </label>
          <label>
            <span>Status Baca</span>
            <select value={readStatusFilter} onChange={(event) => setReadStatusFilter(event.target.value)}>
              <option value="semua">Semua Status</option>
              <option value="baru">Baru</option>
              <option value="dibaca">Dibaca</option>
            </select>
          </label>
          <div className="action-buttons">
            <button type="button" className="button-secondary" onClick={() => void loadData()}>Terapkan</button>
          </div>
        </div>

        <DataTable headers={["Pegawai", "Pemberi", "Isi Umpan Balik", "Tanggal", "Status", "Aksi"]} errorMessage={errorMessage} onRetry={() => void loadData()}>
          {filteredRecords.map((item) => (
            <tr key={item.id}>
              <td>
                <strong>{item.pegawaiName}</strong>
                <div className="muted-text">{item.periodeName}</div>
              </td>
              <td>
                <strong>{item.pemberiFeedbackName}</strong>
                <div className="muted-text">{item.feedbackType}</div>
              </td>
              <td>
                <strong>{item.content}</strong>
                <div className="muted-text">{item.indikatorKinerjaName !== "-" ? item.indikatorKinerjaName : item.assignmentTitle}</div>
              </td>
              <td>{item.feedbackDate}</td>
              <td>{item.readStatus}</td>
              <td>
                <ActionDropdown
                  items={[
                    { label: "Ubah Umpan Balik", icon: "✎", tone: "primary", onClick: () => openEditModal(item) },
                    { label: "Tandai Dibaca", icon: "✓", tone: "success", onClick: () => setReadTarget(item) }
                  ]}
                />
              </td>
            </tr>
          ))}
        </DataTable>
      </div>

      <FormModal
        open={isModalOpen}
        title={editingItem ? "Ubah Umpan Balik" : "Tambah Umpan Balik"}
        description="Pilih periode, pegawai, pemberi feedback, lalu tuliskan isi umpan balik dengan jelas."
        onClose={closeModal}
        isBlocking={isSaving}
        size="lg"
      >
        <form className="form-grid" onSubmit={(event) => void handleSubmit(event)}>
          <label>
            <span>Periode Kinerja</span>
            <select value={form.periodeId ?? 0} onChange={(event) => setForm((current) => ({ ...current, periodeId: Number(event.target.value) || null }))}>
              <option value={0}>Pilih periode</option>
              {periods.map((item) => <option key={item.id} value={item.id}>{`${item.tahun} - ${item.namaPeriode}`}</option>)}
            </select>
          </label>
          <label>
            <span>Pegawai Penerima</span>
            <select value={form.pegawaiId} onChange={(event) => setForm((current) => ({ ...current, pegawaiId: Number(event.target.value) }))} required>
              <option value={0}>Pilih pegawai</option>
              {lookups.employees.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label>
            <span>Pemberi Feedback</span>
            <select value={form.pemberiFeedbackId} onChange={(event) => setForm((current) => ({ ...current, pemberiFeedbackId: Number(event.target.value) }))} required>
              <option value={0}>Pilih pemberi feedback</option>
              {lookups.employees.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label>
            <span>Jenis Umpan Balik</span>
            <select value={form.feedbackType} onChange={(event) => setForm((current) => ({ ...current, feedbackType: event.target.value as KinerjaFeedbackPayload["feedbackType"] }))}>
              <option value="apresiasi">Apresiasi</option>
              <option value="koreksi">Koreksi</option>
              <option value="pembinaan">Pembinaan</option>
            </select>
          </label>
          <label>
            <span>Indikator Kinerja</span>
            <select value={form.indikatorKinerjaId ?? 0} onChange={(event) => setForm((current) => ({ ...current, indikatorKinerjaId: Number(event.target.value) || null }))}>
              <option value={0}>Opsional</option>
              {indicators.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label>
            <span>Penugasan</span>
            <select value={form.assignmentId ?? 0} onChange={(event) => setForm((current) => ({ ...current, assignmentId: Number(event.target.value) || null }))}>
              <option value={0}>Opsional</option>
              {assignments.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
            </select>
          </label>
          <label>
            <span>Tanggal Umpan Balik</span>
            <input type="date" value={form.feedbackDate} onChange={(event) => setForm((current) => ({ ...current, feedbackDate: event.target.value }))} required />
          </label>
          <label>
            <span>Status Baca</span>
            <select value={form.readStatus} onChange={(event) => setForm((current) => ({ ...current, readStatus: event.target.value as KinerjaFeedbackPayload["readStatus"] }))}>
              <option value="baru">Baru</option>
              <option value="dibaca">Dibaca</option>
            </select>
          </label>
          <label className="field-full">
            <span>Isi Umpan Balik</span>
            <textarea value={form.content} onChange={(event) => setForm((current) => ({ ...current, content: event.target.value }))} rows={4} required />
          </label>
          <div className="modal-actions field-full">
            <button type="button" className="button-secondary" onClick={closeModal} disabled={isSaving}>Batal</button>
            <button type="submit" className="button-primary" disabled={isSaving}>{isSaving ? "Menyimpan..." : "Simpan"}</button>
          </div>
        </form>
      </FormModal>

      <ConfirmationDialog
        open={Boolean(readTarget)}
        title="Tandai umpan balik sudah dibaca?"
        description={readTarget ? `Umpan balik untuk ${readTarget.pegawaiName} akan ditandai sudah dibaca.` : ""}
        confirmLabel="Ya, tandai dibaca"
        cancelLabel="Batal"
        onClose={() => setReadTarget(null)}
        onConfirm={() => void handleRead()}
      />
    </div>
  );
};
