import { ChangeEvent, useMemo, useRef, useState } from "react";
import { commitEmployeeImport, EmployeeImportPreview, EmployeeImportRow, previewEmployeeImport } from "@/features/employees/api/databaseImportApi";
import { Badge } from "@/shared/components/Badge";
import { DataTable } from "@/shared/components/DataTable";
import { InlineNotice } from "@/shared/components/InlineNotice";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { useToast } from "@/shared/components/ToastProvider";
import "@/features/employees/styles/database-import.css";

const csvTemplateUrl = "/templates/template_import_pegawai.csv";
const xlsxTemplateUrl = "/templates/template_import_pegawai.xlsx";
const renderList = (values: string[], fallback = "-") => (values.length ? values.join("; ") : fallback);
const actionLabel: Record<EmployeeImportRow["action"], string> = { create: "Tambah", update: "Ubah", skip: "Lewati" };
const actionTone: Record<EmployeeImportRow["action"], "success" | "warning" | "neutral"> = { create: "success", update: "warning", skip: "neutral" };

export const DatabaseImportPage = () => {
  const toast = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<EmployeeImportPreview | null>(null);
  const [resetExistingPasswords, setResetExistingPasswords] = useState(false);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const validRows = useMemo(() => (preview?.rows || []).filter((row) => row.valid), [preview]);
  const invalidRows = useMemo(() => (preview?.rows || []).filter((row) => !row.valid), [preview]);

  const handleSelectFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] || null;
    setSelectedFile(file);
    setPreview(null);
    setErrorMessage("");
  };
  const handlePreview = async () => {
    if (!selectedFile) { setErrorMessage("Pilih file Excel terlebih dahulu."); return; }
    setIsPreviewing(true); setErrorMessage("");
    try {
      const result = await previewEmployeeImport(selectedFile);
      setPreview(result);
      toast.success("File berhasil divalidasi", `${result.summary.validRows} baris siap diimport.`);
    } catch (error: any) {
      const message = error?.response?.data?.message || "File belum dapat divalidasi.";
      setErrorMessage(message);
      toast.error("Validasi gagal", message);
    } finally { setIsPreviewing(false); }
  };
  const handleImport = async () => {
    if (!preview || !validRows.length) return;
    setIsImporting(true); setErrorMessage("");
    try {
      const response = await commitEmployeeImport(validRows, resetExistingPasswords);
      toast.success("Import berhasil", `${response.data?.inserted || 0} data baru, ${response.data?.updated || 0} data diperbarui.`);
      setPreview(null); setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (error: any) {
      const detail = error?.response?.data?.details;
      const message = error?.response?.data?.message || "Import data gagal.";
      setErrorMessage(detail?.errors?.length ? `${message} Baris bermasalah: ${detail.errors.map((item: any) => item.rowNumber).join(", ")}.` : message);
      toast.error("Import gagal", message);
    } finally { setIsImporting(false); }
  };

  return <div className="page-stack database-import-page">
    <SectionHeader
      title="Import Data dari Excel"
      description="Masukkan data pegawai dan akun login awal ke database melalui file Microsoft Excel terstruktur. Import hanya untuk tabel pegawai dan akun, bukan akses bebas ke seluruh database."
      badge="Pengaturan Sistem"
      meta="Target saat ini: Pegawai dan Akun Pegawai"
      actions={<div className="database-import-template-actions"><a className="button-secondary" href={xlsxTemplateUrl} download="template_import_pegawai.xlsx">Download Template Excel</a><a className="button-secondary button-secondary-muted" href={csvTemplateUrl} download="template_import_pegawai.csv">Download Template CSV</a></div>}
    />
    <div className="database-import-grid">
      <section className="panel database-import-card"><div className="panel-heading"><h3>1. Pilih File</h3><p>Gunakan template agar header kolom terbaca konsisten.</p></div><div className="database-import-dropzone"><input ref={fileInputRef} type="file" accept=".xlsx,.csv" onChange={handleSelectFile} /><strong>{selectedFile?.name || "Belum ada file dipilih"}</strong><span>Format didukung: .xlsx atau .csv. File .xls lama perlu disimpan ulang sebagai .xlsx.</span></div><div className="database-import-actions"><button className="button-primary" onClick={handlePreview} disabled={!selectedFile || isPreviewing}>{isPreviewing ? "Memvalidasi..." : "Validasi File"}</button><button className="button-secondary" type="button" onClick={() => { setSelectedFile(null); setPreview(null); setErrorMessage(""); if (fileInputRef.current) fileInputRef.current.value = ""; }} disabled={isPreviewing || isImporting}>Bersihkan</button></div></section>
      <section className="panel database-import-card"><div className="panel-heading"><h3>2. Aturan Import</h3><p>Import dibatasi untuk tabel yang memang terhubung dengan aplikasi. Data akan diperbarui hanya jika NIP dan email sama-sama cocok.</p></div><div className="database-import-rules"><div><strong>Target</strong><span>Pegawai + Akun Pegawai</span></div><div><strong>Kunci unik</strong><span>NIP + email harus sama untuk update</span></div><div><strong>Role awal</strong><span>pegawai</span></div><div><strong>Password akun baru</strong><span>bps7317 · wajib ganti password</span></div><div><strong>Kolom tambahan</strong><span>agama, no HP, alamat, jurusan, TMT CPNS/PNS</span></div></div><label className="database-import-checkbox"><input type="checkbox" checked={resetExistingPasswords} onChange={(event) => setResetExistingPasswords(event.target.checked)} />Reset password akun lama yang ikut diimport menjadi bps7317.</label></section>
    </div>
    {errorMessage ? <InlineNotice tone="danger" title="Import belum dapat dilanjutkan">{errorMessage}</InlineNotice> : null}
    {preview ? <section className="panel"><div className="panel-heading database-import-preview-heading"><div><h3>Preview Import</h3><p>{preview.fileName} · {preview.passwordPolicy}</p></div><button className="button-primary" onClick={handleImport} disabled={!validRows.length || invalidRows.length > 0 || isImporting}>{isImporting ? "Mengimport..." : `Import ${validRows.length} Baris Valid`}</button></div><div className="database-import-stats"><div><strong>{preview.summary.totalRows}</strong><span>Total baris</span></div><div><strong>{preview.summary.validRows}</strong><span>Valid</span></div><div><strong>{preview.summary.invalidRows}</strong><span>Bermasalah</span></div><div><strong>{preview.summary.createRows}</strong><span>Tambah baru</span></div><div><strong>{preview.summary.updateRows}</strong><span>Perbarui</span></div></div>{invalidRows.length ? <InlineNotice tone="warning" title="Perbaiki baris bermasalah sebelum import">Import dinonaktifkan sampai semua baris valid. Perbaiki file Excel, lalu validasi ulang.</InlineNotice> : null}<DataTable headers={["Baris", "Aksi", "NIP", "Nama", "Jabatan", "Pendidikan", "Status", "Username", "Email", "No HP", "Validasi"]} emptyMessage="Belum ada data preview." stickyHeader>{preview.rows.slice(0, 200).map((row) => <tr key={`${row.rowNumber}-${row.nip || row.fullName}`} className={!row.valid ? "database-import-row-error" : ""}><td>{row.rowNumber}</td><td><Badge text={actionLabel[row.action]} tone={actionTone[row.action]} /></td><td>{row.nip || "-"}</td><td>{row.fullName || "-"}</td><td>{row.positionName || "-"}</td><td>{row.education}{row.educationMajor ? ` · ${row.educationMajor}` : ""}</td><td>{row.employmentStatus || "-"}</td><td>{row.username || "-"}</td><td>{row.email || "-"}</td><td>{row.phone || "-"}</td><td><div className="database-import-notes">{row.errors.length ? <strong>{renderList(row.errors)}</strong> : null}{row.warnings.length ? <span>{renderList(row.warnings)}</span> : null}{!row.errors.length && !row.warnings.length ? <Badge text="Valid" tone="success" /> : null}</div></td></tr>)}</DataTable>{preview.rows.length > 200 ? <p className="helper-text">Preview tabel dibatasi 200 baris pertama. Semua baris valid tetap ikut diimport.</p> : null}</section> : null}
  </div>;
};
