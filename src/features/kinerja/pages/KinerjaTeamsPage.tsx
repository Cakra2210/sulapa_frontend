import { KeyboardEvent, useEffect, useMemo, useState } from "react";
import {
  createKinerjaTeam,
  deleteKinerjaTeam,
  fetchKinerjaLookups,
  fetchKinerjaTeams,
  updateKinerjaTeam
} from "@/features/kinerja/api/kinerjaApi";
import { Badge } from "@/shared/components/Badge";
import { ActionDropdown } from "@/shared/components/ActionDropdown";
import { ConfirmationDialog } from "@/shared/components/ConfirmationDialog";
import { DataTable } from "@/shared/components/DataTable";
import { FormModal } from "@/shared/components/FormModal";
import { PageState } from "@/shared/components/PageState";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { StatsCard } from "@/shared/components/StatsCard";
import { useToast } from "@/shared/components/ToastProvider";
import { KinerjaLookupOption, KinerjaLookups, KinerjaTeamPayload, KinerjaTeamRecord } from "@/shared/types";
import "@/features/kinerja/styles/kinerja.css";

const defaultLookups: KinerjaLookups = {
  employees: [],
  workUnits: [],
  teams: [],
  teamStatuses: ["aktif", "arsip"],
  assignmentStatuses: ["draft", "berjalan", "selesai", "tertunda"],
  logbookStatuses: ["draft", "dikirim", "disetujui", "revisi"], recommendationStatuses: ["draf", "ditinjau", "direkomendasikan", "ditindaklanjuti", "ditolak"],
  months: []
};

const initialForm: KinerjaTeamPayload = {
  workUnitId: null,
  teamName: "",
  leaderEmployeeId: null,
  focus: "",
  status: "aktif",
  formedDate: "",
  memberIds: []
};

