import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from "react";
import { AccountRole, Employee, EmployeeEducation, EmployeeGender, EmployeePayload, Position } from "@/shared/types";
import { ACCOUNT_ROLES, ACCOUNT_ROLE_LABELS, DEFAULT_INITIAL_PASSWORD, normalizeRoleMatrix } from "@/shared/accountRoles";

type EmployeeFormProps = {
  positions: Position[];
  onSubmit: (payload: EmployeePayload) => Promise<void>;
  selectedEmployee?: Employee | null;
  onCancelEdit?: () => void;
  hideHeader?: boolean;
  isSubmitting?: boolean;
  submitLabel?: string;
  cancelLabel?: string;
};

const roleOptions: AccountRole[] = ACCOUNT_ROLES;

const employmentOptions = ["PNS", "CPNS", "PPPK", "TB STIS di Sekolah Tinggi Ilmu Statistik"] as const;
const educationOptions: EmployeeEducation[] = ["SD/SMP", "SMA", "D3", "D4", "S1", "S2", "S3"];
const genderOptions: EmployeeGender[] = ["Laki-laki", "Perempuan"];
const rankGroupOptions = ["I/a", "I/b", "I/c", "I/d", "II/a", "II/b", "II/c", "II/d", "III/a", "III/b", "III/c", "III/d", "IV/a", "IV/b", "IV/c", "IV/d", "IV/e", "VII"] as const;
const activeOptions = [
  { value: "aktif", label: "Aktif" },
  { value: "tidak_aktif", label: "Tidak Aktif" }
] as const;

const initialState: EmployeePayload = {
  fullName: "",
  nip: "",
  oldNip: "",
  placeOfBirth: "",
  birthDate: "",
  gender: "",
  rankGroup: "",
  rankStartDate: "",
  email: "",
  education: "S1",
  diplomaDate: "",
  positionId: 0,
  employmentStatus: "PNS",
  activeStatus: "aktif",
  effectiveDate: "",
  username: "",
  password: DEFAULT_INITIAL_PASSWORD,
  roleMatrix: ["pegawai"],
  profilePhotoFile: null,
  profilePhotoPath: null,
  profilePhotoUrl: null,
  removeProfilePhoto: false
};

