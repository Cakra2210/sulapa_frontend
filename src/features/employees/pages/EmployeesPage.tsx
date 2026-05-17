import { useEffect, useState } from "react";
import {
  createEmployee,
  deleteEmployee,
  fetchEmployees,
  updateEmployee
} from "@/features/employees/api/employeeApi";
import { EmployeeForm } from "@/features/employees/components/EmployeeForm";
import { EmployeeManagementDashboardPanel } from "@/features/employees/components/EmployeeManagementDashboardPanel";
import { fetchPositions } from "@/features/references/api/referenceApi";
import { Badge } from "@/shared/components/Badge";
import { ACCOUNT_ROLE_LABELS, getRoleTone, normalizeRoleMatrix } from "@/shared/accountRoles";
import { ConfirmationDialog } from "@/shared/components/ConfirmationDialog";
import { DataTable } from "@/shared/components/DataTable";
import { ActionDropdown } from "@/shared/components/ActionDropdown";
import { FormModal } from "@/shared/components/FormModal";
import { InlineNotice } from "@/shared/components/InlineNotice";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { useToast } from "@/shared/components/ToastProvider";
import { Employee, EmployeePayload, Position } from "@/shared/types";
import { formatDate } from "@/shared/utils/format";

const renderDate = (value?: string | null) => {
  if (!value) return "-";
  return formatDate(value);
};