export const KinerjaTeamsPage = () => {
  const toast = useToast();
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [lookups, setLookups] = useState<KinerjaLookups>(defaultLookups);
  const [records, setRecords] = useState<KinerjaTeamRecord[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("semua");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<KinerjaTeamRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<KinerjaTeamRecord | null>(null);
  const [form, setForm] = useState<KinerjaTeamPayload>(initialForm);

  const loadData = async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const [lookupData, teamData] = await Promise.all([fetchKinerjaLookups(), fetchKinerjaTeams()]);
      setLookups(lookupData);
      setRecords(teamData);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || error?.message || "Data tim kerja belum dapat dimuat");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const filteredRecords = useMemo(() => {
    return records.filter((item) => {
      const matchesStatus = statusFilter === "semua" || item.status === statusFilter;
      const keyword = search.trim().toLowerCase();
      const haystack = `${item.teamName} ${item.leaderName} ${item.focus} ${item.memberNames.join(" ")}`.toLowerCase();
      const matchesSearch = !keyword || haystack.includes(keyword);
      return matchesStatus && matchesSearch;
    });
  }, [records, search, statusFilter]);

  const summary = useMemo(() => ({
    totalTeams: records.length,
    activeTeams: records.filter((item) => item.status === "aktif").length,
    archivedTeams: records.filter((item) => item.status === "arsip").length,
    totalMembers: records.reduce((sum, item) => sum + item.totalMembers, 0)
  }), [records]);

  const handleResetFilters = () => {
    setSearch("");
    setStatusFilter("semua");
  };

  const handleFilterKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
    }
  };

  const openCreateModal = () => {
    setEditingItem(null);
    setForm({ ...initialForm, formedDate: new Date().toISOString().slice(0, 10) });
    setIsModalOpen(true);
  };

  const openEditModal = (item: KinerjaTeamRecord) => {
    setEditingItem(item);
    setForm({
      workUnitId: null,
      teamName: item.teamName,
      leaderEmployeeId: item.leaderEmployeeId,
      focus: item.focus || "",
      status: item.status === "arsip" ? "arsip" : "aktif",
      formedDate: item.formedDate || "",
      memberIds: item.memberIds || []
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    if (isSaving) return;
    setIsModalOpen(false);
    setEditingItem(null);
    setForm(initialForm);
  };

  const toggleMember = (employeeId: number) => {
    setForm((current) => ({
      ...current,
      memberIds: current.memberIds.includes(employeeId)
        ? current.memberIds.filter((id) => id !== employeeId)
        : [...current.memberIds, employeeId]
    }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      if (editingItem) {
        await updateKinerjaTeam(editingItem.id, form);
        toast.success("Tim kerja diperbarui", `${form.teamName} berhasil disimpan.`);
      } else {
        await createKinerjaTeam(form);
        toast.success("Tim kerja ditambahkan", `${form.teamName} berhasil dibuat.`);
      }
      closeModal();
      await loadData();
    } catch (error: any) {
      toast.error("Gagal menyimpan tim kerja", error?.response?.data?.message || error?.message || "Periksa kembali isian tim kerja.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteKinerjaTeam(deleteTarget.id);
      toast.success("Tim kerja dihapus", `${deleteTarget.teamName} berhasil dihapus.`);
      setDeleteTarget(null);
      await loadData();
    } catch (error: any) {
      toast.error("Gagal menghapus tim kerja", error?.response?.data?.message || error?.message || "Tim kerja belum dapat dihapus.");
    }
  };

  const employeeMap = useMemo(() => new Map(lookups.employees.map((item) => [item.id, item])), [lookups.employees]);

  if (isLoading && !records.length) {
    return <PageState variant="loading" title="Memuat Tim Kerja" description="Sedang menyiapkan form dan data tim kerja." />;
  }

  return (
    <div className="page-stack kinerja-page">
      <SectionHeader
        title="Tim Kerja"
        description="Kelola struktur tim kerja, ketua tim, dan anggota tim sebagai dasar penugasan dan aktivitas pada modul Kinerja."
        badge="Tahap 2"
        meta="Form input Tim Kerja, daftar tim, dan pengelompokan anggota sudah aktif."
      />

      <div className="stats-grid stats-grid-four">
        <StatsCard title="Total Tim" value={summary.totalTeams} caption="Seluruh tim kerja yang terdaftar" />
        <StatsCard title="Tim Aktif" value={summary.activeTeams} caption="Tim yang masih berjalan" />
        <StatsCard title="Tim Arsip" value={summary.archivedTeams} caption="Tim yang sudah diarsipkan" />
        <StatsCard title="Total Anggota" value={summary.totalMembers} caption="Akumulasi anggota dari seluruh tim" />
      </div>

      <div className="panel">
        <div className="panel-heading panel-heading-split">
          <div>
            <h3>Daftar Tim Kerja</h3>
            <p>Gunakan form untuk menambah tim baru, menentukan ketua tim, dan memilih anggota tim.</p>
          </div>
          <div className="action-buttons">
            <button type="button" className="button-primary" onClick={openCreateModal}>
              Tambah Tim Kerja
            </button>
          </div>
        </div>

        <div className="kinerja-toolbar system-filter-grid">
          <label>
            <span>Pencarian</span>
            <input value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={handleFilterKeyDown} placeholder="Cari nama tim, ketua, atau fokus" />
          </label>
          <label>
            <span>Status</span>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="semua">Semua Status</option>
              {lookups.teamStatuses.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="system-filter-actions">
          <button type="button" className="button-secondary system-filter-reset" onClick={handleResetFilters}>Reset Filter</button>
        </div>

        <DataTable headers={["Tim Kerja", "Ketua Tim", "Anggota", "Status", "Aksi"]} errorMessage={errorMessage} onRetry={() => void loadData()}>
          {filteredRecords.map((item) => (
            <tr key={item.id}>
              <td>
                <strong>{item.teamName}</strong>
                <div className="muted-text">{item.focus || "Fokus kinerja belum diisi"}</div>
              </td>
              <td>{item.leaderName}</td>
              <td>
                <strong>{item.totalMembers} anggota</strong>
                <div className="muted-text">{item.memberNames.slice(0, 3).join(", ") || "Belum ada anggota"}</div>
              </td>
              <td><Badge text={item.status} tone={item.status === "aktif" ? "success" : "warning"} /></td>
              <td>
                <ActionDropdown
                  items={[
                    { label: "Ubah Tim", icon: "✎", tone: "primary", onClick: () => openEditModal(item) },
                    { label: "Hapus Tim", icon: "🗑", tone: "danger", onClick: () => setDeleteTarget(item) }
                  ]}
                />
              </td>
            </tr>
          ))}
        </DataTable>
      </div>

      <FormModal
        open={isModalOpen}
        onClose={closeModal}
        title={editingItem ? "Ubah Tim Kerja" : "Tambah Tim Kerja"}
        description="Lengkapi nama tim, ketua tim, fokus kinerja, dan anggota tim yang terlibat."
        size="xl"
        actions={
          <>
            <button type="button" className="button-secondary" onClick={closeModal} disabled={isSaving}>Batal</button>
            <button type="submit" form="kinerja-team-form" className="button-primary" disabled={isSaving}>{isSaving ? "Menyimpan..." : editingItem ? "Simpan Perubahan" : "Simpan Tim"}</button>
          </>
        }
      >
        <form id="kinerja-team-form" className="form-grid" onSubmit={handleSubmit}>
          <label>
            <span>Nama Tim</span>
            <input value={form.teamName} onChange={(event) => setForm((current) => ({ ...current, teamName: event.target.value }))} placeholder="Contoh: Tim Monev SDM" required />
          </label>
          <label>
            <span>Ketua Tim</span>
            <select value={form.leaderEmployeeId || ""} onChange={(event) => setForm((current) => ({ ...current, leaderEmployeeId: event.target.value ? Number(event.target.value) : null }))}>
              <option value="">Pilih ketua tim</option>
              {lookups.employees.map((item) => (
                <option key={item.id} value={item.id}>{item.name} · {item.position}</option>
              ))}
            </select>
          </label>
          <label>
            <span>Status Tim</span>
            <select value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value as KinerjaTeamPayload["status"] }))}>
              {lookups.teamStatuses.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label className="field-full">
            <span>Fokus Kinerja</span>
            <textarea rows={3} value={form.focus} onChange={(event) => setForm((current) => ({ ...current, focus: event.target.value }))} placeholder="Jelaskan fokus kinerja tim kerja" />
          </label>
          <label>
            <span>Tanggal Dibentuk</span>
            <input type="date" value={form.formedDate} onChange={(event) => setForm((current) => ({ ...current, formedDate: event.target.value }))} />
          </label>
          <div className="field-full">
            <span>Anggota Tim</span>
            <div className="kinerja-selection-grid">
              {lookups.employees.map((item: KinerjaLookupOption) => {
                const checked = form.memberIds.includes(item.id);
                const isLeader = form.leaderEmployeeId === item.id;
                return (
                  <label key={item.id} className={checked ? "kinerja-check-card active" : "kinerja-check-card"}>
                    <input type="checkbox" checked={checked} onChange={() => toggleMember(item.id)} />
                    <div>
                      <strong>{item.name}</strong>
                      <small>{item.position} · {item.nip}</small>
                      {isLeader ? <span className="kinerja-inline-tag">Ketua Tim</span> : null}
                    </div>
                  </label>
                );
              })}
            </div>
            <small className="muted-text">Pilih satu atau lebih anggota tim. Ketua tim boleh juga masuk sebagai anggota.</small>
          </div>
        </form>
      </FormModal>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        title="Hapus Tim Kerja"
        description={`Tim kerja ${deleteTarget?.teamName || "ini"} akan dihapus. Data anggota tim akan ikut dihapus dari struktur tim.`}
        confirmLabel="Hapus"
        tone="danger"
        onConfirm={() => void handleDelete()}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
};
