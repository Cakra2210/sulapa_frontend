import { FormEvent, useEffect, useState } from "react";
import {
  completeKinerjaBackupLog,
  createKinerjaBackupLog,
  fetchKinerjaBackupLogs,
  restoreKinerjaBackupLog
} from "@/features/kinerja/api/kinerjaSecurityApi";
import { ActionDropdown } from "@/shared/components/ActionDropdown";
import { DataTable } from "@/shared/components/DataTable";
import { InlineNotice } from "@/shared/components/InlineNotice";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { useToast } from "@/shared/components/ToastProvider";
import { KinerjaBackupLogPayload, KinerjaBackupLogRecord } from "@/shared/types/kinerjaSecurity";

const initialForm: KinerjaBackupLogPayload = {
  backupType: "database",
  backupLabel: "",
  backupDate: new Date().toISOString().slice(0, 16),
  status: "draft",
  fileName: "",
  filePath: "",
  note: ""
};

export const KinerjaBackupCenterPage = () => {
  const toast = useToast();
  const [rows, setRows] = useState<KinerjaBackupLogRecord[]>([]);
  const [form, setForm] = useState<KinerjaBackupLogPayload>(initialForm);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const loadData = async () => {
    try {
      setIsLoading(true);
      setErrorMessage("");
      const data = await fetchKinerjaBackupLogs();
      setRows(data);
    } catch (error: any) {
      console.error(error);
      setRows([]);
      setErrorMessage(error?.response?.data?.message || "Pusat backup belum dapat dimuat.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanedLabel = form.backupLabel.trim();
    if (!cleanedLabel) {
      toast.warning("Label backup wajib diisi", "Isi label backup sebelum menyimpan log backup.");
      return;
    }

    try {
      setIsSubmitting(true);
      await createKinerjaBackupLog({ ...form, backupLabel: cleanedLabel });
      toast.success("Log backup dibuat", `${cleanedLabel} berhasil dicatat.`);
      setForm(initialForm);
      await loadData();
    } catch (error: any) {
      toast.error("Buat log backup gagal", error?.response?.data?.message || "Log backup belum dapat dibuat.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleComplete = async (item: KinerjaBackupLogRecord) => {
    if (item.status === "completed" || item.status === "restored") {
      toast.warning("Aksi tidak diperlukan", "Backup ini sudah selesai atau sudah tercatat restore.");
      return;
    }

    try {
      await completeKinerjaBackupLog(item.id, {
        status: "completed",
        fileName: item.fileName || `${item.backupLabel}.zip`,
        filePath: item.filePath || `/backup/${item.backupLabel.replace(/\s+/g, "-").toLowerCase()}.zip`,
        note: item.note || "Ditandai selesai dari pusat backup."
      });
      toast.success("Backup diperbarui", `${item.backupLabel} ditandai selesai.`);
      await loadData();
    } catch (error: any) {
      toast.error("Update backup gagal", error?.response?.data?.message || "Status backup belum dapat diperbarui.");
    }
  };

  const handleRestore = async (item: KinerjaBackupLogRecord) => {
    if (item.status !== "completed") {
      toast.warning("Restore belum dapat dicatat", "Backup harus berstatus completed sebelum ditandai restore.");
      return;
    }

    try {
      await restoreKinerjaBackupLog(item.id, { note: `${item.note || ""} | Dipulihkan dari pusat backup.`.trim() });
      toast.success("Backup ditandai dipulihkan", `${item.backupLabel} ditandai sebagai restore.`);
      await loadData();
    } catch (error: any) {
      toast.error("Restore backup gagal", error?.response?.data?.message || "Status restore belum dapat dicatat.");
    }
  };

  return (
    <div className="page-stack">
      <SectionHeader
        title="Backup dan Restore"
        description="Catat snapshot backup, tandai proses selesai, dan dokumentasikan restore untuk kesiapan audit dan operasional produksi."
        badge="Fase 10"
        meta="Fase ini fokus pada disiplin pencatatan backup, bukan mesin backup otomatis penuh."
      />

      {errorMessage ? (
        <InlineNotice tone="danger" title="Pusat backup belum dapat dimuat" actionLabel="Muat ulang" onAction={() => void loadData()}>
          {errorMessage}
        </InlineNotice>
      ) : null}

      <div className="panel-grid panel-grid-two">
        <form className="panel" onSubmit={handleSubmit}>
          <div className="panel-heading">
            <h3>Catat Backup Baru</h3>
            <p>Buat log backup untuk database, upload, konfigurasi, audit, atau full snapshot.</p>
          </div>
          <div className="form-grid">
            <label>
              <span>Jenis Backup</span>
              <select value={form.backupType} onChange={(event) => setForm((state) => ({ ...state, backupType: event.target.value as KinerjaBackupLogPayload["backupType"] }))}>
                <option value="database">Database</option>
                <option value="uploads">Uploads</option>
                <option value="configuration">Configuration</option>
                <option value="audit">Audit</option>
                <option value="full">Full</option>
              </select>
            </label>
            <label><span>Label Backup</span><input value={form.backupLabel} onChange={(event) => setForm((state) => ({ ...state, backupLabel: event.target.value }))} /></label>
            <label><span>Tanggal Backup</span><input type="datetime-local" value={form.backupDate || ""} onChange={(event) => setForm((state) => ({ ...state, backupDate: event.target.value }))} /></label>
            <label>
              <span>Status</span>
              <select value={form.status} onChange={(event) => setForm((state) => ({ ...state, status: event.target.value as KinerjaBackupLogPayload["status"] }))}>
                <option value="draft">Draft</option>
                <option value="running">Running</option>
                <option value="completed">Completed</option>
                <option value="failed">Failed</option>
                <option value="restored">Restored</option>
              </select>
            </label>
            <label><span>Nama File</span><input value={form.fileName || ""} onChange={(event) => setForm((state) => ({ ...state, fileName: event.target.value }))} placeholder="Opsional" /></label>
            <label><span>Path File</span><input value={form.filePath || ""} onChange={(event) => setForm((state) => ({ ...state, filePath: event.target.value }))} placeholder="Opsional" /></label>
            <label><span>Catatan</span><textarea value={form.note || ""} onChange={(event) => setForm((state) => ({ ...state, note: event.target.value }))} rows={4} /></label>
          </div>
          <div className="modal-actions-inline"><button type="submit" className="button-primary" disabled={isSubmitting || !form.backupLabel.trim()} title={!form.backupLabel.trim() ? "Label backup wajib diisi" : undefined}>{isSubmitting ? "Menyimpan..." : "Simpan Log Backup"}</button></div>
        </form>

        <div className="stats-grid">
          <div className="stats-card"><span className="stats-label">Total backup</span><strong>{rows.length}</strong><small>Jumlah log backup yang tercatat.</small></div>
          <div className="stats-card"><span className="stats-label">Backup selesai</span><strong>{rows.filter((item) => item.status === "completed").length}</strong><small>Jumlah backup yang sudah ditandai selesai.</small></div>
          <div className="stats-card"><span className="stats-label">Restore tercatat</span><strong>{rows.filter((item) => item.status === "restored").length}</strong><small>Jumlah log yang sudah pernah dipulihkan.</small></div>
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <h3>Riwayat Backup</h3>
          <p>Gunakan aksi cepat untuk menandai backup selesai atau dipulihkan.</p>
        </div>
        <DataTable
          headers={["Tanggal", "Jenis", "Label", "Status", "File", "Pembuat", "Restore", "Aksi"]}
          isLoading={isLoading}
          emptyMessage="Belum ada log backup."
          errorMessage={errorMessage}
          onRetry={() => void loadData()}
        >
          {rows.map((item) => (
            <tr key={item.id}>
              <td>{item.backupDate}</td>
              <td>{item.backupType}</td>
              <td>{item.backupLabel}</td>
              <td>{item.status}</td>
              <td>{item.fileName || "-"}</td>
              <td>{item.createdByName}</td>
              <td>{item.restoredAt || "-"}</td>
              <td>
                <ActionDropdown
                  items={[
                    {
                      label: "Tandai Selesai",
                      icon: "✓",
                      disabled: item.status === "completed" || item.status === "restored",
                      onClick: () => void handleComplete(item)
                    },
                    {
                      label: "Tandai Restore",
                      icon: "↻",
                      tone: "primary",
                      disabled: item.status !== "completed",
                      onClick: () => void handleRestore(item)
                    }
                  ]}
                />
              </td>
            </tr>
          ))}
        </DataTable>
      </div>
    </div>
  );
};
