import { useEffect, useMemo, useState } from "react";
import {
  fetchKinerjaLookups,
  fetchKinerjaRecommendations,
  generateKinerjaRecommendations,
  reviewKinerjaRecommendation
} from "@/features/kinerja/api/kinerjaApi";
import { Badge } from "@/shared/components/Badge";
import { ActionDropdown } from "@/shared/components/ActionDropdown";
import { DataTable } from "@/shared/components/DataTable";
import { FormModal } from "@/shared/components/FormModal";
import { PageState } from "@/shared/components/PageState";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { StatsCard } from "@/shared/components/StatsCard";
import { useToast } from "@/shared/components/ToastProvider";
import {
  KinerjaApprovalStageStatus,
  KinerjaLookups,
  KinerjaRecommendationRecap,
  KinerjaRecommendationRecord,
  KinerjaRecommendationReviewAction,
  KinerjaRecommendationReviewPayload,
  KinerjaRecommendationStatus
} from "@/shared/types";
import "@/features/kinerja/styles/kinerja.css";

const defaultLookups: KinerjaLookups = {
  employees: [],
  workUnits: [],
  teams: [],
  teamStatuses: ["aktif", "arsip"],
  assignmentStatuses: ["draft", "berjalan", "selesai", "tertunda"],
  logbookStatuses: ["draft", "dikirim", "disetujui", "revisi"],
  recommendationStatuses: ["draf", "ditinjau", "direkomendasikan", "ditindaklanjuti", "ditolak"],
  months: []
};

const defaultData: KinerjaRecommendationRecap = {
  summary: {
    totalRecords: 0,
    reviewedRecords: 0,
    approvedRecords: 0,
    followedUpRecords: 0,
    averageScore: 0,
    stage1ApprovedRecords: 0,
    stage2ApprovedRecords: 0
  },
  records: []
};

const defaultReviewForm: KinerjaRecommendationReviewPayload = {
  action: "approval-1",
  stageStatus: "disetujui",
  summary: "",
  followUpNote: "",
  stageNote: ""
};

const toCsvValue = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`;

const escapeHtml = (value: string | number | null | undefined) => String(value ?? "")
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;")
  .replace(/'/g, "&#039;");

const statusTone = (value: string) => {
  if (["direkomendasikan", "ditindaklanjuti"].includes(value)) return "success" as const;
  if (["ditinjau"].includes(value)) return "neutral" as const;
  return "warning" as const;
};

const stageTone = (value: string) => {
  if (value === "disetujui") return "success" as const;
  if (value === "ditolak") return "warning" as const;
  return "neutral" as const;
};

const stageLabel = (action: KinerjaRecommendationReviewAction) => {
  if (action === "approval-1") return "Approval Tahap 1";
  if (action === "approval-2") return "Approval Tahap 2";
  return "Tindak Lanjut";
};

const downloadExcel = (filename: string, headers: string[], rows: Array<Array<string | number>>) => {
  if (!rows.length) return false;

  const html = `
    <html><head><meta charset="utf-8" /></head><body>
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

