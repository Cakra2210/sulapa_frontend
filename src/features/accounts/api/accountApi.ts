import { api } from "@/shared/api/client";
import { normalizeRoleMatrix } from "@/shared/accountRoles";
import { AccountPayload, ApiResponse, UserAccount } from "@/shared/types";

const toNumber = (value: unknown, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const toText = (value: unknown) => (typeof value === "string" ? value : "");

const normalizeAccount = (item: Partial<UserAccount> | null | undefined): UserAccount => ({
  id: toNumber(item?.id),
  employeeId: toNumber(item?.employeeId),
  fullName: toText(item?.fullName),
  nip: toText(item?.nip),
  position: toText(item?.position),
  departmentName: toText(item?.departmentName),
  username: toText(item?.username),
  roleMatrix: normalizeRoleMatrix((item?.roleMatrix as string[] | undefined) || []),
  isActive: Boolean(item?.isActive),
  createdAt: toText(item?.createdAt)
});

export const fetchAccounts = async () => {
  const response = await api.get<
    ApiResponse<UserAccount[] | { records?: UserAccount[] }>
  >("/accounts");

  const payload = response.data.data;
  const rows = Array.isArray(payload) ? payload : payload?.records || [];

  return rows.map((item) => normalizeAccount(item));
};

export const createAccount = async (payload: AccountPayload) => {
  const response = await api.post<ApiResponse<UserAccount>>("/accounts", payload);
  return response.data;
};

export const updateAccount = async (id: number, payload: AccountPayload) => {
  const response = await api.put<ApiResponse<null>>(`/accounts/${id}`, payload);
  return response.data;
};

export const deleteAccount = async (id: number) => {
  const response = await api.delete<ApiResponse<null>>(`/accounts/${id}`);
  return response.data;
};