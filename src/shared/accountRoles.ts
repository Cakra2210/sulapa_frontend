import { AccountRole } from "@/features/auth/api/authApi";

export const ACCOUNT_ROLES: AccountRole[] = [
  "super_admin",
  "admin_satker",
  "kepala_satker",
  "kasubbag_umum",
  "ketua_tim",
  "pejabat_penilai",
  "pegawai",
  "reviewer"
];

export const ACCOUNT_ROLE_LABELS: Record<AccountRole, string> = {
  super_admin: "Super Admin",
  admin_satker: "Admin Satker",
  kepala_satker: "Kepala Satker",
  kasubbag_umum: "Kasubbag Umum",
  ketua_tim: "Ketua Tim",
  pejabat_penilai: "Pejabat Penilai",
  pegawai: "Pegawai",
  reviewer: "Reviewer"
};

export const DEFAULT_INITIAL_PASSWORD = "bps7317";

const uniqRoles = (roles: AccountRole[]) => Array.from(new Set(roles));

export const getDefaultRoleMatrix = (): AccountRole[] => ["pegawai"];

export const normalizeRoleMatrix = (
  roles: AccountRole[] | string[] | null | undefined
): AccountRole[] => {
  const parsed = (roles || [])
    .map((role) => String(role || "").trim())
    .filter((role): role is AccountRole => ACCOUNT_ROLES.includes(role as AccountRole));

  const normalized = uniqRoles(["pegawai", ...parsed]);
  return normalized.length ? normalized : ["pegawai"];
};

export const ACCESS_ROLE_OPTIONS = {
  default: ["pegawai"] as AccountRole[]
};

export const getRoleTone = (role: AccountRole) => {
  switch (role) {
    case "super_admin":
    case "kepala_satker":
      return "success" as const;
    case "admin_satker":
    case "kasubbag_umum":
      return "warning" as const;
    case "ketua_tim":
    case "pejabat_penilai":
      return "neutral" as const;
    default:
      return "neutral" as const;
  }
};
