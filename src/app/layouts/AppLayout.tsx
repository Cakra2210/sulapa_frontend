import { type FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/features/auth/context/AuthContext";
import { AccountRole } from "@/features/auth/api/authApi";
import { ACCOUNT_ROLE_LABELS } from "@/shared/accountRoles";
import { GlobalActivityTimeKeeper } from "@/features/kinerja/components/GlobalActivityTimeKeeper";
import {
  configurationAccessRoles,
  systemSettingsAccessRoles,
  configurationSections,
  employeeManagementSections,
  filterSectionsByRole,
  kinerjaSections,
  type NavigationSection
} from "@/app/config/navigation";

type SidebarIconName =
  | "home"
  | "system"
  | "settings"
  | "ranking"
  | "evaluation"
  | "berakhlak"
  | "attendance"
  | "employees"
  | "accounts"
  | "positions"
  | "master"
  | "logout"
  | "chevron";

const pathMatches = (pathname: string, itemPath?: string) =>
  Boolean(itemPath) && (pathname === itemPath || pathname.startsWith(`${itemPath}/`));

const getIconNameFromPath = (path: string): SidebarIconName => {
  if (path.includes("/dashboard")) return "home";
  if (path.includes("/rankings")) return "ranking";
  if (path.includes("/evaluations")) return "evaluation";
  if (path.includes("/berakhlak-360")) return "berakhlak";
  if (path.includes("/attendance-assessment")) return "attendance";
  if (path.includes("/configuration/employees")) return "employees";
  if (path.includes("/configuration/accounts")) return "accounts";
  if (path.includes("/configuration/positions")) return "positions";
  return "master";
};

const getToneFromIconName = (name: SidebarIconName) => {
  switch (name) {
    case "home":
      return "home";
    case "system":
    case "ranking":
      return "system";
    case "settings":
    case "positions":
      return "settings";
    case "evaluation":
      return "evaluation";
    case "berakhlak":
      return "berakhlak";
    case "attendance":
      return "attendance";
    case "employees":
      return "employees";
    case "accounts":
      return "accounts";
    case "logout":
      return "logout";
    default:
      return "default";
  }
};

const SidebarIcon = ({ name }: { name: SidebarIconName }) => {
  switch (name) {
    case "home":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 11.8 12 5l8 6.8V20a1 1 0 0 1-1 1h-4.8v-5.4H9.8V21H5a1 1 0 0 1-1-1z" />
        </svg>
      );
    case "system":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 6.5A1.5 1.5 0 0 1 5.5 5h13A1.5 1.5 0 0 1 20 6.5v8A1.5 1.5 0 0 1 18.5 16h-13A1.5 1.5 0 0 1 4 14.5zM9 19h6m-8 0h10" />
        </svg>
      );
    case "settings":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 8.25A3.75 3.75 0 1 1 8.25 12 3.75 3.75 0 0 1 12 8.25zm0-5.25 1.05 2.63a7.2 7.2 0 0 1 1.9.79L17.6 5.3l1.1 1.1-1.12 2.65c.33.6.6 1.23.79 1.9L21 12l-2.63 1.05a7.2 7.2 0 0 1-.79 1.9l1.12 2.65-1.1 1.1-2.65-1.12a7.2 7.2 0 0 1-1.9.79L12 21l-1.05-2.63a7.2 7.2 0 0 1-1.9-.79L6.4 18.7l-1.1-1.1 1.12-2.65a7.2 7.2 0 0 1-.79-1.9L3 12l2.63-1.05c.19-.67.46-1.3.79-1.9L5.3 6.4l1.1-1.1 2.65 1.12c.6-.33 1.23-.6 1.9-.79z" />
        </svg>
      );
    case "ranking":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M7 20V10h3v10zm5 0V4h3v16zm5 0v-7h3v7zM2 20v-5h3v5z" />
        </svg>
      );
    case "evaluation":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M7 3h8l4 4v14H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm7 1.5V8h3.5M9 12h6m-6 3h6m-6 3h4" />
        </svg>
      );
    case "berakhlak":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 20.5 4.9 16V8L12 3.5 19.1 8v8zM9.2 12.3l1.8 1.9 3.8-4" />
        </svg>
      );
    case "attendance":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M7 2v3m10-3v3M5 6h14a1 1 0 0 1 1 1v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a1 1 0 0 1 1-1zm2 5h10m-10 4h6" />
        </svg>
      );
    case "employees":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M16 19v-1a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v1m10-8a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm5 8v-1a3 3 0 0 0-2.2-2.9M16 6.3a3 3 0 0 1 0 5.4" />
        </svg>
      );
    case "accounts":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 13a4 4 0 1 0-4-4 4 4 0 0 0 4 4zm-7 8a7 7 0 0 1 14 0m2-9V9m0 0V6m0 3h-3m3 0h3" />
        </svg>
      );
    case "positions":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 8h16v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zm5-4h6a2 2 0 0 1 2 2v2H7V6a2 2 0 0 1 2-2z" />
        </svg>
      );
    case "master":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 5h6v6H5zm8 0h6v6h-6zM5 13h6v6H5zm8 0h6v6h-6z" />
        </svg>
      );
    case "logout":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M10 17 15 12 10 7m5 5H4m6 9H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
        </svg>
      );
    case "chevron":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m9 6 6 6-6 6" />
        </svg>
      );
    default:
      return null;
  }
};

