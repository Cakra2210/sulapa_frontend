import { KeyboardEvent, useEffect, useState } from "react";
import { fetchKinerjaAuditTrails } from "@/features/kinerja/api/kinerjaSecurityApi";
import { downloadSystemExcel, printSystemReport } from "@/features/kinerja/utils/systemExportUtils";
import { DataTable } from "@/shared/components/DataTable";
import { InlineNotice } from "@/shared/components/InlineNotice";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { useToast } from "@/shared/components/ToastProvider";
import { KinerjaAuditTrailRecord } from "@/shared/types/kinerjaSecurity";

const formatJsonPreview = (value: string | null) => {
  if (!value) return "-";
  return value.length > 120 ? `${value.slice(0, 120)}...` : value;
};

export const KinerjaAuditTrailPage = () => {
  const toast = useToast();
  const [rows, setRows] = useState<KinerjaAuditTrailRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [moduleName, setModuleName] = useState("");
  const [actionName, setActionName] = useState("");

  const loadData = async (filters = { moduleName, actionName }) => {
    try {
      setIsLoading(true);
      setErrorMessage("");
      const data = await fetchKinerjaAuditTrails({ ...filters, limit: 200 });
      setRows(data);
    } catch (error: any) {
      console.error(error);
      setRows([]);
      setErrorMessage(error?.response?.data?.message || "Audit trail belum dapat dimuat.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleResetFilters = () => {
    const nextFilters = { moduleName: "", actionName: "" };
    setModuleName("");
    setActionName("");
    void loadData(nextFilters);
  };

  const handleApplyFilters = () => {
    void loadData({ moduleName: moduleName.trim(), actionName: actionName.trim() });
  };

  const handleFilterKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      handleApplyFilters();
    }
  };

  const exportHeaders = ["Waktu", "Modul", "Aksi", "Pelaku", "Referensi", "IP", "Sebelum", "Sesudah"];
  const exportRows = rows.map((item) => [
    item.createdAt || "-",
    item.moduleName,
    item.actionName,
    item.actorName,
    `${item.referenceType || "-"}${item.referenceId ? ` #${item.referenceId}` : ""}`,
    item.ipAddress,
    item.beforeJson || "-",
    item.afterJson || "-"
  ]);
  const actionDisabled = isLoading || exportRows.length === 0;
  const emptyActionMessage = "Tidak ada audit trail untuk diekspor atau dicetak pada filter aktif.";
  const exportSubtitle = `Filter modul: ${moduleName.trim() || "Semua"}; aksi: ${actionName.trim() || "Semua"}.`;

  const showEmptyActionWarning = () => {
    toast.warning("Data audit kosong", emptyActionMessage);
  };

  const handleExportExcel = () => {
    if (!exportRows.length) {
      showEmptyActionWarning();
      return;
    }

    const downloaded = downloadSystemExcel("audit-trail-kinerja.xls", "Audit Trail Kinerja", exportSubtitle, exportHeaders, exportRows);
    if (!downloaded) showEmptyActionWarning();
  };

  const handlePrintReport = () => {
    if (!exportRows.length) {
      showEmptyActionWarning();
      return;
    }

    const printed = printSystemReport("Audit Trail Kinerja", exportSubtitle, exportHeaders, exportRows);
    if (!printed) {
      toast.warning("Cetak belum dapat diproses", "Pastikan browser mengizinkan pop-up atau ulangi setelah data tersedia.");
    }
  };

  return (
    <div className="page-stack">
      <SectionHeader
        title="Audit Trail"
        description="Pantau perubahan data penting pada modul Kinerja, termasuk siapa yang mengubah, dari alamat IP mana, dan apa perubahan sebelum serta sesudahnya."
        badge="Fase 10"
        meta="Lapisan audit ini dipakai untuk kebutuhan pengawasan, investigasi perubahan data, dan kesiapan produksi."
      />

      {errorMessage ? (
        <InlineNotice tone="danger" title="Audit trail belum dapat dimuat" actionLabel="Muat ulang" onAction={() => void loadData()}>
          {errorMessage}
        </InlineNotice>
      ) : null}

      <div className="panel">
        <div className="panel-heading">
          <h3>Filter Audit Trail</h3>
          <p>Gunakan filter modul dan aksi untuk mempersempit log perubahan.</p>
        </div>
        <div className="form-grid system-filter-grid">
          <label>
            <span>Modul</span>
            <input value={moduleName} onChange={(event) => setModuleName(event.target.value)} onKeyDown={handleFilterKeyDown} placeholder="contoh: security" />
          </label>
          <label>
            <span>Aksi</span>
            <input value={actionName} onChange={(event) => setActionName(event.target.value)} onKeyDown={handleFilterKeyDown} placeholder="contoh: update" />
          </label>
        </div>
        <p className="system-filter-note">Tekan Enter atau tombol Terapkan Filter untuk memuat log sesuai filter.</p>
        <div className="modal-actions-inline system-filter-actions">
          <button type="button" className="button-secondary system-filter-reset" onClick={handleResetFilters}>Reset Filter</button>
          <button type="button" className="button-primary system-filter-apply" onClick={handleApplyFilters}>Terapkan Filter</button>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stats-card"><span className="stats-label">Total log</span><strong>{rows.length}</strong><small>Jumlah jejak audit yang tampil pada filter aktif.</small></div>
        <div className="stats-card"><span className="stats-label">Modul aktif</span><strong>{moduleName || "Semua"}</strong><small>Filter modul yang sedang diterapkan.</small></div>
        <div className="stats-card"><span className="stats-label">Aksi aktif</span><strong>{actionName || "Semua"}</strong><small>Filter aksi yang sedang diterapkan.</small></div>
      </div>

      <div className="panel">
        <div className="panel-heading system-panel-heading-with-actions">
          <div>
            <h3>Daftar Audit Trail</h3>
            <p>Log diurutkan dari yang terbaru ke yang terlama.</p>
          </div>
          <div className="system-data-actions">
            <button type="button" className="button-secondary system-action-export" onClick={handleExportExcel} disabled={actionDisabled} title={actionDisabled ? emptyActionMessage : undefined}>Export Excel</button>
            <button type="button" className="button-primary system-action-print" onClick={handlePrintReport} disabled={actionDisabled} title={actionDisabled ? emptyActionMessage : undefined}>Cetak Log</button>
          </div>
        </div>
        <DataTable
          headers={["Waktu", "Modul", "Aksi", "Pelaku", "Referensi", "IP", "Sebelum", "Sesudah"]}
          isLoading={isLoading}
          emptyMessage="Belum ada audit trail yang tercatat."
          errorMessage={errorMessage}
          onRetry={() => void loadData()}
        >
          {rows.map((item) => (
            <tr key={item.id}>
              <td>{item.createdAt || "-"}</td>
              <td>{item.moduleName}</td>
              <td>{item.actionName}</td>
              <td>{item.actorName}</td>
              <td>{item.referenceType || "-"}{item.referenceId ? ` #${item.referenceId}` : ""}</td>
              <td>{item.ipAddress}</td>
              <td title={item.beforeJson || undefined}>{formatJsonPreview(item.beforeJson)}</td>
              <td title={item.afterJson || undefined}>{formatJsonPreview(item.afterJson)}</td>
            </tr>
          ))}
        </DataTable>
      </div>
    </div>
  );
};
