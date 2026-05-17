import { api } from "@/shared/api/client";
import { ApiResponse } from "@/shared/types";

export type EmployeeImportRow = {
  rowNumber: number;
  nip: string;
  fullName: string;
  oldNip: string;
  placeOfBirth: string;
  birthDate: string | null;
  gender: string | null;
  rankGroup: string;
  rankStartDate: string | null;
  email: string;
  education: string;
  educationMajor: string;
  diplomaDate: string | null;
  cpnsStartDate: string | null;
  pnsStartDate: string | null;
  startPositionDate: string | null;
  positionName: string;
  employmentStatus: string;
  activeStatus: "aktif" | "tidak_aktif";
  joinDate: string | null;
  religion: string;
  phone: string;
  address: string;
  username: string;
  valid: boolean;
  action: "create" | "update" | "skip";
  errors: string[];
  warnings: string[];
};
export type EmployeeImportPreview = { fileName: string; headers: string[]; rows: EmployeeImportRow[]; summary: { totalRows: number; validRows: number; invalidRows: number; createRows: number; updateRows: number; skippedRows: number }; passwordPolicy: string };
export type EmployeeImportCommitResult = { inserted: number; updated: number; failed: number; errors: Array<{ rowNumber: number; message: string }> };

export const previewEmployeeImport = async (file: File) => {
  const formData = new FormData();
  formData.append("file", file);
  const response = await api.post<ApiResponse<EmployeeImportPreview>>("/database-import/employees/preview", formData, { headers: { "Content-Type": "multipart/form-data" } });
  return response.data.data;
};

export const commitEmployeeImport = async (rows: EmployeeImportRow[], resetExistingPasswords: boolean) => {
  const response = await api.post<ApiResponse<EmployeeImportCommitResult>>("/database-import/employees/commit", { rows, resetExistingPasswords });
  return response.data;
};
