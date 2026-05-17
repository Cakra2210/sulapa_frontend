import { api } from "@/shared/api/client";
import {
  ApiResponse,
  CompetencyDevelopmentActivity,
  CompetencyDevelopmentMeta,
  CompetencyDevelopmentPayload,
  CompetencyDevelopmentRecap
} from "@/shared/types";

export type CompetencyDevelopmentQuery = {
  year?: number;
  quarter?: number;
  employeeId?: number;
};

const toNumber = (value: unknown, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const toText = (value: unknown) => (typeof value === "string" ? value : "");

const normalizeCompetencyRecap = (
  item: Partial<CompetencyDevelopmentRecap> | null | undefined
): CompetencyDevelopmentRecap => ({
  employeeId: toNumber(item?.employeeId),
  employeeName: toText(item?.employeeName),
  nip: toText(item?.nip),
  position: toText(item?.position),
  activeStatus: toText(item?.activeStatus),
  activityCount: toNumber(item?.activityCount),
  actualHours: toNumber(item?.actualHours),
  equivalentHours: toNumber(item?.equivalentHours),
  narasumberCount: toNumber(item?.narasumberCount),
  pesertaCount: toNumber(item?.pesertaCount),
  quarterScore: toNumber(item?.quarterScore),
  remainingHours: toNumber(item?.remainingHours),
  lastActivityDate:
    item?.lastActivityDate === undefined || item?.lastActivityDate === null
      ? null
      : toText(item.lastActivityDate)
});

const normalizeCompetencyActivity = (
  item: Partial<CompetencyDevelopmentActivity> | null | undefined
): CompetencyDevelopmentActivity => ({
  id: toNumber(item?.id),
  employeeId: toNumber(item?.employeeId),
  employeeName: toText(item?.employeeName),
  nip: toText(item?.nip),
  position: toText(item?.position),
  activityName: toText(item?.activityName),
  activityType: toText(item?.activityType),
  activityDate: toText(item?.activityDate || item?.startDate),
  startDate: toText(item?.startDate),
  endDate: toText(item?.endDate),
  activityYear: toNumber(item?.activityYear),
  activityQuarter: toNumber(item?.activityQuarter),
  activityRole: item?.activityRole === "narasumber" ? "narasumber" : "peserta",
  learningHours: toNumber(item?.learningHours),
  roleIndex: toNumber(item?.roleIndex, 1),
  equivalentHours: toNumber(item?.equivalentHours),
  invitationOriginalName:
    item?.invitationOriginalName === undefined || item?.invitationOriginalName === null
      ? null
      : toText(item.invitationOriginalName),
  invitationFilePath:
    item?.invitationFilePath === undefined || item?.invitationFilePath === null
      ? null
      : toText(item.invitationFilePath),
  invitationFileUrl:
    item?.invitationFileUrl === undefined || item?.invitationFileUrl === null
      ? null
      : toText(item.invitationFileUrl),
  certificateOriginalName:
    item?.certificateOriginalName === undefined || item?.certificateOriginalName === null
      ? null
      : toText(item.certificateOriginalName),
  certificateFilePath:
    item?.certificateFilePath === undefined || item?.certificateFilePath === null
      ? null
      : toText(item.certificateFilePath),
  certificateFileUrl:
    item?.certificateFileUrl === undefined || item?.certificateFileUrl === null
      ? null
      : toText(item.certificateFileUrl),
  note: toText(item?.note),
  createdAt:
    item?.createdAt === undefined || item?.createdAt === null ? undefined : toText(item.createdAt),
  updatedAt:
    item?.updatedAt === undefined || item?.updatedAt === null ? undefined : toText(item.updatedAt)
});

const normalizeCompetencyMeta = (
  meta?: Partial<CompetencyDevelopmentMeta> | null
): CompetencyDevelopmentMeta => ({
  quarterTargetHours: toNumber(meta?.quarterTargetHours, 5),
  roleIndexes:
    meta?.roleIndexes && typeof meta.roleIndexes === "object"
      ? Object.fromEntries(
          Object.entries(meta.roleIndexes).map(([key, value]) => [key, toNumber(value, 1)])
        )
      : {}
});

export const fetchCompetencyDevelopmentRecap = async (
  query: CompetencyDevelopmentQuery = {}
) => {
  const response = await api.get<
    ApiResponse<{
      recap?: CompetencyDevelopmentRecap[];
      activities?: CompetencyDevelopmentActivity[];
      meta?: CompetencyDevelopmentMeta;
    }> & {
      meta?: CompetencyDevelopmentMeta;
    }
  >("/competency-development", {
    params: query
  });

  const payload = response.data.data || {};
  const recap = Array.isArray(payload.recap) ? payload.recap : [];
  const activities = Array.isArray(payload.activities) ? payload.activities : [];
  const meta = normalizeCompetencyMeta(payload.meta || response.data.meta);

  return {
    recap: recap.map((item) => normalizeCompetencyRecap(item)),
    activities: activities.map((item) => normalizeCompetencyActivity(item)),
    meta
  };
};

const buildCompetencyFormData = (payload: CompetencyDevelopmentPayload) => {
  const formData = new FormData();

  formData.append("employeeId", String(payload.employeeId));
  formData.append("activityName", payload.activityName);
  formData.append("activityType", payload.activityType);
  formData.append("startDate", payload.startDate);
  formData.append("endDate", payload.endDate);
  formData.append("activityRole", payload.activityRole);
  formData.append("learningHours", String(payload.learningHours));
  formData.append("note", payload.note || "");

  if (payload.invitationFile) {
    formData.append("invitationFile", payload.invitationFile);
  }

  if (payload.certificateFile) {
    formData.append("certificateFile", payload.certificateFile);
  }

  return formData;
};

export const saveCompetencyDevelopmentActivity = async (
  payload: CompetencyDevelopmentPayload
) => {
  const response = await api.post<ApiResponse<CompetencyDevelopmentActivity>>(
    "/competency-development",
    buildCompetencyFormData(payload),
    {
      headers: {
        "Content-Type": "multipart/form-data"
      }
    }
  );

  return response.data;
};

export const updateCompetencyDevelopmentActivity = async (
  id: number,
  payload: CompetencyDevelopmentPayload
) => {
  const response = await api.put<ApiResponse<CompetencyDevelopmentActivity>>(
    `/competency-development/${id}`,
    buildCompetencyFormData(payload),
    {
      headers: {
        "Content-Type": "multipart/form-data"
      }
    }
  );

  return response.data;
};

export const deleteCompetencyDevelopmentActivity = async (id: number) => {
  const response = await api.delete<ApiResponse<null>>(
    `/competency-development/${id}`
  );

  return response.data;
};
