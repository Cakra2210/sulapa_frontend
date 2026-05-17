import { FormEvent, useEffect, useState } from "react";
import {
  createKinerjaAccessMatrix,
  fetchKinerjaAccessMatrix,
  updateKinerjaAccessMatrix
} from "@/features/kinerja/api/kinerjaSecurityApi";
import { ActionDropdown } from "@/shared/components/ActionDropdown";
import { DataTable } from "@/shared/components/DataTable";
import { InlineNotice } from "@/shared/components/InlineNotice";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { useToast } from "@/shared/components/ToastProvider";
import { KinerjaAccessMatrixPayload, KinerjaAccessMatrixRecord } from "@/shared/types/kinerjaSecurity";
import { ACCOUNT_ROLES, ACCOUNT_ROLE_LABELS } from "@/shared/accountRoles";

const roleOptions: KinerjaAccessMatrixPayload["roleName"][] = ACCOUNT_ROLES;
const moduleOptions = ["dashboard", "planning", "operational", "monitoring", "evaluation", "bps", "analytics", "security"];

const initialForm: KinerjaAccessMatrixPayload = {
  roleName: "super_admin",
  moduleName: "dashboard",
  canView: true,
  canCreate: true,
  canUpdate: true,
  canDelete: true,
  canApprove: true,
  canExport: true,
  note: ""
};

