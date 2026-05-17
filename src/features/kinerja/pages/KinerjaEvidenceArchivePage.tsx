import { useEffect, useMemo, useState } from "react";
import {
  deleteKinerjaEvidence,
  fetchKinerjaEvidences,
  restoreKinerjaEvidence
} from "@/features/kinerja/api/kinerjaApi";
import { ConfirmationDialog } from "@/shared/components/ConfirmationDialog";
import { ActionDropdown } from "@/shared/components/ActionDropdown";
import { DataTable } from "@/shared/components/DataTable";
import { PageState } from "@/shared/components/PageState";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { StatsCard } from "@/shared/components/StatsCard";
import { useToast } from "@/shared/components/ToastProvider";
import { KinerjaEvidenceRecord } from "@/shared/types";
import "@/features/kinerja/styles/kinerja.css";

export const KinerjaEvidenceArchivePage = () => {
  const toast = useToast();
  const [records, setRecords] = useState<KinerjaEvidenceRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [search, setSearch] = useState("");
  const [restoreTarget, setRestoreTarget] = useState<KinerjaEvidenceRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<KinerjaEvidenceRecord | null>(null);

  const loadData = async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const data = await fetchKinerjaEvidences({ archived: 1 });
      setRecords(data);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || error?.message || "Arsip bukti belum dapat dimuat");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const filteredRecords = useMemo(() => {
    if (!search.trim()) return records;
    const keyword = search.toLowerCase();
    return records.filter((item) =>
      `${item.fileName} ${item.employeeName} ${item.activityName} ${item.note}`.toLowerCase().includes(keyword)
    );
  }, [records, search]);

  const handleRestore = async () => {
    if (!restoreTarget) return;
    try {
      await restoreKinerjaEvidence(restoreTarget.id);
      toast.success("Bukti dipulihkan", `${restoreTarget.fileName} kembali ke daftar bukti aktif.`);
      setRestoreTarget(null);
      await loadData();
    } catch (error: any) {
      toast.error("Gagal memulihkan bukti", error?.response?.data?.message || error?.message || "Bukti belum dapat dipulihkan.");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteKinerjaEvidence(deleteTarget.id);
      toast.success("Bukti arsip dihapus", `${deleteTarget.fileName} berhasil dihapus permanen.`);
      setDeleteTarget(null);
      await loadData();
    } catch (error: any) {
      toast.error("Gagal menghapus bukti arsip", error?.response?.data?.message || error?.message || "Bukti arsip belum dapat dihapus.");
    }
  };

  if (isLoading && !records.length) {
    return <PageState variant="loading" title="Memuat Arsip Bukti" description="Sedang menyiapkan dokumen yang sudah diarsipkan." />;
  }

  return (
    <div className="page-stack kinerja-page">
      <SectionHeader
        title="Arsip Bukti"
        description="Lihat dokumen bukti yang sudah diarsipkan per periode kerja, lalu pulihkan bila masih diperlukan."
        badge="Fase 8"
        meta="Dokumen di arsip masih dapat dibuka dan dipulihkan ke daftar bukti aktif."
        actions={<a className="button-secondary" href="/kinerja/evidence">Kembali ke Bukti Aktif</a>}
      />

      <div className="stats-grid stats-grid-four">
        <StatsCard title="Total Arsip" value={records.length} caption="Seluruh bukti yang diarsipkan" />
        <StatsCard title="Dokumen File" value={records.filter((item) => item.isUpload).length} caption="Arsip dengan file lokal" />
        <StatsCard title="Terverifikasi" value={records.filter((item) => item.verificationStatus === "verified").length} caption="Dokumen terverifikasi" />
        <StatsCard title="Butuh Tinjau" value={records.filter((item) => item.verificationStatus !== "verified").length} caption="Uploaded atau invalid" />
      </div>

      <div className="panel">
        <div className="panel-heading panel-heading-split">
          <div>
            <h3>Daftar Arsip Bukti</h3>
            <p>Gunakan pencarian untuk menemukan dokumen lama berdasarkan pegawai, aktivitas, atau nama file.</p>
          </div>
        </div>

        <div className="kinerja-toolbar kinerja-toolbar-wide">
          <label>
            <span>Pencarian</span>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari arsip bukti" />
          </label>
        </div>

        <DataTable headers={["Dokumen", "Aktivitas", "Arsip", "Aksi"]} errorMessage={errorMessage} onRetry={() => void loadData()}>
          {filteredRecords.map((item) => (
            <tr key={item.id}>
              <td>
                <strong>{item.fileName}</strong>
                <div className="muted-text">{item.employeeName}</div>
              </td>
              <td>
                {item.activityName}
                <div className="muted-text">{item.activityDate}</div>
              </td>
              <td>
                <div>{item.archivedAt || "-"}</div>
                <div className="muted-text">{item.verificationStatus}</div>
                {item.fileUrl || item.evidenceUrl ? <a href={item.fileUrl || item.evidenceUrl} target="_blank" rel="noreferrer">Buka dokumen</a> : null}
              </td>
              <td>
                <ActionDropdown
                  items={[
                    { label: "Pulihkan Bukti", icon: "↩", tone: "success", onClick: () => setRestoreTarget(item) },
                    { label: "Hapus Bukti", icon: "🗑", tone: "danger", onClick: () => setDeleteTarget(item) }
                  ]}
                />
              </td>
            </tr>
          ))}
        </DataTable>
      </div>

      <ConfirmationDialog
        open={Boolean(restoreTarget)}
        title="Pulihkan Bukti"
        description={restoreTarget ? `Bukti ${restoreTarget.fileName} akan dikembalikan ke daftar bukti aktif.` : ""}
        confirmLabel="Pulihkan"
        cancelLabel="Batal"
        onClose={() => setRestoreTarget(null)}
        onConfirm={() => void handleRestore()}
      />

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        title="Hapus Arsip Bukti"
        description={deleteTarget ? `Bukti ${deleteTarget.fileName} akan dihapus permanen dari arsip.` : ""}
        confirmLabel="Hapus"
        cancelLabel="Batal"
        tone="danger"
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
};
