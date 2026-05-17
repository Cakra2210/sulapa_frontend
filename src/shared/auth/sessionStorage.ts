import type { AuthSession } from "@/features/auth/api/authApi";

const STORAGE_KEY = "employee-performance-auth";
const LEGACY_STORAGE_KEY = STORAGE_KEY;

export const getStoredAuthSession = (): AuthSession | null => {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY) || window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession | null;
    if (!parsed || typeof parsed !== "object") return null;
    if (window.localStorage.getItem(LEGACY_STORAGE_KEY)) window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    return { user: parsed.user, expiresAt: parsed.expiresAt, mustChangePassword: Boolean(parsed.mustChangePassword) };
  } catch (_error) { return null; }
};

export const storeAuthSession = (value: AuthSession) => {
  const safeValue: AuthSession = { user: value.user, expiresAt: value.expiresAt, mustChangePassword: Boolean(value.mustChangePassword) };
  window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(safeValue));
  window.localStorage.removeItem(LEGACY_STORAGE_KEY);
};

export const clearStoredAuthSession = () => {
  window.sessionStorage.removeItem(STORAGE_KEY);
  window.localStorage.removeItem(LEGACY_STORAGE_KEY);
};

export const isStoredSessionExpired = (expiresAt?: string) => {
  if (!expiresAt) return false;
  const expiresAtTime = new Date(expiresAt).getTime();
  return Number.isFinite(expiresAtTime) && expiresAtTime <= Date.now();
};
