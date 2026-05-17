import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  createHoliday,
  deleteHoliday,
  fetchHolidays,
  importOnlineHolidays,
  previewOnlineHolidays,
  updateHoliday
} from "@/features/references/api/referenceApi";
import { ActionDropdown } from "@/shared/components/ActionDropdown";
import { ConfirmationDialog } from "@/shared/components/ConfirmationDialog";
import { DataTable } from "@/shared/components/DataTable";
import { FormModal } from "@/shared/components/FormModal";
import { InlineNotice } from "@/shared/components/InlineNotice";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { useToast } from "@/shared/components/ToastProvider";
import { Holiday, HolidayOnlinePreview, HolidayPayload, HolidayType } from "@/shared/types";

const thisYear = new Date().getFullYear();

const initialForm: HolidayPayload = {
  date: `${thisYear}-01-01`,
  name: "",
  type: "nasional",
  scope: "semua",
  unitId: null,
  isActive: true
};

const holidayTypeLabels: Record<string, string> = {
  nasional: "Libur nasional",
  cuti_bersama: "Cuti bersama",
  internal: "Libur internal",
  unit: "Libur unit"
};

const formatDate = (value: string) => {
  if (!value) return "-";
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return value;
  return new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(year, month - 1, day));
};

const formatHolidayType = (value: string) => holidayTypeLabels[value] || value || "-";
const formatStatus = (value: boolean) => (value ? "Aktif" : "Nonaktif");