const renderAvatar = (employee: Employee) => {
  if (employee.profilePhotoUrl || employee.profilePhotoPath) {
    return (
      <img
        src={employee.profilePhotoUrl || employee.profilePhotoPath || ""}
        alt={`Foto ${employee.fullName}`}
        style={{
          width: "36px",
          height: "36px",
          borderRadius: "999px",
          objectFit: "cover",
          display: "block",
          flexShrink: 0
        }}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      style={{
        width: "36px",
        height: "36px",
        borderRadius: "999px",
        background: "#e2e8f0",
        color: "#475569",
        display: "grid",
        placeItems: "center",
        fontSize: "0.82rem",
        fontWeight: 700,
        flexShrink: 0
      }}
    >
      {employee.fullName.slice(0, 1).toUpperCase()}
    </div>
  );
};

export const EmployeesPage = () => {
  const toast = useToast();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [positions, setPositions] = useState<Position[]>([]);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isFormSubmitting, setIsFormSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [employeeToDelete, setEmployeeToDelete] = useState<Employee | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [dashboardRefreshSignal, setDashboardRefreshSignal] = useState(0);

  useEffect(() => {
    void loadData();
  }, []);

  const loadData = async () => {
    try {
      setIsLoading(true);
      setErrorMessage("");

      const [employeeData, positionData] = await Promise.all([
        fetchEmployees(),
        fetchPositions()
      ]);

      setEmployees(Array.isArray(employeeData) ? employeeData : []);
      setPositions(Array.isArray(positionData) ? positionData : []);
    } catch (error: any) {
      console.error(error);
      setEmployees([]);
      setPositions([]);
      setErrorMessage(
        error?.response?.data?.message || "Data pegawai belum dapat dimuat sepenuhnya."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenAddForm = () => {
    setSelectedEmployee(null);
    setIsFormOpen(true);
  };

  const handleOpenEditForm = (employee: Employee) => {
    setSelectedEmployee(employee);
    setIsFormOpen(true);
  };

  const handleCloseForm = () => {
    if (!isFormSubmitting) {
      setSelectedEmployee(null);
      setIsFormOpen(false);
    }
  };

  const handleSubmit = async (payload: EmployeePayload) => {
    setIsFormSubmitting(true);
    try {
      if (selectedEmployee) {
        await updateEmployee(selectedEmployee.id, payload);
        toast.success("Pegawai diperbarui", `${payload.fullName} berhasil diperbarui.`);
      } else {
        await createEmployee(payload);
        toast.success("Pegawai ditambahkan", `${payload.fullName} berhasil ditambahkan.`);
      }

      handleCloseForm();
      await loadData();
      setDashboardRefreshSignal((value) => value + 1);
    } catch (error: any) {
      const message =
        error?.response?.data?.message || "Gagal menyimpan data pegawai.";
      toast.error("Simpan pegawai gagal", message);
    } finally {
      setIsFormSubmitting(false);
    }
  };

  const handleDeleteRequest = (employee: Employee) => {
    setEmployeeToDelete(employee);
  };

  const handleCloseDeleteDialog = () => {
    if (!isDeleting) {
      setEmployeeToDelete(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!employeeToDelete) return;

    setIsDeleting(true);
    try {
      await deleteEmployee(employeeToDelete.id);

      if (selectedEmployee?.id === employeeToDelete.id) {
        handleCloseForm();
      }

      await loadData();
      setDashboardRefreshSignal((value) => value + 1);
      toast.success("Pegawai dinonaktifkan", `${employeeToDelete.fullName} berhasil dinonaktifkan.`);
      setEmployeeToDelete(null);
    } catch (error: any) {
      const message =
        error?.response?.data?.message || "Gagal menghapus data pegawai.";
      toast.error("Hapus pegawai gagal", message);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="page-stack">
      <SectionHeader
        title="Manajemen Pegawai"
        description="Kelola data pegawai, jabatan, status kepegawaian, status aktif, dan akun login."
        badge="Data Master Pegawai"
        meta="Kelola identitas pegawai, status kepegawaian, dan akun login dalam satu halaman."
        actions={
          <button className="button-primary" onClick={handleOpenAddForm}>
            Tambah Pegawai
          </button>
        }
      />

      <EmployeeManagementDashboardPanel refreshSignal={dashboardRefreshSignal} />

      {errorMessage ? (
        <InlineNotice
          tone="danger"
          title="Data pegawai belum dapat dimuat"
          actionLabel="Muat ulang"
          onAction={() => void loadData()}
        >
          {errorMessage}
        </InlineNotice>
      ) : null}

      <div className="panel">
        <div className="panel-heading">
          <h3>Daftar Pegawai</h3>
          <p>Total {employees.length} pegawai terdaftar.</p>
        </div>

        <DataTable
          headers={[
            "Nama",
            "NIP",
            "Jabatan",
            "Status Kepegawaian",
            "Status Aktif",
            "Tanggal",
            "Username",
            "Matriks Role",
            "Aksi"
          ]}
          isLoading={isLoading}
          emptyMessage="Belum ada data pegawai."
          errorMessage={errorMessage}
          onRetry={() => void loadData()}
          stickyHeader
        >
          {employees.map((employee) => (
            <tr key={employee.id}>
              <td>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  {renderAvatar(employee)}
                  <div>{employee.fullName}</div>
                </div>
              </td>
              <td>{employee.nip}</td>
              <td>{employee.positionName || employee.position || "-"}</td>
              <td>
                <Badge text={employee.employmentStatus} tone="neutral" />
              </td>
              <td>
                <Badge
                  text={employee.activeStatus === "tidak_aktif" ? "Tidak Aktif" : "Aktif"}
                  tone={employee.activeStatus === "tidak_aktif" ? "warning" : "success"}
                />
              </td>
              <td>{renderDate(employee.effectiveDate)}</td>
              <td>{employee.accountUsername || "-"}</td>
              <td>
                <div className="action-buttons">
                  {normalizeRoleMatrix(employee.accountRoleMatrix || []).map((role) => (
                    <Badge key={`${employee.id}-${role}`} text={ACCOUNT_ROLE_LABELS[role]} tone={getRoleTone(role)} />
                  ))}
                </div>
              </td>
              <td>
                <ActionDropdown
                  items={[
                    {
                      label: "Ubah Data",
                      icon: "✎",
                      tone: "primary",
                      onClick: () => handleOpenEditForm(employee)
                    },
                    {
                      label: employee.activeStatus === "tidak_aktif" ? "Sudah Nonaktif" : "Nonaktifkan",
                      icon: "⊘",
                      tone: "danger",
                      disabled: employee.activeStatus === "tidak_aktif",
                      onClick: () => handleDeleteRequest(employee)
                    }
                  ]}
                />
              </td>
            </tr>
          ))}
        </DataTable>
      </div>

      <FormModal
        open={isFormOpen}
        title={selectedEmployee ? "Ubah Pegawai" : "Tambah Pegawai"}
        description="Lengkapi data pegawai, jabatan, status aktif, dan akun login."
        onClose={handleCloseForm}
        isBlocking={isFormSubmitting}
        size="xl"
      >
        <EmployeeForm
          positions={positions}
          onSubmit={handleSubmit}
          selectedEmployee={selectedEmployee}
          onCancelEdit={handleCloseForm}
          hideHeader
          isSubmitting={isFormSubmitting}
        />
      </FormModal>

      <ConfirmationDialog
        open={Boolean(employeeToDelete)}
        title="Nonaktifkan data pegawai"
        description={
          employeeToDelete
            ? `Data pegawai ${employeeToDelete.fullName} akan dinonaktifkan. Riwayat kinerja, logbook, dan penugasan tetap disimpan.`
            : "Data pegawai akan dinonaktifkan. Riwayat kinerja, logbook, dan penugasan tetap disimpan."
        }
        confirmLabel="Nonaktifkan Pegawai"
        cancelLabel="Batal"
        tone="danger"
        isLoading={isDeleting}
        onClose={handleCloseDeleteDialog}
        onConfirm={handleConfirmDelete}
      >
        <div className="helper-text">
          Data tidak dihapus fisik agar relasi akun, logbook, penugasan, dan evaluasi tetap aman.
        </div>
      </ConfirmationDialog>
    </div>
  );
};
