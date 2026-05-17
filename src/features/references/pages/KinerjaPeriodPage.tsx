import { FormEvent, KeyboardEvent, useEffect, useMemo, useState } from "react";
import {
  createKinerjaPeriod,
  deleteKinerjaPeriod,
  fetchKinerjaPeriods,
  updateKinerjaPeriod
} from "@/features/references/api/referenceApi";
import { ActionDropdown } from "@/shared/components/ActionDropdown";
import { ConfirmationDialog } from "@/shared/components/ConfirmationDialog";
import { DataTable } from "@/shared/components/DataTable";
import { FormModal } from "@/shared/components/FormModal";
import { InlineNotice } from "@/shared/components/InlineNotice";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { useToast } from "@/shared/components/ToastProvider";
import { KinerjaPeriod, KinerjaPeriodPayload } from "@/shared/types";
import { buildYearOptions, getMonthNumberFromDate, MONTH_OPTIONS } from "@/features/kinerja/utils/filterUtils";

const initialForm: KinerjaPeriodPayload = {
  tahun: new Date().getFullYear(),
  namaPeriode: "",
  jenisPeriode: "tahunan",
  tanggalMulai: "",
  tanggalSelesai: "",
  status: "draft"
};

const formatJenis = (value: string) => {
  const labels: Record<string, string> = {
    tahunan: "Tahunan",
    semester: "Semester",
    triwulan: "Triwulan",
    bulanan: "Bulanan"
  };
  return labels[value] || value || "-";
};

const formatStatus = (value: string) => {
  const labels: Record<string, string> = {
    draft: "Draft",
    aktif: "Aktif",
    ditutup: "Ditutup",
    arsip: "Arsip"
  };
  return labels[value] || value || "-";
};

