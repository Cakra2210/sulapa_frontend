import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  createAccount,
  deleteAccount,
  fetchAccounts,
  updateAccount
} from "@/features/accounts/api/accountApi";
import { fetchEmployees } from "@/features/employees/api/employeeApi";
import { ActionDropdown } from "@/shared/components/ActionDropdown";
import { Badge } from "@/shared/components/Badge";
import { ConfirmationDialog } from "@/shared/components/ConfirmationDialog";
import { DataTable } from "@/shared/components/DataTable";
import { FormModal } from "@/shared/components/FormModal";
import { InlineNotice } from "@/shared/components/InlineNotice";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { useToast } from "@/shared/components/ToastProvider";
import { AccountPayload, AccountRole, Employee, UserAccount } from "@/shared/types";
import {
  ACCOUNT_ROLES,
  ACCOUNT_ROLE_LABELS,
  DEFAULT_INITIAL_PASSWORD,
  getRoleTone,
  normalizeRoleMatrix
} from "@/shared/accountRoles";

const roleOptions: AccountRole[] = ACCOUNT_ROLES;

const initialForm: AccountPayload = {
  employeeId: 0,
  username: "",
  password: DEFAULT_INITIAL_PASSWORD,
  roleMatrix: ["pegawai"],
  isActive: true
};

