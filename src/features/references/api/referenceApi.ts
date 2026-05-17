import { api } from "@/shared/api/client";
import {
  ActivityCategory,
  ActivityCategoryPayload,
  ApiResponse,
  Holiday,
  HolidayOnlineImportResult,
  HolidayOnlinePreview,
  HolidayPayload,
  Criterion,
  Department,
  KinerjaLookupOption,
  KinerjaPeriod,
  KinerjaPeriodPayload,
  KinerjaUnit,
  KinerjaUnitPayload,
  PerformanceActivity,
  PerformanceActivityPayload,
  PerformanceIndicator,
  PerformanceIndicatorPayload,
  Period,
  Position,
  PositionPayload
} from "@/shared/types";

const toNumber = (value: unknown, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const toText = (value: unknown) => (typeof value === "string" ? value : "");

const normalizeDepartment = (
  item: Partial<Department> | null | undefined
): Department => ({
  id: toNumber(item?.id),
  name: toText(item?.name)
});

const normalizeCriterion = (
  item: Partial<Criterion> | null | undefined
): Criterion => ({
  id: toNumber(item?.id),
  code: toText(item?.code),
  name: toText(item?.name),
  weight: toNumber(item?.weight)
});

const normalizePeriod = (item: Partial<Period> | null | undefined): Period => ({
  id: toNumber(item?.id),
  name: toText(item?.name),
  startDate: toText(item?.startDate),
  endDate: toText(item?.endDate),
  status: toText(item?.status)
});

const normalizePosition = (
  item: Partial<Position> | null | undefined
): Position => ({
  id: toNumber(item?.id),
  name: toText(item?.name),
  totalPositions: toNumber(item?.totalPositions, 1),
  createdAt:
    item?.createdAt === undefined || item?.createdAt === null ? undefined : toText(item.createdAt)
});

const normalizePerformanceIndicator = (
  item: Partial<PerformanceIndicator> | null | undefined
): PerformanceIndicator => ({
  id: toNumber(item?.id),
  teamId:
    item?.teamId === null || item?.teamId === undefined ? null : toNumber(item?.teamId),
  teamName: toText(item?.teamName),
  name: toText(item?.name),
  createdAt:
    item?.createdAt === undefined || item?.createdAt === null ? undefined : toText(item.createdAt)
});

const normalizePerformanceActivity = (
  item: Partial<PerformanceActivity> | null | undefined
): PerformanceActivity => ({
  id: toNumber(item?.id),
  indicatorId: toNumber(item?.indicatorId),
  indicatorName: toText(item?.indicatorName),
  teamId:
    item?.teamId === null || item?.teamId === undefined ? null : toNumber(item?.teamId),
  teamName: toText(item?.teamName),
  name: toText(item?.name),
  category: toText(item?.category),
  startDate: toText(item?.startDate),
  endDate: toText(item?.endDate),
  target: toText(item?.target),
  unit: toText(item?.unit),
  note: toText(item?.note),
  createdAt:
    item?.createdAt === undefined || item?.createdAt === null ? undefined : toText(item.createdAt)
});

const normalizeKinerjaPeriod = (
  item: Partial<KinerjaPeriod> | null | undefined
): KinerjaPeriod => ({
  id: toNumber(item?.id),
  tahun: toNumber(item?.tahun),
  namaPeriode: toText(item?.namaPeriode),
  jenisPeriode: toText(item?.jenisPeriode) as KinerjaPeriod["jenisPeriode"],
  tanggalMulai: toText(item?.tanggalMulai),
  tanggalSelesai: toText(item?.tanggalSelesai),
  status: toText(item?.status)
});

const normalizeKinerjaUnit = (
  item: Partial<KinerjaUnit> | null | undefined
): KinerjaUnit => ({
  id: toNumber(item?.id),
  namaSatuan: toText(item?.namaSatuan),
  keterangan:
    item?.keterangan === undefined || item?.keterangan === null ? null : toText(item.keterangan),
  status: toText(item?.status)
});

const normalizeActivityCategory = (
  item: Partial<ActivityCategory> | null | undefined
): ActivityCategory => ({
  id: toNumber(item?.id),
  kode: toText(item?.kode),
  namaKategori: toText(item?.namaKategori),
  urutan: toNumber(item?.urutan),
  status: toText(item?.status)
});

const normalizeHoliday = (item: Partial<Holiday> | null | undefined): Holiday => ({
  id: toNumber(item?.id),
  date: toText(item?.date),
  name: toText(item?.name),
  type: toText(item?.type) || "nasional",
  scope: toText(item?.scope) || "semua",
  unitId: item?.unitId === null || item?.unitId === undefined ? null : toNumber(item.unitId),
  isActive: item?.isActive === undefined ? true : Boolean(item.isActive),
  sourceName: item?.sourceName === undefined || item?.sourceName === null ? null : toText(item.sourceName),
  sourceUrl: item?.sourceUrl === undefined || item?.sourceUrl === null ? null : toText(item.sourceUrl),
  sourceYear: item?.sourceYear === undefined || item?.sourceYear === null ? null : toNumber(item.sourceYear),
  importedAt: item?.importedAt === undefined || item?.importedAt === null ? null : toText(item.importedAt),
  importedBy: item?.importedBy === undefined || item?.importedBy === null ? null : toNumber(item.importedBy),
  lastSyncedAt: item?.lastSyncedAt === undefined || item?.lastSyncedAt === null ? null : toText(item.lastSyncedAt),
  createdAt: item?.createdAt === undefined || item?.createdAt === null ? null : toText(item.createdAt),
  updatedAt: item?.updatedAt === undefined || item?.updatedAt === null ? null : toText(item.updatedAt)
});

const unwrapArrayPayload = <T>(payload: T[] | { records?: T[] } | undefined) =>
  Array.isArray(payload) ? payload : payload?.records || [];

export const fetchDepartments = async () => {
  const response = await api.get<ApiResponse<Department[] | { records?: Department[] }>>(
    "/departments"
  );
  return unwrapArrayPayload(response.data.data).map((item) => normalizeDepartment(item));
};

export const fetchCriteria = async () => {
  const response = await api.get<ApiResponse<Criterion[] | { records?: Criterion[] }>>(
    "/criteria"
  );
  return unwrapArrayPayload(response.data.data).map((item) => normalizeCriterion(item));
};

export const fetchPeriods = async () => {
  const response = await api.get<ApiResponse<Period[] | { records?: Period[] }>>("/periods");
  return unwrapArrayPayload(response.data.data).map((item) => normalizePeriod(item));
};

export const fetchPositions = async () => {
  const response = await api.get<ApiResponse<Position[] | { records?: Position[] }>>(
    "/positions"
  );
  return unwrapArrayPayload(response.data.data).map((item) => normalizePosition(item));
};

export const createPosition = async (payload: PositionPayload) => {
  const response = await api.post<ApiResponse<Position>>("/positions", payload);
  return normalizePosition(response.data.data);
};

export const updatePosition = async (id: number, payload: PositionPayload) => {
  const response = await api.put<ApiResponse<null>>(`/positions/${id}`, payload);
  return response.data;
};

export const deletePosition = async (id: number) => {
  const response = await api.delete<ApiResponse<null>>(`/positions/${id}`);
  return response.data;
};

export const fetchKinerjaPeriods = async () => {
  const response = await api.get<ApiResponse<KinerjaPeriod[] | { records?: KinerjaPeriod[] }>>(
    "/kinerja-periods"
  );
  return unwrapArrayPayload(response.data.data).map((item) => normalizeKinerjaPeriod(item));
};

export const createKinerjaPeriod = async (payload: KinerjaPeriodPayload) => {
  const response = await api.post<ApiResponse<KinerjaPeriod>>("/kinerja-periods", payload);
  return normalizeKinerjaPeriod(response.data.data);
};

export const updateKinerjaPeriod = async (id: number, payload: KinerjaPeriodPayload) => {
  const response = await api.put<ApiResponse<null>>(`/kinerja-periods/${id}`, payload);
  return response.data;
};

export const deleteKinerjaPeriod = async (id: number) => {
  const response = await api.delete<ApiResponse<null>>(`/kinerja-periods/${id}`);
  return response.data;
};

export const fetchKinerjaUnits = async () => {
  const response = await api.get<ApiResponse<KinerjaUnit[] | { records?: KinerjaUnit[] }>>(
    "/kinerja-units"
  );
  return unwrapArrayPayload(response.data.data).map((item) => normalizeKinerjaUnit(item));
};

export const createKinerjaUnit = async (payload: KinerjaUnitPayload) => {
  const response = await api.post<ApiResponse<KinerjaUnit>>("/kinerja-units", payload);
  return normalizeKinerjaUnit(response.data.data);
};

export const updateKinerjaUnit = async (id: number, payload: KinerjaUnitPayload) => {
  const response = await api.put<ApiResponse<null>>(`/kinerja-units/${id}`, payload);
  return response.data;
};

export const deleteKinerjaUnit = async (id: number) => {
  const response = await api.delete<ApiResponse<null>>(`/kinerja-units/${id}`);
  return response.data;
};

export const fetchActivityCategories = async () => {
  const response = await api.get<ApiResponse<ActivityCategory[] | { records?: ActivityCategory[] }>>(
    "/activity-categories"
  );
  return unwrapArrayPayload(response.data.data).map((item) => normalizeActivityCategory(item));
};

export const createActivityCategory = async (payload: ActivityCategoryPayload) => {
  const response = await api.post<ApiResponse<ActivityCategory>>("/activity-categories", payload);
  return normalizeActivityCategory(response.data.data);
};

export const updateActivityCategory = async (id: number, payload: ActivityCategoryPayload) => {
  const response = await api.put<ApiResponse<null>>(`/activity-categories/${id}`, payload);
  return response.data;
};

export const deleteActivityCategory = async (id: number) => {
  const response = await api.delete<ApiResponse<null>>(`/activity-categories/${id}`);
  return response.data;
};

export const fetchKinerjaTeamOptions = async () => {
  const response = await api.get<ApiResponse<any[] | { records?: any[] }>>("/kinerja/teams");
  return unwrapArrayPayload(response.data.data).map((item): KinerjaLookupOption => ({
    id: toNumber(item?.id),
    name: toText(item?.teamName || item?.name)
  }));
};

export const fetchPerformanceIndicators = async () => {
  const response = await api.get<
    ApiResponse<PerformanceIndicator[] | { records?: PerformanceIndicator[] }>
  >("/performance-indicators");
  return unwrapArrayPayload(response.data.data).map((item) =>
    normalizePerformanceIndicator(item)
  );
};

export const createPerformanceIndicator = async (payload: PerformanceIndicatorPayload) => {
  const response = await api.post<ApiResponse<PerformanceIndicator>>(
    "/performance-indicators",
    payload
  );
  return normalizePerformanceIndicator(response.data.data);
};

export const updatePerformanceIndicator = async (
  id: number,
  payload: PerformanceIndicatorPayload
) => {
  const response = await api.put<ApiResponse<null>>(`/performance-indicators/${id}`, payload);
  return response.data;
};

export const deletePerformanceIndicator = async (id: number) => {
  const response = await api.delete<ApiResponse<null>>(`/performance-indicators/${id}`);
  return response.data;
};

export const fetchPerformanceActivities = async () => {
  const response = await api.get<
    ApiResponse<PerformanceActivity[] | { records?: PerformanceActivity[] }>
  >("/performance-activities");
  return unwrapArrayPayload(response.data.data).map((item) =>
    normalizePerformanceActivity(item)
  );
};

export const createPerformanceActivity = async (payload: PerformanceActivityPayload) => {
  const response = await api.post<ApiResponse<PerformanceActivity>>(
    "/performance-activities",
    payload
  );
  return normalizePerformanceActivity(response.data.data);
};

export const updatePerformanceActivity = async (
  id: number,
  payload: PerformanceActivityPayload
) => {
  const response = await api.put<ApiResponse<null>>(`/performance-activities/${id}`, payload);
  return response.data;
};

export const deletePerformanceActivity = async (id: number) => {
  const response = await api.delete<ApiResponse<null>>(`/performance-activities/${id}`);
  return response.data;
};

export const fetchHolidays = async (params?: { year?: number; status?: "aktif" | "semua"; type?: string }) => {
  const searchParams = new URLSearchParams();
  if (params?.year) searchParams.set("year", String(params.year));
  if (params?.status && params.status !== "semua") searchParams.set("status", params.status);
  if (params?.type && params.type !== "semua") searchParams.set("type", params.type);
  const query = searchParams.toString();
  const response = await api.get<ApiResponse<Holiday[] | { records?: Holiday[] }>>(`/holidays${query ? `?${query}` : ""}`);
  return unwrapArrayPayload(response.data.data).map((item) => normalizeHoliday(item));
};

export const createHoliday = async (payload: HolidayPayload) => {
  const response = await api.post<ApiResponse<Holiday>>("/holidays", payload);
  return normalizeHoliday(response.data.data);
};

export const updateHoliday = async (id: number, payload: HolidayPayload) => {
  const response = await api.put<ApiResponse<null>>(`/holidays/${id}`, payload);
  return response.data;
};

export const deleteHoliday = async (id: number) => {
  const response = await api.delete<ApiResponse<null>>(`/holidays/${id}`);
  return response.data;
};

export const previewOnlineHolidays = async (year: number) => {
  const response = await api.get<ApiResponse<HolidayOnlinePreview>>(`/holidays/import-online/preview?year=${encodeURIComponent(String(year))}`);
  return response.data.data;
};

export const importOnlineHolidays = async (year: number) => {
  const response = await api.post<ApiResponse<HolidayOnlineImportResult>>("/holidays/import-online", { year });
  return response.data.data;
};