const SidebarIconBadge = ({ name }: { name: SidebarIconName }) => (
  <span className="settings-link-icon" data-tone={getToneFromIconName(name)}>
    <SidebarIcon name={name} />
  </span>
);

const resolveProfilePhotoUrl = (value?: string | null) => {
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;

  const apiBaseUrl = String(import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api");
  const apiOrigin = apiBaseUrl.replace(/\/api\/?$/, "");
  return `${apiOrigin}${value.startsWith("/") ? value : `/${value}`}`;
};

const ProfileAvatar = ({ photoUrl, fullName }: { photoUrl?: string | null; fullName?: string | null }) => {
  const resolvedPhotoUrl = resolveProfilePhotoUrl(photoUrl);

  if (resolvedPhotoUrl) {
    return (
      <img
        src={resolvedPhotoUrl}
        alt={fullName ? `Foto profil ${fullName}` : "Foto profil pengguna"}
        style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
      />
    );
  }

  return (
    <svg viewBox="0 0 72 72" aria-hidden="true">
      <circle cx="36" cy="36" r="36" fill="#f2f2f2" />
      <circle cx="36" cy="25" r="11" fill="#8f8f94" />
      <path d="M20.5 53.5a15.5 15.5 0 0 1 31 0" fill="#8f8f94" stroke="#8f8f94" strokeWidth="6" strokeLinecap="round" />
    </svg>
  );
};

const SidebarItem = ({ path, label, iconName }: { path: string; label: string; iconName?: SidebarIconName }) => {
  const resolvedIconName = iconName ?? getIconNameFromPath(path);

  return (
    <NavLink to={path} className={({ isActive }) => (isActive ? "settings-link active" : "settings-link")}>
      <SidebarIconBadge name={resolvedIconName} />
      <span className="settings-link-label">{label}</span>
    </NavLink>
  );
};

type SidebarGroupProps = {
  label: string;
  sections: NavigationSection[];
  currentPath: string;
  isOpen: boolean;
  onToggle: () => void;
  isActive: boolean;
  iconName: SidebarIconName;
};

const SidebarGroup = ({
  label,
  sections,
  currentPath,
  isOpen,
  onToggle,
  isActive,
  iconName
}: SidebarGroupProps) => {
  const activeSectionLabel = useMemo(
    () =>
      sections.find((section) => section.items.some((item) => pathMatches(currentPath, item.path)))?.label ?? null,
    [currentPath, sections]
  );

  const defaultSectionLabel = sections[0]?.label ?? null;
  const [openSectionLabel, setOpenSectionLabel] = useState<string | null>(activeSectionLabel ?? defaultSectionLabel);

  useEffect(() => {
    if (!isOpen) return;

    if (activeSectionLabel) {
      setOpenSectionLabel(activeSectionLabel);
      return;
    }

    setOpenSectionLabel((current) => {
      if (current && sections.some((section) => section.label === current)) return current;
      return defaultSectionLabel;
    });
  }, [activeSectionLabel, defaultSectionLabel, isOpen, sections]);

  const handleSectionToggle = (sectionLabel: string) => {
    setOpenSectionLabel((current) => (current === sectionLabel ? null : sectionLabel));
  };

  return (
    <div className={isActive ? "settings-group active" : "settings-group"}>
      <button
        type="button"
        className={
          isOpen
            ? isActive
              ? "settings-group-toggle open active"
              : "settings-group-toggle open"
            : isActive
              ? "settings-group-toggle active"
              : "settings-group-toggle"
        }
        onClick={onToggle}
        aria-expanded={isOpen}
      >
        <SidebarIconBadge name={iconName} />
        <span className="settings-link-label">{label}</span>
        <span className="settings-group-arrow" aria-hidden="true">
          <SidebarIcon name="chevron" />
        </span>
      </button>

      {isOpen ? (
        <div className="settings-submenu">
          {sections.map((section) => {
            const isSectionActive = section.items.some((item) => pathMatches(currentPath, item.path));
            const isSectionOpen = openSectionLabel === section.label;

            return (
              <div key={section.label} className={isSectionActive ? "settings-section active" : "settings-section"}>
                <button
                  type="button"
                  className={
                    isSectionOpen
                      ? isSectionActive
                        ? "settings-section-toggle open active"
                        : "settings-section-toggle open"
                      : isSectionActive
                        ? "settings-section-toggle active"
                        : "settings-section-toggle"
                  }
                  onClick={() => handleSectionToggle(section.label)}
                  aria-expanded={isSectionOpen}
                >
                  <span className="settings-section-title">{section.label}</span>
                  <span className="settings-section-arrow" aria-hidden="true">
                    <SidebarIcon name="chevron" />
                  </span>
                </button>

                {isSectionOpen ? (
                  <div className="settings-section-items">
                    {section.items.map((item) => (
                      <NavLink
                        key={item.path}
                        to={item.path}
                        className={({ isActive: isSubItemActive }) =>
                          isSubItemActive ? "settings-sublink active" : "settings-sublink"
                        }
                      >
                        <span className="settings-sublink-label">{item.label}</span>
                      </NavLink>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
};


const FieldIcon = ({ name }: { name: "user" | "id" | "briefcase" | "lock" | "camera" }) => {
  switch (name) {
    case "user":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4zm-7 8a7 7 0 0 1 14 0" />
        </svg>
      );
    case "id":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5zM8 9h4m-4 3h8m-8 3h5" />
        </svg>
      );
    case "briefcase":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 8h16v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zm5 0V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2m-3 5v.01" />
        </svg>
      );
    case "camera":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h2l1.3-2h4.4l1.3 2h2A2.5 2.5 0 0 1 20 8.5v8A2.5 2.5 0 0 1 17.5 19h-11A2.5 2.5 0 0 1 4 16.5zM12 16a3.5 3.5 0 1 0-3.5-3.5A3.5 3.5 0 0 0 12 16z" />
        </svg>
      );
    case "lock":
    default:
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M7 10V8a5 5 0 0 1 10 0v2m-11 0h12v10H6zm6 4v2" />
        </svg>
      );
  }
};

const SulapaPhilosophyModal = ({ onClose }: { onClose: () => void }) => (
  <div className="app-modal-backdrop app-modal-backdrop-strong" role="dialog" aria-modal="true" aria-label="Filosofi logo SULAPA">
    <div className="sulapa-philosophy-modal">
      <button type="button" className="app-modal-close" onClick={onClose} aria-label="Tutup filosofi logo">
        ✕
      </button>
      <img src="/sulapa-filosofi-popup.png" alt="Filosofi aplikasi SULAPA" className="sulapa-philosophy-image" />
    </div>
  </div>
);

const EmployeeProfileModal = ({
  user,
  onClose,
  onOpenPassword,
  onOpenPhoto
}: {
  user: ReturnType<typeof useAuth>["user"];
  onClose: () => void;
  onOpenPassword: () => void;
  onOpenPhoto: () => void;
}) => {
  const fullName = user?.fullName || "Pengguna";
  const position = user?.position || ACCOUNT_ROLE_LABELS[user?.role || "pegawai"] || "Pegawai";

  return (
    <div className="app-modal-backdrop" role="dialog" aria-modal="true" aria-label="Profil pegawai">
      <div className="employee-profile-modal">
        <div className="employee-profile-modal-head">
          <div>
            <p>Profil Pegawai</p>
          </div>
          <button type="button" className="app-modal-close" onClick={onClose} aria-label="Tutup profil pegawai">
            ✕
          </button>
        </div>

        <div className="employee-profile-hero">
          <div className="employee-profile-avatar-large">
            <ProfileAvatar photoUrl={user?.profilePhotoUrl || user?.profilePhotoPath} fullName={fullName} />
          </div>
          <div className="employee-profile-title">
            <h3>{fullName}</h3>
            <span>{position}</span>
          </div>
        </div>

        <div className="employee-profile-fields">
          <div className="employee-profile-field">
            <span className="employee-profile-field-icon"><FieldIcon name="user" /></span>
            <span className="employee-profile-field-label">Nama</span>
            <strong>{fullName}</strong>
          </div>
          <div className="employee-profile-field">
            <span className="employee-profile-field-icon"><FieldIcon name="id" /></span>
            <span className="employee-profile-field-label">NIP</span>
            <strong>{user?.nip || "-"}</strong>
          </div>
        </div>

        <div className="employee-profile-actions">
          <button type="button" className="employee-profile-action secondary" onClick={onOpenPassword}>
            <FieldIcon name="lock" />
            <span>Ganti Password</span>
          </button>
          <button type="button" className="employee-profile-action primary" onClick={onOpenPhoto}>
            <FieldIcon name="camera" />
            <span>Ubah Foto Profil</span>
          </button>
        </div>
      </div>
    </div>
  );
};

const ChangePasswordModal = ({
  onClose,
  onSubmit
}: {
  onClose: () => void;
  onSubmit: (currentPassword: string, newPassword: string, confirmPassword: string) => Promise<void>;
}) => {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (newPassword.length < 6) {
      setError("Password baru minimal 6 karakter.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Konfirmasi password baru tidak sesuai.");
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit(currentPassword, newPassword, confirmPassword);
      setSuccess("Password berhasil diperbarui.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Gagal memperbarui password.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="app-modal-backdrop" role="dialog" aria-modal="true" aria-label="Ganti password">
      <form className="profile-form-modal" onSubmit={handleSubmit}>
        <div className="profile-form-modal-head">
          <div>
            <p>Keamanan Akun</p>
            <h2>Ganti Password</h2>
          </div>
          <button type="button" className="app-modal-close" onClick={onClose} aria-label="Tutup ganti password">
            ✕
          </button>
        </div>

        <label className="profile-form-field">
          <span>Password Saat Ini</span>
          <input type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} autoComplete="current-password" />
        </label>
        <label className="profile-form-field">
          <span>Password Baru</span>
          <input type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} autoComplete="new-password" required />
        </label>
        <label className="profile-form-field">
          <span>Konfirmasi Password Baru</span>
          <input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} autoComplete="new-password" required />
        </label>

        {error ? <div className="profile-form-alert error">{error}</div> : null}
        {success ? <div className="profile-form-alert success">{success}</div> : null}

        <div className="profile-form-actions">
          <button type="button" className="profile-form-button ghost" onClick={onClose}>Tutup</button>
          <button type="submit" className="profile-form-button primary" disabled={isSubmitting}>
            {isSubmitting ? "Menyimpan..." : "Simpan Password"}
          </button>
        </div>
      </form>
    </div>
  );
};

const PhotoUploadModal = ({
  onClose,
  onSubmit
}: {
  onClose: () => void;
  onSubmit: (file: File) => Promise<void>;
}) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      return;
    }

    const nextUrl = URL.createObjectURL(selectedFile);
    setPreviewUrl(nextUrl);
    return () => URL.revokeObjectURL(nextUrl);
  }, [selectedFile]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (!selectedFile) {
      setError("Pilih file gambar terlebih dahulu.");
      return;
    }

    if (!selectedFile.type.startsWith("image/")) {
      setError("File foto profil harus berupa gambar.");
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit(selectedFile);
      setSuccess("Foto profil berhasil diperbarui.");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Gagal memperbarui foto profil.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="app-modal-backdrop" role="dialog" aria-modal="true" aria-label="Ubah foto profil">
      <form className="profile-form-modal" onSubmit={handleSubmit}>
        <div className="profile-form-modal-head">
          <div>
            <p>Foto Profil</p>
            <h2>Ubah Foto Profil</h2>
          </div>
          <button type="button" className="app-modal-close" onClick={onClose} aria-label="Tutup ubah foto profil">
            ✕
          </button>
        </div>

        <label className="profile-photo-dropzone">
          <input
            type="file"
            accept="image/*"
            onChange={(event) => {
              setSelectedFile(event.target.files?.[0] || null);
              setError(null);
              setSuccess(null);
            }}
          />
          {previewUrl ? <img src={previewUrl} alt="Pratinjau foto profil" /> : <FieldIcon name="camera" />}
          <strong>{selectedFile?.name || "Pilih foto profil"}</strong>
          <span>Gunakan gambar JPG, PNG, atau WEBP. Ukuran maksimal mengikuti batas unggahan server.</span>
        </label>

        {error ? <div className="profile-form-alert error">{error}</div> : null}
        {success ? <div className="profile-form-alert success">{success}</div> : null}

        <div className="profile-form-actions">
          <button type="button" className="profile-form-button ghost" onClick={onClose}>Tutup</button>
          <button type="submit" className="profile-form-button primary" disabled={isSubmitting}>
            {isSubmitting ? "Mengunggah..." : "Simpan Foto"}
          </button>
        </div>
      </form>
    </div>
  );
};

export const AppLayout = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout, switchAccessRole, availableAccessRoles, changePassword, updateProfilePhoto } = useAuth();
  const profileMenuRef = useRef<HTMLDivElement | null>(null);

  const configurationScopedPaths = useMemo(() => [
    "/kinerja/teams",
    "/kinerja/policies",
    "/kinerja/policy-formulas",
    "/kinerja/predicates",
    "/kinerja/automation/evaluator-mappings",
    "/kinerja/automation",
    "/kinerja/security/audit-trail",
    "/kinerja/security/access-matrix",
    "/kinerja/security/settings",
    "/kinerja/security/backups",
    "/kinerja/security/session-logs"
  ], []);

  const activeRole = user?.role ?? "pegawai";
  const canAccessConfiguration = useMemo(() => systemSettingsAccessRoles.includes(activeRole), [activeRole]);
  const visibleKinerjaSections = useMemo(() => filterSectionsByRole(kinerjaSections, activeRole), [activeRole]);
  const visibleEmployeeManagementSections = useMemo(
    () => filterSectionsByRole(employeeManagementSections, activeRole),
    [activeRole]
  );
  const visibleConfigurationSections = useMemo(
    () => filterSectionsByRole(configurationSections, activeRole),
    [activeRole]
  );
  const canSeeEmployeeManagement = visibleEmployeeManagementSections.length > 0;
  const canSeeKinerja = visibleKinerjaSections.length > 0;
  const canSeeConfiguration = canAccessConfiguration && visibleConfigurationSections.length > 0;
  const canSwitchAccessMode = availableAccessRoles.length > 1;

  const isConfigurationScopedPath = useMemo(
    () => configurationScopedPaths.includes(location.pathname),
    [configurationScopedPaths, location.pathname]
  );

  const isKinerjaActive = useMemo(
    () => location.pathname.startsWith("/kinerja") && !isConfigurationScopedPath,
    [isConfigurationScopedPath, location.pathname]
  );

  const isEmployeeManagementActive = useMemo(
    () => location.pathname.startsWith("/employee-management"),
    [location.pathname]
  );

  const isConfigurationActive = useMemo(
    () => location.pathname.startsWith("/configuration") || isConfigurationScopedPath,
    [isConfigurationScopedPath, location.pathname]
  );

  const [isKinerjaOpen, setIsKinerjaOpen] = useState(isKinerjaActive);
  const [isEmployeeManagementOpen, setIsEmployeeManagementOpen] = useState(isEmployeeManagementActive);
  const [isConfigurationOpen, setIsConfigurationOpen] = useState(isConfigurationActive && canSeeConfiguration);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isPhilosophyModalOpen, setIsPhilosophyModalOpen] = useState(false);
  const [isEmployeeProfileOpen, setIsEmployeeProfileOpen] = useState(false);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [isPhotoUploadOpen, setIsPhotoUploadOpen] = useState(false);

  useEffect(() => {
    if (isKinerjaActive) {
      setIsKinerjaOpen(true);
      setIsEmployeeManagementOpen(false);
      if (canSeeConfiguration) setIsConfigurationOpen(false);
      return;
    }

    if (isEmployeeManagementActive) {
      setIsEmployeeManagementOpen(true);
      setIsKinerjaOpen(false);
      if (canSeeConfiguration) setIsConfigurationOpen(false);
      return;
    }

    if (isConfigurationActive && canSeeConfiguration) {
      setIsConfigurationOpen(true);
      setIsKinerjaOpen(false);
      setIsEmployeeManagementOpen(false);
    }
  }, [canSeeConfiguration, isConfigurationActive, isEmployeeManagementActive, isKinerjaActive]);

  useEffect(() => {
    setIsSidebarOpen(false);
    setIsProfileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth > 900) setIsSidebarOpen(false);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    document.body.classList.toggle("mobile-sidebar-open", isSidebarOpen && window.innerWidth <= 900);
    return () => document.body.classList.remove("mobile-sidebar-open");
  }, [isSidebarOpen]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsSidebarOpen(false);
        setIsProfileMenuOpen(false);
        setIsPhilosophyModalOpen(false);
        setIsEmployeeProfileOpen(false);
        setIsChangePasswordOpen(false);
        setIsPhotoUploadOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (!profileMenuRef.current?.contains(event.target as Node)) setIsProfileMenuOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  const handleSwitchRole = (nextRole: AccountRole) => {
    switchAccessRole(nextRole);
    setIsProfileMenuOpen(false);

    if ((location.pathname.startsWith("/configuration") || isConfigurationScopedPath) && !systemSettingsAccessRoles.includes(nextRole)) {
      navigate("/dashboard", { replace: true });
    }
  };

  const openKinerjaGroup = () => {
    setIsKinerjaOpen((current) => {
      const next = !current;
      if (next) {
        setIsEmployeeManagementOpen(false);
        setIsConfigurationOpen(false);
      }
      return next;
    });
  };

  const openEmployeeManagementGroup = () => {
    setIsEmployeeManagementOpen((current) => {
      const next = !current;
      if (next) {
        setIsKinerjaOpen(false);
        setIsConfigurationOpen(false);
      }
      return next;
    });
  };

  const openConfigurationGroup = () => {
    setIsConfigurationOpen((current) => {
      const next = !current;
      if (next) {
        setIsKinerjaOpen(false);
        setIsEmployeeManagementOpen(false);
      }
      return next;
    });
  };

  return (
    <div className="app-shell settings-shell">
      <button
        type="button"
        className={isSidebarOpen ? "sidebar-overlay open" : "sidebar-overlay"}
        aria-label="Tutup menu"
        onClick={() => setIsSidebarOpen(false)}
      />

      <aside className={isSidebarOpen ? "sidebar settings-sidebar open" : "sidebar settings-sidebar"}>
        <div className="sidebar-mobile-head">
          <div className="settings-mobile-title">Navigasi</div>
          <button type="button" className="sidebar-close-button" onClick={() => setIsSidebarOpen(false)} aria-label="Tutup menu">
            ✕
          </button>
        </div>

        <button
          type="button"
          className="sidebar-brand-block sidebar-brand-button"
          aria-label="Lihat filosofi logo SULAPA"
          onClick={() => setIsPhilosophyModalOpen(true)}
        >
          <img className="sidebar-brand-logo" src="/logo-sulapa.png" alt="Logo SULAPA" />
        </button>

        <div className="sidebar-profile-wrap" ref={profileMenuRef}>
          <button
            type="button"
            className={isProfileMenuOpen ? "sidebar-profile sidebar-profile-button open" : "sidebar-profile sidebar-profile-button"}
            onClick={() => setIsProfileMenuOpen((current) => !current)}
            aria-expanded={isProfileMenuOpen}
          >
            <div className="sidebar-profile-avatar">
              <ProfileAvatar photoUrl={user?.profilePhotoUrl || user?.profilePhotoPath} fullName={user?.fullName} />
            </div>
            <div className="sidebar-profile-meta">
              <div className="sidebar-profile-header">
                <strong>{user?.fullName || "Pengguna"}</strong>
                <span>Role aktif: {ACCOUNT_ROLE_LABELS[activeRole]}</span>
              </div>
            </div>
            <span className="sidebar-profile-chevron" aria-hidden="true">
              <SidebarIcon name="chevron" />
            </span>
          </button>

          {isProfileMenuOpen ? (
            <div className="sidebar-profile-menu">
              <button
                type="button"
                className="sidebar-profile-menu-item sidebar-profile-action-item"
                onClick={() => {
                  setIsProfileMenuOpen(false);
                  setIsEmployeeProfileOpen(true);
                }}
              >
               <span>Lihat Profil Pegawai</span>
              </button>
                         
              <div className="sidebar-profile-menu-divider" />
              <div className="sidebar-profile-menu-heading">Ganti mode akses</div>
              {availableAccessRoles.map((roleOption) => {
                const isActiveRole = roleOption === activeRole;
                return (
                  <button
                    key={roleOption}
                    type="button"
                    className={isActiveRole ? "sidebar-profile-menu-item active" : "sidebar-profile-menu-item"}
                    onClick={() => handleSwitchRole(roleOption)}
                  >
                    <span>{ACCOUNT_ROLE_LABELS[roleOption]}</span>
                    {isActiveRole ? <strong>Aktif</strong> : null}
                  </button>
                );
              })}

              {!canSwitchAccessMode ? (
                <div className="sidebar-profile-menu-note">Akun ini hanya memiliki satu mode akses.</div>
              ) : (
                <div className="sidebar-profile-menu-note">Pilih mode akses yang diperlukan dari daftar role pada profil.</div>
              )}
            </div>
          ) : null}
        </div>

        <nav className="settings-nav" aria-label="Menu aplikasi">
          <SidebarItem path="/dashboard" label="Beranda" iconName="home" />

          {canSeeEmployeeManagement ? (
            <SidebarGroup
              label="Manajemen Pegawai"
              sections={visibleEmployeeManagementSections}
              currentPath={location.pathname}
              isOpen={isEmployeeManagementOpen}
              onToggle={openEmployeeManagementGroup}
              isActive={isEmployeeManagementActive}
              iconName="system"
            />
          ) : null}

          {canSeeKinerja ? (
            <SidebarGroup
              label="Manajemen Kinerja"
              sections={visibleKinerjaSections}
              currentPath={location.pathname}
              isOpen={isKinerjaOpen}
              onToggle={openKinerjaGroup}
              isActive={isKinerjaActive}
              iconName="ranking"
            />
          ) : null}

          {canSeeConfiguration ? (
            <SidebarGroup
              label="Pengaturan Sistem"
              sections={visibleConfigurationSections}
              currentPath={location.pathname}
              isOpen={isConfigurationOpen}
              onToggle={openConfigurationGroup}
              isActive={isConfigurationActive}
              iconName="settings"
            />
          ) : null}
        </nav>

        <div className="settings-sidebar-footer">
          <button type="button" className="settings-link settings-link-button" onClick={handleLogout}>
            <SidebarIconBadge name="logout" />
            <span className="settings-link-label">Keluar</span>
          </button>
        </div>
      </aside>

      <main
        className={[
          "content",
          isKinerjaActive || isConfigurationScopedPath ? "content-kinerja" : "",
          isEmployeeManagementActive ? "content-employee-management" : "",
          isConfigurationActive ? "content-system-settings" : ""
        ].filter(Boolean).join(" ")}
      >
        <GlobalActivityTimeKeeper />
        <div className="mobile-topbar settings-mobile-topbar">
          <button type="button" className="mobile-menu-button" onClick={() => setIsSidebarOpen(true)} aria-label="Buka menu">
            ☰
          </button>

          <div className="mobile-topbar-title">
            <strong>BPS Kabupaten Luwu</strong>
            <span>{ACCOUNT_ROLE_LABELS[activeRole]}</span>
          </div>
        </div>

        <Outlet />
      </main>

      {isPhilosophyModalOpen ? <SulapaPhilosophyModal onClose={() => setIsPhilosophyModalOpen(false)} /> : null}
      {isEmployeeProfileOpen ? (
        <EmployeeProfileModal
          user={user}
          onClose={() => setIsEmployeeProfileOpen(false)}
          onOpenPassword={() => {
            setIsEmployeeProfileOpen(false);
            setIsChangePasswordOpen(true);
          }}
          onOpenPhoto={() => {
            setIsEmployeeProfileOpen(false);
            setIsPhotoUploadOpen(true);
          }}
        />
      ) : null}
      {isChangePasswordOpen ? (
        <ChangePasswordModal
          onClose={() => setIsChangePasswordOpen(false)}
          onSubmit={async (currentPassword, newPassword, confirmPassword) => {
            await changePassword(currentPassword, newPassword, confirmPassword);
          }}
        />
      ) : null}
      {isPhotoUploadOpen ? (
        <PhotoUploadModal
          onClose={() => setIsPhotoUploadOpen(false)}
          onSubmit={async (file) => {
            await updateProfilePhoto(file);
          }}
        />
      ) : null}
    </div>
  );
};
