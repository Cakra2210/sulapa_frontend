import { useEffect, useMemo, useState } from "react";
import { fetchRankings } from "@/features/evaluations/api/evaluationApi";
import { fetchEmployees } from "@/features/employees/api/employeeApi";
import { useAuth } from "@/features/auth/context/AuthContext";
import { Badge } from "@/shared/components/Badge";
import { DataTable } from "@/shared/components/DataTable";
import { InlineNotice } from "@/shared/components/InlineNotice";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { RankingItem } from "@/shared/types";
import { formatNumber, getScoreLabel } from "@/shared/utils/format";
import { buildAssessableEmployeeIdSet, excludeStudyAssignmentEmployees } from "@/shared/utils/employeeFilters";
import "@/shared/styles/employee-management-insights.css";
import "@/features/evaluations/styles/priority4-evaluation.css";

const monthOptions = [
  { value: 1, label: "Januari" },
  { value: 2, label: "Februari" },
  { value: 3, label: "Maret" },
  { value: 4, label: "April" },
  { value: 5, label: "Mei" },
  { value: 6, label: "Juni" },
  { value: 7, label: "Juli" },
  { value: 8, label: "Agustus" },
  { value: 9, label: "September" },
  { value: 10, label: "Oktober" },
  { value: 11, label: "November" },
  { value: 12, label: "Desember" }
];

const currentYear = new Date().getFullYear();
const yearOptions = [currentYear - 1, currentYear, currentYear + 1];

const getScoreTone = (score: number): "neutral" | "success" | "warning" | "danger" => {
  if (score >= 80) return "success";
  if (score >= 70) return "neutral";
  return "danger";
};

const getCoverageTone = (coverage: number): "neutral" | "success" | "warning" => {
  if (coverage >= 4) return "success";
  if (coverage >= 2) return "neutral";
  return "warning";
};

const getFilterMonthLabel = (month: number | "all") => {
  if (month === "all") return "Seluruh Bulan";
  return monthOptions.find((item) => item.value === month)?.label || `Bulan ${month}`;
};

const getLowestDimensionLabel = (item: RankingItem) => {
  const dimensions = [
    { label: "Penilaian", value: item.performanceScore },
    { label: "BerAKHLAK", value: item.berakhlakScore },
    { label: "Presensi", value: item.attendanceScore },
    { label: "Kompetensi", value: item.competencyScore }
  ];

  return dimensions.sort((left, right) => left.value - right.value)[0]?.label || "Belum ada";
};

