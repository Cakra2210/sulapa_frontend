import { useEffect, useMemo, useState } from "react";
import {
  DynamicEmployeeRecapDetailEmployee,
  DynamicEmployeeRecapResponse,
  DynamicEmployeeRecapVariable,
  DynamicEmployeeRecapZGroup,
  fetchDynamicEmployeeRecap,
  fetchDynamicEmployeeRecapDetail,
  fetchDynamicEmployeeRecapVariables
} from "@/features/employees/api/employeeApi";
import { DataTable } from "@/shared/components/DataTable";
import { PageState } from "@/shared/components/PageState";
import { SectionHeader } from "@/shared/components/SectionHeader";

const defaultRecap: DynamicEmployeeRecapResponse = {
  variables: [],
  selected: {
    x: { key: "position", label: "Jabatan" },
    y: { key: "gender", label: "Jenis Kelamin" },
    z: null
  },
  summary: {
    totalEmployees: 0,
    totalXCategories: 0,
    totalYCategories: 0,
    totalZCategories: 0,
    activeOnly: true
  },
  xCategories: [],
  yCategories: [],
  zCategories: [],
  zGroups: [],
  rows: [],
  columnTotals: {},
  search: ""
};

type RecapDetailModal = {
  title: string;
  subtitle: string;
  total: number;
  employees: DynamicEmployeeRecapDetailEmployee[];
};

const formatNumber = (value: unknown) => {
  const parsed = Number(value);
  return new Intl.NumberFormat("id-ID").format(Number.isFinite(parsed) ? parsed : 0);
};