export const KinerjaPeriodPage = () => {
  const toast = useToast();
  const currentYear = new Date().getFullYear();
  const [periods, setPeriods] = useState<KinerjaPeriod[]>([]);
  const [form, setForm] = useState<KinerjaPeriodPayload>(initialForm);
  const [selectedPeriod, setSelectedPeriod] = useState<KinerjaPeriod | null>(null);
  const [periodToDelete, setPeriodToDelete] = useState<KinerjaPeriod | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [search, setSearch] = useState("");
  const [yearFilter, setYearFilter] = useState(currentYear);
  const [monthFilter, setMonthFilter] = useState(0);
  const [statusFilter, setStatusFilter] = useState("semua");

  useEffect(() => {
    void loadData();
  }, []);

  const yearOptions = useMemo(() => buildYearOptions(periods.map((item) => item.tahun), currentYear), [currentYear, periods]);

  const filteredPeriods = useMemo(() => periods.filter((item) => {
    const keyword = search.trim().toLowerCase();
    const itemMonth = getMonthNumberFromDate(item.tanggalMulai) || 0;
    if (yearFilter && item.tahun !== yearFilter) return false;
    if (monthFilter && itemMonth !== monthFilter) return false;
    if (statusFilter !== "semua" && item.status !== statusFilter) return false;
    if (!keyword) return true;
    return `${item.namaPeriode} ${item.jenisPeriode} ${item.status}`.toLowerCase().includes(keyword);
  }), [periods, yearFilter, monthFilter, statusFilter, search]);

  const activeCount = useMemo(
    () => filteredPeriods.filter((item) => item.status === "aktif").length,
    [filteredPeriods]
  );

  const coveredYears = useMemo(
    () => new Set(filteredPeriods.map((item) => item.tahun).filter(Boolean)).size,
    [filteredPeriods]
  );

  const loadData = async () => {
    try {
      setIsLoading(true);
      setErrorMessage("");
      const data = await fetchKinerjaPeriods();
      setPeriods(Array.isArray(data) ? data : []);
    } catch (error: any) {
      console.error(error);
      setPeriods([]);
      setErrorMessage(error?.response?.data?.message || "Data periode kinerja belum dapat dimuat.");
    } finally {
      setIsLoading(false);
    }
  };

  const resetForm = () => {
    if (!isSubmitting) {
      setForm(initialForm);
      setSelectedPeriod(null);
      setIsFormOpen(false);
    }
  };

  const handleOpenAddForm = () => {
    setSelectedPeriod(null);
    setForm(initialForm);
    setIsFormOpen(true);
  };

  const handleEdit = (period: KinerjaPeriod) => {
    setSelectedPeriod(period);
    setForm({
      tahun: period.tahun,
      namaPeriode: period.namaPeriode,
      jenisPeriode: (period.jenisPeriode || "tahunan") as KinerjaPeriodPayload["jenisPeriode"],
      tanggalMulai: period.tanggalMulai || "",
      tanggalSelesai: period.tanggalSelesai || "",
      status: (period.status || "draft") as KinerjaPeriodPayload["status"]
    });
    setIsFormOpen(true);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);

    try {
      if (selectedPeriod) {
        await updateKinerjaPeriod(selectedPeriod.id, form);
        toast.success("Periode kinerja diperbarui", `${form.namaPeriode} berhasil diperbarui.`);
      } else {
        await createKinerjaPeriod(form);
        toast.success("Periode kinerja ditambahkan", `${form.namaPeriode} berhasil ditambahkan.`);
      }

      await loadData();
      resetForm();
    } catch (error: any) {
      const message = error?.response?.data?.message || "Gagal menyimpan periode kinerja.";
      toast.error("Simpan periode kinerja gagal", message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetFilters = () => {
    setYearFilter(currentYear);
    setMonthFilter(0);
    setStatusFilter("semua");
    setSearch("");
  };

  const handleFilterKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
    }
  };

  const handleConfirmDelete = async () => {
    if (!periodToDelete) {
      return;
    }

    setIsDeleting(true);
    try {
      await deleteKinerjaPeriod(periodToDelete.id);
      await loadData();
      toast.success("Periode kinerja dihapus", `${periodToDelete.namaPeriode} berhasil dihapus.`);
      setPeriodToDelete(null);
    } catch (error: any) {
      const message = error?.response?.data?.message || "Gagal menghapus periode kinerja.";
      toast.error("Hapus periode kinerja gagal", message);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="page-stack">
      <SectionHeader
        title="Periode Kinerja"
        description="Kelola periode penilaian kinerja yang akan dipakai pada indikator, target, dan evaluasi pegawai."
        badge="Pengaturan Sistem"
        meta="Periode kinerja disiapkan sebagai fondasi Fase 1 sebelum masuk ke penyusunan IKU dan IKI."
        actions={
          <button className="button-primary" onClick={handleOpenAddForm}>
            Tambah Periode Kinerja
          </button>
        }
      />

      {errorMessage ? (
        <InlineNotice
          tone="danger"
          title="Data periode kinerja belum dapat dimuat"
          actionLabel="Muat ulang"
          onAction={() => void loadData()}
        >
          {errorMessage}
        </InlineNotice>
      ) : null}

      <div className="stats-grid">
        <div className="stats-card">
          <span className="stats-label">Total periode</span>
          <strong>{filteredPeriods.length}</strong>
          <small>Jumlah periode kinerja pada filter aktif.</small>
        </div>
        <div className="stats-card">
          <span className="stats-label">Periode aktif</span>
          <strong>{activeCount}</strong>
          <small>Jumlah periode yang sedang aktif digunakan.</small>
        </div>
        <div className="stats-card">
          <span className="stats-label">Cakupan tahun</span>
          <strong>{coveredYears}</strong>
          <small>Jumlah tahun periode kinerja yang sudah disiapkan.</small>
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <h3>Daftar Periode Kinerja</h3>
          <p>Gunakan filter tahun, bulan, status, dan pencarian untuk menyaring periode kinerja.</p>
        </div>

        <div className="kinerja-toolbar kinerja-toolbar-wide system-filter-grid">
          <label><span>Tahun</span><select value={yearFilter} onChange={(event) => setYearFilter(Number(event.target.value) || currentYear)}>{yearOptions.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
          <label><span>Bulan</span><select value={monthFilter} onChange={(event) => setMonthFilter(Number(event.target.value))}><option value={0}>Seluruh Bulan</option>{MONTH_OPTIONS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
          <label><span>Status</span><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="semua">Semua Status</option><option value="draft">Draft</option><option value="aktif">Aktif</option><option value="ditutup">Ditutup</option><option value="arsip">Arsip</option></select></label>
          <label><span>Pencarian</span><input value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={handleFilterKeyDown} placeholder="Cari nama periode, jenis, atau status" /></label>
        </div>
        <div className="system-filter-actions">
          <button type="button" className="button-secondary system-filter-reset" onClick={handleResetFilters}>Reset Filter</button>
        </div>

        <DataTable
          headers={["Tahun", "Nama Periode", "Jenis", "Tanggal Mulai", "Tanggal Selesai", "Status", "Aksi"]}
          isLoading={isLoading}
          emptyMessage="Belum ada data periode kinerja."
          errorMessage={errorMessage}
          onRetry={() => void loadData()}
        >
          {filteredPeriods.map((period) => (
            <tr key={period.id}>
              <td>{period.tahun}</td>
              <td>{period.namaPeriode}</td>
              <td>{formatJenis(period.jenisPeriode)}</td>
              <td>{period.tanggalMulai || "-"}</td>
              <td>{period.tanggalSelesai || "-"}</td>
              <td>{formatStatus(period.status)}</td>
              <td>
                <ActionDropdown
                  items={[
                    { label: "Ubah Periode", icon: "✎", tone: "primary", onClick: () => handleEdit(period) },
                    { label: "Hapus Periode", icon: "🗑", tone: "danger", onClick: () => setPeriodToDelete(period) }
                  ]}
                />
              </td>
            </tr>
          ))}
        </DataTable>
      </div>

      <FormModal
        open={isFormOpen}
        title={selectedPeriod ? "Ubah Periode Kinerja" : "Tambah Periode Kinerja"}
        description="Isi tahun, nama periode, jenis, tanggal pelaksanaan, dan status periode kinerja."
        onClose={resetForm}
        isBlocking={isSubmitting}
        size="lg"
      >
        <form className="form-grid" onSubmit={(event) => void handleSubmit(event)}>
          <label>
            <span>Tahun</span>
            <input
              type="number"
              min="2000"
              max="2100"
              value={form.tahun}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  tahun: Number(event.target.value)
                }))
              }
              required
            />
          </label>

          <label>
            <span>Jenis Periode</span>
            <select
              value={form.jenisPeriode}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  jenisPeriode: event.target.value as KinerjaPeriodPayload["jenisPeriode"]
                }))
              }
              required
            >
              <option value="tahunan">Tahunan</option>
              <option value="semester">Semester</option>
              <option value="triwulan">Triwulan</option>
              <option value="bulanan">Bulanan</option>
            </select>
          </label>

          <label className="field-full">
            <span>Nama Periode</span>
            <input
              type="text"
              placeholder="Contoh: Periode Kinerja 2026"
              value={form.namaPeriode}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  namaPeriode: event.target.value
                }))
              }
              required
            />
          </label>

          <label>
            <span>Tanggal Mulai</span>
            <input
              type="date"
              value={form.tanggalMulai}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  tanggalMulai: event.target.value
                }))
              }
              required
            />
          </label>

          <label>
            <span>Tanggal Selesai</span>
            <input
              type="date"
              value={form.tanggalSelesai}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  tanggalSelesai: event.target.value
                }))
              }
              required
            />
          </label>

          <label className="field-full">
            <span>Status</span>
            <select
              value={form.status}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  status: event.target.value as KinerjaPeriodPayload["status"]
                }))
              }
              required
            >
              <option value="draft">Draft</option>
              <option value="aktif">Aktif</option>
              <option value="ditutup">Ditutup</option>
              <option value="arsip">Arsip</option>
            </select>
          </label>

          <div className="field-full modal-actions modal-actions-inline">
            <button type="button" className="button-secondary" onClick={resetForm} disabled={isSubmitting}>
              Batal
            </button>
            <button type="submit" className="button-primary" disabled={isSubmitting}>
              {isSubmitting ? "Menyimpan..." : selectedPeriod ? "Simpan Perubahan" : "Simpan Periode"}
            </button>
          </div>
        </form>
      </FormModal>

      <ConfirmationDialog
        open={Boolean(periodToDelete)}
        title="Hapus Periode Kinerja"
        description="Periode kinerja yang dihapus tidak dapat dikembalikan. Lanjutkan penghapusan?"
        confirmLabel="Hapus"
        tone="danger"
        isLoading={isDeleting}
        onClose={() => !isDeleting && setPeriodToDelete(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
};
