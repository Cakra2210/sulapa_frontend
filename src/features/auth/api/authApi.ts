import { api } from "@/shared/api/client";

export type AccountRole = "super_admin" | "admin_satker" | "kepala_satker" | "kasubbag_umum" | "ketua_tim" | "pejabat_penilai" | "pegawai" | "reviewer";

export type LoginUser = {
  accountId: number;
  employeeId: number;
  fullName: string;
  nip: string;
  username: string;
  role: AccountRole;
  assignedRoles?: AccountRole[];
  isActive: boolean;
  mustChangePassword: boolean;
  profilePhotoPath?: string | null;
  profilePhotoUrl?: string | null;
  position?: string | null;
};

export type AuthSession = {
  user: LoginUser;
  /** Token tidak disimpan di browser. Sesi dikirim melalui cookie HttpOnly dari backend. */
  token?: never;
  expiresAt: string;
  mustChangePassword: boolean;
};

type AuthResponse = {
  success: boolean;
  message?: string;
  data: AuthSession;
};

export const loginRequest = async (payload: {
  username: string;
  password: string;
}) => {
  const response = await api.post<AuthResponse>("/auth/login", payload);
  return response.data;
};

export const getCurrentSession = async () => {
  const response = await api.get<AuthResponse>("/auth/me");
  return response.data;
};

export const changePasswordRequest = async (payload: {
  currentPassword?: string;
  newPassword: string;
  confirmPassword: string;
}) => {
  const response = await api.post<AuthResponse>("/auth/change-password", payload);
  return response.data;
};

export const updateProfilePhotoRequest = async (file: File) => {
  const formData = new FormData();
  formData.append("profilePhoto", file);

  const response = await api.post<AuthResponse>("/auth/profile-photo", formData, {
    headers: {
      "Content-Type": "multipart/form-data"
    }
  });

  return response.data;
};

export const logoutRequest = async () => {
  const response = await api.post<{ success: boolean; message?: string; data: null }>("/auth/logout");
  return response.data;
};
