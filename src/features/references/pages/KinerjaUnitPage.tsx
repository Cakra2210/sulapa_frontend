import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  createKinerjaUnit,
  deleteKinerjaUnit,
  fetchKinerjaUnits,
  updateKinerjaUnit
} from "@/features/references/api/referenceApi";
import { ActionDropdown } from "@/shared/components/ActionDropdown";
import { ConfirmationDialog } from "@/shared/components/ConfirmationDialog";
import { DataTable } from "@/shared/components/DataTable";
import { FormModal } from "@/shared/components/FormModal";
import { InlineNotice } from "@/shared/components/InlineNotice";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { useToast } from "@/shared/components/ToastProvider";
import { KinerjaUnit, KinerjaUnitPayload } from "@/shared/types";

const initialForm: KinerjaUnitPayload = {
  namaSatuan: "",
  keterangan: "",
  status: "aktif"
};

const formatStatus = (value: string) => {
  const labels: Record<string, string> = {
    aktif: "Aktif",
    arsip: "Arsip"
  };
  return labels[value] || value || "-";
};

export const KinerjaUnitPage = () => {
  const toast = useToast();
  const [units, setUnits] = useState<KinerjaUnit[]>([]);
  const [form, setForm] = useState<KinerjaUnitPayload>(initialForm);
  const [selectedUnit, setSelectedUnit] = useState<KinerjaUnit | null>(null);
  const [unitToDelete, setUnitToDelete] = useState<KinerjaUnit | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    void loadData();
  }, []);

  const activeCount = useMemo(
    () => units.filter((item) => item.status === "aktif").length,
    [units]
  );

  const loadData = async () => {
    try {
      setIsLoading(true);
      setErrorMessage("");
      const data = await fetchKinerjaUnits();
      setUnits(Array.isArray(data) ? data : []);
    } catch (error: any) {
      console.error(error);
      setUnits([]);
      setErrorMessage(error?.response?.data?.message || "Data satuan belum dapat dimuat.");
    } finally {
      setIsLoading(false);
    }
  };

  const resetForm = () => {
    if (!isSubmitting) {
      setForm(initialForm);
      setSelectedUnit(null);
      setIsFormOpen(false);
    }
  };

  const handleOpenAddForm = () => {
    setSelectedUnit(null);
    setForm(initialForm);
    setIsFormOpen(true);
  };

  const handleEdit = (unit: KinerjaUnit) => {
    setSelectedUnit(unit);
    setForm({
      namaSatuan: unit.namaSatuan,
      keterangan: unit.keterangan || "",
      status: (unit.status || "aktif") as KinerjaUnitPayload["status"]
    });
    setIsFormOpen(true);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);

    try {
      if (selectedUnit) {
        await updateKinerjaUnit(selectedUnit.id, form);
        toast.success("Satuan diperbarui", `${form.namaSatuan} berhasil diperbarui.`);
      } else {
        await createKinerjaUnit(form);
        toast.success("Satuan ditambahkan", `${form.namaSatuan} berhasil ditambahkan.`);
      }

      await loadData();
      resetForm();
    } catch (error: any) {
      const message = error?.response?.data?.message || "Gagal menyimpan satuan.";
      toast.error("Simpan satuan gagal", message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!unitToDelete) {
      return;
    }

    setIsDeleting(true);
    try {
      await deleteKinerjaUnit(unitToDelete.id);
      await loadData();
      toast.success("Satuan dihapus", `${unitToDelete.namaSatuan} berhasil dihapus.`);
      setUnitToDelete(null);
    } catch (error: any) {
      const message = error?.response?.data?.message || "Gagal menghapus satuan.";
      toast.error("Hapus satuan gagal", message);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="page-stack">
      <SectionHeader
        title="Satuan"
        description="Kelola daftar satuan ukur yang akan dipakai pada target indikator, target kegiatan, dan pelaporan kinerja."
        badge="Pengaturan Sistem"
        meta="Contoh satuan yang umum dipakai pada BPS Kabupaten Luwu adalah dokumen, kegiatan, laporan, publikasi, dan layanan."
        actions={
          <button className="button-primary" onClick={handleOpenAddForm}>
            Tambah Satuan
          </button>
        }
      />

      {errorMessage ? (
        <InlineNotice
          tone="danger"
          title="Data satuan belum dapat dimuat"
          actionLabel="Muat ulang"
          onAction={() => void loadData()}
        >
          {errorMessage}
        </InlineNotice>
      ) : null}

      <div className="stats-grid">
        <div className="stats-card">
          <span className="stats-label">Total satuan</span>
          <strong>{units.length}</strong>
          <small>Jumlah satuan ukur yang sudah tersedia.</small>
        </div>
        <div className="stats-card">
          <span className="stats-label">Satuan aktif</span>
          <strong>{activeCount}</strong>
          <small>Satuan aktif yang siap dipakai pada master kinerja.</small>
        </div>
        <div className="stats-card">
          <span className="stats-label">Status pengelolaan</span>
          <strong>{units.length > 0 ? "Siap" : "Kosong"}</strong>
          <small>Tambahkan satuan agar indikator dan kegiatan lebih terstandar.</small>
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <h3>Daftar Satuan</h3>
          <p>Total {units.length} satuan tersimpan.</p>
        </div>

        <DataTable
          headers={["Nama Satuan", "Keterangan", "Status", "Aksi"]}
          isLoading={isLoading}
          emptyMessage="Belum ada data satuan."
          errorMessage={errorMessage}
          onRetry={() => void loadData()}
        >
          {units.map((unit) => (
            <tr key={unit.id}>
              <td>{unit.namaSatuan}</td>
              <td>{unit.keterangan || "-"}</td>
              <td>{formatStatus(unit.status)}</td>
              <td>
                <ActionDropdown
                  items={[
                    { label: "Ubah Satuan", icon: "✎", tone: "primary", onClick: () => handleEdit(unit) },
                    { label: "Hapus Satuan", icon: "🗑", tone: "danger", onClick: () => setUnitToDelete(unit) }
                  ]}
                />
              </td>
            </tr>
          ))}
        </DataTable>
      </div>

      <FormModal
        open={isFormOpen}
        title={selectedUnit ? "Ubah Satuan" : "Tambah Satuan"}
        description="Isi nama satuan, keterangan tambahan, dan status satuan."
        onClose={resetForm}
        isBlocking={isSubmitting}
        size="md"
      >
        <form className="form-grid" onSubmit={(event) => void handleSubmit(event)}>
          <label className="field-full">
            <span>Nama Satuan</span>
            <input
              type="text"
              placeholder="Contoh: dokumen"
              value={form.namaSatuan}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  namaSatuan: event.target.value
                }))
              }
              required
            />
          </label>

          <label className="field-full">
            <span>Keterangan</span>
            <input
              type="text"
              placeholder="Contoh: Jumlah dokumen"
              value={form.keterangan}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  keterangan: event.target.value
                }))
              }
            />
          </label>

          <label className="field-full">
            <span>Status</span>
            <select
              value={form.status}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  status: event.target.value as KinerjaUnitPayload["status"]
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
              {isSubmitting ? "Menyimpan..." : selectedUnit ? "Simpan Perubahan" : "Simpan Satuan"}
            </button>
          </div>
        </form>
      </FormModal>

      <ConfirmationDialog
        open={Boolean(unitToDelete)}
        title="Hapus Satuan"
        description="Satuan yang dihapus tidak dapat dikembalikan. Lanjutkan penghapusan?"
        confirmLabel="Hapus"
        tone="danger"
        isLoading={isDeleting}
        onClose={() => !isDeleting && setUnitToDelete(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
};