export const EmployeeForm = ({
  positions,
  onSubmit,
  selectedEmployee,
  onCancelEdit,
  hideHeader = false,
  isSubmitting = false,
  submitLabel,
  cancelLabel = "Batal"
}: EmployeeFormProps) => {
  const [form, setForm] = useState<EmployeePayload>(initialState);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const isEditMode = Boolean(selectedEmployee);

  useEffect(() => {
    if (selectedEmployee) {
      setForm({
        fullName: selectedEmployee.fullName,
        nip: selectedEmployee.nip,
        oldNip: selectedEmployee.oldNip || "",
        placeOfBirth: selectedEmployee.placeOfBirth || "",
        birthDate: selectedEmployee.birthDate || "",
        gender:
          selectedEmployee.gender === "Laki-laki" || selectedEmployee.gender === "Perempuan"
            ? selectedEmployee.gender
            : "",
        rankGroup: selectedEmployee.rankGroup || "",
        rankStartDate: selectedEmployee.rankStartDate || "",
        email: selectedEmployee.email || "",
        education:
          selectedEmployee.education === "SD/SMP" ||
          selectedEmployee.education === "SMA" ||
          selectedEmployee.education === "D3" ||
          selectedEmployee.education === "D4" ||
          selectedEmployee.education === "S1" ||
          selectedEmployee.education === "S2" ||
          selectedEmployee.education === "S3"
            ? selectedEmployee.education
            : "S1",
        diplomaDate: selectedEmployee.diplomaDate || "",
        positionId: selectedEmployee.positionId ?? 0,
        employmentStatus:
          selectedEmployee.employmentStatus === "PNS" ||
          selectedEmployee.employmentStatus === "CPNS" ||
          selectedEmployee.employmentStatus === "PPPK" ||
          selectedEmployee.employmentStatus === "Tugas Belajar"
            ? selectedEmployee.employmentStatus
            : "PNS",
        activeStatus:
          selectedEmployee.activeStatus === "tidak_aktif"
            ? "tidak_aktif"
            : "aktif",
        effectiveDate:
          selectedEmployee.activeStatus === "tidak_aktif"
            ? selectedEmployee.exitDate || ""
            : selectedEmployee.joinDate || "",
        username: selectedEmployee.accountUsername || selectedEmployee.nip,
        password: "",
        roleMatrix: normalizeRoleMatrix(selectedEmployee.accountRoleMatrix || []),
        profilePhotoFile: null,
        profilePhotoPath: selectedEmployee.profilePhotoPath || null,
        profilePhotoUrl: selectedEmployee.profilePhotoUrl || null,
        removeProfilePhoto: false
      });
      setPreviewUrl(selectedEmployee.profilePhotoUrl || selectedEmployee.profilePhotoPath || null);
      return;
    }

    setForm(initialState);
    setPreviewUrl(null);
  }, [selectedEmployee]);

  useEffect(() => {
    if (!form.profilePhotoFile) {
      if (form.removeProfilePhoto) {
        setPreviewUrl(null);
      }
      return;
    }

    const objectUrl = URL.createObjectURL(form.profilePhotoFile);
    setPreviewUrl(objectUrl);

    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [form.profilePhotoFile, form.removeProfilePhoto]);

  const dateLabel = useMemo(
    () => (form.activeStatus === "tidak_aktif" ? "Tanggal Keluar" : "Tanggal Bergabung"),
    [form.activeStatus]
  );

  const hasExistingPhoto = Boolean(form.profilePhotoUrl || form.profilePhotoPath);
  const hasPreviewPhoto = Boolean(previewUrl);

  const handlePhotoChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] || null;

    setForm((current) => ({
      ...current,
      profilePhotoFile: file,
      removeProfilePhoto: false
    }));

    if (!file && !hasExistingPhoto) {
      setPreviewUrl(null);
    }
  };

  const handleRemovePhoto = () => {
    setForm((current) => ({
      ...current,
      profilePhotoFile: null,
      profilePhotoUrl: null,
      profilePhotoPath: null,
      removeProfilePhoto: true
    }));
    setPreviewUrl(null);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    await onSubmit(form);

    if (!isEditMode) {
      setForm(initialState);
      setPreviewUrl(null);
    }
  };

  const photoLabel = hasExistingPhoto || form.profilePhotoFile
    ? "Ganti Foto "
    : "Upload Foto Profil";

  const toggleRoleMatrix = (role: AccountRole) => {
    setForm((current) => {
      const currentMatrix = normalizeRoleMatrix(current.roleMatrix);
      const nextMatrix = currentMatrix.includes(role)
        ? currentMatrix.filter((item) => item !== role)
        : [...currentMatrix, role];

      return {
        ...current,
        roleMatrix: normalizeRoleMatrix(nextMatrix)
      };
    });
  };

  const content = (
    <>
      {!hideHeader ? (
        <div className="panel-heading">
          <h3>{isEditMode ? "Ubah Pegawai" : "Tambah Pegawai"}</h3>
          <p>Lengkapi biodata pegawai, data kepegawaian, akun login, dan foto profil.</p>
        </div>
      ) : null}

      <form className="form-grid" onSubmit={handleSubmit}>
        <div
          className="field-full"
          style={{
            display: "grid",
            gap: "12px",
            padding: "14px",
            border: "1px solid #dbeafe",
            borderRadius: "18px",
            background: "#f8fbff"
          }}
        >
          <div>
            <strong>Foto Profil</strong>
            <p className="helper-text">
              Foto ini akan ditampilkan pada area profil sidebar aplikasi.
            </p>
          </div>

          <div style={{ display: "flex", gap: "16px", alignItems: "center", flexWrap: "wrap" }}>
            <div
              style={{
                width: "88px",
                height: "88px",
                borderRadius: "999px",
                overflow: "hidden",
                border: "1px solid #cbd5e1",
                background: "#ffffff",
                display: "grid",
                placeItems: "center",
                flexShrink: 0
              }}
            >
              {hasPreviewPhoto ? (
                <img
                  src={previewUrl || ""}
                  alt="Preview foto profil"
                  style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                />
              ) : (
                <span style={{ color: "#94a3b8", fontSize: "0.86rem" }}>Belum ada foto</span>
              )}
            </div>

            <div style={{ display: "grid", gap: "10px", minWidth: "240px", flex: "1 1 240px" }}>
              <label>
                <span>{photoLabel}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handlePhotoChange}
                  disabled={isSubmitting}
                />
              </label>
              <small className="helper-text">
                Format yang disarankan: JPG, PNG, atau WEBP. Maksimal 2 MB.
              </small>

              {hasPreviewPhoto ? (
                <div className="inline-actions">
                  <button
                    type="button"
                    className="button-secondary"
                    onClick={handleRemovePhoto}
                    disabled={isSubmitting}
                  >
                    Hapus Foto
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        <label>
          <span>Nama</span>
          <input
            type="text"
            value={form.fullName}
            onChange={(event) =>
              setForm((current) => ({ ...current, fullName: event.target.value }))
            }
            placeholder="Masukkan nama pegawai"
            required
          />
        </label>

        <label>
          <span>NIP</span>
          <input
            type="text"
            value={form.nip}
            onChange={(event) =>
              setForm((current) => ({ ...current, nip: event.target.value }))
            }
            placeholder="Masukkan NIP"
            required
          />
        </label>

        <label>
          <span>NIP Lama</span>
          <input
            type="text"
            value={form.oldNip}
            onChange={(event) =>
              setForm((current) => ({ ...current, oldNip: event.target.value }))
            }
            placeholder="Masukkan NIP lama jika ada"
          />
        </label>

        <label>
          <span>Tempat Lahir</span>
          <input
            type="text"
            value={form.placeOfBirth}
            onChange={(event) =>
              setForm((current) => ({ ...current, placeOfBirth: event.target.value }))
            }
            placeholder="Contoh: Makassar"
            required
          />
        </label>

        <label>
          <span>Tanggal Lahir</span>
          <input
            type="date"
            value={form.birthDate}
            onChange={(event) =>
              setForm((current) => ({ ...current, birthDate: event.target.value }))
            }
            required
          />
        </label>

        <label>
          <span>Jenis Kelamin</span>
          <select
            value={form.gender}
            onChange={(event) =>
              setForm((current) => ({ ...current, gender: event.target.value as EmployeeGender }))
            }
            required
          >
            <option value="">Pilih jenis kelamin</option>
            {genderOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>Golongan</span>
          <input
            list="rank-group-options"
            value={form.rankGroup}
            onChange={(event) =>
              setForm((current) => ({ ...current, rankGroup: event.target.value }))
            }
            placeholder="Contoh: III/b"
            required
          />
          <datalist id="rank-group-options">
            {rankGroupOptions.map((option) => (
              <option key={option} value={option} />
            ))}
          </datalist>
          <small className="helper-text">Gunakan golongan ASN dari I/a sampai IV/e. Opsi VII tersedia untuk data PPPK.</small>
        </label>

        <label>
          <span>TMT Golongan</span>
          <input
            type="date"
            value={form.rankStartDate}
            onChange={(event) =>
              setForm((current) => ({ ...current, rankStartDate: event.target.value }))
            }
          />
        </label>

        <label>
          <span>Email</span>
          <input
            type="email"
            value={form.email}
            onChange={(event) =>
              setForm((current) => ({ ...current, email: event.target.value }))
            }
            placeholder="nama@bps.go.id"
            required
          />
        </label>

        <label>
          <span>Pendidikan</span>
          <select
            value={form.education}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                education: event.target.value as EmployeeEducation
              }))
            }
            required
          >
            {educationOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
          <small className="helper-text">Pilihan yang tersedia: SD/SMP, SMA, D3, D4, S1, S2, dan S3.</small>
        </label>

        <label>
          <span>Tanggal Ijazah</span>
          <input
            type="date"
            value={form.diplomaDate}
            onChange={(event) =>
              setForm((current) => ({ ...current, diplomaDate: event.target.value }))
            }
          />
        </label>

        <label>
          <span>Nama Jabatan</span>
          <select
            value={form.positionId}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                positionId: Number(event.target.value)
              }))
            }
            required
          >
            <option value={0}>Pilih jabatan</option>
            {positions.map((position) => (
              <option key={position.id} value={position.id}>
                {position.name}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>Status Kepegawaian</span>
          <select
            value={form.employmentStatus}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                employmentStatus: event.target.value as EmployeePayload["employmentStatus"]
              }))
            }
            required
          >
            {employmentOptions.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>Status Aktif</span>
          <select
            value={form.activeStatus}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                activeStatus: event.target.value as "aktif" | "tidak_aktif"
              }))
            }
            required
          >
            {activeOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>{dateLabel}</span>
          <input
            type="date"
            value={form.effectiveDate}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                effectiveDate: event.target.value
              }))
            }
            required
          />
        </label>

        <label>
          <span>Username</span>
          <input
            type="text"
            value={form.username}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                username: event.target.value
              }))
            }
            placeholder="Masukkan username"
            required
          />
        </label>

        <label>
          <span>Password</span>
          <input
            type="password"
            value={form.password}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                password: event.target.value
              }))
            }
            placeholder={
              isEditMode
                ? "Kosongkan jika tidak ingin mengubah password"
                : `Password awal ${DEFAULT_INITIAL_PASSWORD}`
            }
            required={!isEditMode}
          />
          {!isEditMode ? (
            <small className="helper-text">Password awal akun baru mengikuti standar satker: <strong>{DEFAULT_INITIAL_PASSWORD}</strong>.</small>
          ) : null}
        </label>

        <div className="field-full">
          <span>Matriks Role</span>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
              gap: "10px",
              marginTop: "10px"
            }}
          >
            {roleOptions.map((role) => {
              const isActive = form.roleMatrix.includes(role);
              return (
                <label
                  key={role}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    padding: "12px 14px",
                    borderRadius: "14px",
                    border: isActive ? "1px solid rgba(37, 99, 235, 0.35)" : "1px solid #dbe5f2",
                    background: isActive ? "rgba(37, 99, 235, 0.08)" : "#f8fbff",
                    cursor: isSubmitting ? "not-allowed" : "pointer",
                    opacity: isSubmitting ? 0.7 : 1
                  }}
                >
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={() => toggleRoleMatrix(role)}
                    disabled={isSubmitting}
                    style={{ width: "18px", height: "18px", accentColor: "#2563eb", flexShrink: 0 }}
                  />
                  <span style={{ margin: 0, fontWeight: 600, color: "#0f172a" }}>{ACCOUNT_ROLE_LABELS[role]}</span>
                </label>
              );
            })}
          </div>
          <small className="helper-text">
            Pegawai bisa memiliki beberapa role sekaligus. Jika belum dipilih role lain, sistem otomatis memberi role Pegawai. Perpindahan role dilakukan dari menu profil di sidebar.
          </small>
        </div>

        <div className="form-actions">
          <button type="submit" className="button-primary" disabled={isSubmitting}>
            {isSubmitting
              ? "Menyimpan..."
              : submitLabel || (isEditMode ? "Simpan Perubahan" : "Simpan Pegawai")}
          </button>
          {onCancelEdit ? (
            <button
              type="button"
              className="button-secondary"
              onClick={onCancelEdit}
              disabled={isSubmitting}
            >
              {cancelLabel}
            </button>
          ) : null}
        </div>
      </form>
    </>
  );

  if (hideHeader) {
    return content;
  }

  return <div className="panel">{content}</div>;
};
