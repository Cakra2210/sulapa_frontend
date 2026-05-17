import type { AuthSession } from "@/features/auth/api/authApi";
import { clearStoredAuthSession, getStoredAuthSession, storeAuthSession } from "@/shared/auth/sessionStorage";

export type StoredSession = { expiresAt?: string; mustChangePassword?: boolean; user?: unknown };
export const STORAGE_KEY = "employee-performance-auth";
export const readStoredSession = (): StoredSession | null => {
  const stored = getStoredAuthSession();
  if (!stored) return null;
  return { expiresAt: stored.expiresAt, mustChangePassword: stored.mustChangePassword, user: stored.user };
};
export const writeStoredSession = (session: StoredSession) => {
  if (!session.user || !session.expiresAt) { clearStoredAuthSession(); return; }
  storeAuthSession({ user: session.user as AuthSession["user"], expiresAt: session.expiresAt, mustChangePassword: Boolean(session.mustChangePassword) });
};
export const clearStoredSession = () => clearStoredAuthSession();
export const isSessionExpired = (expiresAt?: string) => {
  if (!expiresAt) return false;
  const expiresAtTime = new Date(expiresAt).getTime();
  return Number.isFinite(expiresAtTime) && expiresAtTime <= Date.now();
};