export const AccountsPage = () => {
  const toast = useToast();
  const [accounts, setAccounts] = useState<UserAccount[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedAccount, setSelectedAccount] = useState<UserAccount | null>(null);
  const [form, setForm] = useState<AccountPayload>(initialForm);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isFormSubmitting, setIsFormSubmitting] = useState(false);
  const [accountToReset, setAccountToReset] = useState<UserAccount | null>(null);
  const [isResetting, setIsResetting] = useState(false);
  const [accountToDelete, setAccountToDelete] = useState<UserAccount | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    void loadData();
  }, []);

  useEffect(() => {
    if (selectedAccount) {
      setForm({
        employeeId: selectedAccount.employeeId,
        username: selectedAccount.username,
        password: "",
        roleMatrix: normalizeRoleMatrix(selectedAccount.roleMatrix),
        isActive: selectedAccount.isActive
      });
      return;
    }

    setForm(initialForm);
  }, [selectedAccount]);

  const employeeOptions = useMemo(() => {
    if (selectedAccount) {
      return employees;
    }

    const registeredEmployeeIds = new Set(accounts.map((item) => item.employeeId));
    return employees.filter((employee) => !registeredEmployeeIds.has(employee.id));
  }, [accounts, employees, selectedAccount]);

  const loadData = async () => {
    try {
      setIsLoading(true);
      setError("");

      const [accountData, employeeData] = await Promise.all([fetchAccounts(), fetchEmployees()]);
      setAccounts(Array.isArray(accountData) ? accountData : []);
      setEmployees(Array.isArray(employeeData) ? employeeData : []);
    } catch (err: any) {
      console.error(err);
      setAccounts([]);
      setEmployees([]);
      setError(err?.response?.data?.message || "Data akun pegawai belum dapat dimuat.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenAddForm = () => {
    setSelectedAccount(null);
    setForm(initialForm);
    setIsFormOpen(true);
  };

  const handleOpenEditForm = (account: UserAccount) => {
    setSelectedAccount(account);
    setIsFormOpen(true);
  };

  const handleCloseForm = () => {
    if (!isFormSubmitting) {
      setSelectedAccount(null);
      setForm(initialForm);
      setIsFormOpen(false);
    }
  };

  const handleSelectEmployee = (employeeId: number) => {
    const selectedEmployee = employees.find((item) => item.id === employeeId);

    setForm((prev) => ({
      ...prev,
      employeeId,
      username: selectedEmployee && (!selectedAccount || !prev.username) ? selectedEmployee.nip : prev.username
    }));
  };

  const handleToggleRole = (role: AccountRole) => {
    setForm((prev) => {
      const nextMatrix = prev.roleMatrix.includes(role)
        ? prev.roleMatrix.filter((item) => item !== role)
        : [...prev.roleMatrix, role];

      return {
        ...prev,
        roleMatrix: normalizeRoleMatrix(nextMatrix)
      };
    });
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setIsFormSubmitting(true);

    try {
      const payload = {
        ...form,
        roleMatrix: normalizeRoleMatrix(form.roleMatrix)
      };

      if (selectedAccount) {
        await updateAccount(selectedAccount.id, payload);
        toast.success("Akun diperbarui", `Akun ${form.username} berhasil diperbarui.`);
      } else {
        await createAccount(payload);
        toast.success("Akun ditambahkan", `Akun ${form.username} berhasil dibuat.`);
      }

      handleCloseForm();
      await loadData();
    } catch (err: any) {
      const message = err?.response?.data?.message || "Gagal menyimpan akun pegawai.";
      toast.error("Simpan akun gagal", message);
    } finally {
      setIsFormSubmitting(false);
    }
  };

  const handleConfirmResetPassword = async () => {
    if (!accountToReset) return;

    setIsResetting(true);
    try {
      await updateAccount(accountToReset.id, {
        employeeId: accountToReset.employeeId,
        username: accountToReset.username,
        password: DEFAULT_INITIAL_PASSWORD,
        roleMatrix: accountToReset.roleMatrix,
        isActive: accountToReset.isActive
      });
      await loadData();
      toast.success(
        "Password direset",
        `Password akun ${accountToReset.fullName} berhasil direset ke ${DEFAULT_INITIAL_PASSWORD}.`
      );
      setAccountToReset(null);
    } catch (err: any) {
      const message = err?.response?.data?.message || "Gagal mereset password akun.";
      toast.error("Reset password gagal", message);
    } finally {
      setIsResetting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!accountToDelete) return;

    setIsDeleting(true);
    try {
      await deleteAccount(accountToDelete.id);
      if (selectedAccount?.id === accountToDelete.id) {
        handleCloseForm();
      }
      await loadData();
      toast.success("Akun dihapus", `Akun ${accountToDelete.username} berhasil dihapus.`);
      setAccountToDelete(null);
    } catch (err: any) {
      const message = err?.response?.data?.message || "Gagal menghapus akun pegawai.";
      toast.error("Hapus akun gagal", message);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="page-stack">
      <SectionHeader
        title="Akun Pegawai"
        description="Setiap pegawai dapat memiliki beberapa role. Role aktif bisa dipilih dari area profil pada sidebar."
        badge="Akses Pengguna"
        meta="Kelola akun dan matriks role dari satu halaman yang ringkas."
        actions={
          <button className="button-primary" onClick={handleOpenAddForm}>
            Tambah Akun
          </button>
        }
      />

      {error ? (
        <InlineNotice
          tone="danger"
          title="Data akun belum dapat dimuat"
          actionLabel="Muat ulang"
          onAction={() => void loadData()}
        >
          {error}
        </InlineNotice>
      ) : null}

      <div className="notice-card">
        <strong>Aturan akun default</strong>
        <p>
          Pegawai baru otomatis dibuatkan akun dengan username sesuai NIP dan password awal <strong>{DEFAULT_INITIAL_PASSWORD}</strong>.
          Jika belum dipilih role lain, sistem otomatis memberi role <strong>Pegawai</strong>.
        </p>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <h3>Daftar Akun Pegawai</h3>
          <p>Total {accounts.length} akun terdaftar.</p>
        </div>

        <DataTable
          headers={["Pegawai", "Username", "Matriks Role", "Status", "Aksi"]}
          isLoading={isLoading}
          emptyMessage="Belum ada akun pegawai."
          errorMessage={error}
          onRetry={() => void loadData()}
          stickyHeader
        >
          {accounts.map((account) => (
            <tr key={account.id}>
              <td>
                <strong>{account.fullName}</strong>
                <div className="muted-text">{account.nip}</div>
                <div className="muted-text">{account.position}</div>
              </td>
              <td>{account.username}</td>
              <td>
                <div className="action-buttons">
                  {account.roleMatrix.map((role) => (
                    <Badge key={`${account.id}-${role}`} text={ACCOUNT_ROLE_LABELS[role]} tone={getRoleTone(role)} />
                  ))}
                </div>
              </td>
              <td>
                <Badge text={account.isActive ? "Aktif" : "Nonaktif"} tone={account.isActive ? "success" : "warning"} />
              </td>
              <td>
                <ActionDropdown
                  items={[
                    { label: "Ubah Akun", icon: "✎", tone: "primary", onClick: () => handleOpenEditForm(account) },
                    { label: "Reset Password", icon: "↻", onClick: () => setAccountToReset(account) },
                    { label: "Hapus Akun", icon: "🗑", tone: "danger", onClick: () => setAccountToDelete(account) }
                  ]}
                />
              </td>
            </tr>
          ))}
        </DataTable>
      </div>

      <FormModal
        open={isFormOpen}
        title={selectedAccount ? "Ubah Akun Pegawai" : "Tambah Akun Pegawai"}
        description="Pilih matriks role yang bisa dipakai user saat berpindah mode dari profil."
        onClose={handleCloseForm}
        isBlocking={isFormSubmitting}
        size="lg"
      >
        <form className="form-grid" onSubmit={(event) => void handleSubmit(event)}>
          <label>
            <span>Pegawai</span>
            <select value={form.employeeId} onChange={(event) => handleSelectEmployee(Number(event.target.value))} required>
              <option value={0}>Pilih pegawai</option>
              {employeeOptions.map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employee.fullName} | {employee.nip}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span>Username</span>
            <input
              type="text"
              value={form.username}
              onChange={(event) => setForm((prev) => ({ ...prev, username: event.target.value }))}
              required
            />
          </label>

          <label>
            <span>{selectedAccount ? "Password Baru" : "Password"}</span>
            <input
              type="text"
              value={form.password}
              onChange={(event) => setForm((prev) => ({ ...prev, password: event.target.value }))}
              placeholder={
                selectedAccount
                  ? `Kosongkan jika tidak diubah. Reset default: ${DEFAULT_INITIAL_PASSWORD}`
                  : `Password awal ${DEFAULT_INITIAL_PASSWORD}`
              }
              required={!selectedAccount}
            />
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
                const isActiveRole = form.roleMatrix.includes(role);
                return (
                  <label
                    key={role}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "10px",
                      padding: "12px 14px",
                      borderRadius: "14px",
                      border: isActiveRole ? "1px solid rgba(37, 99, 235, 0.35)" : "1px solid #dbe5f2",
                      background: isActiveRole ? "rgba(37, 99, 235, 0.08)" : "#f8fbff",
                      cursor: isFormSubmitting ? "not-allowed" : "pointer",
                      opacity: isFormSubmitting ? 0.7 : 1
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={isActiveRole}
                      onChange={() => handleToggleRole(role)}
                      disabled={isFormSubmitting}
                      style={{ width: "18px", height: "18px", accentColor: "#2563eb", flexShrink: 0 }}
                    />
                    <span style={{ margin: 0, fontWeight: 600, color: "#0f172a" }}>{ACCOUNT_ROLE_LABELS[role]}</span>
                  </label>
                );
              })}
            </div>
            <small className="helper-text">
              Role aktif dapat diganti dari menu profil. Sistem akan selalu memastikan role Pegawai tersedia sebagai mode dasar.
            </small>
          </div>

          <label className="field-full checkbox-field">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(event) => setForm((prev) => ({ ...prev, isActive: event.target.checked }))}
            />
            <span>Akun aktif</span>
          </label>

          <div className="form-actions">
            <button type="submit" className="button-primary" disabled={isFormSubmitting}>
              {isFormSubmitting ? "Menyimpan..." : selectedAccount ? "Simpan Perubahan" : "Simpan Akun"}
            </button>
            <button type="button" className="button-secondary" onClick={handleCloseForm} disabled={isFormSubmitting}>
              Batal
            </button>
          </div>
        </form>
      </FormModal>

      <ConfirmationDialog
        open={Boolean(accountToReset)}
        title="Reset password akun"
        description={
          accountToReset
            ? `Password akun ${accountToReset.fullName} akan direset ke password default ${DEFAULT_INITIAL_PASSWORD}.`
            : `Password akun akan direset ke password default ${DEFAULT_INITIAL_PASSWORD}.`
        }
        confirmLabel="Reset Password"
        cancelLabel="Batal"
        tone="danger"
        isLoading={isResetting}
        onClose={() => !isResetting && setAccountToReset(null)}
        onConfirm={handleConfirmResetPassword}
      >
        <div className="helper-text">
          Setelah reset, pengguna sebaiknya segera mengganti password saat login berikutnya.
        </div>
      </ConfirmationDialog>

      <ConfirmationDialog
        open={Boolean(accountToDelete)}
        title="Hapus akun pegawai"
        description={
          accountToDelete
            ? `Akun ${accountToDelete.username} milik ${accountToDelete.fullName} akan dihapus dari sistem.`
            : "Akun pegawai akan dihapus dari sistem."
        }
        confirmLabel="Hapus Akun"
        cancelLabel="Batal"
        tone="danger"
        isLoading={isDeleting}
        onClose={() => !isDeleting && setAccountToDelete(null)}
        onConfirm={handleConfirmDelete}
      >
        <div className="helper-text">
          Penghapusan akun tidak menghapus data pegawai, tetapi akses login akan hilang.
        </div>
      </ConfirmationDialog>
    </div>
  );
};
