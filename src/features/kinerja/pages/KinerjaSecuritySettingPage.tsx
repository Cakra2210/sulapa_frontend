import { FormEvent, useEffect, useState } from "react";
import {
  fetchKinerjaSecuritySettings,
  updateKinerjaSecuritySetting
} from "@/features/kinerja/api/kinerjaSecurityApi";
import { ActionDropdown } from "@/shared/components/ActionDropdown";
import { DataTable } from "@/shared/components/DataTable";
import { InlineNotice } from "@/shared/components/InlineNotice";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { useToast } from "@/shared/components/ToastProvider";
import { KinerjaSecuritySettingPayload, KinerjaSecuritySettingRecord } from "@/shared/types/kinerjaSecurity";

const initialForm: KinerjaSecuritySettingPayload = {
  settingLabel: "",
  settingType: "string",
  settingValue: "",
  note: ""
};

export const KinerjaSecuritySettingPage = () => {
  const toast = useToast();
  const [rows, setRows] = useState<KinerjaSecuritySettingRecord[]>([]);
  const [selected, setSelected] = useState<KinerjaSecuritySettingRecord | null>(null);
  const [form, setForm] = useState<KinerjaSecuritySettingPayload>(initialForm);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const loadData = async () => {
    try {
      setIsLoading(true);
      setErrorMessage("");
      const data = await fetchKinerjaSecuritySettings();
      setRows(data);
      if (!selected && data[0]) {
        handleEdit(data[0]);
      }
    } catch (error: any) {
      console.error(error);
      setRows([]);
      setErrorMessage(error?.response?.data?.message || "Pengaturan keamanan belum dapat dimuat.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleEdit = (item: KinerjaSecuritySettingRecord) => {
    setSelected(item);
    setForm({
      settingLabel: item.settingLabel,
      settingType: item.settingType as KinerjaSecuritySettingPayload["settingType"],
      settingValue: item.settingValue,
      note: item.note
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selected) return;
    try {
      setIsSubmitting(true);
      await updateKinerjaSecuritySetting(selected.settingKey, form);
      toast.success("Pengaturan keamanan diperbarui", `${form.settingLabel} berhasil diperbarui.`);
      await loadData();
    } catch (error: any) {
      toast.error("Simpan pengaturan gagal", error?.response?.data?.message || "Pengaturan belum dapat disimpan.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="page-stack">
      <SectionHeader
        title="Pengaturan Keamanan"
        description="Kelola parameter hardening produksi seperti timeout sesi, rotasi password, kontrol export, dan mode pemeliharaan."
        badge="Fase 10"
        meta="Perubahan pengaturan di halaman ini akan tercatat di audit trail untuk kebutuhan pengawasan."
      />

      {errorMessage ? (
        <InlineNotice tone="danger" title="Pengaturan keamanan belum dapat dimuat" actionLabel="Muat ulang" onAction={() => void loadData()}>
          {errorMessage}
        </InlineNotice>
      ) : null}

      <div className="panel-grid panel-grid-two">
        <div className="panel">
          <div className="panel-heading">
            <h3>Daftar Pengaturan</h3>
            <p>Pilih satu pengaturan untuk diedit.</p>
          </div>
          <DataTable
            headers={["Key", "Label", "Tipe", "Nilai", "Aksi"]}
            isLoading={isLoading}
            emptyMessage="Belum ada pengaturan keamanan."
            errorMessage={errorMessage}
            onRetry={() => void loadData()}
          >
            {rows.map((item) => (
              <tr key={item.id}>
                <td>{item.settingKey}</td>
                <td>{item.settingLabel}</td>
                <td>{item.settingType}</td>
                <td>{item.settingValue}</td>
                <td>
                  <ActionDropdown
                    items={[{ label: "Ubah Pengaturan", icon: "✎", tone: "primary", onClick: () => handleEdit(item) }]}
                  />
                </td>
              </tr>
            ))}
          </DataTable>
        </div>

        <form className="panel" onSubmit={handleSubmit}>
          <div className="panel-heading">
            <h3>{selected ? `Edit ${selected.settingKey}` : "Edit Pengaturan"}</h3>
            <p>Perubahan akan memengaruhi kebijakan operasional aplikasi.</p>
          </div>
          <div className="form-grid">
            <label><span>Label</span><input value={form.settingLabel} onChange={(event) => setForm((state) => ({ ...state, settingLabel: event.target.value }))} /></label>
            <label>
              <span>Tipe</span>
              <select value={form.settingType} onChange={(event) => setForm((state) => ({ ...state, settingType: event.target.value as KinerjaSecuritySettingPayload["settingType"] }))}>
                <option value="string">String</option>
                <option value="number">Number</option>
                <option value="boolean">Boolean</option>
              </select>
            </label>
            <label><span>Nilai</span><input value={form.settingValue} onChange={(event) => setForm((state) => ({ ...state, settingValue: event.target.value }))} placeholder="Contoh: true, 120, aktif" /></label>
            <label><span>Catatan</span><textarea value={form.note || ""} onChange={(event) => setForm((state) => ({ ...state, note: event.target.value }))} rows={4} /></label>
          </div>
          <div className="modal-actions-inline">
            <button type="submit" className="button-primary" disabled={!selected || isSubmitting}>{isSubmitting ? "Menyimpan..." : "Simpan Perubahan"}</button>
          </div>
        </form>
      </div>
    </div>
  );
};
