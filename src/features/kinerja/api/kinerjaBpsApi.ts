import { api } from "@/shared/api/client";
import { ApiResponse } from "@/shared/types";
import {
  KinerjaFieldMonitoringPayload,
  KinerjaFieldMonitoringRecord,
  KinerjaProcessingMonitoringPayload,
  KinerjaProcessingMonitoringRecord,
  KinerjaPstServicePayload,
  KinerjaPstServiceRecord,
  KinerjaPublicationPayload,
  KinerjaPublicationRecord,
  KinerjaSectoralCoachingPayload,
  KinerjaSectoralCoachingRecord
} from "@/shared/types/kinerjaBps";

const toNumber = (value: unknown, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};
const toNullableNumber = (value: unknown) => (value === null || value === undefined || value === "" ? null : toNumber(value));
const toText = (value: unknown) => (typeof value === "string" ? value : "");
const toNullableText = (value: unknown) => (value == null || value === "" ? null : toText(value));

const normalizePst = (item: Partial<KinerjaPstServiceRecord> | null | undefined): KinerjaPstServiceRecord => ({
  id: toNumber(item?.id),
  periodeId: toNullableNumber(item?.periodeId),
  periodeName: toText(item?.periodeName),
  tanggalLayanan: toText(item?.tanggalLayanan),
  pegawaiId: toNullableNumber(item?.pegawaiId),
  pegawaiName: toText(item?.pegawaiName),
  jenisLayanan: toText(item?.jenisLayanan),
  namaPengguna: toText(item?.namaPengguna),
  instansi: toText(item?.instansi),
  topikData: toText(item?.topikData),
  kanalLayanan: toText(item?.kanalLayanan),
  durasiMenit: toNullableNumber(item?.durasiMenit),
  statusSelesai: (toText(item?.statusSelesai) || "draft") as KinerjaPstServiceRecord["statusSelesai"],
  catatan: toText(item?.catatan),
  createdAt: toNullableText(item?.createdAt),
  updatedAt: toNullableText(item?.updatedAt)
});

const normalizePublication = (item: Partial<KinerjaPublicationRecord> | null | undefined): KinerjaPublicationRecord => ({
  id: toNumber(item?.id),
  periodeId: toNullableNumber(item?.periodeId),
  periodeName: toText(item?.periodeName),
  jenisOutput: (toText(item?.jenisOutput) || "publikasi") as KinerjaPublicationRecord["jenisOutput"],
  namaOutput: toText(item?.namaOutput),
  tanggalTarget: toNullableText(item?.tanggalTarget),
  tanggalTerbit: toNullableText(item?.tanggalTerbit),
  timKerjaId: toNullableNumber(item?.timKerjaId),
  timKerjaName: toText(item?.timKerjaName),
  ketuaTimId: toNullableNumber(item?.ketuaTimId),
  ketuaTimName: toText(item?.ketuaTimName),
  status: (toText(item?.status) || "draft") as KinerjaPublicationRecord["status"],
  tautanFile: toText(item?.tautanFile),
  catatan: toText(item?.catatan),
  createdAt: toNullableText(item?.createdAt),
  updatedAt: toNullableText(item?.updatedAt)
});

const normalizeSectoral = (item: Partial<KinerjaSectoralCoachingRecord> | null | undefined): KinerjaSectoralCoachingRecord => ({
  id: toNumber(item?.id),
  periodeId: toNullableNumber(item?.periodeId),
  periodeName: toText(item?.periodeName),
  tanggalKegiatan: toText(item?.tanggalKegiatan),
  opdBinaan: toText(item?.opdBinaan),
  jenisPembinaan: toText(item?.jenisPembinaan),
  materi: toText(item?.materi),
  output: toText(item?.output),
  pegawaiId: toNullableNumber(item?.pegawaiId),
  pegawaiName: toText(item?.pegawaiName),
  tindakLanjut: toText(item?.tindakLanjut),
  status: (toText(item?.status) || "draft") as KinerjaSectoralCoachingRecord["status"],
  createdAt: toNullableText(item?.createdAt),
  updatedAt: toNullableText(item?.updatedAt)
});

const normalizeField = (item: Partial<KinerjaFieldMonitoringRecord> | null | undefined): KinerjaFieldMonitoringRecord => ({
  id: toNumber(item?.id),
  periodeId: toNullableNumber(item?.periodeId),
  periodeName: toText(item?.periodeName),
  kegiatanId: toNullableNumber(item?.kegiatanId),
  kegiatanName: toText(item?.kegiatanName),
  wilayah: toText(item?.wilayah),
  jumlahTarget: toNullableNumber(item?.jumlahTarget),
  jumlahSelesai: toNullableNumber(item?.jumlahSelesai),
  jumlahError: toNullableNumber(item?.jumlahError),
  jumlahRevisit: toNullableNumber(item?.jumlahRevisit),
  catatan: toText(item?.catatan),
  tanggalUpdate: toText(item?.tanggalUpdate),
  status: (toText(item?.status) || "aktif") as KinerjaFieldMonitoringRecord["status"],
  createdAt: toNullableText(item?.createdAt),
  updatedAt: toNullableText(item?.updatedAt)
});