const escapeHtml = (value: string | number | null | undefined) => String(value ?? "")
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;")
  .replace(/'/g, "&#039;");

const rankingExportHeaders = [
  "Peringkat",
  "Nama Pegawai",
  "NIP",
  "Jabatan",
  "Penilaian",
  "BerAKHLAK 360",
  "Presensi",
  "Kompetensi",
  "Nilai Akhir",
  "Predikat",
  "Cakupan"
];

const buildRankingExportRows = (rows: RankingItem[]) => rows.map((item) => [
  item.rank,
  item.fullName,
  item.nip || "-",
  item.position || "-",
  formatNumber(item.performanceScore),
  formatNumber(item.berakhlakScore),
  formatNumber(item.attendanceScore),
  formatNumber(item.competencyScore),
  formatNumber(item.averageScore),
  getScoreLabel(item.averageScore),
  `${item.sourceCoverage}/4 modul`
]);

const downloadExcel = (filename: string, title: string, subtitle: string, headers: string[], rows: Array<Array<string | number>>) => {
  if (!rows.length) return false;

  const html = `
    <html><head><meta charset="utf-8" /></head><body>
      <h1>${escapeHtml(title)}</h1>
      <p>${escapeHtml(subtitle)}</p>
      <table border="1">
        <thead><tr>${headers.map((item) => `<th>${escapeHtml(item)}</th>`).join("")}</tr></thead>
        <tbody>${rows.map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`).join("")}</tbody>
      </table>
    </body></html>`;
  const blob = new Blob([html], { type: "application/vnd.ms-excel;charset=utf-8;" });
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
          body { font-family: Arial, sans-serif; color: #111827; padding: 24px; }
          h1 { margin: 0 0 6px; font-size: 20px; }
          p { margin: 0 0 18px; color: #4b5563; }
          table { border-collapse: collapse; width: 100%; font-size: 11px; }
          th, td { border: 1px solid #cbd5e1; padding: 7px; text-align: left; }
          th { background: #eff6ff; color: #1e3a5f; }
          td:first-child, th:first-child, td:nth-child(n+5), th:nth-child(n+5) { text-align: right; }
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

export const RankingsPage = () => {
  const { user } = useAuth();
  const [rankings, setRankings] = useState<RankingItem[]>([]);
  const [filterYear, setFilterYear] = useState(currentYear);
  const [filterMonth, setFilterMonth] = useState<number | "all">("all");
  const [draftYear, setDraftYear] = useState(currentYear);
  const [draftMonth, setDraftMonth] = useState<number | "all">("all");
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [exportMessage, setExportMessage] = useState("");

  useEffect(() => {
    void loadData();
  }, [filterMonth, filterYear, user?.role, user?.employeeId]);

  const loadData = async () => {
    try {
      setIsLoading(true);
      setErrorMessage("");
      setExportMessage("");
      const [data, employeeData] = await Promise.all([
        fetchRankings({
          year: filterYear,
          month: filterMonth === "all" ? undefined : Number(filterMonth)
        }),
        fetchEmployees()
      ]);
      const visibleEmployees = excludeStudyAssignmentEmployees(
        Array.isArray(employeeData) ? employeeData : []
      );
      const assessableEmployeeIds = buildAssessableEmployeeIdSet(visibleEmployees);
      const visibleRankings = (Array.isArray(data) ? data : []).filter((item) =>
        assessableEmployeeIds.has(Number(item.id))
      );

      setRankings(visibleRankings);
    } catch (error: any) {
      console.error(error);
      setRankings([]);
      setErrorMessage(
        error?.response?.data?.message || "Dashboard rangking belum dapat dimuat sepenuhnya."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const moduleCoverage = useMemo(
    () => [
      {
        key: "performance",
        label: "Penilaian",
        weight: "30%",
        count: rankings.filter((item) => item.performanceRecords > 0).length
      },
      {
        key: "berakhlak",
        label: "BerAKHLAK 360",
        weight: "40%",
        count: rankings.filter((item) => item.berakhlakRecords > 0).length
      },
      {
        key: "attendance",
        label: "Presensi",
        weight: "25%",
        count: rankings.filter((item) => item.attendanceRecords > 0).length
      },
      {
        key: "competency",
        label: "Pengembangan Kompetensi",
        weight: "5%",
        count: rankings.filter((item) => item.competencyRecords > 0).length
      }
    ],
    [rankings]
  );

  const topFive = rankings.slice(0, 5);
  const podium = rankings.slice(0, 3);
  const filterBadgeLabel = useMemo(
    () => `${getFilterMonthLabel(filterMonth)} · ${filterYear}`,
    [filterMonth, filterYear]
  );
  const filterSummaryLabel = useMemo(() => {
    if (filterMonth === "all") {
      return `Menampilkan dashboard gabungan untuk seluruh bulan pada tahun ${filterYear}.`;
    }

    return `Menampilkan dashboard gabungan untuk ${getFilterMonthLabel(filterMonth)} ${filterYear}.`;
  }, [filterMonth, filterYear]);
  const exportRows = useMemo(() => buildRankingExportRows(rankings), [rankings]);
  const hasRankingRows = exportRows.length > 0;
  const exportDisabled = isLoading || !hasRankingRows;
  const emptyExportMessage = "Tidak ada data rangking pegawai untuk diekspor atau dicetak pada filter aktif.";

  const showEmptyExportMessage = () => setExportMessage(emptyExportMessage);

  const handleExportExcel = () => {
    setExportMessage("");
    if (!hasRankingRows) {
      showEmptyExportMessage();
      return;
    }

    const fileMonth = filterMonth === "all" ? "seluruh-bulan" : String(filterMonth).padStart(2, "0");
    const isDownloaded = downloadExcel(`rangking-pegawai-${filterYear}-${fileMonth}.xls`, "Rangking Pegawai", filterBadgeLabel, rankingExportHeaders, exportRows);
    if (!isDownloaded) showEmptyExportMessage();
  };

  const handlePrintRecap = () => {
    setExportMessage("");
    if (!hasRankingRows) {
      showEmptyExportMessage();
      return;
    }

    const isPrinted = printReport("Rangking Pegawai", filterBadgeLabel, rankingExportHeaders, exportRows);
    if (!isPrinted) {
      setExportMessage("Rangking belum dapat dicetak. Pastikan browser mengizinkan pop-up atau ulangi setelah data tersedia.");
    }
  };

  const handleApplyFilter = () => {
    setFilterYear(draftYear);
    setFilterMonth(draftMonth);
  };

  const handleResetFilter = () => {
    setDraftYear(currentYear);
    setDraftMonth("all");
    setFilterYear(currentYear);
    setFilterMonth("all");
  };

  return (
    <div className="page-stack">
      <SectionHeader
        title="Rangking Pegawai"
        description="Nilai akhir pegawai dihitung dari gabungan Penilaian, BerAKHLAK 360, Presensi, dan Pengembangan Kompetensi dalam skala 0 sampai 100."
        badge="Gabungan 4 Modul"
        meta="Bobot total 100% dengan BerAKHLAK 360 diperkuat menjadi 40%."
      />

      {errorMessage ? (
        <InlineNotice
          tone="danger"
          title="Dashboard rangking belum dapat dimuat"
          actionLabel="Muat ulang"
          onAction={() => void loadData()}
        >
          {errorMessage}
        </InlineNotice>
      ) : null}

      {exportMessage ? (
        <InlineNotice tone="warning" title="Export/cetak tidak dapat diproses">
          {exportMessage}
        </InlineNotice>
      ) : null}

      <div className="hero-panel ranking-hero">
        <div className="hero-copy">
          <span className="hero-eyebrow">Dashboard gabungan nilai pegawai</span>
          <h2>Tinjau nilai akhir setiap pegawai dari empat modul penilaian dalam satu layar</h2>
          <p>
            Dashboard ini menggabungkan hasil dari modul Penilaian, BerAKHLAK 360, Penilaian Kehadiran, dan Pengembangan Kompetensi agar pimpinan dapat melihat posisi pegawai secara utuh.
          </p>

          <div className="hero-metrics podium-grid podium-grid-hero">
            {podium.length ? (
              podium.map((item, index) => (
                <div className={`podium-card podium-rank-${index + 1}`} key={item.id}>
                  <div className="podium-badge">#{item.rank}</div>
                  <strong>{item.fullName}</strong>
                  <span>{item.position || "Jabatan belum diisi"}</span>
                  <div className="podium-score">{formatNumber(item.averageScore)}</div>
                  <Badge text={getScoreLabel(item.averageScore)} tone={getScoreTone(item.averageScore)} />
                </div>
              ))
            ) : (
              <div className="empty-state">Belum ada data rangking yang dapat ditampilkan.</div>
            )}
          </div>
        </div>

        <div className="hero-side-card ranking-weight-card">
          <div className="panel-heading compact">
            <h3>Bobot pembentuk nilai</h3>
            <p>Bobot akhir kini tepat 100% dengan porsi BerAKHLAK lebih besar.</p>
          </div>
          <div className="ranking-weight-list">
            {moduleCoverage.map((item) => (
              <div className="ranking-weight-item" key={item.key}>
                <div>
                  <strong>{item.label}</strong>
                  <small>{item.count} pegawai memiliki data</small>
                </div>
                <Badge text={item.weight} tone="neutral" />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="panel evaluation-filter-panel ranking-filter-panel">
        <div className="panel-heading compact panel-heading-split">
          <div>
            <h3>Filter periode dashboard</h3>
            <p>Lihat dashboard gabungan per tahun atau fokus pada bulan tertentu.</p>
          </div>
          <Badge text={filterBadgeLabel} tone="neutral" />
        </div>

        <div className="evaluation-filter-grid ranking-filter-grid">
          <label className="form-field">
            <span>Tahun</span>
            <select value={draftYear} onChange={(event) => setDraftYear(Number(event.target.value))}>
              {yearOptions.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </label>

          <label className="form-field">
            <span>Bulan</span>
            <select value={draftMonth} onChange={(event) => {
              const value = event.target.value;
              setDraftMonth(value === "all" ? "all" : Number(value));
            }}>
              <option value="all">Seluruh Bulan</option>
              {monthOptions.map((month) => (
                <option key={month.value} value={month.value}>
                  {month.label}
                </option>
              ))}
            </select>
          </label>

          <div className="employee-filter-actions">
            <button type="button" className="button-secondary employee-filter-reset" onClick={handleResetFilter}>Reset Filter</button>
            <button type="button" className="button-primary employee-filter-apply" onClick={handleApplyFilter}>Terapkan Filter</button>
          </div>
        </div>

        <div className="ranking-filter-summary">
          <span className="ranking-filter-dot" />
          <p>{filterSummaryLabel}</p>
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading compact panel-heading-split">
          <div>
            <h3>Tabel nilai gabungan setiap pegawai</h3>
            <p>Angka pada tabel mengikuti hasil modul aktif pada menu manajemen pegawai.</p>
          </div>
          <div className="employee-export-actions">
            <button type="button" className="button-secondary employee-export-action" onClick={handleExportExcel} disabled={exportDisabled} title={!hasRankingRows ? emptyExportMessage : undefined}>Export Excel</button>
            <button type="button" className="button-secondary employee-print-action" onClick={handlePrintRecap} disabled={exportDisabled} title={!hasRankingRows ? emptyExportMessage : undefined}>Cetak Rekap</button>
            <Badge text={`${rankings.length} pegawai`} tone="neutral" />
          </div>
        </div>
        <DataTable
          headers={[
            "Peringkat",
            "Pegawai",
            "Penilaian",
            "BerAKHLAK 360",
            "Presensi",
            "Kompetensi",
            "Nilai Akhir",
            "Predikat",
            "Cakupan"
          ]}
          isLoading={isLoading}
          emptyMessage="Belum ada data rangking pegawai."
          errorMessage={errorMessage}
          onRetry={() => void loadData()}
          stickyHeader
        >
          {rankings.length ? (
            rankings.map((item) => (
              <tr key={item.id} className={item.rank <= 3 ? "table-row-highlight" : undefined}>
                <td>
                  <strong>#{item.rank}</strong>
                </td>
                <td>
                  <strong>{item.fullName}</strong>
                  <div className="muted-text">{item.nip}</div>
                  <div className="muted-text">{item.position || "Jabatan belum diisi"}</div>
                </td>
                <td>
                  <div className={`ranking-score-chip ranking-score-chip-${getScoreTone(item.performanceScore)}`}>
                    <span>Bobot 30%</span>
                    <strong>{formatNumber(item.performanceScore)}</strong>
                  </div>
                </td>
                <td>
                  <div className={`ranking-score-chip ranking-score-chip-${getScoreTone(item.berakhlakScore)}`}>
                    <span>Bobot 40%</span>
                    <strong>{formatNumber(item.berakhlakScore)}</strong>
                  </div>
                </td>
                <td>
                  <div className={`ranking-score-chip ranking-score-chip-${getScoreTone(item.attendanceScore)}`}>
                    <span>Bobot 25%</span>
                    <strong>{formatNumber(item.attendanceScore)}</strong>
                  </div>
                </td>
                <td>
                  <div className={`ranking-score-chip ranking-score-chip-${getScoreTone(item.competencyScore)}`}>
                    <span>Bobot 5%</span>
                    <strong>{formatNumber(item.competencyScore)}</strong>
                  </div>
                </td>
                <td>
                  <strong>{formatNumber(item.averageScore)}</strong>
                  <div className="muted-text">Fokus perbaikan: {getLowestDimensionLabel(item)}</div>
                </td>
                <td>
                  <Badge text={getScoreLabel(item.averageScore)} tone={getScoreTone(item.averageScore)} />
                </td>
                <td>
                  <Badge
                    text={`${item.sourceCoverage}/4 modul`}
                    tone={getCoverageTone(item.sourceCoverage)}
                  />
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={9} className="empty-state-cell">
                Belum ada data rangking yang tersimpan.
              </td>
            </tr>
          )}
        </DataTable>
      </div>


    </div>
  );
};
