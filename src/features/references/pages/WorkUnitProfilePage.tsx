import { InlineNotice } from "@/shared/components/InlineNotice";
import { SectionHeader } from "@/shared/components/SectionHeader";

export const WorkUnitProfilePage = () => {
  return (
    <div className="page-stack">
      <SectionHeader
        title="Profil Satuan Kerja"
        description="Halaman ini sudah tidak digunakan lagi. Pengelolaan satuan kerja telah dihapus dari aplikasi."
        badge="Pengaturan Sistem"
      />

      <InlineNotice tone="warning" title="Halaman tidak aktif">
        Modul satuan kerja sudah dihapus. Silakan gunakan menu lain pada Pengaturan Sistem.
      </InlineNotice>
    </div>
  );
};
