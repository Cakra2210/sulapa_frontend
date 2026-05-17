export type SystemExportCell = string | number | null | undefined;

const escapeHtml = (value: SystemExportCell) => String(value ?? "")
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;")
  .replace(/\"/g, "&quot;")
  .replace(/'/g, "&#039;");

const createExportHtml = (
  title: string,
  subtitle: string,
  headers: string[],
  rows: SystemExportCell[][]
) => `
  <html>
    <head>
      <meta charset="utf-8" />
      <title>${escapeHtml(title)}</title>
      <style>
        body { font-family: Arial, sans-serif; color: #0f172a; }
        h1 { margin: 0 0 6px; font-size: 20px; }
        p { margin: 0 0 16px; color: #475569; }
        table { border-collapse: collapse; width: 100%; }
        th, td { border: 1px solid #d6e0ea; padding: 8px 10px; font-size: 12px; vertical-align: top; }
        th { background: #eef6ff; color: #1e3a5f; text-align: left; }
        tbody tr:nth-child(even) td { background: #f8fbff; }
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
  </html>`;

export const downloadSystemExcel = (
  filename: string,
  title: string,
  subtitle: string,
  headers: string[],
  rows: SystemExportCell[][]
) => {
  if (!rows.length) return false;

  const blob = new Blob([createExportHtml(title, subtitle, headers, rows)], {
    type: "application/vnd.ms-excel;charset=utf-8;"
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
  return true;
};

export const printSystemReport = (
  title: string,
  subtitle: string,
  headers: string[],
  rows: SystemExportCell[][]
) => {
  if (!rows.length) return false;

  const win = window.open("", "_blank", "width=1180,height=780");
  if (!win) return false;

  win.document.write(createExportHtml(title, subtitle, headers, rows));
  win.document.close();
  win.focus();
  win.print();
  return true;
};
