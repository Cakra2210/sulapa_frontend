import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  createActivityCategory,
  deleteActivityCategory,
  fetchActivityCategories,
  updateActivityCategory
} from "@/features/references/api/referenceApi";
import { ActionDropdown } from "@/shared/components/ActionDropdown";
import { ConfirmationDialog } from "@/shared/components/ConfirmationDialog";
import { DataTable } from "@/shared/components/DataTable";
import { FormModal } from "@/shared/components/FormModal";
import { InlineNotice } from "@/shared/components/InlineNotice";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { useToast } from "@/shared/components/ToastProvider";
import { ActivityCategory, ActivityCategoryPayload } from "@/shared/types";

const initialForm: ActivityCategoryPayload = {
  kode: "",
  namaKategori: "",
  urutan: 0,
  status: "aktif"
};

const formatStatus = (value: string) => {
  const labels: Record<string, string> = {
    aktif: "Aktif",
    arsip: "Arsip"
  };
  return labels[value] || value || "-";
};

export const ActivityCategoryPage = () => {
  const toast = useToast();
  const [categories, setCategories] = useState<ActivityCategory[]>([]);
  const [form, setForm] = useState<ActivityCategoryPayload>(initialForm);
  const [selectedCategory, setSelectedCategory] = useState<ActivityCategory | null>(null);
  const [categoryToDelete, setCategoryToDelete] = useState<ActivityCategory | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    void loadData();
  }, []);

  const activeCount = useMemo(
    () => categories.filter((item) => item.status === "aktif").length,
    [categories]
  );

  const loadData = async () => {
    try {
      setIsLoading(true);
      setErrorMessage("");
      const data = await fetchActivityCategories();
      setCategories(Array.isArray(data) ? data : []);
    } catch (error: any) {
      console.error(error);
      setCategories([]);
      setErrorMessage(error?.response?.data?.message || "Data kategori aktivitas belum dapat dimuat.");
    } finally {
      setIsLoading(false);
    }
  };

  const resetForm = () => {
    if (!isSubmitting) {
      setForm(initialForm);
      setSelectedCategory(null);
      setIsFormOpen(false);
    }
  };

  const handleOpenAddForm = () => {
    setSelectedCategory(null);
    setForm(initialForm);
    setIsFormOpen(true);
  };

  const handleEdit = (category: ActivityCategory) => {
    setSelectedCategory(category);
    setForm({
      kode: category.kode,
      namaKategori: category.namaKategori,
      urutan: category.urutan,
      status: (category.status || "aktif") as ActivityCategoryPayload["status"]
    });
    setIsFormOpen(true);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);

    try {
      const payload = {
        ...form,
        kode: form.kode.trim().toLowerCase()
      };

      if (selectedCategory) {
        await updateActivityCategory(selectedCategory.id, payload);
        toast.success("Kategori aktivitas diperbarui", `${payload.namaKategori} berhasil diperbarui.`);
      } else {
        await createActivityCategory(payload);
        toast.success("Kategori aktivitas ditambahkan", `${payload.namaKategori} berhasil ditambahkan.`);
      }

      await loadData();
      resetForm();
    } catch (error: any) {
      const message = error?.response?.data?.message || "Gagal menyimpan kategori aktivitas.";
      toast.error("Simpan kategori aktivitas gagal", message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!categoryToDelete) {
      return;
    }

    setIsDeleting(true);
    try {
      await deleteActivityCategory(categoryToDelete.id);
      await loadData();
      toast.success("Kategori aktivitas dihapus", `${categoryToDelete.namaKategori} berhasil dihapus.`);
      setCategoryToDelete(null);
    } catch (error: any) {
      const message = error?.response?.data?.message || "Gagal menghapus kategori aktivitas.";
      toast.error("Hapus kategori aktivitas gagal", message);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="page-stack">
      <SectionHeader
        title="Kategori Aktivitas"
        description="Kelola kategori aktivitas standar untuk kegiatan kinerja seperti persiapan, pendataan, pengolahan, diseminasi, laporan, dan evaluasi."
        badge="Pengaturan Sistem"
        meta="Kategori ini akan dipakai kembali pada master kegiatan dan transaksi aktivitas pada fase berikutnya."
        actions={
          <button className="button-primary" onClick={handleOpenAddForm}>
            Tambah Kategori Aktivitas
          </button>
        }
      />

      {errorMessage ? (
        <InlineNotice
          tone="danger"
          title="Data kategori aktivitas belum dapat dimuat"
          actionLabel="Muat ulang"
          onAction={() => void loadData()}
        >
          {errorMessage}
        </InlineNotice>
      ) : null}

      <div className="stats-grid">
        <div className="stats-card">
          <span className="stats-label">Total kategori</span>
          <strong>{categories.length}</strong>
          <small>Jumlah kategori aktivitas yang tersedia.</small>
        </div>
        <div className="stats-card">
          <span className="stats-label">Kategori aktif</span>
          <strong>{activeCount}</strong>
          <small>Kategori aktif yang siap dipakai pada kegiatan.</small>
        </div>
        <div className="stats-card">
          <span className="stats-label">Urutan tertinggi</span>
          <strong>{categories.length ? Math.max(...categories.map((item) => item.urutan)) : 0}</strong>
          <small>Urutan tampilan kategori yang saat ini tersimpan.</small>
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <h3>Daftar Kategori Aktivitas</h3>
          <p>Total {categories.length} kategori aktivitas tersimpan.</p>
        </div>

        <DataTable
          headers={["Kode", "Nama Kategori", "Urutan", "Status", "Aksi"]}
          isLoading={isLoading}
          emptyMessage="Belum ada data kategori aktivitas."
          errorMessage={errorMessage}
          onRetry={() => void loadData()}
        >
          {categories.map((category) => (
            <tr key={category.id}>
              <td>{category.kode}</td>
              <td>{category.namaKategori}</td>
              <td>{category.urutan}</td>
              <td>{formatStatus(category.status)}</td>
              <td>
                <ActionDropdown
                  items={[
                    { label: "Ubah Kategori", icon: "✎", tone: "primary", onClick: () => handleEdit(category) },
                    { label: "Hapus Kategori", icon: "🗑", tone: "danger", onClick: () => setCategoryToDelete(category) }
                  ]}
                />
              </td>
            </tr>
          ))}
        </DataTable>
      </div>

      <FormModal
        open={isFormOpen}
        title={selectedCategory ? "Ubah Kategori Aktivitas" : "Tambah Kategori Aktivitas"}
        description="Isi kode unik, nama kategori, urutan tampilan, dan status kategori aktivitas."
        onClose={resetForm}
        isBlocking={isSubmitting}
        size="md"
      >
        <form className="form-grid" onSubmit={(event) => void handleSubmit(event)}>
          <label>
            <span>Kode</span>
            <input
              type="text"
              placeholder="Contoh: pendataan"
              value={form.kode}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  kode: event.target.value
                }))
              }
              required
            />
          </label>

          <label>
            <span>Urutan</span>
            <input
              type="number"
              min="0"
              value={form.urutan}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  urutan: Number(event.target.value)
                }))
              }
              required
            />
          </label>

          <label className="field-full">
            <span>Nama Kategori</span>
            <input
              type="text"
              placeholder="Contoh: Pendataan"
              value={form.namaKategori}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  namaKategori: event.target.value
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
                  status: event.target.value as ActivityCategoryPayload["status"]
                }))
              }
              required
            >
              <option value="aktif">Aktif</option>
              <option value="arsip">Arsip</option>
            </select>
          </label>

          <div className="field-full modal-actions modal-actions-inline">
            <button type="button" className="button-secondary" onClick={resetForm} disabled={isSubmitting}>
              Batal
            </button>
            <button type="submit" className="button-primary" disabled={isSubmitting}>
              {isSubmitting ? "Menyimpan..." : selectedCategory ? "Simpan Perubahan" : "Simpan Kategori"}
            </button>
          </div>
        </form>
      </FormModal>

      <ConfirmationDialog
        open={Boolean(categoryToDelete)}
        title="Hapus Kategori Aktivitas"
        description="Kategori aktivitas yang dihapus tidak dapat dikembalikan. Lanjutkan penghapusan?"
        confirmLabel="Hapus"
        tone="danger"
        isLoading={isDeleting}
        onClose={() => !isDeleting && setCategoryToDelete(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
};
