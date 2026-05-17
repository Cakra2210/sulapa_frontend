export type KinerjaPstStatus = "draft" | "selesai" | "ditutup";
export type KinerjaPublicationType = "publikasi" | "brs" | "infografis";
export type KinerjaPublicationStatus = "draft" | "proses" | "terbit" | "arsip";
export type KinerjaSectoralStatus = "draft" | "selesai" | "tindak_lanjut";
export type KinerjaMonitoringStatus = "aktif" | "selesai" | "arsip";

export type KinerjaPstServiceRecord = {
  id: number;
  periodeId: number | null;
  periodeName: string;
  tanggalLayanan: string;
  pegawaiId: number | null;
  pegawaiName: string;
  jenisLayanan: string;
  namaPengguna: string;
  instansi: string;
  topikData: string;
  kanalLayanan: string;
  durasiMenit: number | null;
  statusSelesai: KinerjaPstStatus | string;
  catatan: string;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type KinerjaPstServicePayload = {
  periodeId: number | null;
  tanggalLayanan: string;
  pegawaiId: number | null;
  jenisLayanan: string;
  namaPengguna: string;
  instansi: string;
  topikData: string;
  kanalLayanan: string;
  durasiMenit: number | null;
  statusSelesai: KinerjaPstStatus;
  catatan: string;
};

export type KinerjaPublicationRecord = {
  id: number;
  periodeId: number | null;
  periodeName: string;
  jenisOutput: KinerjaPublicationType | string;
  namaOutput: string;
  tanggalTarget: string | null;
  tanggalTerbit: string | null;
  timKerjaId: number | null;
  timKerjaName: string;
  ketuaTimId: number | null;
  ketuaTimName: string;
  status: KinerjaPublicationStatus | string;
  tautanFile: string;
  catatan: string;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type KinerjaPublicationPayload = {
  periodeId: number | null;
  jenisOutput: KinerjaPublicationType;
  namaOutput: string;
  tanggalTarget: string;
  tanggalTerbit: string;
  timKerjaId: number | null;
  ketuaTimId: number | null;
  status: KinerjaPublicationStatus;
  tautanFile: string;
  catatan: string;
};

export type KinerjaSectoralCoachingRecord = {
  id: number;
  periodeId: number | null;
  periodeName: string;
  tanggalKegiatan: string;
  opdBinaan: string;
  jenisPembinaan: string;
  materi: string;
  output: string;
  pegawaiId: number | null;
  pegawaiName: string;
  tindakLanjut: string;
  status: KinerjaSectoralStatus | string;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type KinerjaSectoralCoachingPayload = {
  periodeId: number | null;
  tanggalKegiatan: string;
  opdBinaan: string;
  jenisPembinaan: string;
  materi: string;
  output: string;
  pegawaiId: number | null;
  tindakLanjut: string;
  status: KinerjaSectoralStatus;
};

export type KinerjaFieldMonitoringRecord = {
  id: number;
  periodeId: number | null;
  periodeName: string;
  kegiatanId: number | null;
  kegiatanName: string;
  wilayah: string;
  jumlahTarget: number | null;
  jumlahSelesai: number | null;
  jumlahError: number | null;
  jumlahRevisit: number | null;
  catatan: string;
  tanggalUpdate: string;
  status: KinerjaMonitoringStatus | string;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type KinerjaFieldMonitoringPayload = {
  periodeId: number | null;
  kegiatanId: number | null;
  wilayah: string;
  jumlahTarget: number | null;
  jumlahSelesai: number | null;
  jumlahError: number | null;
  jumlahRevisit: number | null;
  catatan: string;
  tanggalUpdate: string;
  status: KinerjaMonitoringStatus;
};

export type KinerjaProcessingMonitoringRecord = {
  id: number;
  periodeId: number | null;
  periodeName: string;
  kegiatanId: number | null;
  kegiatanName: string;
  dokumenMasuk: number | null;
  dokumenSelesai: number | null;
  backlog: number | null;
  statusEditing: string;
  statusCoding: string;
  statusCleaning: string;
  tanggalUpdate: string;
  catatan: string;
  status: KinerjaMonitoringStatus | string;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type KinerjaProcessingMonitoringPayload = {
  periodeId: number | null;
  kegiatanId: number | null;
  dokumenMasuk: number | null;
  dokumenSelesai: number | null;
  backlog: number | null;
  statusEditing: string;
  statusCoding: string;
  statusCleaning: string;
  tanggalUpdate: string;
  catatan: string;
  status: KinerjaMonitoringStatus;
};
