import { KeyboardEvent, useEffect, useState } from "react";
import { fetchKinerjaSessionLogs } from "@/features/kinerja/api/kinerjaSecurityApi";
import { downloadSystemExcel, printSystemReport } from "@/features/kinerja/utils/systemExportUtils";
import { DataTable } from "@/shared/components/DataTable";
import { InlineNotice } from "@/shared/components/InlineNotice";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { useToast } from "@/shared/components/ToastProvider";
import { KinerjaSessionLogRecord } from "@/shared/types/kinerjaSecurity";

export const KinerjaSessionLogPage = () => {
  const toast = useToast();
  const [rows, setRows] = useState<KinerjaSessionLogRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [eventType, setEventType] = useState("");
  const [targetModule, setTargetModule] = useState("");

  const loadData = async (filters = { eventType, targetModule }) => {
    try {
      setIsLoading(true);
      setErrorMessage("");
      const data = await fetchKinerjaSessionLogs({ ...filters, limit: 200 });
      setRows(data);
    } catch (error: any) {
      console.error(error);
      setRows([]);
      setErrorMessage(error?.response?.data?.message || "Log sesi belum dapat dimuat.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleResetFilters = () => {
    const nextFilters = { eventType: "", targetModule: "" };
    setEventType("");
    setTargetModule("");
    void loadData(nextFilters);
  };

  const handleApplyFilters = () => {
    void loadData({ eventType: eventType.trim(), targetModule: targetModule.trim() });
  };

  const handleFilterKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      handleApplyFilters();
    }
  };

  const exportHeaders = ["Waktu", "Pelaku", "Role", "Event", "Target", "IP", "Metadata"];
  const exportRows = rows.map((item) => [
    item.createdAt || "-",
    item.actorName,
    item.roleName,
    item.eventType,
    item.targetModule,
    item.ipAddress,
    item.metadataJson || "-"
  ]);
  const actionDisabled = isLoading || exportRows.length === 0;
  const emptyActionMessage = "Tidak ada log sesi untuk diekspor atau dicetak pada filter aktif.";
  const exportSubtitle = `Filter event: ${eventType.trim() || "Semua"}; target module: ${targetModule.trim() || "Semua"}.`;

  const showEmptyActionWarning = () => {
    toast.warning("Data log sesi kosong", emptyActionMessage);
  };

  const handleExportExcel = () => {
    if (!exportRows.length) {
      showEmptyActionWarning();
      return;
    }

    const downloaded = downloadSystemExcel("log-sesi-kinerja.xls", "Log Sesi Kinerja", exportSubtitle, exportHeaders, exportRows);
    if (!downloaded) showEmptyActionWarning();
  };

  const handlePrintReport = () => {
    if (!exportRows.length) {
      showEmptyActionWarning();
      return;
    }

    const printed = printSystemReport("Log Sesi Kinerja", exportSubtitle, exportHeaders, exportRows);
    if (!printed) {
      toast.warning("Cetak belum dapat diproses", "Pastikan browser mengizinkan pop-up atau ulangi setelah data tersedia.");
    }
  };

  return (
    <div className="page-stack">
      <SectionHeader
        title="Log Sesi"
        description="Pantau akses keamanan, perubahan konfigurasi, proses backup, dan aktivitas sensitif lain yang direkam pada lapisan sesi keamanan."
        badge="Fase 10"
        meta="Log sesi membantu penelusuran aktivitas pengguna saat investigasi insiden atau audit kontrol internal."
      />

      {errorMessage ? (
        <InlineNotice tone="danger" title="Log sesi belum dapat dimuat" actionLabel="Muat ulang" onAction={() => void loadData()}>
          {errorMessage}
        </InlineNotice>
      ) : null}

      <div className="panel">
        <div className="panel-heading">
          <h3>Filter Log Sesi</h3>
          <p>Gunakan event type dan target module untuk mempersempit log.</p>
        </div>
        <div className="form-grid system-filter-grid">
          <label><span>Event Type</span><input value={eventType} onChange={(event) => setEventType(event.target.value)} onKeyDown={handleFilterKeyDown} placeholder="contoh: security_update" /></label>
          <label><span>Target Module</span><input value={targetModule} onChange={(event) => setTargetModule(event.target.value)} onKeyDown={handleFilterKeyDown} placeholder="contoh: access_matrix" /></label>
        </div>
        <p className="system-filter-note">Tekan Enter atau tombol Terapkan Filter untuk memuat log sesuai filter.</p>
        <div className="modal-actions-inline system-filter-actions">
          <button type="button" className="button-secondary system-filter-reset" onClick={handleResetFilters}>Reset Filter</button>
          <button type="button" className="button-primary system-filter-apply" onClick={handleApplyFilters}>Terapkan Filter</button>
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading system-panel-heading-with-actions">
          <div>
            <h3>Daftar Log Sesi</h3>
            <p>Menampilkan jejak aktivitas keamanan terbaru.</p>
          </div>
          <div className="system-data-actions">
            <button type="button" className="button-secondary system-action-export" onClick={handleExportExcel} disabled={actionDisabled} title={actionDisabled ? emptyActionMessage : undefined}>Export Excel</button>
            <button type="button" className="button-primary system-action-print" onClick={handlePrintReport} disabled={actionDisabled} title={actionDisabled ? emptyActionMessage : undefined}>Cetak Log</button>
          </div>
        </div>
        <DataTable
          headers={["Waktu", "Pelaku", "Role", "Event", "Target", "IP", "Metadata"]}
          isLoading={isLoading}
          emptyMessage="Belum ada log sesi."
          errorMessage={errorMessage}
          onRetry={() => void loadData()}
        >
          {rows.map((item) => (
            <tr key={item.id}>
              <td>{item.createdAt || "-"}</td>
              <td>{item.actorName}</td>
              <td>{item.roleName}</td>
              <td>{item.eventType}</td>
              <td>{item.targetModule}</td>
              <td>{item.ipAddress}</td>
              <td title={item.metadataJson || undefined}>{item.metadataJson ? (item.metadataJson.length > 120 ? `${item.metadataJson.slice(0, 120)}...` : item.metadataJson) : "-"}</td>
            </tr>
          ))}
        </DataTable>
      </div>
    </div>
  );
};
