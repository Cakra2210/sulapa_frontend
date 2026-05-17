import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  createPosition,
  deletePosition,
  fetchPositions,
  updatePosition
} from "@/features/references/api/referenceApi";
import { ActionDropdown } from "@/shared/components/ActionDropdown";
import { ConfirmationDialog } from "@/shared/components/ConfirmationDialog";
import { DataTable } from "@/shared/components/DataTable";
import { FormModal } from "@/shared/components/FormModal";
import { InlineNotice } from "@/shared/components/InlineNotice";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { useToast } from "@/shared/components/ToastProvider";
import { Position, PositionPayload } from "@/shared/types";

const initialForm: PositionPayload = {
  name: "",
  totalPositions: 1
};

export const PositionManagementPage = () => {
  const toast = useToast();
  const [positions, setPositions] = useState<Position[]>([]);
  const [form, setForm] = useState<PositionPayload>(initialForm);
  const [selectedPosition, setSelectedPosition] = useState<Position | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [positionToDelete, setPositionToDelete] = useState<Position | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    void loadPositions();
  }, []);

  const totalPositionCount = useMemo(
    () => positions.reduce((total, item) => total + item.totalPositions, 0),
    [positions]
  );

  const loadPositions = async () => {
    try {
      setIsLoading(true);
      setErrorMessage("");
      const data = await fetchPositions();
      setPositions(Array.isArray(data) ? data : []);
    } catch (error: any) {
      console.error(error);
      setPositions([]);
      setErrorMessage(
        error?.response?.data?.message || "Data jabatan belum dapat dimuat sepenuhnya."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const resetForm = () => {
    if (!isSubmitting) {
      setForm(initialForm);
      setSelectedPosition(null);
      setIsFormOpen(false);
    }
  };

  const handleOpenAddForm = () => {
    setSelectedPosition(null);
    setForm(initialForm);
    setIsFormOpen(true);
  };

  const handleEdit = (position: Position) => {
    setSelectedPosition(position);
    setForm({
      name: position.name,
      totalPositions: position.totalPositions
    });
    setIsFormOpen(true);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);

    try {
      if (selectedPosition) {
        await updatePosition(selectedPosition.id, form);
        toast.success("Jabatan diperbarui", `${form.name} berhasil diperbarui.`);
      } else {
        await createPosition(form);
        toast.success("Jabatan ditambahkan", `${form.name} berhasil ditambahkan.`);
      }

      await loadPositions();
      resetForm();
    } catch (error: any) {
      const message =
        error?.response?.data?.message || "Gagal menyimpan data jabatan.";
      toast.error("Simpan jabatan gagal", message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteRequest = (position: Position) => {
    setPositionToDelete(position);
  };

  const handleCloseDeleteDialog = () => {
    if (!isDeleting) {
      setPositionToDelete(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!positionToDelete) return;

    setIsDeleting(true);
    try {
      await deletePosition(positionToDelete.id);

      if (selectedPosition?.id === positionToDelete.id) {
        resetForm();
      }

      await loadPositions();
      toast.success("Jabatan diarsipkan", `${positionToDelete.name} berhasil diarsipkan.`);
      setPositionToDelete(null);
    } catch (error: any) {
      const message =
        error?.response?.data?.message || "Gagal menghapus data jabatan.";
      toast.error("Hapus jabatan gagal", message);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="page-stack">
      <SectionHeader
        title="Master Jabatan"
        description="Kelola daftar jabatan dan jumlah kebutuhan formasi pada organisasi."
        badge="Referensi Jabatan"
        meta="Daftar jabatan dan kebutuhan formasi dapat dikelola dari satu halaman."
        actions={
          <button className="button-primary" onClick={handleOpenAddForm}>
            Tambah Jabatan
          </button>
        }
      />

      {errorMessage ? (
        <InlineNotice
          tone="danger"
          title="Data jabatan belum dapat dimuat"
          actionLabel="Muat ulang"
          onAction={() => void loadPositions()}
        >
          {errorMessage}
        </InlineNotice>
      ) : null}

      <div className="stats-grid">
        <div className="stats-card">
          <span className="stats-label">Total jenis jabatan</span>
          <strong>{positions.length}</strong>
          <small>Jumlah master jabatan yang sudah dibuat.</small>
        </div>
        <div className="stats-card">
          <span className="stats-label">Total kebutuhan jabatan</span>
          <strong>{totalPositionCount}</strong>
          <small>Akumulasi jumlah jabatan dari seluruh formasi.</small>
        </div>
        <div className="stats-card">
          <span className="stats-label">Status pengelolaan</span>
          <strong>{positions.length > 0 ? "Aktif" : "Kosong"}</strong>
          <small>Tambahkan data jabatan agar master konfigurasi lengkap.</small>
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <h3>Daftar Jabatan</h3>
          <p>Total {positions.length} data jabatan tersimpan.</p>
        </div>

        <DataTable
          headers={["Nama Jabatan", "Jumlah Jabatan", "Aksi"]}
          isLoading={isLoading}
          emptyMessage="Belum ada data jabatan."
          errorMessage={errorMessage}
          onRetry={() => void loadPositions()}
        >
          {positions.map((position) => (
            <tr key={position.id}>
              <td>{position.name}</td>
              <td>{position.totalPositions}</td>
              <td>
                <ActionDropdown
                  items={[
                    { label: "Ubah Jabatan", icon: "✎", tone: "primary", onClick: () => handleEdit(position) },
                    { label: "Arsipkan Jabatan", icon: "⊘", tone: "danger", onClick: () => handleDeleteRequest(position) }
                  ]}
                />
              </td>
            </tr>
          ))}
        </DataTable>
      </div>

      <FormModal
        open={isFormOpen}
        title={selectedPosition ? "Ubah Jabatan" : "Tambah Jabatan"}
        description="Isi nama jabatan dan jumlah kebutuhan formasi."
        onClose={resetForm}
        isBlocking={isSubmitting}
        size="md"
      >
        <form className="form-grid" onSubmit={(event) => void handleSubmit(event)}>
          <label className="field-full">
            <span>Nama Jabatan</span>
            <input
              type="text"
              placeholder="Contoh: Supervisor Operasional"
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

          <label className="field-full">
            <span>Jumlah Jabatan</span>
            <input
              type="number"
              min="1"
              placeholder="Masukkan jumlah jabatan"
              value={form.totalPositions}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  totalPositions: Number(event.target.value)
                }))
              }
              required
            />
          </label>

          <div className="form-actions">
            <button className="button-primary" type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? "Menyimpan..."
                : selectedPosition
                  ? "Simpan Perubahan"
                  : "Simpan Jabatan"}
            </button>
            <button className="button-secondary" type="button" onClick={resetForm} disabled={isSubmitting}>
              Batal
            </button>
          </div>
        </form>
      </FormModal>

      <ConfirmationDialog
        open={Boolean(positionToDelete)}
        title="Arsipkan data jabatan"
        description={
          positionToDelete
            ? `Master jabatan ${positionToDelete.name} akan diarsipkan dari daftar referensi aktif.`
            : "Master jabatan akan diarsipkan dari daftar referensi aktif."
        }
        confirmLabel="Arsipkan Jabatan"
        cancelLabel="Batal"
        tone="danger"
        isLoading={isDeleting}
        onClose={handleCloseDeleteDialog}
        onConfirm={handleConfirmDelete}
      >
        <div className="helper-text">
          Jabatan tidak dihapus fisik agar riwayat data pegawai lama tetap aman.
        </div>
      </ConfirmationDialog>
    </div>
  );
};
