import {
  ReactNode,
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState
} from "react";
import { isAxiosError } from "axios";
import {
  AuthSession,
  LoginUser,
  changePasswordRequest,
  getCurrentSession,
  loginRequest,
  logoutRequest,
  updateProfilePhotoRequest
} from "@/features/auth/api/authApi";
import {
  clearStoredAuthSession,
  getStoredAuthSession,
  isStoredSessionExpired,
  storeAuthSession
} from "@/shared/auth/sessionStorage";
import { normalizeRoleMatrix } from "@/shared/accountRoles";

type AccountRole = LoginUser["role"];

const getDefaultActiveRole = (roles: AccountRole[]): AccountRole => (roles.includes("pegawai") ? "pegawai" : roles[0] || "pegawai");

const DASHBOARD_MOTIVATION_QUOTE_SESSION_KEY = "sulapa.dashboard.motivationQuoteIndex";

const clearDashboardMotivationQuoteSession = () => {
  if (typeof window === "undefined") return;

  try {
    window.sessionStorage.removeItem(DASHBOARD_MOTIVATION_QUOTE_SESSION_KEY);
  } catch (_error) {
    // Abaikan storage yang tidak tersedia, misalnya mode private ketat.
  }
};

const normalizeSession = (nextSession: AuthSession | null): AuthSession | null => {
  if (!nextSession?.user) {
    return nextSession;
  }

  const allowedRoles = normalizeRoleMatrix(nextSession.user.assignedRoles);
  const currentRole = nextSession.user.role;
  const activeRole = allowedRoles.includes(currentRole)
    ? currentRole
    : getDefaultActiveRole(allowedRoles);

  return {
    ...nextSession,
    user: {
      ...nextSession.user,
      assignedRoles: allowedRoles,
      role: activeRole
    }
  };
};

type AuthContextValue = {
  user: LoginUser | null;
  session: AuthSession | null;
  mustChangePassword: boolean;
  isAuthenticated: boolean;
  isReady: boolean;
  availableAccessRoles: AccountRole[];
  login: (username: string, password: string) => Promise<AuthSession>;
  logout: () => void;
  switchAccessRole: (role: AccountRole) => void;
  changePassword: (
    currentPassword: string | undefined,
    newPassword: string,
    confirmPassword: string
  ) => Promise<AuthSession>;
  refreshSession: () => Promise<void>;
  updateProfilePhoto: (file: File) => Promise<AuthSession>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const normalizeError = (error: unknown, fallbackMessage: string) => {
  if (isAxiosError(error)) {
    return new Error(String(error.response?.data?.message || fallbackMessage));
  }

  return error instanceof Error ? error : new Error(fallbackMessage);
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [isReady, setIsReady] = useState(false);

  const applySession = (nextSession: AuthSession | null) => {
    const normalizedSession = normalizeSession(nextSession);
    setSession(normalizedSession);

    if (normalizedSession) {
      storeAuthSession(normalizedSession);
      return;
    }

    clearDashboardMotivationQuoteSession();
    clearStoredAuthSession();
  };

  useEffect(() => {
    const bootstrap = async () => {
      try {
        const storedSession = normalizeSession(getStoredAuthSession());

        if (!storedSession) {
          applySession(null);
          return;
        }

        if (isStoredSessionExpired(storedSession.expiresAt)) {
          applySession(null);
          return;
        }

        applySession(storedSession);

        try {
          const refreshed = await getCurrentSession();
          applySession(refreshed.data);
        } catch (_error) {
          applySession(storedSession);
        }
      } finally {
        setIsReady(true);
      }
    };

    void bootstrap();
  }, []);

  const login = async (username: string, password: string) => {
    try {
      const result = await loginRequest({ username, password });
      applySession(result.data);
      return normalizeSession(result.data) as AuthSession;
    } catch (error) {
      throw normalizeError(error, "Login gagal diproses");
    }
  };

  const logout = () => {
    window.dispatchEvent(new CustomEvent("bps-kinerja-auth-logout-requested"));
    void logoutRequest().catch(() => undefined);
    applySession(null);
  };

  const switchAccessRole = (role: AccountRole) => {
    if (!session?.user) {
      return;
    }

    const allowedRoles = normalizeRoleMatrix(session.user.assignedRoles);

    if (!allowedRoles.includes(role)) {
      return;
    }

    applySession({
      ...session,
      user: {
        ...session.user,
        assignedRoles: allowedRoles,
        role
      }
    });
  };

  const changePassword = async (
    currentPassword: string | undefined,
    newPassword: string,
    confirmPassword: string
  ) => {
    try {
      const result = await changePasswordRequest({
        currentPassword,
        newPassword,
        confirmPassword
      });

      applySession(result.data);
      return normalizeSession(result.data) as AuthSession;
    } catch (error) {
      throw normalizeError(error, "Gagal memperbarui password");
    }
  };

  const refreshSession = async () => {
    try {
      const result = await getCurrentSession();
      applySession(result.data);
    } catch (error) {
      applySession(null);
      throw normalizeError(error, "Gagal memperbarui sesi login");
    }
  };

  const updateProfilePhoto = async (file: File) => {
    try {
      const result = await updateProfilePhotoRequest(file);
      applySession(result.data);
      return normalizeSession(result.data) as AuthSession;
    } catch (error) {
      throw normalizeError(error, "Gagal memperbarui foto profil");
    }
  };

  const availableAccessRoles = useMemo(() => {
    return normalizeRoleMatrix(session?.user?.assignedRoles);
  }, [session?.user?.assignedRoles]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user || null,
      session,
      mustChangePassword: Boolean(session?.mustChangePassword),
      isAuthenticated: Boolean(session?.user),
      isReady,
      availableAccessRoles,
      login,
      logout,
      switchAccessRole,
      changePassword,
      refreshSession,
      updateProfilePhoto
    }),
    [session, isReady, availableAccessRoles]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth harus dipakai di dalam AuthProvider");
  }

  return context;
};