const printPdf = (title: string, subtitle: string, headers: string[], rows: Array<Array<string | number>>) => {
  if (!rows.length) return false;

  const win = window.open("", "_blank", "width=1200,height=768");
  if (!win) return false;
  win.document.write(`
    <html>
      <head>
        <title>${escapeHtml(title)}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 24px; color: #0f172a; }
          h1 { margin: 0 0 6px; font-size: 22px; }
          p { margin: 0 0 18px; color: #475569; }
          table { width: 100%; border-collapse: collapse; }
          th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; font-size: 12px; vertical-align: top; }
          th { background: #f8fafc; }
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

export const KinerjaCkpRecommendationPage = () => {
  const toast = useToast();
  const [lookups, setLookups] = useState<KinerjaLookups>(defaultLookups);
  const [data, setData] = useState<KinerjaRecommendationRecap>(defaultData);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [employeeFilter, setEmployeeFilter] = useState(0);
  const [monthFilter, setMonthFilter] = useState(new Date().getMonth() + 1);
  const [yearFilter, setYearFilter] = useState(new Date().getFullYear());
  const [statusFilter, setStatusFilter] = useState<KinerjaRecommendationStatus | "semua">("semua");
  const [editingItem, setEditingItem] = useState<KinerjaRecommendationRecord | null>(null);
  const [reviewForm, setReviewForm] = useState<KinerjaRecommendationReviewPayload>(defaultReviewForm);

  const loadData = async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const [lookupData, recommendationData] = await Promise.all([
        fetchKinerjaLookups(),
        fetchKinerjaRecommendations({
          employeeId: employeeFilter || undefined,
          month: monthFilter || undefined,
          year: yearFilter || undefined,
          status: statusFilter === "semua" ? undefined : statusFilter
        })
      ]);
      setLookups(lookupData);
      setData(recommendationData);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || error?.message || "Rekomendasi CKP belum dapat dimuat");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [employeeFilter, monthFilter, yearFilter, statusFilter]);

  const openReviewModal = (item: KinerjaRecommendationRecord, action: KinerjaRecommendationReviewAction) => {
    setEditingItem(item);
    setReviewForm({
      action,
      stageStatus: action === "follow-up" ? undefined : "disetujui",
      summary: item.summary,
      followUpNote: item.followUpNote || "",
      stageNote:
        action === "approval-1"
          ? item.approvalStage1Note || ""
          : action === "approval-2"
            ? item.approvalStage2Note || ""
            : ""
    });
  };

  const closeReviewModal = () => {
    if (isSaving) return;
    setEditingItem(null);
    setReviewForm(defaultReviewForm);
  };

  const handleGenerate = async () => {
    setIsGenerating(true);
    try {
      await generateKinerjaRecommendations({ year: yearFilter, month: monthFilter, employeeId: employeeFilter || undefined });
      toast.success("Rekomendasi CKP dibentuk", "Draft rekomendasi CKP periode aktif berhasil diperbarui.");
      await loadData();
    } catch (error: any) {
      toast.error("Generate rekomendasi gagal", error?.response?.data?.message || error?.message || "Rekomendasi CKP belum dapat dibentuk.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveReview = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editingItem) return;
    setIsSaving(true);
    try {
      await reviewKinerjaRecommendation(editingItem.id, reviewForm);
      toast.success(stageLabel(reviewForm.action), `Data rekomendasi ${editingItem.employeeName} berhasil diperbarui.`);
      closeReviewModal();
      await loadData();
    } catch (error: any) {
      toast.error("Simpan rekomendasi gagal", error?.response?.data?.message || error?.message || "Periksa kembali data approval yang diisi.");
    } finally {
      setIsSaving(false);
    }
  };

  const exportHeaders = [
    "Pegawai",
    "NIP",
    "Jabatan",
    "Periode",
    "Nilai",
    "Tahap 1",
    "Tahap 2",
    "Status Akhir",
    "Ringkasan",
    "Tindak Lanjut",
    "Peninjau Tahap 1",
    "Peninjau Tahap 2"
  ];

  const exportRows = useMemo(
    () => data.records.map((item) => [
      item.employeeName,
      item.nip,
      item.position,
      item.periodLabel,
      item.recommendationScore,
      item.approvalStage1Status,
      item.approvalStage2Status,
      item.status,
      item.summary,
      item.followUpNote,
      item.approvalStage1ReviewerName,
      item.approvalStage2ReviewerName
    ]),
    [data.records]
  );

  const hasRecommendationRows = exportRows.length > 0;
  const exportDisabled = isLoading || !hasRecommendationRows;
  const emptyExportMessage = "Tidak ada data rekomendasi CKP untuk diekspor atau dicetak pada filter aktif.";

  const warnEmptyExport = () => {
    toast.warning("Data export kosong", emptyExportMessage);
  };

  const handleExportCsv = () => {
    if (!hasRecommendationRows) {
      warnEmptyExport();
      return;
    }

    const csv = [exportHeaders, ...exportRows].map((row) => row.map(toCsvValue).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `rekomendasi-ckp-${yearFilter}-${String(monthFilter).padStart(2, "0")}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExportExcel = () => {
    if (!hasRecommendationRows) {
      warnEmptyExport();
      return;
    }

    const isDownloaded = downloadExcel(`rekomendasi-ckp-${yearFilter}-${String(monthFilter).padStart(2, "0")}.xls`, exportHeaders, exportRows);
    if (!isDownloaded) {
      warnEmptyExport();
    }
  };

  const handleExportPdf = () => {
    if (!hasRecommendationRows) {
      warnEmptyExport();
      return;
    }

    const isPrinted = printPdf("Rekomendasi CKP", `Periode ${String(monthFilter).padStart(2, "0")}/${yearFilter}`, exportHeaders, exportRows);
    if (!isPrinted) {
      toast.warning("PDF belum dapat dicetak", "Pastikan browser mengizinkan pop-up atau ulangi setelah data tersedia.");
    }
  };

  const approvalRate = useMemo(() => {
    if (!data.summary.totalRecords) return 0;
    return Math.round((data.summary.approvedRecords / data.summary.totalRecords) * 100);
  }, [data.summary]);

  const pendingStage1 = useMemo(
    () => data.records.filter((item) => item.approvalStage1Status === "menunggu").length,
    [data.records]
  );

  if (isLoading && !data.records.length) {
    return <PageState variant="loading" title="Memuat Rekomendasi CKP" description="Sedang menyiapkan approval berjenjang dan tindak lanjut rekomendasi CKP." />;
  }

  return (
    <div className="page-stack kinerja-page">
      <SectionHeader
        title="Rekomendasi CKP"
        description="Kelola draft rekomendasi CKP bulanan dengan approval berjenjang, tindak lanjut, serta export PDF / Excel yang lebih siap dipakai dalam evaluasi pimpinan."
        badge="Tahap 4"
        meta="Tahap ini menambahkan approval 2 tahap, export Excel / PDF, dan ringkasan pipeline rekomendasi CKP."
      />

      <div className="stats-grid stats-grid-six">
        <StatsCard title="Total Rekomendasi" value={data.summary.totalRecords} caption="Seluruh rekomendasi pada periode aktif" />
        <StatsCard title="Menunggu Tahap 1" value={pendingStage1} caption="Draft yang belum masuk approval awal" />
        <StatsCard title="Tahap 1 Disetujui" value={data.summary.stage1ApprovedRecords} caption="Rangkaian approval awal" />
        <StatsCard title="Tahap 2 Disetujui" value={data.summary.stage2ApprovedRecords} caption="Rangkaian approval akhir" />
        <StatsCard title="Tindak Lanjut" value={data.summary.followedUpRecords} caption="Rekomendasi yang sudah ditindaklanjuti" />
        <StatsCard title="Rata-rata Nilai" value={Math.round(data.summary.averageScore)} caption={`${approvalRate}% menjadi rekomendasi final`} />
      </div>

      <div className="two-column kinerja-two-column analytics-grid-balanced">
        <div className="panel">
          <div className="panel-heading compact">
            <h3>Pipeline Approval Berjenjang</h3>
            <p>Approval dibuat dua tahap agar rekomendasi CKP lebih objektif dan mudah ditelusuri.</p>
          </div>
          <div className="kinerja-stage-grid">
            <div className="kinerja-stage-card">
              <strong>{data.summary.totalRecords}</strong>
              <span>Draft</span>
            </div>
            <div className="kinerja-stage-card">
              <strong>{data.summary.stage1ApprovedRecords}</strong>
              <span>Tahap 1</span>
            </div>
            <div className="kinerja-stage-card">
              <strong>{data.summary.stage2ApprovedRecords}</strong>
              <span>Tahap 2</span>
            </div>
            <div className="kinerja-stage-card">
              <strong>{data.summary.followedUpRecords}</strong>
              <span>Follow Up</span>
            </div>
          </div>
        </div>
        <div className="panel">
          <div className="panel-heading compact">
            <h3>Insight Approval</h3>
            <p>Ringkasan cepat untuk membaca kualitas rekomendasi CKP periode aktif.</p>
          </div>
          <div className="kinerja-note-list">
            <div className="kinerja-note-item">
              <strong>Approval akhir</strong>
              <p>{data.summary.stage2ApprovedRecords} rekomendasi sudah lolos sampai tahap approval kedua.</p>
            </div>
            <div className="kinerja-note-item">
              <strong>Tindak lanjut</strong>
              <p>{data.summary.followedUpRecords} rekomendasi sudah memiliki tindak lanjut atau coaching lanjutan.</p>
            </div>
            <div className="kinerja-note-item">
              <strong>Nilai rata-rata</strong>
              <p>Nilai rata-rata rekomendasi periode aktif berada di angka {Math.round(data.summary.averageScore)}.</p>
            </div>
          </div>
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading panel-heading-split">
          <div>
            <h3>Filter dan Aksi</h3>
            <p>Susun rekomendasi CKP per periode, buat ulang draft, lakukan approval bertahap, dan ekspor rekap bulanan.</p>
          </div>
          <div className="action-buttons">
            <button type="button" className="button-secondary kinerja-action-export" onClick={handleExportCsv} disabled={exportDisabled} title={!hasRecommendationRows ? emptyExportMessage : undefined}>Export CSV</button>
            <button type="button" className="button-secondary kinerja-action-export" onClick={handleExportExcel} disabled={exportDisabled} title={!hasRecommendationRows ? emptyExportMessage : undefined}>Export Excel</button>
            <button type="button" className="button-secondary kinerja-action-export" onClick={handleExportPdf} disabled={exportDisabled} title={!hasRecommendationRows ? emptyExportMessage : undefined}>Export PDF</button>
            <button type="button" className="button-primary kinerja-action-apply" onClick={() => void handleGenerate()} disabled={isGenerating}>
              {isGenerating ? "Membentuk..." : "Generate Rekomendasi"}
            </button>
          </div>
        </div>

        <div className="kinerja-toolbar kinerja-toolbar-wide">
          <label>
            <span>Pegawai</span>
            <select value={employeeFilter} onChange={(event) => setEmployeeFilter(Number(event.target.value))}>
              <option value={0}>Semua Pegawai</option>
              {lookups.employees.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label>
            <span>Bulan</span>
            <select value={monthFilter} onChange={(event) => setMonthFilter(Number(event.target.value))}>
              {lookups.months.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </label>
          <label>
            <span>Tahun</span>
            <input type="number" value={yearFilter} onChange={(event) => setYearFilter(Number(event.target.value) || new Date().getFullYear())} />
          </label>
          <label>
            <span>Status</span>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as KinerjaRecommendationStatus | "semua")}>
              <option value="semua">Semua Status</option>
              {lookups.recommendationStatuses.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
        </div>

        <DataTable headers={["Pegawai", "Periode", "Nilai", "Tahap 1", "Tahap 2", "Status Akhir", "Ringkasan / Tindak Lanjut", "Aksi"]} errorMessage={errorMessage} onRetry={() => void loadData()}>
          {data.records.map((item) => (
            <tr key={item.id}>
              <td>
                <strong>{item.employeeName}</strong>
                <div className="muted-text">{item.nip} · {item.position}</div>
              </td>
              <td>{item.periodLabel}</td>
              <td>
                <strong>{item.recommendationScore}</strong>
              </td>
              <td>
                <Badge text={item.approvalStage1Status} tone={stageTone(item.approvalStage1Status)} />
                {item.approvalStage1ReviewedAt ? <div className="muted-text">{item.approvalStage1ReviewerName}</div> : null}
              </td>
              <td>
                <Badge text={item.approvalStage2Status} tone={stageTone(item.approvalStage2Status)} />
                {item.approvalStage2ReviewedAt ? <div className="muted-text">{item.approvalStage2ReviewerName}</div> : null}
              </td>
              <td><Badge text={item.status} tone={statusTone(item.status)} /></td>
              <td>
                <div className="kinerja-report-summary">{item.summary || "Ringkasan belum diisi"}</div>
                <div className="muted-text">{item.followUpNote || "Belum ada tindak lanjut"}</div>
              </td>
              <td>
                <ActionDropdown
                  items={[
                    ...(item.approvalStage1Status !== "disetujui" && item.approvalStage1Status !== "ditolak"
                      ? [{ label: "Approval 1", icon: "✓", tone: "success" as const, onClick: () => openReviewModal(item, "approval-1" as const) }]
                      : []),
                    ...(item.approvalStage1Status === "disetujui" && item.approvalStage2Status !== "disetujui" && item.status !== "ditolak"
                      ? [{ label: "Approval 2", icon: "✓", tone: "success" as const, onClick: () => openReviewModal(item, "approval-2" as const) }]
                      : []),
                    ...((item.status === "direkomendasikan" || item.status === "ditindaklanjuti")
                      ? [{ label: "Tindak Lanjut", icon: "↗", tone: "primary" as const, onClick: () => openReviewModal(item, "follow-up" as const) }]
                      : [])
                  ]}
                />
              </td>
            </tr>
          ))}
        </DataTable>
      </div>

      <FormModal
        open={Boolean(editingItem)}
        onClose={closeReviewModal}
        title={stageLabel(reviewForm.action)}
        description={reviewForm.action === "follow-up"
          ? "Catat tindak lanjut setelah rekomendasi lolos approval berjenjang."
          : `Perbarui keputusan ${stageLabel(reviewForm.action).toLowerCase()} beserta catatan reviewer.`}
        size="lg"
        actions={
          <>
            <button type="button" className="button-secondary" onClick={closeReviewModal} disabled={isSaving}>Batal</button>
            <button type="submit" form="kinerja-recommendation-review-form" className="button-primary" disabled={isSaving}>{isSaving ? "Menyimpan..." : "Simpan"}</button>
          </>
        }
      >
        <form id="kinerja-recommendation-review-form" className="form-grid" onSubmit={handleSaveReview}>
          {reviewForm.action !== "follow-up" ? (
            <label>
              <span>Status Approval</span>
              <select
                value={reviewForm.stageStatus || "disetujui"}
                onChange={(event) => setReviewForm((current) => ({ ...current, stageStatus: event.target.value as KinerjaApprovalStageStatus }))}
              >
                <option value="disetujui">disetujui</option>
                <option value="ditolak">ditolak</option>
                <option value="menunggu">menunggu</option>
              </select>
            </label>
          ) : null}

          <label className="field-full">
            <span>Ringkasan Rekomendasi</span>
            <textarea rows={4} value={reviewForm.summary} onChange={(event) => setReviewForm((current) => ({ ...current, summary: event.target.value }))} placeholder="Tuliskan ringkasan rekomendasi CKP untuk pegawai ini" required />
          </label>

          {reviewForm.action !== "follow-up" ? (
            <label className="field-full">
              <span>Catatan Reviewer</span>
              <textarea rows={4} value={reviewForm.stageNote || ""} onChange={(event) => setReviewForm((current) => ({ ...current, stageNote: event.target.value }))} placeholder="Tuliskan catatan approval pada tahap ini" />
            </label>
          ) : null}

          <label className="field-full">
            <span>Catatan Tindak Lanjut</span>
            <textarea rows={4} value={reviewForm.followUpNote} onChange={(event) => setReviewForm((current) => ({ ...current, followUpNote: event.target.value }))} placeholder="Jelaskan coaching, aksi perbaikan, atau tindak lanjut pegawai" />
          </label>
        </form>
      </FormModal>
    </div>
  );
};
