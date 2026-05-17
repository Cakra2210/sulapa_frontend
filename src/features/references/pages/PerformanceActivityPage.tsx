import { FormEvent, KeyboardEvent, useEffect, useMemo, useState } from "react";
import {
  createPerformanceActivity,
  deletePerformanceActivity,
  fetchPerformanceActivities,
  fetchPerformanceIndicators,
  fetchKinerjaUnits,
  updatePerformanceActivity
} from "@/features/references/api/referenceApi";
import { ActionDropdown } from "@/shared/components/ActionDropdown";
import { ConfirmationDialog } from "@/shared/components/ConfirmationDialog";
import { DataTable } from "@/shared/components/DataTable";
import { FormModal } from "@/shared/components/FormModal";
import { InlineNotice } from "@/shared/components/InlineNotice";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { useToast } from "@/shared/components/ToastProvider";
import { buildYearOptions, getMonthNumberFromDate, MONTH_OPTIONS } from "@/features/kinerja/utils/filterUtils";
import {
  KinerjaUnit,
  PerformanceActivity,
  PerformanceActivityCategory,
  PerformanceActivityPayload,
  PerformanceIndicator
} from "@/shared/types";

const activityCategoryOptions: Array<{
  value: PerformanceActivityCategory;
  label: string;
}> = [
  { value: "persiapan", label: "Persiapan" },
  { value: "pendataan", label: "Pendataan" },
  { value: "pengolahan", label: "Pengolahan" },
  { value: "diseminasi", label: "Diseminasi" },
  { value: "laporan", label: "Laporan" },
  { value: "evaluasi", label: "Evaluasi" }
];

const initialForm: PerformanceActivityPayload = {
  indicatorId: 0,
  name: "",
  category: "persiapan",
  startDate: "",
  endDate: "",
  target: "",
  unit: "",
  note: ""
};

const formatCategoryLabel = (category: string) => {
  return (
    activityCategoryOptions.find((item) => item.value === category)?.label || category || "-"
  );
};

const formatDateLabel = (value: string) => value || "-";
const formatTextLabel = (value: string) => value || "-";