const normalizeProcessing = (item: Partial<KinerjaProcessingMonitoringRecord> | null | undefined): KinerjaProcessingMonitoringRecord => ({
  id: toNumber(item?.id),
  periodeId: toNullableNumber(item?.periodeId),
  periodeName: toText(item?.periodeName),
  kegiatanId: toNullableNumber(item?.kegiatanId),
  kegiatanName: toText(item?.kegiatanName),
  dokumenMasuk: toNullableNumber(item?.dokumenMasuk),
  dokumenSelesai: toNullableNumber(item?.dokumenSelesai),
  backlog: toNullableNumber(item?.backlog),
  statusEditing: toText(item?.statusEditing),
  statusCoding: toText(item?.statusCoding),
  statusCleaning: toText(item?.statusCleaning),
  tanggalUpdate: toText(item?.tanggalUpdate),
  catatan: toText(item?.catatan),
  status: (toText(item?.status) || "aktif") as KinerjaProcessingMonitoringRecord["status"],
  createdAt: toNullableText(item?.createdAt),
  updatedAt: toNullableText(item?.updatedAt)
});

export const fetchKinerjaPstServices = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<KinerjaPstServiceRecord[]>>("/kinerja/bps/pst-services", { params });
  return Array.isArray(response.data.data) ? response.data.data.map(normalizePst) : [];
};
export const createKinerjaPstService = async (payload: KinerjaPstServicePayload) => (await api.post<ApiResponse<{ id: number }>>("/kinerja/bps/pst-services", payload)).data;
export const updateKinerjaPstService = async (id: number, payload: KinerjaPstServicePayload) => (await api.put<ApiResponse<null>>(`/kinerja/bps/pst-services/${id}`, payload)).data;
export const deleteKinerjaPstService = async (id: number) => (await api.delete<ApiResponse<null>>(`/kinerja/bps/pst-services/${id}`)).data;

export const fetchKinerjaPublications = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<KinerjaPublicationRecord[]>>("/kinerja/bps/publications", { params });
  return Array.isArray(response.data.data) ? response.data.data.map(normalizePublication) : [];
};
export const createKinerjaPublication = async (payload: KinerjaPublicationPayload) => (await api.post<ApiResponse<{ id: number }>>("/kinerja/bps/publications", payload)).data;
export const updateKinerjaPublication = async (id: number, payload: KinerjaPublicationPayload) => (await api.put<ApiResponse<null>>(`/kinerja/bps/publications/${id}`, payload)).data;
export const deleteKinerjaPublication = async (id: number) => (await api.delete<ApiResponse<null>>(`/kinerja/bps/publications/${id}`)).data;

export const fetchKinerjaSectoralCoachings = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<KinerjaSectoralCoachingRecord[]>>("/kinerja/bps/sectoral-coachings", { params });
  return Array.isArray(response.data.data) ? response.data.data.map(normalizeSectoral) : [];
};
export const createKinerjaSectoralCoaching = async (payload: KinerjaSectoralCoachingPayload) => (await api.post<ApiResponse<{ id: number }>>("/kinerja/bps/sectoral-coachings", payload)).data;
export const updateKinerjaSectoralCoaching = async (id: number, payload: KinerjaSectoralCoachingPayload) => (await api.put<ApiResponse<null>>(`/kinerja/bps/sectoral-coachings/${id}`, payload)).data;
export const deleteKinerjaSectoralCoaching = async (id: number) => (await api.delete<ApiResponse<null>>(`/kinerja/bps/sectoral-coachings/${id}`)).data;

export const fetchKinerjaFieldMonitorings = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<KinerjaFieldMonitoringRecord[]>>("/kinerja/bps/field-monitorings", { params });
  return Array.isArray(response.data.data) ? response.data.data.map(normalizeField) : [];
};
export const createKinerjaFieldMonitoring = async (payload: KinerjaFieldMonitoringPayload) => (await api.post<ApiResponse<{ id: number }>>("/kinerja/bps/field-monitorings", payload)).data;
export const updateKinerjaFieldMonitoring = async (id: number, payload: KinerjaFieldMonitoringPayload) => (await api.put<ApiResponse<null>>(`/kinerja/bps/field-monitorings/${id}`, payload)).data;
export const deleteKinerjaFieldMonitoring = async (id: number) => (await api.delete<ApiResponse<null>>(`/kinerja/bps/field-monitorings/${id}`)).data;

export const fetchKinerjaProcessingMonitorings = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<KinerjaProcessingMonitoringRecord[]>>("/kinerja/bps/processing-monitorings", { params });
  return Array.isArray(response.data.data) ? response.data.data.map(normalizeProcessing) : [];
};
export const createKinerjaProcessingMonitoring = async (payload: KinerjaProcessingMonitoringPayload) => (await api.post<ApiResponse<{ id: number }>>("/kinerja/bps/processing-monitorings", payload)).data;
export const updateKinerjaProcessingMonitoring = async (id: number, payload: KinerjaProcessingMonitoringPayload) => (await api.put<ApiResponse<null>>(`/kinerja/bps/processing-monitorings/${id}`, payload)).data;
export const deleteKinerjaProcessingMonitoring = async (id: number) => (await api.delete<ApiResponse<null>>(`/kinerja/bps/processing-monitorings/${id}`)).data;
