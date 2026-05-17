import { useEffect, useMemo, useState } from "react";
import {
  fetchKinerjaLookups,
  fetchKinerjaNotifications,
  markAllKinerjaNotificationsRead,
  markKinerjaNotificationRead
} from "@/features/kinerja/api/kinerjaApi";
import { ConfirmationDialog } from "@/shared/components/ConfirmationDialog";
import { ActionDropdown } from "@/shared/components/ActionDropdown";
import { DataTable } from "@/shared/components/DataTable";
import { PageState } from "@/shared/components/PageState";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { StatsCard } from "@/shared/components/StatsCard";
import { useToast } from "@/shared/components/ToastProvider";
import { KinerjaLookups, KinerjaNotificationRecord } from "@/shared/types";
import "@/features/kinerja/styles/kinerja.css";

const defaultLookups: KinerjaLookups = {
  employees: [], workUnits: [], teams: [], teamStatuses: ["aktif", "arsip"], assignmentStatuses: ["draft", "berjalan", "selesai", "tertunda"], logbookStatuses: ["draft", "dikirim", "disetujui", "revisi"], recommendationStatuses: ["draf", "ditinjau", "direkomendasikan", "ditindaklanjuti", "ditolak"], months: []
};

export const KinerjaNotificationPage = () => {
  const toast = useToast();
  const [lookups, setLookups] = useState<KinerjaLookups>(defaultLookups);
  const [records, setRecords] = useState<KinerjaNotificationRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [search, setSearch] = useState("");
  const [readStatus, setReadStatus] = useState("semua");
  const [employeeId, setEmployeeId] = useState(0);
  const [readAllOpen, setReadAllOpen] = useState(false);

  const loadData = async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const [lookupData, notificationData] = await Promise.all([
        fetchKinerjaLookups(),
        fetchKinerjaNotifications({
          employeeId: employeeId || undefined,
          readStatus: readStatus === "semua" ? undefined : readStatus,
          search: search || undefined
        })
      ]);
      setLookups(lookupData);
      setRecords(notificationData);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || error?.message || "Notifikasi belum dapat dimuat");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [employeeId, readStatus]);

  const filteredRecords = useMemo(() => {
    if (!search.trim()) return records;
    const keyword = search.toLowerCase();
    return records.filter((item) => `${item.pegawaiName} ${item.title} ${item.content}`.toLowerCase().includes(keyword));
  }, [records, search]);

  const summary = useMemo(() => ({
    total: records.length,
    unread: records.filter((item) => item.readStatus === "baru").length,
    read: records.filter((item) => item.readStatus === "dibaca").length
  }), [records]);

  const handleRead = async (item: KinerjaNotificationRecord) => {
    try {
      await markKinerjaNotificationRead(item.id);
      toast.success("Notifikasi ditandai dibaca", item.title);
      await loadData();
    } catch (error: any) {
      toast.error("Gagal memperbarui notifikasi", error?.response?.data?.message || error?.message || "Notifikasi belum dapat diperbarui.");
    }
  };

  const handleReadAll = async () => {
    try {
      await markAllKinerjaNotificationsRead(employeeId || undefined);
      toast.success("Semua notifikasi ditandai dibaca", "Daftar notifikasi telah diperbarui.");
      setReadAllOpen(false);
      await loadData();
    } catch (error: any) {
      toast.error("Gagal menandai semua notifikasi", error?.response?.data?.message || error?.message || "Coba lagi beberapa saat lagi.");
    }
  };

  if (isLoading && !records.length) {
    return <PageState variant="loading" title="Memuat Notifikasi" description="Sedang menyiapkan notifikasi tindak lanjut kinerja." />;
  }

  return (
    <div className="page-stack kinerja-page">
      <SectionHeader
        title="Notifikasi"
        description="Lihat daftar notifikasi yang muncul dari umpan balik, usulan perubahan target, dan tindak lanjut kontrol kinerja."
        badge="Fase 4"
        meta="Halaman ini membantu pegawai dan pimpinan menjaga agar setiap tindak lanjut penting tidak terlewat."
      />

      <div className="stats-grid stats-grid-three">
        <StatsCard title="Total Notifikasi" value={summary.total} caption="Seluruh notifikasi yang tampil pada filter aktif" />
        <StatsCard title="Belum Dibaca" value={summary.unread} caption="Perlu segera ditindaklanjuti" />
        <StatsCard title="Sudah Dibaca" value={summary.read} caption="Riwayat notifikasi yang sudah diproses" />
      </div>

      <div className="panel">
        <div className="panel-heading panel-heading-split">
          <div>
            <h3>Daftar Notifikasi</h3>
            <p>Gunakan filter untuk melihat notifikasi per pegawai dan status baca.</p>
          </div>
          <div className="action-buttons">
            <button type="button" className="button-primary" onClick={() => setReadAllOpen(true)}>Tandai Semua Dibaca</button>
          </div>
        </div>

        <div className="kinerja-toolbar kinerja-toolbar-wide">
          <label>
            <span>Pegawai</span>
            <select value={employeeId} onChange={(event) => setEmployeeId(Number(event.target.value))}>
              <option value={0}>Semua Pegawai</option>
              {lookups.employees.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label>
            <span>Status Baca</span>
            <select value={readStatus} onChange={(event) => setReadStatus(event.target.value)}>
              <option value="semua">Semua Status</option>
              <option value="baru">Baru</option>
              <option value="dibaca">Dibaca</option>
            </select>
          </label>
          <label>
            <span>Pencarian</span>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari judul atau isi notifikasi" />
          </label>
          <div className="action-buttons">
            <button type="button" className="button-secondary" onClick={() => void loadData()}>Terapkan</button>
          </div>
        </div>

        <DataTable headers={["Pegawai", "Notifikasi", "Jenis", "Waktu", "Status", "Aksi"]} errorMessage={errorMessage} onRetry={() => void loadData()}>
          {filteredRecords.map((item) => (
            <tr key={item.id}>
              <td>{item.pegawaiName}</td>
              <td>
                <strong>{item.title}</strong>
                <div className="muted-text">{item.content}</div>
                {item.targetLink ? <div className="muted-text">Tujuan: {item.targetLink}</div> : null}
              </td>
              <td>{item.notificationType}</td>
              <td>{item.createdAt || "-"}</td>
              <td>{item.readStatus}</td>
              <td>
                <ActionDropdown
                  items={[{ label: "Tandai Dibaca", icon: "✓", tone: "success", disabled: item.readStatus === "dibaca", onClick: () => void handleRead(item) }]}
                />
              </td>
            </tr>
          ))}
        </DataTable>
      </div>

      <ConfirmationDialog
        open={readAllOpen}
        title="Tandai semua notifikasi sudah dibaca?"
        description="Seluruh notifikasi pada pegawai yang dipilih akan ditandai sudah dibaca."
        confirmLabel="Ya, tandai semua"
        cancelLabel="Batal"
        onClose={() => setReadAllOpen(false)}
        onConfirm={() => void handleReadAll()}
      />
    </div>
  );
};