export const PerformanceActivityPage = () => {
  const toast = useToast();
  const currentYear = new Date().getFullYear();
  const [activities, setActivities] = useState<PerformanceActivity[]>([]);
  const [indicators, setIndicators] = useState<PerformanceIndicator[]>([]);
  const [units, setUnits] = useState<KinerjaUnit[]>([]);
  const [form, setForm] = useState<PerformanceActivityPayload>(initialForm);
  const [selectedActivity, setSelectedActivity] = useState<PerformanceActivity | null>(null);
  const [activityToDelete, setActivityToDelete] = useState<PerformanceActivity | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [search, setSearch] = useState("");
  const [yearFilter, setYearFilter] = useState(currentYear);
  const [monthFilter, setMonthFilter] = useState(0);
  const [teamFilter, setTeamFilter] = useState(0);
  const [categoryFilter, setCategoryFilter] = useState("semua");

  useEffect(() => {
    void loadData();
  }, []);

  const yearOptions = useMemo(() => buildYearOptions([
    ...activities.map((item) => getMonthNumberFromDate(item.startDate) ? Number(item.startDate?.slice(0, 4)) : 0),
    ...activities.map((item) => getMonthNumberFromDate(item.endDate) ? Number(item.endDate?.slice(0, 4)) : 0)
  ], currentYear), [activities, currentYear]);

  const filteredActivities = useMemo(() => activities.filter((item) => {
    const startYear = Number(item.startDate?.slice(0, 4)) || 0;
    const endYear = Number(item.endDate?.slice(0, 4)) || 0;
    const itemYear = startYear || endYear;
    const itemMonth = getMonthNumberFromDate(item.startDate) || getMonthNumberFromDate(item.endDate) || 0;
    const keyword = search.trim().toLowerCase();
    if (yearFilter && itemYear && itemYear !== yearFilter) return false;
    if (monthFilter && itemMonth !== monthFilter) return false;
    if (teamFilter && (item.teamId || 0) !== teamFilter) return false;
    if (categoryFilter !== "semua" && item.category !== categoryFilter) return false;
    if (!keyword) return true;
    return `${item.name} ${item.teamName} ${item.indicatorName} ${item.target} ${item.unit} ${item.note}`.toLowerCase().includes(keyword);
  }), [activities, search, yearFilter, monthFilter, teamFilter, categoryFilter]);

  const activitiesByIndicatorCount = useMemo(() => {
    const uniqueIndicatorIds = new Set(filteredActivities.map((item) => item.indicatorId));
    return uniqueIndicatorIds.size;
  }, [filteredActivities]);

  const teamsWithActivitiesCount = useMemo(() => {
    return new Set(filteredActivities.map((item) => item.teamId).filter(Boolean)).size;
  }, [filteredActivities]);

  const activityCategoryCount = useMemo(() => {
    return new Set(filteredActivities.map((item) => item.category).filter(Boolean)).size;
  }, [filteredActivities]);

  const loadData = async () => {
    try {
      setIsLoading(true);
      setErrorMessage("");
      const [activityData, indicatorData, unitData] = await Promise.all([
        fetchPerformanceActivities(),
        fetchPerformanceIndicators(),
        fetchKinerjaUnits()
      ]);
      setActivities(Array.isArray(activityData) ? activityData : []);
      setIndicators(Array.isArray(indicatorData) ? indicatorData : []);
      setUnits(Array.isArray(unitData) ? unitData.filter((item) => item.status !== "arsip") : []);
    } catch (error: any) {
      console.error(error);
      setActivities([]);
      setIndicators([]);
      setErrorMessage(error?.response?.data?.message || "Data kegiatan belum dapat dimuat.");
    } finally {
      setIsLoading(false);
    }
  };

  const resetForm = () => {
    if (!isSubmitting) {
      setForm(initialForm);
      setSelectedActivity(null);
      setIsFormOpen(false);
    }
  };

  const handleResetFilters = () => {
    setYearFilter(currentYear);
    setMonthFilter(0);
    setTeamFilter(0);
    setCategoryFilter("semua");
    setSearch("");
  };

  const handleFilterKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
    }
  };

  const handleOpenAddForm = () => {
    setSelectedActivity(null);
    setForm(initialForm);
    setIsFormOpen(true);
  };

  const handleEdit = (activity: PerformanceActivity) => {
    setSelectedActivity(activity);
    setForm({
      indicatorId: activity.indicatorId,
      name: activity.name,
      category: (activity.category || "persiapan") as PerformanceActivityCategory,
      startDate: activity.startDate || "",
      endDate: activity.endDate || "",
      target: activity.target || "",
      unit: activity.unit || "",
      note: activity.note || ""
    });
    setIsFormOpen(true);
  };

  const handleCopy = (activity: PerformanceActivity) => {
    setSelectedActivity(null);
    setForm({
      indicatorId: activity.indicatorId,
      name: `${activity.name} - Copy`,
      category: (activity.category || "persiapan") as PerformanceActivityCategory,
      startDate: activity.startDate || "",
      endDate: activity.endDate || "",
      target: activity.target || "",
      unit: activity.unit || "",
      note: activity.note || ""
    });
    setIsFormOpen(true);
    toast.info("Form copy kegiatan dibuka", "Periksa kembali nama dan periode kegiatan sebelum menyimpan salinan.");
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);

    try {
      if (selectedActivity) {
        await updatePerformanceActivity(selectedActivity.id, form);
        toast.success("Kegiatan diperbarui", `${form.name} berhasil diperbarui.`);
      } else {
        await createPerformanceActivity(form);
        toast.success("Kegiatan ditambahkan", `${form.name} berhasil ditambahkan.`);
      }

      await loadData();
      resetForm();
    } catch (error: any) {
      const message = error?.response?.data?.message || "Gagal menyimpan kegiatan.";
      toast.error("Simpan kegiatan gagal", message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteRequest = (activity: PerformanceActivity) => {
    setActivityToDelete(activity);
  };

  const handleCloseDeleteDialog = () => {
    if (!isDeleting) {
      setActivityToDelete(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!activityToDelete) return;

    setIsDeleting(true);
    try {
      await deletePerformanceActivity(activityToDelete.id);

      if (selectedActivity?.id === activityToDelete.id) {
        resetForm();
      }

      await loadData();
      toast.success("Kegiatan dihapus", `${activityToDelete.name} berhasil dihapus.`);
      setActivityToDelete(null);
    } catch (error: any) {
      const message = error?.response?.data?.message || "Gagal menghapus kegiatan.";
      toast.error("Hapus kegiatan gagal", message);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="page-stack">
      <SectionHeader
        title="Kegiatan"
        description="Kelola master kegiatan berdasarkan indikator kinerja, kategori, target, dan periode pelaksanaan."
        badge="Pengaturan Sistem"
        meta="Setiap kegiatan dihubungkan ke indikator kinerja dan tim kerja asal indikator tersebut."
        actions={
          <button
            className="button-primary"
            onClick={handleOpenAddForm}
            disabled={!indicators.length}
          >
            Tambah Kegiatan
          </button>
        }
      />

      {errorMessage ? (
        <InlineNotice
          tone="danger"
          title="Data kegiatan belum dapat dimuat"
          actionLabel="Muat ulang"
          onAction={() => void loadData()}
        >
          {errorMessage}
        </InlineNotice>
      ) : null}

      {!isLoading && !indicators.length ? (
        <InlineNotice tone="warning" title="Indikator kinerja belum tersedia">
          Tambahkan data pada menu Indikator Kinerja terlebih dahulu sebelum membuat kegiatan.
        </InlineNotice>
      ) : null}

      <div className="stats-grid">
        <div className="stats-card">
          <span className="stats-label">Total kegiatan</span>
          <strong>{filteredActivities.length}</strong>
          <small>Jumlah kegiatan pada filter aktif.</small>
        </div>
        <div className="stats-card">
          <span className="stats-label">Indikator terhubung</span>
          <strong>{activitiesByIndicatorCount}</strong>
          <small>Jumlah indikator yang sudah memiliki kegiatan.</small>
        </div>
        <div className="stats-card">
          <span className="stats-label">Kategori aktif</span>
          <strong>{activityCategoryCount}</strong>
          <small>Jumlah kategori kegiatan yang sudah digunakan.</small>
        </div>
        <div className="stats-card">
          <span className="stats-label">Tim kerja aktif</span>
          <strong>{teamsWithActivitiesCount}</strong>
          <small>Jumlah tim kerja yang sudah memiliki kegiatan.</small>
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <h3>Daftar Kegiatan</h3>
          <p>Gunakan filter tahun, bulan, tim kerja, kategori, dan pencarian untuk menyaring kegiatan.</p>
        </div>
        <div className="kinerja-toolbar kinerja-toolbar-wide system-filter-grid">
          <label>
            <span>Tahun</span>
            <select value={yearFilter} onChange={(event) => setYearFilter(Number(event.target.value) || currentYear)}>
              {yearOptions.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Bulan</span>
            <select value={monthFilter} onChange={(event) => setMonthFilter(Number(event.target.value))}>
              <option value={0}>Seluruh Bulan</option>
              {MONTH_OPTIONS.map((month) => (
                <option key={month.value} value={month.value}>
                  {month.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Tim Kerja</span>
            <select value={teamFilter} onChange={(event) => setTeamFilter(Number(event.target.value))}>
              <option value={0}>Seluruh Tim Kerja</option>
              {Array.from(new Map(activities.filter((item) => item.teamId).map((item) => [item.teamId, item.teamName])).entries()).map(([id, name]) => (
                <option key={id} value={id ?? 0}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Kategori</span>
            <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}>
              <option value="semua">Seluruh Kategori</option>
              {activityCategoryOptions.map((category) => (
                <option key={category.value} value={category.value}>
                  {category.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Pencarian</span>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={handleFilterKeyDown}
              placeholder="Cari kegiatan, indikator, tim, target, atau catatan"
            />
          </label>
        </div>
        <div className="system-filter-actions">
          <button type="button" className="button-secondary system-filter-reset" onClick={handleResetFilters}>Reset Filter</button>
        </div>

        <DataTable
          headers={[
            "Tim Kerja",
            "Indikator Kinerja",
            "Nama Kegiatan",
            "Kategori",
            "Tanggal Mulai",
            "Tanggal Selesai",
            "Target",
            "Satuan",
            "Catatan",
            "Aksi"
          ]}
          isLoading={isLoading}
          emptyMessage="Belum ada data kegiatan."
          errorMessage={errorMessage}
          onRetry={() => void loadData()}
        >
          {filteredActivities.map((activity) => (
            <tr key={activity.id}>
              <td>{activity.teamName || "-"}</td>
              <td>{activity.indicatorName}</td>
              <td>{activity.name}</td>
              <td>{formatCategoryLabel(activity.category)}</td>
              <td>{formatDateLabel(activity.startDate)}</td>
              <td>{formatDateLabel(activity.endDate)}</td>
              <td>{formatTextLabel(activity.target)}</td>
              <td>{formatTextLabel(activity.unit)}</td>
              <td>{formatTextLabel(activity.note)}</td>
              <td>
                <ActionDropdown
                  items={[
                    { label: "Ubah Kegiatan", icon: "✎", tone: "primary", onClick: () => handleEdit(activity) },
                    { label: "Copy Kegiatan", icon: "⧉", tone: "success", onClick: () => handleCopy(activity) },
                    { label: "Hapus Kegiatan", icon: "🗑", tone: "danger", onClick: () => handleDeleteRequest(activity) }
                  ]}
                />
              </td>
            </tr>
          ))}
        </DataTable>
      </div>

      <FormModal
        open={isFormOpen}
        title={selectedActivity ? "Ubah Kegiatan" : "Tambah Kegiatan"}
        description="Isi indikator kinerja, nama kegiatan, kategori, periode, target, satuan, dan catatan kegiatan."
        onClose={resetForm}
        isBlocking={isSubmitting}
        size="xl"
      >
        <form className="form-grid" onSubmit={(event) => void handleSubmit(event)}>
          <label className="field-full">
            <span>Indikator Kinerja</span>
            <select
              value={form.indicatorId || ""}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  indicatorId: Number(event.target.value)
                }))
              }
              required
            >
              <option value="">Pilih indikator kinerja</option>
              {indicators.map((indicator) => (
                <option key={indicator.id} value={indicator.id}>
                  {indicator.teamName ? `${indicator.teamName} - ${indicator.name}` : indicator.name}
                </option>
              ))}
            </select>
          </label>

          <label className="field-full">
            <span>Nama Kegiatan</span>
            <input
              type="text"
              placeholder="Contoh: Penyusunan Laporan Bulanan"
              value={form.name}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  name: event.target.value
                }))
              }
              required
            />
          </label>

          <label>
            <span>Kategori</span>
            <select
              value={form.category}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  category: event.target.value as PerformanceActivityCategory
                }))
              }
              required
            >
              {activityCategoryOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span>Tanggal Mulai</span>
            <input
              type="date"
              value={form.startDate}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  startDate: event.target.value
                }))
              }
              required
            />
          </label>

          <label>
            <span>Tanggal Selesai</span>
            <input
              type="date"
              value={form.endDate}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  endDate: event.target.value
                }))
              }
              required
            />
          </label>

          <label>
            <span>Target</span>
            <input
              type="text"
              placeholder="Contoh: 12"
              value={form.target}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  target: event.target.value
                }))
              }
              required
            />
          </label>

          <label>
            <span>Satuan</span>
            <select
              value={form.unit}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  unit: event.target.value
                }))
              }
              required
            >
              <option value="">Pilih satuan</option>
              {units.map((item) => (
                <option key={item.id} value={item.namaSatuan}>{item.namaSatuan}</option>
              ))}
            </select>
          </label>

          <label className="field-full">
            <span>Catatan</span>
            <textarea
              rows={4}
              placeholder="Tambahkan catatan kegiatan bila diperlukan"
              value={form.note}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  note: event.target.value
                }))
              }
            />
          </label>

          <div className="modal-actions">
            <button
              type="button"
              className="button-secondary"
              onClick={resetForm}
              disabled={isSubmitting}
            >
              Batal
            </button>
            <button
              type="submit"
              className="button-primary"
              disabled={isSubmitting || !indicators.length}
            >
              {isSubmitting ? "Menyimpan..." : "Simpan"}
            </button>
          </div>
        </form>
      </FormModal>

      <ConfirmationDialog
        open={Boolean(activityToDelete)}
        title="Hapus kegiatan"
        description="Data kegiatan yang dihapus tidak dapat dikembalikan."
        confirmLabel="Hapus"
        cancelLabel="Batal"
        tone="danger"
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
        onClose={handleCloseDeleteDialog}
      >
        {activityToDelete ? (
          <p>
            Kegiatan <strong>{activityToDelete.name}</strong> pada indikator{" "}
            <strong>{activityToDelete.indicatorName}</strong> tim kerja{" "}
            <strong>{activityToDelete.teamName || "-"}</strong> akan dihapus.
          </p>
        ) : null}
      </ConfirmationDialog>
    </div>
  );
};