export const KinerjaAccessMatrixPage = () => {
  const toast = useToast();
  const [rows, setRows] = useState<KinerjaAccessMatrixRecord[]>([]);
  const [form, setForm] = useState<KinerjaAccessMatrixPayload>(initialForm);
  const [selected, setSelected] = useState<KinerjaAccessMatrixRecord | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const loadData = async () => {
    try {
      setIsLoading(true);
      setErrorMessage("");
      const data = await fetchKinerjaAccessMatrix();
      setRows(data);
    } catch (error: any) {
      console.error(error);
      setRows([]);
      setErrorMessage(error?.response?.data?.message || "Matriks akses belum dapat dimuat.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const resetForm = () => {
    setSelected(null);
    setForm(initialForm);
  };

  const handleEdit = (item: KinerjaAccessMatrixRecord) => {
    setSelected(item);
    setForm({
      roleName: item.roleName as KinerjaAccessMatrixPayload["roleName"],
      moduleName: item.moduleName,
      canView: item.canView,
      canCreate: item.canCreate,
      canUpdate: item.canUpdate,
      canDelete: item.canDelete,
      canApprove: item.canApprove,
      canExport: item.canExport,
      note: item.note
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      setIsSubmitting(true);
      if (selected) {
        await updateKinerjaAccessMatrix(selected.id, form);
        toast.success("Matriks akses diperbarui", `Hak akses ${form.roleName} untuk modul ${form.moduleName} berhasil diperbarui.`);
      } else {
        await createKinerjaAccessMatrix(form);
        toast.success("Matriks akses disimpan", `Hak akses ${form.roleName} untuk modul ${form.moduleName} berhasil disimpan.`);
      }
      await loadData();
      resetForm();
    } catch (error: any) {
      toast.error("Simpan matriks akses gagal", error?.response?.data?.message || "Data belum dapat disimpan.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="page-stack">
      <SectionHeader
        title="Matriks Akses"
        description="Kelola hak akses per role dan per modul Kinerja sebagai lapisan kontrol tambahan di atas middleware role bawaan aplikasi."
        badge="Fase 10"
        meta="Matriks ini berguna untuk audit kontrol internal, peninjauan kebijakan akses, dan persiapan hardening produksi."
      />

      {errorMessage ? (
        <InlineNotice tone="danger" title="Matriks akses belum dapat dimuat" actionLabel="Muat ulang" onAction={() => void loadData()}>
          {errorMessage}
        </InlineNotice>
      ) : null}

      <div className="panel-grid panel-grid-two">
        <form className="panel" onSubmit={handleSubmit}>
          <div className="panel-heading">
            <h3>{selected ? "Ubah Matriks Akses" : "Tambah Matriks Akses"}</h3>
            <p>Atur izin lihat, tambah, ubah, hapus, approve, dan export per role.</p>
          </div>
          <div className="form-grid">
            <label>
              <span>Role</span>
              <select value={form.roleName} onChange={(event) => setForm((state) => ({ ...state, roleName: event.target.value as KinerjaAccessMatrixPayload["roleName"] }))}>
                {roleOptions.map((item) => <option key={item} value={item}>{ACCOUNT_ROLE_LABELS[item]}</option>)}
              </select>
            </label>
            <label>
              <span>Modul</span>
              <select value={form.moduleName} onChange={(event) => setForm((state) => ({ ...state, moduleName: event.target.value }))}>
                {moduleOptions.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
            <label><span>Catatan</span><input value={form.note || ""} onChange={(event) => setForm((state) => ({ ...state, note: event.target.value }))} placeholder="Opsional" /></label>
          </div>
          <div className="form-grid">
            {[
              ["canView", "Lihat"],
              ["canCreate", "Tambah"],
              ["canUpdate", "Ubah"],
              ["canDelete", "Hapus"],
              ["canApprove", "Approve"],
              ["canExport", "Export"]
            ].map(([key, label]) => (
              <label key={key} className="checkbox-field">
                <input type="checkbox" checked={Boolean(form[key as keyof KinerjaAccessMatrixPayload])} onChange={(event) => setForm((state) => ({ ...state, [key]: event.target.checked }))} />
                <span>{label}</span>
              </label>
            ))}
          </div>
          <div className="modal-actions-inline">
            <button type="button" className="button-secondary" onClick={resetForm}>Reset</button>
            <button type="submit" className="button-primary" disabled={isSubmitting}>{isSubmitting ? "Menyimpan..." : selected ? "Perbarui" : "Simpan"}</button>
          </div>
        </form>

        <div className="stats-grid">
          <div className="stats-card"><span className="stats-label">Total baris</span><strong>{rows.length}</strong><small>Seluruh pengaturan akses yang tersimpan.</small></div>
          <div className="stats-card"><span className="stats-label">Role tercakup</span><strong>{new Set(rows.map((item) => item.roleName)).size}</strong><small>Jumlah role yang sudah punya konfigurasi modul.</small></div>
          <div className="stats-card"><span className="stats-label">Modul tercakup</span><strong>{new Set(rows.map((item) => item.moduleName)).size}</strong><small>Jumlah modul yang sudah ada di matriks akses.</small></div>
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <h3>Daftar Matriks Akses</h3>
          <p>Klik ubah untuk memuat konfigurasi ke form.</p>
        </div>
        <DataTable
          headers={["Role", "Modul", "Lihat", "Tambah", "Ubah", "Hapus", "Approve", "Export", "Aksi"]}
          isLoading={isLoading}
          emptyMessage="Belum ada matriks akses."
          errorMessage={errorMessage}
          onRetry={() => void loadData()}
        >
          {rows.map((item) => (
            <tr key={item.id}>
              <td>{ACCOUNT_ROLE_LABELS[item.roleName as KinerjaAccessMatrixPayload["roleName"]] || item.roleName}</td>
              <td>{item.moduleName}</td>
              <td>{item.canView ? "Ya" : "Tidak"}</td>
              <td>{item.canCreate ? "Ya" : "Tidak"}</td>
              <td>{item.canUpdate ? "Ya" : "Tidak"}</td>
              <td>{item.canDelete ? "Ya" : "Tidak"}</td>
              <td>{item.canApprove ? "Ya" : "Tidak"}</td>
              <td>{item.canExport ? "Ya" : "Tidak"}</td>
              <td>
                <ActionDropdown
                  items={[{ label: "Ubah Akses", icon: "✎", tone: "primary", onClick: () => handleEdit(item) }]}
                />
              </td>
            </tr>
          ))}
        </DataTable>
      </div>
    </div>
  );
};
