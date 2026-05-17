import { FormEvent, KeyboardEvent, useEffect, useMemo, useState } from "react";
import {
  createPerformanceIndicator,
  deletePerformanceIndicator,
  fetchKinerjaTeamOptions,
  fetchPerformanceIndicators,
  updatePerformanceIndicator
} from "@/features/references/api/referenceApi";
import { ActionDropdown } from "@/shared/components/ActionDropdown";
import { ConfirmationDialog } from "@/shared/components/ConfirmationDialog";
import { DataTable } from "@/shared/components/DataTable";
import { FormModal } from "@/shared/components/FormModal";
import { InlineNotice } from "@/shared/components/InlineNotice";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { useToast } from "@/shared/components/ToastProvider";
import {
  KinerjaLookupOption,
  PerformanceIndicator,
  PerformanceIndicatorPayload
} from "@/shared/types";

const initialForm: PerformanceIndicatorPayload = {
  teamId: 0,
  name: ""
};

export const PerformanceIndicatorPage = () => {
  const toast = useToast();
  const [indicators, setIndicators] = useState<PerformanceIndicator[]>([]);
  const [teams, setTeams] = useState<KinerjaLookupOption[]>([]);
  const [form, setForm] = useState<PerformanceIndicatorPayload>(initialForm);
  const [selectedIndicator, setSelectedIndicator] = useState<PerformanceIndicator | null>(null);
  const [indicatorToDelete, setIndicatorToDelete] = useState<PerformanceIndicator | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [search, setSearch] = useState("");
  const [teamFilter, setTeamFilter] = useState(0);

  useEffect(() => {
    void loadData();
  }, []);

  const filteredIndicators = useMemo(() => indicators.filter((item) => {
    const keyword = search.trim().toLowerCase();
    if (teamFilter && (item.teamId || 0) !== teamFilter) return false;
    if (!keyword) return true;
    return `${item.name} ${item.teamName}`.toLowerCase().includes(keyword);
  }), [indicators, search, teamFilter]);

  const activeTeamCount = useMemo(() => {
    return new Set(filteredIndicators.map((item) => item.teamId).filter(Boolean)).size;
  }, [filteredIndicators]);

  const loadData = async () => {
    try {
      setIsLoading(true);
      setErrorMessage("");
      const [indicatorData, teamData] = await Promise.all([
        fetchPerformanceIndicators(),
        fetchKinerjaTeamOptions()
      ]);
      setIndicators(Array.isArray(indicatorData) ? indicatorData : []);
      setTeams(Array.isArray(teamData) ? teamData : []);
    } catch (error: any) {
      console.error(error);
      setIndicators([]);
      setTeams([]);
      setErrorMessage(
        error?.response?.data?.message || "Data indikator kinerja belum dapat dimuat."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const resetForm = () => {
    if (!isSubmitting) {
      setForm(initialForm);
      setSelectedIndicator(null);
      setIsFormOpen(false);
    }
  };

  const handleResetFilters = () => {
    setTeamFilter(0);
    setSearch("");
  };

  const handleFilterKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
    }
  };

  const handleOpenAddForm = () => {
    setSelectedIndicator(null);
    setForm(initialForm);
    setIsFormOpen(true);
  };

  const handleEdit = (indicator: PerformanceIndicator) => {
    setSelectedIndicator(indicator);
    setForm({
      teamId: indicator.teamId || 0,
      name: indicator.name
    });
    setIsFormOpen(true);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);

    try {
      if (selectedIndicator) {
        await updatePerformanceIndicator(selectedIndicator.id, form);
        toast.success(
          "Indikator kinerja diperbarui",
          `${form.name} berhasil diperbarui.`
        );
      } else {
        await createPerformanceIndicator(form);
        toast.success(
          "Indikator kinerja ditambahkan",
          `${form.name} berhasil ditambahkan.`
        );
      }

      await loadData();
      resetForm();
    } catch (error: any) {
      const message =
        error?.response?.data?.message || "Gagal menyimpan indikator kinerja.";
      toast.error("Simpan indikator kinerja gagal", message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteRequest = (indicator: PerformanceIndicator) => {
    setIndicatorToDelete(indicator);
  };

  const handleCloseDeleteDialog = () => {
    if (!isDeleting) {
      setIndicatorToDelete(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!indicatorToDelete) return;

    setIsDeleting(true);
    try {
      await deletePerformanceIndicator(indicatorToDelete.id);

      if (selectedIndicator?.id === indicatorToDelete.id) {
        resetForm();
      }

      await loadData();
      toast.success(
        "Indikator kinerja dihapus",
        `${indicatorToDelete.name} berhasil dihapus.`
      );
      setIndicatorToDelete(null);
    } catch (error: any) {
      const message =
        error?.response?.data?.message || "Gagal menghapus indikator kinerja.";
      toast.error("Hapus indikator kinerja gagal", message);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="page-stack">
      <SectionHeader
        title="Indikator Kinerja"
        description="Kelola master indikator kinerja berdasarkan tim kerja."
        badge="Pengaturan Sistem"
        meta="Setiap indikator kinerja sekarang dihubungkan ke tim kerja agar pengelolaan lebih rapi."
        actions={
          <button className="button-primary" onClick={handleOpenAddForm} disabled={!teams.length}>
            Tambah Indikator
          </button>
        }
      />

      {errorMessage ? (
        <InlineNotice
          tone="danger"
          title="Data indikator kinerja belum dapat dimuat"
          actionLabel="Muat ulang"
          onAction={() => void loadData()}
        >
          {errorMessage}
        </InlineNotice>
      ) : null}

      {!isLoading && !teams.length ? (
        <InlineNotice tone="warning" title="Tim kerja belum tersedia">
          Tambahkan data pada menu Tim Kerja terlebih dahulu sebelum membuat indikator kinerja.
        </InlineNotice>
      ) : null}

      <div className="stats-grid">
        <div className="stats-card">
          <span className="stats-label">Total indikator</span>
          <strong>{filteredIndicators.length}</strong>
          <small>Jumlah indikator kinerja pada filter aktif.</small>
        </div>
        <div className="stats-card">
          <span className="stats-label">Tim kerja terhubung</span>
          <strong>{activeTeamCount}</strong>
          <small>Jumlah tim kerja yang sudah memiliki indikator.</small>
        </div>
        <div className="stats-card">
          <span className="stats-label">Master tim kerja</span>
          <strong>{teams.length}</strong>
          <small>Jumlah tim kerja yang tersedia untuk dipilih.</small>
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <h3>Daftar Indikator Kinerja</h3>
          <p>Gunakan filter tim kerja dan pencarian untuk menyaring indikator kinerja.</p>
        </div>
        <div className="kinerja-toolbar system-filter-grid">
          <label>
            <span>Tim Kerja</span>
            <select value={teamFilter} onChange={(event) => setTeamFilter(Number(event.target.value))}>
              <option value={0}>Seluruh Tim Kerja</option>
              {teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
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
              placeholder="Cari nama indikator atau tim kerja"
            />
          </label>
        </div>
        <div className="system-filter-actions">
          <button type="button" className="button-secondary system-filter-reset" onClick={handleResetFilters}>Reset Filter</button>
        </div>

        <DataTable
          headers={["Tim Kerja", "Nama Indikator Kinerja", "Aksi"]}
          isLoading={isLoading}
          emptyMessage="Belum ada data indikator kinerja."
          errorMessage={errorMessage}
          onRetry={() => void loadData()}
        >
          {filteredIndicators.map((indicator) => (
            <tr key={indicator.id}>
              <td>{indicator.teamName || "-"}</td>
              <td>{indicator.name}</td>
              <td>
                <ActionDropdown
                  items={[
                    { label: "Ubah Indikator", icon: "✎", tone: "primary", onClick: () => handleEdit(indicator) },
                    { label: "Hapus Indikator", icon: "🗑", tone: "danger", onClick: () => handleDeleteRequest(indicator) }
                  ]}
                />
              </td>
            </tr>
          ))}
        </DataTable>
      </div>

      <FormModal
        open={isFormOpen}
        title={selectedIndicator ? "Ubah Indikator Kinerja" : "Tambah Indikator Kinerja"}
        description="Pilih tim kerja lalu isi nama indikator kinerja."
        onClose={resetForm}
        isBlocking={isSubmitting}
        size="md"
      >
        <form className="form-grid" onSubmit={(event) => void handleSubmit(event)}>
          <label className="field-full">
            <span>Tim Kerja</span>
            <select
              value={form.teamId || ""}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  teamId: Number(event.target.value)
                }))
              }
              required
            >
              <option value="">Pilih tim kerja</option>
              {teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </select>
          </label>

          <label className="field-full">
            <span>Nama Indikator Kinerja</span>
            <input
              type="text"
              placeholder="Contoh: Ketepatan Waktu Penyelesaian"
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
              disabled={isSubmitting || !teams.length}
            >
              {isSubmitting ? "Menyimpan..." : "Simpan"}
            </button>
          </div>
        </form>
      </FormModal>

      <ConfirmationDialog
        open={Boolean(indicatorToDelete)}
        title="Hapus indikator kinerja"
        description="Data indikator kinerja yang dihapus tidak dapat dikembalikan."
        confirmLabel="Hapus"
        cancelLabel="Batal"
        tone="danger"
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
        onClose={handleCloseDeleteDialog}
      >
        {indicatorToDelete ? (
          <p>
            Indikator <strong>{indicatorToDelete.name}</strong> pada tim kerja{" "}
            <strong>{indicatorToDelete.teamName || "-"}</strong> akan dihapus.
          </p>
        ) : null}
      </ConfirmationDialog>
    </div>
  );
};