export const HolidayPage = () => {
  const toast = useToast();
  const [year, setYear] = useState(thisYear);
  const [statusFilter, setStatusFilter] = useState<"aktif" | "semua">("aktif");
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [form, setForm] = useState<HolidayPayload>(initialForm);
  const [selectedHoliday, setSelectedHoliday] = useState<Holiday | null>(null);
  const [holidayToDelete, setHolidayToDelete] = useState<Holiday | null>(null);
  const [preview, setPreview] = useState<HolidayOnlinePreview | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const activeCount = useMemo(() => holidays.filter((item) => item.isActive).length, [holidays]);
  const nationalCount = useMemo(() => holidays.filter((item) => item.type === "nasional").length, [holidays]);
  const jointLeaveCount = useMemo(() => holidays.filter((item) => item.type === "cuti_bersama").length, [holidays]);

  useEffect(() => {
    void loadData();
  }, [year, statusFilter]);

  const loadData = async () => {
    try {
      setIsLoading(true);
      setErrorMessage("");
      const data = await fetchHolidays({ year, status: statusFilter });
      setHolidays(data);
    } catch (error: any) {
      console.error(error);
      setErrorMessage(error?.response?.data?.message || "Data hari libur belum dapat dimuat.");
      setHolidays([]);
    } finally {
      setIsLoading(false);
    }
  };

  const resetForm = () => {
    if (isSubmitting) return;
    setForm({ ...initialForm, date: `${year}-01-01` });
    setSelectedHoliday(null);
    setIsFormOpen(false);
  };

  const openAddForm = () => {
    setSelectedHoliday(null);
    setForm({ ...initialForm, date: `${year}-01-01` });
    setIsFormOpen(true);
  };

  const openEditForm = (holiday: Holiday) => {
    setSelectedHoliday(holiday);
    setForm({
      date: holiday.date,
      name: holiday.name,
      type: (holiday.type || "nasional") as HolidayType,
      scope: holiday.scope === "unit" ? "unit" : "semua",
      unitId: holiday.unitId,
      isActive: holiday.isActive
    });
    setIsFormOpen(true);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);

    try {
      const payload: HolidayPayload = {
        ...form,
        name: form.name.trim(),
        unitId: form.scope === "unit" ? Number(form.unitId || 0) : null
      };

      if (selectedHoliday) {
        await updateHoliday(selectedHoliday.id, payload);
        toast.success("Hari libur diperbarui", `${payload.name} berhasil diperbarui.`);
      } else {
        await createHoliday(payload);
        toast.success("Hari libur ditambahkan", `${payload.name} berhasil ditambahkan.`);
      }

      await loadData();
      resetForm();
    } catch (error: any) {
      toast.error("Simpan hari libur gagal", error?.response?.data?.message || "Gagal menyimpan hari libur.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!holidayToDelete) return;
    setIsDeleting(true);

    try {
      await deleteHoliday(holidayToDelete.id);
      await loadData();
      toast.success("Hari libur dinonaktifkan", `${holidayToDelete.name} berhasil dinonaktifkan.`);
      setHolidayToDelete(null);
    } catch (error: any) {
      toast.error("Nonaktifkan hari libur gagal", error?.response?.data?.message || "Gagal menonaktifkan hari libur.");
    } finally {
      setIsDeleting(false);
    }
  };

  const handlePreviewOnline = async () => {
    setIsPreviewLoading(true);
    try {
      const data = await previewOnlineHolidays(year);
      setPreview(data);
      toast.success("Preview import online tersedia", `${data.total} data ditemukan untuk tahun ${year}.`);
    } catch (error: any) {
      toast.error("Preview import online gagal", error?.response?.data?.message || "Sumber online belum dapat diakses.");
      setPreview(null);
    } finally {
      setIsPreviewLoading(false);
    }
  };

  const handleImportOnline = async () => {
    setIsImporting(true);
    try {
      const result = await importOnlineHolidays(year);
      await loadData();
      toast.success(
        "Import online selesai",
        `${result.created} baru, ${result.updated} diperbarui, ${result.skipped} sudah ada.`
      );
      setPreview(null);
    } catch (error: any) {
      toast.error("Import online gagal", error?.response?.data?.message || "Gagal menyimpan data hari libur online.");
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="page-stack">
      <SectionHeader
        title="Hari Libur"
        description="Kelola libur nasional, cuti bersama, libur internal, dan libur unit sebagai dasar target hari kerja dashboard."
        actions={
          <div className="section-header-actions-row">
            <button className="button-secondary" type="button" onClick={() => void handlePreviewOnline()} disabled={isPreviewLoading || isImporting}>
              {isPreviewLoading ? "Mengambil..." : "Preview Import Online"}
            </button>
            <button className="button-primary" type="button" onClick={openAddForm}>
              Tambah Hari Libur
            </button>
          </div>
        }
      />

      {errorMessage ? (
        <InlineNotice tone="danger" title="Data hari libur belum dapat dimuat" actionLabel="Muat ulang" onAction={() => void loadData()}>
          {errorMessage}
        </InlineNotice>
      ) : null}

      <InlineNotice tone="info" title="Aturan target kerja">
        Senin sampai Jumat dihitung sebagai hari kerja kecuali masuk master Hari Libur. Aktivitas pada Sabtu, Minggu, atau hari libur tetap tercatat, tetapi target hariannya 0 jam.
      </InlineNotice>

      <div className="stats-grid">
        <div className="stats-card">
          <span className="stats-label">Total data</span>
          <strong>{holidays.length}</strong>
          <small>Data hari libur pada tahun filter.</small>
        </div>
        <div className="stats-card">
          <span className="stats-label">Aktif</span>
          <strong>{activeCount}</strong>
          <small>Hari libur aktif yang dipakai dashboard.</small>
        </div>
        <div className="stats-card">
          <span className="stats-label">Nasional</span>
          <strong>{nationalCount}</strong>
          <small>Libur nasional tersimpan.</small>
        </div>
        <div className="stats-card">
          <span className="stats-label">Cuti bersama</span>
          <strong>{jointLeaveCount}</strong>
          <small>Cuti bersama tersimpan.</small>
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <h3>Daftar Hari Libur</h3>
            <p>Data ini menjadi acuan target 7,5 jam per hari kerja pada dashboard.</p>
          </div>
          <div className="filter-row">
            <label>
              <span>Tahun</span>
              <input type="number" min="2000" max="2100" value={year} onChange={(event) => setYear(Number(event.target.value) || thisYear)} />
            </label>
            <label>
              <span>Status</span>
              <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as "aktif" | "semua")}>
                <option value="aktif">Aktif</option>
                <option value="semua">Semua</option>
              </select>
            </label>
          </div>
        </div>

        {preview ? (
          <InlineNotice tone="success" title={`Preview import online ${preview.year}`}>
            <div className="holiday-preview-box">
              <p>{preview.total} data dari {preview.sourceName}. Periksa preview, lalu simpan ke master data lokal.</p>
              <div className="holiday-preview-list">
                {preview.records.slice(0, 12).map((item) => (
                  <span key={`${item.date}-${item.name}`}>{formatDate(item.date)} · {item.name}</span>
                ))}
                {preview.records.length > 12 ? <span>+{preview.records.length - 12} data lain</span> : null}
              </div>
              <div className="modal-actions modal-actions-inline">
                <button className="button-secondary" type="button" onClick={() => setPreview(null)} disabled={isImporting}>Batal</button>
                <button className="button-primary" type="button" onClick={() => void handleImportOnline()} disabled={isImporting}>
                  {isImporting ? "Menyimpan..." : "Simpan ke Master Data"}
                </button>
              </div>
            </div>
          </InlineNotice>
        ) : null}

        <DataTable
          headers={["Tanggal", "Nama", "Jenis", "Scope", "Sumber", "Status", "Aksi"]}
          isLoading={isLoading}
          emptyMessage="Belum ada data hari libur. Tambahkan manual atau gunakan import online."
          errorMessage={errorMessage}
          onRetry={() => void loadData()}
        >
          {holidays.map((holiday) => (
            <tr key={holiday.id}>
              <td>{formatDate(holiday.date)}</td>
              <td>{holiday.name}</td>
              <td>{formatHolidayType(holiday.type)}</td>
              <td>{holiday.scope === "unit" ? `Unit ${holiday.unitId || "-"}` : "Semua pegawai"}</td>
              <td>{holiday.sourceName || "Manual"}</td>
              <td>{formatStatus(holiday.isActive)}</td>
              <td>
                <ActionDropdown
                  items={[
                    { label: "Ubah Hari Libur", icon: "✎", tone: "primary", onClick: () => openEditForm(holiday) },
                    { label: "Nonaktifkan", icon: "🗑", tone: "danger", onClick: () => setHolidayToDelete(holiday) }
                  ]}
                />
              </td>
            </tr>
          ))}
        </DataTable>
      </div>

      <FormModal
        open={isFormOpen}
        title={selectedHoliday ? "Ubah Hari Libur" : "Tambah Hari Libur"}
        description="Isi tanggal, nama, jenis, dan cakupan hari libur. Data aktif langsung dipakai dalam perhitungan target kerja."
        onClose={resetForm}
        isBlocking={isSubmitting}
        size="lg"
      >
        <form className="form-grid" onSubmit={(event) => void handleSubmit(event)}>
          <label>
            <span>Tanggal</span>
            <input type="date" value={form.date} onChange={(event) => setForm((current) => ({ ...current, date: event.target.value }))} required />
          </label>

          <label>
            <span>Jenis</span>
            <select value={form.type} onChange={(event) => setForm((current) => ({ ...current, type: event.target.value as HolidayType }))} required>
              <option value="nasional">Libur nasional</option>
              <option value="cuti_bersama">Cuti bersama</option>
              <option value="internal">Libur internal</option>
              <option value="unit">Libur unit</option>
            </select>
          </label>

          <label className="field-full">
            <span>Nama Hari Libur</span>
            <input type="text" placeholder="Contoh: Tahun Baru Masehi" value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} required />
          </label>

          <label>
            <span>Cakupan</span>
            <select value={form.scope} onChange={(event) => setForm((current) => ({ ...current, scope: event.target.value as HolidayPayload["scope"], unitId: event.target.value === "unit" ? current.unitId : null }))} required>
              <option value="semua">Semua pegawai</option>
              <option value="unit">Unit tertentu</option>
            </select>
          </label>

          <label>
            <span>ID Unit</span>
            <input type="number" min="1" value={form.unitId || ""} disabled={form.scope !== "unit"} onChange={(event) => setForm((current) => ({ ...current, unitId: Number(event.target.value) || null }))} placeholder="Khusus scope unit" />
          </label>

          <label className="field-full">
            <span>Status</span>
            <select value={form.isActive ? "aktif" : "nonaktif"} onChange={(event) => setForm((current) => ({ ...current, isActive: event.target.value === "aktif" }))} required>
              <option value="aktif">Aktif</option>
              <option value="nonaktif">Nonaktif</option>
            </select>
          </label>

          <div className="field-full modal-actions modal-actions-inline">
            <button type="button" className="button-secondary" onClick={resetForm} disabled={isSubmitting}>Batal</button>
            <button type="submit" className="button-primary" disabled={isSubmitting}>{isSubmitting ? "Menyimpan..." : "Simpan Hari Libur"}</button>
          </div>
        </form>
      </FormModal>

      <ConfirmationDialog
        open={Boolean(holidayToDelete)}
        title="Nonaktifkan Hari Libur"
        description="Hari libur yang dinonaktifkan tidak lagi mengurangi target hari kerja dashboard. Lanjutkan?"
        confirmLabel="Nonaktifkan"
        tone="danger"
        isLoading={isDeleting}
        onClose={() => !isDeleting && setHolidayToDelete(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
};