const escapeHtml = (value: string | number | null | undefined) => String(value ?? "")
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;")
  .replace(/'/g, "&#039;");

const buildMatrixExportRows = (
  headers: string[],
  yCategories: string[],
  rows: DynamicEmployeeRecapResponse["rows"],
  columnTotals: Record<string, number>,
  totalEmployees: number,
  zValue?: string | null
) => {
  const bodyRows = (rows || []).map((row) => [
    ...(zValue ? [zValue] : []),
    row.xValue,
    ...yCategories.map((category) => formatNumber(row.values?.[category] || 0)),
    formatNumber(row.rowTotal)
  ]);

  if (bodyRows.length) {
    bodyRows.push([
      ...(zValue ? [zValue] : []),
      "Total",
      ...yCategories.map((category) => formatNumber(columnTotals?.[category] || 0)),
      formatNumber(totalEmployees)
    ]);
  }

  return bodyRows;
};

const getYCategoriesWithData = (yCategories: string[], rows: DynamicEmployeeRecapResponse["rows"], columnTotals?: Record<string, number>) => {
  const visibleCategories = yCategories.filter((category) => {
    if (columnTotals) return Number(columnTotals[category] || 0) > 0;
    return rows.some((row) => Number(row.values?.[category] || 0) > 0);
  });

  return visibleCategories.length ? visibleCategories : yCategories;
};

const buildRecapRows = (headers: string[], recap: DynamicEmployeeRecapResponse) => {
  const yCategories = recap.yCategories || [];
  const zGroups = recap.selected.z ? (recap.zGroups || []) : [];

  if (zGroups.length) {
    return zGroups
      .filter((group) => Number(group.totalEmployees || 0) > 0)
      .flatMap((group) => {
        const groupRows = (group.rows || []).filter((row) => Number(row.rowTotal || 0) > 0);
        const groupYCategories = getYCategoriesWithData(yCategories, groupRows, group.columnTotals);

        return groupRows.flatMap((row) => groupYCategories
          .map((category) => ({ category, total: Number(row.values?.[category] || 0) }))
          .filter((item) => item.total > 0)
          .map((item) => [group.zValue, row.xValue, item.category, formatNumber(item.total)]));
      });
  }

  return buildMatrixExportRows(headers, yCategories, recap.rows, recap.columnTotals, recap.summary.totalEmployees);
};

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
          table { border-collapse: collapse; width: 100%; font-size: 12px; }
          th, td { border: 1px solid #cbd5e1; padding: 8px; text-align: left; }
          th { background: #eff6ff; color: #1e3a5f; }
          td:not(:first-child), th:not(:first-child) { text-align: right; }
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

export const DynamicDatabaseTablesPage = () => {
  const [variables, setVariables] = useState<DynamicEmployeeRecapVariable[]>([]);
  const [recap, setRecap] = useState<DynamicEmployeeRecapResponse>(defaultRecap);
  const [xVariable, setXVariable] = useState("position");
  const [yVariable, setYVariable] = useState("gender");
  const [zVariable, setZVariable] = useState("");
  const [activeOnly, setActiveOnly] = useState(true);
  const [isLoadingVariables, setIsLoadingVariables] = useState(true);
  const [isLoadingRecap, setIsLoadingRecap] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [exportMessage, setExportMessage] = useState("");
  const [detailModal, setDetailModal] = useState<RecapDetailModal | null>(null);
  const [detailError, setDetailError] = useState("");
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

  const selectedXVariable = useMemo(
    () => variables.find((variable) => variable.key === xVariable) || recap.selected.x,
    [variables, xVariable, recap.selected.x]
  );
  const selectedYVariable = useMemo(
    () => variables.find((variable) => variable.key === yVariable) || recap.selected.y,
    [variables, yVariable, recap.selected.y]
  );
  const selectedZVariable = useMemo(
    () => zVariable ? variables.find((variable) => variable.key === zVariable) || recap.selected.z || null : null,
    [variables, zVariable, recap.selected.z]
  );
  const yCategories = useMemo(() => recap.yCategories || [], [recap.yCategories]);
  const zGroups = useMemo(() => recap.selected.z ? (recap.zGroups || []) : [], [recap.selected.z, recap.zGroups]);
  const visibleZGroups = useMemo(() => zGroups
    .map((group) => {
      const visibleRows = (group.rows || []).filter((row) => Number(row.rowTotal || 0) > 0);
      return {
        ...group,
        rows: visibleRows,
        yCategories: getYCategoriesWithData(yCategories, visibleRows, group.columnTotals)
      };
    })
    .filter((group) => Number(group.totalEmployees || 0) > 0 && group.rows.length > 0), [zGroups, yCategories]);
  const headers = useMemo(
    () => [recap.selected.x.label, ...yCategories, "Total"],
    [recap.selected.x.label, yCategories]
  );
  const exportHeaders = useMemo(
    () => recap.selected.z
      ? [recap.selected.z.label, recap.selected.x.label, recap.selected.y.label, "Jumlah"]
      : headers,
    [headers, recap.selected.x.label, recap.selected.y.label, recap.selected.z]
  );

  const usedVariables = useMemo(() => [xVariable, yVariable, zVariable].filter(Boolean), [xVariable, yVariable, zVariable]);
  const canSwap = xVariable !== yVariable;
  const exportRows = useMemo(() => buildRecapRows(exportHeaders, recap), [exportHeaders, recap]);
  const hasRecapRows = exportRows.length > 0;
  const exportDisabled = isLoadingRecap || !hasRecapRows;
  const emptyExportMessage = "Tidak ada data tabel dinamis untuk diekspor atau dicetak pada filter aktif.";
  const reportTitle = "Tabel Dinamis Rekap Pegawai";
  const reportSubtitle = `${recap.selected.x.label} × ${recap.selected.y.label}${recap.selected.z ? ` × ${recap.selected.z.label}` : ""} · ${recap.summary.activeOnly ? "Pegawai aktif" : "Semua status pegawai"}`;

  const showEmptyExportMessage = () => setExportMessage(emptyExportMessage);

  const handleExportExcel = () => {
    setExportMessage("");
    if (!hasRecapRows) {
      showEmptyExportMessage();
      return;
    }

    const isDownloaded = downloadExcel("tabel-dinamis-rekap-pegawai.xls", reportTitle, reportSubtitle, exportHeaders, exportRows);
    if (!isDownloaded) showEmptyExportMessage();
  };

  const handlePrintRecap = () => {
    setExportMessage("");
    if (!hasRecapRows) {
      showEmptyExportMessage();
      return;
    }

    const isPrinted = printReport(reportTitle, reportSubtitle, exportHeaders, exportRows);
    if (!isPrinted) {
      setExportMessage("Rekap belum dapat dicetak. Pastikan browser mengizinkan pop-up atau ulangi setelah data tersedia.");
    }
  };

  const loadVariables = async () => {
    setIsLoadingVariables(true);
    setErrorMessage("");

    try {
      const response = await fetchDynamicEmployeeRecapVariables();
      setVariables(response);
    } catch (error: any) {
      setVariables([]);
      setErrorMessage(error?.response?.data?.message || error?.message || "Variabel tabel dinamis belum dapat dimuat.");
    } finally {
      setIsLoadingVariables(false);
    }
  };

  const loadRecap = async () => {
    setIsLoadingRecap(true);
    setErrorMessage("");
    setExportMessage("");

    try {
      const response = await fetchDynamicEmployeeRecap({
        x: xVariable,
        y: yVariable,
        z: zVariable || undefined,
        activeOnly
      });
      setRecap(response || defaultRecap);
      if (Array.isArray(response?.variables) && response.variables.length) {
        setVariables(response.variables);
      }
    } catch (error: any) {
      setRecap(defaultRecap);
      setErrorMessage(error?.response?.data?.message || error?.message || "Rekap tabel dinamis belum dapat dimuat.");
    } finally {
      setIsLoadingRecap(false);
    }
  };

  useEffect(() => {
    void loadVariables();
  }, []);

  useEffect(() => {
    void loadRecap();
  }, [xVariable, yVariable, zVariable, activeOnly]);


  const handleReset = () => {
    setXVariable("position");
    setYVariable("gender");
    setZVariable("");
    setActiveOnly(true);
    setExportMessage("");
  };

  const handleSwap = () => {
    setXVariable(yVariable);
    setYVariable(xVariable);
  };

  const handleOpenRecapDetail = async ({
    xValue,
    yValue,
    zValue,
    total
  }: {
    xValue?: string | null;
    yValue?: string | null;
    zValue?: string | null;
    total: number;
  }) => {
    if (total <= 0) return;

    const xText = xValue ? `${recap.selected.x.label}: ${xValue}` : `Semua ${recap.selected.x.label}`;
    const yText = yValue ? `${recap.selected.y.label}: ${yValue}` : `Semua ${recap.selected.y.label}`;
    const zText = recap.selected.z ? (zValue ? `${recap.selected.z.label}: ${zValue}` : `Semua ${recap.selected.z.label}`) : "";
    const detailSubtitle = [zText, xText, yText].filter(Boolean).join(" · ");

    setDetailModal({
      title: `${formatNumber(total)} pegawai`,
      subtitle: detailSubtitle,
      total,
      employees: []
    });
    setDetailError("");
    setIsLoadingDetail(true);

    try {
      const detail = await fetchDynamicEmployeeRecapDetail({
        x: recap.selected.x.key,
        y: recap.selected.y.key,
        z: recap.selected.z?.key || undefined,
        xValue: xValue || undefined,
        yValue: yValue || undefined,
        zValue: zValue || undefined,
        search: recap.search || undefined,
        activeOnly: recap.summary.activeOnly
      });

      setDetailModal({
        title: `${formatNumber(detail?.summary?.totalEmployees ?? total)} pegawai`,
        subtitle: detailSubtitle,
        total: Number(detail?.summary?.totalEmployees ?? total),
        employees: Array.isArray(detail?.employees) ? detail.employees : []
      });
    } catch (error: any) {
      setDetailError(error?.response?.data?.message || error?.message || "Daftar nama pegawai belum dapat dimuat.");
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const renderRecapCountButton = (total: number, xValue?: string | null, yValue?: string | null, zValue?: string | null) => (
    <button
      type="button"
      className="dynamic-recap-count-button"
      disabled={total <= 0 || isLoadingRecap}
      onClick={() => void handleOpenRecapDetail({ xValue, yValue, zValue, total })}
      title={total > 0 ? "Klik untuk melihat nama pegawai" : "Tidak ada pegawai pada kategori ini"}
    >
      {formatNumber(total)}
    </button>
  );

  const renderMatrixTable = ({
    tableKey,
    rows,
    columnTotals,
    totalEmployees,
    zValue = null,
    tableYCategories = yCategories
  }: {
    tableKey: string;
    rows: DynamicEmployeeRecapResponse["rows"];
    columnTotals: Record<string, number>;
    totalEmployees: number;
    zValue?: string | null;
    tableYCategories?: string[];
  }) => {
    const matrixHeaders = [recap.selected.x.label, ...tableYCategories, "Total"];

    return (
      <DataTable
        key={tableKey}
        headers={matrixHeaders}
        isLoading={isLoadingRecap}
        loadingMessage="Sedang menghitung rekap silang pegawai."
        errorMessage={errorMessage}
        emptyMessage="Belum ada data pegawai yang cocok dengan variabel atau filter."
        onRetry={() => void loadRecap()}
        stickyHeader
        tableClassName="dynamic-recap-table"
      >
        {rows.map((row) => (
          <tr key={`${tableKey}-${row.xValue}`}>
            <td><strong>{row.xValue}</strong></td>
            {tableYCategories.map((category) => {
              const total = Number(row.values?.[category] || 0);
              return (
                <td key={`${tableKey}-${row.xValue}-${category}`} className="numeric-cell">
                  {renderRecapCountButton(total, row.xValue, category, zValue)}
                </td>
              );
            })}
            <td className="numeric-cell total-cell"><strong>{renderRecapCountButton(Number(row.rowTotal || 0), row.xValue, null, zValue)}</strong></td>
          </tr>
        ))}
        {rows.length ? (
          <tr className="dynamic-recap-total-row">
            <td><strong>Total</strong></td>
            {tableYCategories.map((category) => (
              <td key={`${tableKey}-total-${category}`} className="numeric-cell">
                <strong>{renderRecapCountButton(Number(columnTotals?.[category] || 0), null, category, zValue)}</strong>
              </td>
            ))}
            <td className="numeric-cell total-cell">
              <strong>{renderRecapCountButton(Number(totalEmployees || 0), null, null, zValue)}</strong>
            </td>
          </tr>
        ) : null}
      </DataTable>
    );
  };

  if (isLoadingVariables && !variables.length) {
    return (
      <PageState
        variant="loading"
        title="Memuat Tabel Dinamis"
        description="Sedang membaca variabel rekap pegawai dari database."
      />
    );
  }

  return (
    <div className="page-stack dynamic-recap-page">
      <SectionHeader
        title="Tabel Dinamis Rekap Pegawai"
        description="Pilih variabel X dan Y untuk membuat tabel rekap silang pegawai secara dinamis."
        badge="Manajemen Pegawai"
        meta="Contoh: X = Jabatan, Y = Jenis Kelamin untuk melihat rekap laki-laki dan perempuan pada setiap jabatan."
      />

      {errorMessage ? (
        <div className="dynamic-db-alert">
          <strong>Rekap belum dapat dimuat.</strong>
          <span>{errorMessage}</span>
        </div>
      ) : null}

      {exportMessage ? (
        <div className="dynamic-db-alert dynamic-db-alert-warning">
          <strong>Export/cetak tidak dapat diproses.</strong>
          <span>{exportMessage}</span>
        </div>
      ) : null}

      <section className="dynamic-recap-filter-panel">
        <div className="dynamic-recap-filter-title">
          <div>
            <strong>Pengaturan Tabel Dinamis</strong>
            <span>Pilih variabel baris, kolom, dan grup opsional.</span>
          </div>
          <small>Otomatis tersimpan</small>
        </div>

        <div className="dynamic-recap-toolbar">
          <label>
            <span>Variabel X / Baris</span>
            <select value={xVariable} onChange={(event) => setXVariable(event.target.value)}>
              {variables.map((variable) => (
                <option key={variable.key} value={variable.key}>{variable.label}</option>
              ))}
            </select>
            {selectedXVariable?.description ? <small>{selectedXVariable.description}</small> : null}
          </label>

          <label>
            <span>Variabel Y / Kolom</span>
            <select value={yVariable} onChange={(event) => setYVariable(event.target.value)}>
              {variables.map((variable) => (
                <option key={variable.key} value={variable.key}>{variable.label}</option>
              ))}
            </select>
            {selectedYVariable?.description ? <small>{selectedYVariable.description}</small> : null}
          </label>

          <label>
            <span>Variabel Z / Grup (Opsional)</span>
            <select value={zVariable} onChange={(event) => setZVariable(event.target.value)}>
              <option value="">Tidak digunakan</option>
              {variables.map((variable) => (
                <option key={variable.key} value={variable.key} disabled={usedVariables.includes(variable.key) && variable.key !== zVariable}>{variable.label}</option>
              ))}
            </select>
            {selectedZVariable?.description ? <small>{selectedZVariable.description}</small> : <small>Opsional. Jika dipilih, tabel akan dibagi menjadi beberapa grup/lapisan.</small>}
          </label>


          <label className="dynamic-recap-check">
            <input
              type="checkbox"
              checked={activeOnly}
              onChange={(event) => setActiveOnly(event.target.checked)}
            />
            <span>Hanya pegawai aktif</span>
          </label>

          <div className="dynamic-recap-actions employee-filter-actions">
            <button type="button" className="button-secondary" onClick={handleSwap} disabled={!canSwap}>Tukar X/Y</button>
            <button type="button" className="button-secondary employee-filter-reset" onClick={handleReset}>Reset Filter</button>
            <button type="button" className="button-secondary employee-export-action" onClick={handleExportExcel} disabled={exportDisabled} title={!hasRecapRows ? emptyExportMessage : undefined}>Export Excel</button>
            <button type="button" className="button-secondary employee-print-action" onClick={handlePrintRecap} disabled={exportDisabled} title={!hasRecapRows ? emptyExportMessage : undefined}>Cetak Rekap</button>
          </div>
        </div>
      </section>

      <section className="dynamic-recap-card-grid">
        <article>
          <span>Total Pegawai</span>
          <strong>{formatNumber(recap.summary.totalEmployees)}</strong>
          <small>{recap.summary.activeOnly ? "Pegawai aktif" : "Semua status pegawai"}</small>
        </article>
        <article>
          <span>Kategori Baris</span>
          <strong>{formatNumber(recap.summary.totalXCategories)}</strong>
          <small>{recap.selected.x.label}</small>
        </article>
        <article>
          <span>Kategori Kolom</span>
          <strong>{formatNumber(recap.summary.totalYCategories)}</strong>
          <small>{recap.selected.y.label}</small>
        </article>
        <article>
          <span>Model Rekap</span>
          <strong>{recap.selected.z ? "X × Y × Z" : "X × Y"}</strong>
          <small>{recap.selected.x.label} × {recap.selected.y.label}{recap.selected.z ? ` × ${recap.selected.z.label}` : ""}</small>
        </article>
      </section>

      <section className="dynamic-recap-explanation">
        <strong>Hasil rekap:</strong>
        <span>
          Baris menampilkan <b>{recap.selected.x.label}</b>, kolom menampilkan <b>{recap.selected.y.label}</b>{recap.selected.z ? <>, dan grup Z menampilkan <b>{recap.selected.z.label}</b></> : null},
          dan setiap angka menunjukkan jumlah pegawai pada kombinasi kategori tersebut.
        </span>
      </section>

      {recap.selected.z ? (
        visibleZGroups.length ? (
          <div className="dynamic-recap-z-stack">
            {visibleZGroups.map((group: DynamicEmployeeRecapZGroup & { yCategories: string[] }) => (
              <section className="dynamic-recap-z-group" key={group.zValue}>
                <div className="dynamic-recap-z-heading">
                  <span>{recap.selected.z?.label}</span>
                  <strong>{group.zValue}</strong>
                  <small>{formatNumber(group.totalEmployees)} pegawai</small>
                </div>
                {renderMatrixTable({
                  tableKey: `z-${group.zValue}`,
                  rows: group.rows,
                  columnTotals: group.columnTotals,
                  totalEmployees: group.totalEmployees,
                  zValue: group.zValue,
                  tableYCategories: group.yCategories
                })}
              </section>
            ))}
          </div>
        ) : renderMatrixTable({
          tableKey: "z-empty",
          rows: [],
          columnTotals: {},
          totalEmployees: 0,
          tableYCategories: []
        })
      ) : renderMatrixTable({
        tableKey: "main",
        rows: recap.rows,
        columnTotals: recap.columnTotals,
        totalEmployees: recap.summary.totalEmployees
      })}

      {detailModal ? (
        <div className="dynamic-recap-modal-backdrop" role="presentation" onMouseDown={() => setDetailModal(null)}>
          <section
            className="dynamic-recap-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="dynamic-recap-modal-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="dynamic-recap-modal-header">
              <div>
                <span>Daftar Nama Pegawai</span>
                <h3 id="dynamic-recap-modal-title">{detailModal.title}</h3>
                <p>{detailModal.subtitle}</p>
              </div>
              <button type="button" className="dynamic-recap-modal-close" onClick={() => setDetailModal(null)} aria-label="Tutup daftar pegawai">×</button>
            </div>

            {detailError ? (
              <div className="dynamic-db-alert dynamic-db-alert-warning">
                <strong>Data pegawai belum dapat dimuat.</strong>
                <span>{detailError}</span>
              </div>
            ) : null}

            {isLoadingDetail ? (
              <PageState
                variant="loading"
                title="Memuat nama pegawai"
                description="Sedang mengambil daftar pegawai pada kategori rekap yang dipilih."
              />
            ) : (
              <div className="dynamic-recap-detail-list dynamic-recap-name-only-list">
                {detailModal.employees.length ? detailModal.employees.map((employee) => (
                  <article key={employee.id} className="dynamic-recap-detail-item dynamic-recap-name-only-item">
                    <strong>{employee.fullName}</strong>
                  </article>
                )) : (
                  <PageState
                    variant="empty"
                    title="Tidak ada pegawai"
                    description="Tidak ada nama pegawai pada kombinasi kategori ini."
                  />
                )}
              </div>
            )}
          </section>
        </div>
      ) : null}
    </div>
  );
};
