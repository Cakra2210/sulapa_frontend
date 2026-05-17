import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/features/auth/context/AuthContext";
import {
  fetchKinerjaActivityReport,
  fetchKinerjaActivityReportDetail,
  fetchKinerjaLookups
} from "@/features/kinerja/api/kinerjaApi";
import { formatActivityDuration, getActivityDurationTone } from "@/features/kinerja/utils/activityDuration";
import { ActionDropdown } from "@/shared/components/ActionDropdown";
import { DataTable } from "@/shared/components/DataTable";
import { PageState } from "@/shared/components/PageState";
import { SectionHeader } from "@/shared/components/SectionHeader";
import {
  KinerjaActivityReport,
  KinerjaActivityReportDetail,
  KinerjaActivityReportRecord,
  KinerjaActivityReportType,
  KinerjaLookups
} from "@/shared/types";
import "@/features/kinerja/styles/kinerja.css";

const today = new Date().toISOString().slice(0, 10);
const currentYear = new Date().getFullYear();

const getCurrentWeekValue = () => {
  const now = new Date();
  const date = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const dayNumber = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNumber);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const weekNumber = Math.ceil((((date.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(weekNumber).padStart(2, "0")}`;
};

const getCurrentMonthValue = () => today.slice(0, 7);

const defaultLookups: KinerjaLookups = {
  employees: [],
  workUnits: [],
  teams: [],
  teamStatuses: ["aktif", "arsip"],
  assignmentStatuses: ["draft", "berjalan", "selesai", "tertunda"],
  logbookStatuses: ["draft", "berjalan", "jeda", "dijeda", "selesai", "dikirim", "disetujui", "revisi"],
  recommendationStatuses: ["draf", "ditinjau", "direkomendasikan", "ditindaklanjuti", "ditolak"],
  months: []
};

const defaultData: KinerjaActivityReport = {
  reportType: "daily",
  serverNow: null,
  summary: {
    totalEmployees: 0,
    totalActivities: 0,
    totalDurationSeconds: 0,
    totalPausedSeconds: 0,
    completedActivities: 0,
    runningActivities: 0,
    pausedActivities: 0,
    totalVolume: 0
  },
  records: []
};

const defaultDetail: KinerjaActivityReportDetail = {
  serverNow: null,
  summary: {
    totalActivities: 0,
    totalDurationSeconds: 0,
    totalPausedSeconds: 0,
    completedActivities: 0,
    runningActivities: 0,
    pausedActivities: 0
  },
  activities: []
};

type ReportFilters = {
  date: string;
  startDate: string;
  endDate: string;
  week: string;
  month: string;
  year: number;
  workUnitId: number;
  employeeId: number;
  status: string;
  keyword: string;
};

const createDefaultFilters = (nextReportType: KinerjaActivityReportType = "daily"): ReportFilters => ({
  date: nextReportType === "daily" ? today : "",
  startDate: "",
  endDate: "",
  week: nextReportType === "weekly" ? getCurrentWeekValue() : "",
  month: nextReportType === "monthly" ? getCurrentMonthValue() : "",
  year: currentYear,
  workUnitId: 0,
  employeeId: 0,
  status: "semua",
  keyword: ""
});

const formatNumber = (value: number) => new Intl.NumberFormat("id-ID").format(value || 0);

const formatVolume = (value: number) => new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(value || 0);

const statusLabel: Record<string, string> = {
  berjalan: "Berjalan",
  jeda: "Jeda",
  selesai: "Selesai"
};

const reportTypeLabels: Record<KinerjaActivityReportType, string> = {
  daily: "Laporan Harian",
  weekly: "Laporan Mingguan",
  monthly: "Laporan Bulanan",
  yearly: "Laporan Tahunan"
};

const reportPeriodHeaders: Record<KinerjaActivityReportType, string> = {
  daily: "Tanggal",
  weekly: "Periode Minggu",
  monthly: "Bulan",
  yearly: "Tahun"
};

const buildReportParams = (reportType: KinerjaActivityReportType, filters: ReportFilters) => {
  const monthValue = filters.month || getCurrentMonthValue();
  const [monthYear, monthNumber] = monthValue.split("-");
  const params: Record<string, unknown> = {
    reportType,
    employeeId: filters.employeeId || undefined,
    status: filters.status !== "semua" ? filters.status : undefined,
    keyword: filters.keyword || undefined
  };

  if (reportType === "daily") {
    params.date = filters.date || today;
  }

  if (reportType === "weekly") {
    params.week = filters.week || getCurrentWeekValue();
  }

  if (reportType === "monthly") {
    params.month = monthNumber ? Number(monthNumber) : undefined;
    params.year = monthYear ? Number(monthYear) : currentYear;
  }

  if (reportType === "yearly") {
    params.year = filters.year || currentYear;
    params.workUnitId = filters.workUnitId || undefined;
  }

  return Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined && value !== ""));
};

const statusClassName = (status: string) => {
  const tone = getActivityDurationTone(status);
  return `activity-status-pill ${tone}`;
};

const escapeHtml = (value: string | number | null | undefined) => String(value ?? "")
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;")
  .replace(/'/g, "&#039;");

const createExportHtml = (title: string, subtitle: string, headers: string[], rows: Array<Array<string | number>>) => `
  <html>
    <head><meta charset="utf-8" /></head>
    <body>
      <h2>${escapeHtml(title)}</h2>
      <p>${escapeHtml(subtitle)}</p>
      <table border="1">
        <thead><tr>${headers.map((item) => `<th>${escapeHtml(item)}</th>`).join("")}</tr></thead>
        <tbody>${rows.map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`).join("")}</tbody>
      </table>
    </body>
  </html>
`;

const downloadExcel = (filename: string, title: string, subtitle: string, headers: string[], rows: Array<Array<string | number>>) => {
  if (!rows.length) return false;

  const blob = new Blob([createExportHtml(title, subtitle, headers, rows)], { type: "application/vnd.ms-excel;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
  return true;
};

const printReport = (title: string, subtitle: string, headers: string[], rows: Array<Array<string | number>>) => {
  if (!rows.length) return false;

  const win = window.open("", "_blank", "width=1100,height=780");
  if (!win) return false;

  win.document.write(`
    <html>
      <head>
        <title>${escapeHtml(title)}</title>
        <style>
          @page { size: A4 landscape; margin: 12mm; }
          body { font-family: Arial, sans-serif; color: #0f172a; padding: 0; }
          h1 { margin: 0 0 6px; font-size: 22px; }
          p { margin: 0 0 18px; color: #475569; }
          table { width: 100%; border-collapse: collapse; }
          th, td { border: 1px solid #cbd5e1; padding: 8px 10px; font-size: 11px; text-align: left; vertical-align: top; }
          th { background: #f8fafc; }
          tr { break-inside: avoid; }
        </style>
      </head>
      <body>
        <h1>${escapeHtml(title)}</h1>
        <p>${escapeHtml(subtitle)}</p>
        <table>
          <thead><tr>${headers.map((item) => `<th>${escapeHtml(item)}</th>`).join("")}</tr></thead>
          <tbody>${rows.map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`).join("")}</tbody>
        </table>
      </body>
    </html>
  `);
  win.document.close();
  win.focus();
  win.print();
  return true;
};

export const KinerjaActivityReportPage = () => {
  const { user } = useAuth();
  const isPegawaiRole = user?.role === "pegawai";
  const currentEmployeeId = Number(user?.employeeId || 0);
  const [reportType, setReportType] = useState<KinerjaActivityReportType>("daily");
  const [lookups, setLookups] = useState<KinerjaLookups>(defaultLookups);
  const [filters, setFilters] = useState<ReportFilters>(() => createDefaultFilters("daily"));
  const [appliedFilters, setAppliedFilters] = useState<ReportFilters>(() => createDefaultFilters("daily"));
  const [data, setData] = useState<KinerjaActivityReport>(defaultData);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [selectedRecord, setSelectedRecord] = useState<KinerjaActivityReportRecord | null>(null);
  const [detailData, setDetailData] = useState<KinerjaActivityReportDetail>(defaultDetail);
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [isPrintingDailyPdf, setIsPrintingDailyPdf] = useState(false);
  const [printError, setPrintError] = useState("");

  const params = useMemo(() => {
    const nextParams = buildReportParams(reportType, appliedFilters);

    if (isPegawaiRole && currentEmployeeId > 0) {
      nextParams.employeeId = currentEmployeeId;
    }

    return nextParams;
  }, [reportType, appliedFilters, isPegawaiRole, currentEmployeeId]);

  const loadData = async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const [lookupData, reportData] = await Promise.all([
        fetchKinerjaLookups(),
        fetchKinerjaActivityReport(params)
      ]);
      setLookups(lookupData);
      setData(reportData);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || error?.message || "Laporan aktivitas belum dapat dimuat");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [params]);

  const headers = useMemo(() => {
    const baseHeaders = [
      "No",
      "Nama Pegawai",
      
      reportPeriodHeaders[reportType],
      reportType === "daily" ? "Aktivitas" : "Aktivitas",
      "Total Durasi Kerja",
      
    ];

    if (reportType === "daily") {
      return [
        ...baseHeaders,
        "Selesai / Berjalan / Jeda",
        
        "Total Volume",
        "Detail Uraian Aktivitas",
        "Aksi"
      ];
    }

    return [
      ...baseHeaders,
      "Rata-rata Durasi/Hari",
      "Selesai / Berjalan / Jeda",
      
      "Ringkasan Output/Volume",
      "Aksi"
    ];
  }, [reportType]);

  const exportRows = useMemo(() => data.records.map((item, index) => {
    const common = [
      index + 1,
      item.employeeName,
      item.workUnitName,
      item.periodLabel,
      item.totalActivities,
      formatActivityDuration(item.totalDurationSeconds),
      formatActivityDuration(item.totalPausedSeconds)
    ];

    if (reportType === "daily") {
      return [
        ...common,
        item.completedActivities,
        item.runningActivities,
        item.pausedActivities,
        item.volumeSummary || formatVolume(item.totalVolume),
        item.activityDescriptions.join("; ")
      ];
    }

    return [
      ...common,
      formatActivityDuration(item.averageDurationPerDaySeconds),
      item.completedActivities,
      item.pausedActivities,
      item.runningActivities,
      item.volumeSummary || formatVolume(item.totalVolume)
    ];
  }), [data.records, reportType]);

  const exportHeaders = headers.filter((header) => header !== "Aksi");
  const reportTitle = `${reportTypeLabels[reportType]} Aktivitas Pegawai`;
  const reportSubtitle = `Dihitung dari data Floating Activity Time Keeper. Server: ${data.serverNow || "-"}`;
  const dailyDetailPdfTitle = `Data Aktivitas Harian Detail - ${reportTypeLabels[reportType]}`;
  const filterDescription = {
    daily: "Pilih tanggal laporan harian; default tanggal adalah hari ini.",
    weekly: "Periode mingguan otomatis memakai minggu saat ini; ubah hanya jika ingin melihat minggu lain.",
    monthly: "Periode bulanan otomatis memakai bulan saat ini; ubah hanya jika ingin melihat bulan lain.",
    yearly: "Pilih tahun dan unit/bidang bila diperlukan untuk menyusun laporan tahunan."
  }[reportType];
  const hasReportRows = exportRows.length > 0;
  const actionDisabled = isLoading || !hasReportRows;
  const emptyExportMessage = `Tidak ada data ${reportTypeLabels[reportType].toLowerCase()} untuk diekspor atau dicetak.`;

  const showEmptyExportMessage = () => {
    setPrintError(emptyExportMessage);
  };

  const handleExportExcel = () => {
    setPrintError("");
    if (!hasReportRows) {
      showEmptyExportMessage();
      return;
    }

    const isDownloaded = downloadExcel(
      `${reportTypeLabels[reportType].toLowerCase().replace(/\s+/g, "-")}-aktivitas.xls`,
      reportTitle,
      reportSubtitle,
      exportHeaders,
      exportRows
    );

    if (!isDownloaded) {
      showEmptyExportMessage();
    }
  };

  const handlePrintRecap = () => {
    setPrintError("");
    if (!hasReportRows) {
      showEmptyExportMessage();
      return;
    }

    const isPrinted = printReport(reportTitle, reportSubtitle, exportHeaders, exportRows);
    if (!isPrinted) {
      setPrintError("Rekap belum dapat dicetak. Pastikan browser mengizinkan pop-up atau ulangi setelah data tersedia.");
    }
  };

  const handleApply = () => {
    setPrintError("");
    setAppliedFilters({ ...filters });
  };

  const handleReset = () => {
    const next = createDefaultFilters(reportType);
    setPrintError("");
    setFilters(next);
    setAppliedFilters(next);
  };

  const handleReportTypeChange = (nextReportType: KinerjaActivityReportType) => {
    const nextFilters = {
      ...createDefaultFilters(nextReportType),
      employeeId: filters.employeeId,
      status: filters.status,
      keyword: filters.keyword
    };

    setReportType(nextReportType);
    setPrintError("");
    setSelectedRecord(null);
    setDetailData(defaultDetail);
    setDetailError("");
    setFilters(nextFilters);
    setAppliedFilters(nextFilters);
  };

  const handlePrintDailyPdf = async () => {
    setPrintError("");
    if (!hasReportRows) {
      showEmptyExportMessage();
      return;
    }

    setIsPrintingDailyPdf(true);

    try {
      const detail = await fetchKinerjaActivityReportDetail(params);
      const detailHeaders = [
        "No",
        "Tanggal",
        "Nama Pegawai",
        "NIP",
        "Unit/Bidang",
        "Uraian Aktivitas",
        "Output",
        "Volume",
        "Waktu Mulai",
        "Waktu Selesai",
        "Durasi Kerja",
        "Waktu Jeda",
        "Status"
      ];
      const detailRows = detail.activities.map((activity, index) => [
        index + 1,
        activity.date || "-",
        activity.employeeName || "-",
        activity.nip || "-",
        activity.workUnitName || "-",
        activity.description || "-",
        activity.output || "-",
        `${formatVolume(activity.volume)} ${activity.unit || ""}`.trim(),
        activity.startedAt || "-",
        activity.finishedAt || "-",
        formatActivityDuration(activity.activeDurationSeconds),
        formatActivityDuration(activity.totalPausedSeconds),
        statusLabel[activity.activityStatus] || activity.activityStatus || "-"
      ]);

      const subtitle = `Mencetak rincian aktivitas harian sesuai filter ${reportTypeLabels[reportType].toLowerCase()}. Server: ${detail.serverNow || data.serverNow || "-"}`;

      if (!detailRows.length) {
        setPrintError("Tidak ada data aktivitas harian detail untuk dicetak pada filter ini.");
        return;
      }

      const isPrinted = printReport(dailyDetailPdfTitle, subtitle, detailHeaders, detailRows);
      if (!isPrinted) {
        setPrintError("PDF detail belum dapat dicetak. Pastikan browser mengizinkan pop-up atau ulangi setelah data tersedia.");
      }
    } catch (error: any) {
      setPrintError(error?.response?.data?.message || error?.message || "PDF data aktivitas harian detail belum dapat dicetak");
    } finally {
      setIsPrintingDailyPdf(false);
    }
  };

  const handleOpenDetail = async (record: KinerjaActivityReportRecord) => {
    setSelectedRecord(record);
    setDetailData(defaultDetail);
    setDetailError("");
    setIsDetailLoading(true);

    try {
      const detail = await fetchKinerjaActivityReportDetail({
        reportType,
        employeeId: record.employeeId,
        periodStart: record.periodStart,
        periodEnd: record.periodEnd,
        workUnitId: appliedFilters.workUnitId || undefined,
        status: appliedFilters.status !== "semua" ? appliedFilters.status : undefined,
        keyword: appliedFilters.keyword || undefined
      });
      setDetailData(detail);
    } catch (error: any) {
      setDetailError(error?.response?.data?.message || error?.message || "Detail aktivitas belum dapat dimuat");
    } finally {
      setIsDetailLoading(false);
    }
  };

  const closeDetail = () => {
    setSelectedRecord(null);
    setDetailData(defaultDetail);
    setDetailError("");
  };

  if (isLoading && !data.records.length) {
    return <PageState variant="loading" title="Memuat Laporan Aktivitas" description="Sedang menghitung rekap harian dan mingguan dari data timekeeper." />;
  }

  return (
    <div className="page-stack kinerja-page activity-report-page">
      <SectionHeader
        title="Laporan Aktivitas Pegawai"
        description="Rekap harian, mingguan, bulanan, dan tahunan berbasis Floating Activity Time Keeper dengan durasi yang dihitung dari database/server."
        badge="Timekeeper"
        meta="Durasi berjalan memakai waktu server saat laporan dibuka."
      />

      <div className="activity-report-tabs" role="tablist" aria-label="Jenis laporan aktivitas">
        <button
          type="button"
          className={reportType === "daily" ? "active" : ""}
          onClick={() => handleReportTypeChange("daily")}
        >
          Laporan Harian
        </button>
        <button
          type="button"
          className={reportType === "weekly" ? "active" : ""}
          onClick={() => handleReportTypeChange("weekly")}
        >
          Laporan Mingguan
        </button>
        <button
          type="button"
          className={reportType === "monthly" ? "active" : ""}
          onClick={() => handleReportTypeChange("monthly")}
        >
          Laporan Bulanan
        </button>
        <button
          type="button"
          className={reportType === "yearly" ? "active" : ""}
          onClick={() => handleReportTypeChange("yearly")}
        >
          Laporan Tahunan
        </button>
      </div>

      <div className="activity-report-summary-grid">
        <div className="activity-report-summary-card">
          <span>Pegawai</span>
          <strong>{formatNumber(data.summary.totalEmployees)}</strong>
        </div>
        <div className="activity-report-summary-card">
          <span>Total Aktivitas</span>
          <strong>{formatNumber(data.summary.totalActivities)}</strong>
        </div>
        <div className="activity-report-summary-card">
          <span>Total Durasi Kerja</span>
          <strong>{formatActivityDuration(data.summary.totalDurationSeconds)}</strong>
        </div>
        <div className="activity-report-summary-card">
          <span>Total Waktu Jeda</span>
          <strong>{formatActivityDuration(data.summary.totalPausedSeconds)}</strong>
        </div>
        <div className="activity-report-summary-card">
          <span>Selesai</span>
          <strong>{formatNumber(data.summary.completedActivities)}</strong>
        </div>
        <div className="activity-report-summary-card">
          <span>Berjalan / Jeda</span>
          <strong>{formatNumber(data.summary.runningActivities)} / {formatNumber(data.summary.pausedActivities)}</strong>
        </div>
      </div>

      <div className="panel activity-report-filter-panel">
        <div className="panel-heading panel-heading-split">
          <div>
            <h3>Filter Laporan</h3>
            <p>{filterDescription}</p>
          </div>
          <div className="action-buttons">
            <button
              type="button"
              className="activity-report-action-button activity-report-action-excel"
              onClick={handleExportExcel}
              disabled={actionDisabled}
              title={!hasReportRows ? emptyExportMessage : undefined}
            >
              Export Excel
            </button>
            <button
              type="button"
              className="activity-report-action-button activity-report-action-detail"
              onClick={() => void handlePrintDailyPdf()}
              disabled={isPrintingDailyPdf || actionDisabled}
              title={!hasReportRows ? emptyExportMessage : undefined}
            >
              {isPrintingDailyPdf ? "Menyiapkan PDF..." : "Cetak Detail"}
            </button>
            <button
              type="button"
              className="activity-report-action-button activity-report-action-recap"
              onClick={handlePrintRecap}
              disabled={actionDisabled}
              title={!hasReportRows ? emptyExportMessage : undefined}
            >
              Cetak Rekap
            </button>
          </div>
        </div>

        {printError ? <div className="kinerja-main-alert">{printError}</div> : null}

        <div className="activity-report-filter-grid kinerja-filter-grid">
          {reportType === "daily" ? (
            <label>
              <span>Tanggal</span>
              <input
                type="date"
                value={filters.date}
                onChange={(event) => setFilters((current) => ({ ...current, date: event.target.value }))}
              />
            </label>
          ) : null}

          {reportType === "weekly" ? (
            <label>
              <span>Minggu</span>
              <input
                type="week"
                value={filters.week}
                onChange={(event) => setFilters((current) => ({ ...current, week: event.target.value }))}
              />
            </label>
          ) : null}

          {reportType === "monthly" ? (
            <label>
              <span>Bulan</span>
              <input
                type="month"
                value={filters.month}
                onChange={(event) => setFilters((current) => ({ ...current, month: event.target.value, year: Number(event.target.value.split("-")[0]) || current.year }))}
              />
            </label>
          ) : null}

          {reportType === "yearly" ? (
            <>
              <label>
                <span>Tahun</span>
                <input
                  type="number"
                  min={2020}
                  max={2100}
                  value={filters.year}
                  onChange={(event) => setFilters((current) => ({ ...current, year: Number(event.target.value) || currentYear }))}
                />
              </label>
              <label>
                <span>Unit/Bidang</span>
                <select
                  value={filters.workUnitId}
                  onChange={(event) => setFilters((current) => ({ ...current, workUnitId: Number(event.target.value) }))}
                >
                  <option value={0}>Semua Unit/Bidang</option>
                  {lookups.workUnits.map((item) => (
                    <option key={item.id} value={item.id}>{item.name}</option>
                  ))}
                </select>
              </label>
            </>
          ) : null}

          <label>
            <span>Pegawai</span>
            {isPegawaiRole ? (
              <input type="text" value={user?.fullName || "Pegawai login"} disabled readOnly />
            ) : (
              <select
                value={filters.employeeId}
                onChange={(event) => setFilters((current) => ({ ...current, employeeId: Number(event.target.value) }))}
              >
                <option value={0}>Semua Pegawai</option>
                {lookups.employees.map((item) => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </select>
            )}
          </label>
          <label>
            <span>Status Aktivitas</span>
            <select
              value={filters.status}
              onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value }))}
            >
              <option value="semua">Semua Status</option>
              <option value="berjalan">Berjalan</option>
              <option value="jeda">Jeda</option>
              <option value="selesai">Selesai</option>
            </select>
          </label>
          <label className="activity-report-keyword">
            <span>Kata Kunci Aktivitas</span>
            <input
              type="search"
              placeholder="Cari uraian, output, atau nama pegawai"
              value={filters.keyword}
              onChange={(event) => setFilters((current) => ({ ...current, keyword: event.target.value }))}
            />
          </label>
          <div className="activity-report-filter-actions kinerja-filter-actions">
            <button type="button" className="activity-report-action-button activity-report-action-apply" onClick={handleApply}>Terapkan Filter</button>
            <button type="button" className="activity-report-action-button activity-report-action-delete" onClick={handleReset}>Reset Filter</button>
          </div>
        </div>
      </div>

      <div className="panel activity-report-table-panel">
        <div className="panel-heading compact">
          <h3>Tabel {reportTypeLabels[reportType]}</h3>
          <p>Durasi kerja, waktu jeda, dan status dihitung oleh backend dari data timer server.</p>
        </div>

        <DataTable
          headers={headers}
          errorMessage={errorMessage}
          onRetry={() => void loadData()}
          isLoading={isLoading}
          loadingMessage="Menghitung laporan aktivitas dari database."
          tableClassName="activity-report-table"
          stickyHeader
        >
          {data.records.map((item, index) => (
            <tr key={`${item.employeeId}-${item.periodKey}`}>
              <td>{index + 1}</td>
              <td>
                <strong>{item.employeeName}</strong>
                <div className="muted-text">{item.nip || "-"}</div>
              </td>
             
              <td>{item.periodLabel}</td>
              <td><center>{formatNumber(item.totalActivities)}</center></td>
              <td><center><strong>{formatActivityDuration(item.totalDurationSeconds)}</strong></center></td>
             
              {reportType !== "daily" ? (
                <>
                  <td>{formatActivityDuration(item.averageDurationPerDaySeconds)}</td>
                  <td><center>{formatNumber(item.completedActivities)} / {formatNumber(item.runningActivities)} / {formatNumber(item.pausedActivities)}</center></td>
                  
                  <td>{item.volumeSummary || formatVolume(item.totalVolume)}</td>
                </>
              ) : (
                <>
                  <td><center>{formatNumber(item.completedActivities)} / {formatNumber(item.runningActivities)} / {formatNumber(item.pausedActivities)}</center></td>
                 
                  <td>{item.volumeSummary || formatVolume(item.totalVolume)}</td>
                  <td>
                    <ul className="activity-report-description-list">
                      {item.activityDescriptions.slice(0, 3).map((description, descriptionIndex) => (
                        <li key={`${item.employeeId}-${item.periodKey}-${descriptionIndex}`}>{description}</li>
                      ))}
                      {item.activityDescriptions.length > 3 ? <li>+{item.activityDescriptions.length - 3} uraian lain</li> : null}
                    </ul>
                  </td>
                </>
              )}
              <td>
                <ActionDropdown
                  items={[{ label: "Lihat Detail", icon: "👁", tone: "primary", onClick: () => void handleOpenDetail(item) }]}
                />
              </td>
            </tr>
          ))}
        </DataTable>
      </div>

      {selectedRecord ? (
        <div className="activity-report-modal-backdrop" role="dialog" aria-modal="true" aria-label="Detail laporan aktivitas">
          <div className="activity-report-modal">
            <div className="activity-report-modal-head">
              <div>
                <span>Detail Aktivitas Pegawai</span>
                <h3>{selectedRecord.employeeName}</h3>
                <p>{selectedRecord.workUnitName} · {selectedRecord.periodLabel}</p>
              </div>
              <button type="button" onClick={closeDetail} aria-label="Tutup detail">×</button>
            </div>

            <div className="activity-report-detail-summary">
              <div>
                <span>Total Aktivitas</span>
                <strong>{formatNumber(detailData.summary.totalActivities)}</strong>
              </div>
              <div>
                <span>Total Durasi</span>
                <strong>{formatActivityDuration(detailData.summary.totalDurationSeconds)}</strong>
              </div>
              <div>
                <span>Total Jeda</span>
                <strong>{formatActivityDuration(detailData.summary.totalPausedSeconds)}</strong>
              </div>
              <div>
                <span>Selesai / Berjalan / Jeda</span>
                <strong>{formatNumber(detailData.summary.completedActivities)} / {formatNumber(detailData.summary.runningActivities)} / {formatNumber(detailData.summary.pausedActivities)}</strong>
              </div>
            </div>

            <DataTable
              headers={["Tanggal", "Uraian Aktivitas", "Volume", "Waktu", "Durasi", "Jeda", "Status"]}
              isLoading={isDetailLoading}
              errorMessage={detailError}
              onRetry={selectedRecord ? () => void handleOpenDetail(selectedRecord) : undefined}
              emptyMessage="Tidak ada detail aktivitas pada periode ini."
              tableClassName="activity-report-detail-table"
            >
              {detailData.activities.map((activity) => (
                <tr key={activity.id}>
                  <td>{activity.date}</td>
                  <td>
                    <strong>{activity.description}</strong>
                    <div className="muted-text">{activity.teamName || "-"}</div>
                    {activity.output ? <div className="muted-text">Output: {activity.output}</div> : null}
                  </td>
                  <td>{formatVolume(activity.volume)} {activity.unit}</td>
                  <td>
                    <div className="activity-report-time-stack">
                      <span>Mulai: {activity.startedAt || "-"}</span>
                      <span>Selesai: {activity.finishedAt || "-"}</span>
                    </div>
                  </td>
                  <td>
                    <strong>{formatActivityDuration(activity.activeDurationSeconds)}</strong>
                  </td>
                  <td>{formatActivityDuration(activity.totalPausedSeconds)}</td>
                  <td>
                    <span className={statusClassName(activity.activityStatus)}>
                      {statusLabel[activity.activityStatus] || activity.activityStatus}
                    </span>
                  </td>
                </tr>
              ))}
            </DataTable>
          </div>
        </div>
      ) : null}
    </div>
  );
};
