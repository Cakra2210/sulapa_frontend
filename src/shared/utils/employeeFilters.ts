import { Employee } from "@/shared/types";

const normalizeEmploymentStatus = (value?: string | null) =>
  String(value || "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

export const isStudyAssignmentEmployee = (
  employee?: { employmentStatus?: string | null } | null
) => normalizeEmploymentStatus(employee?.employmentStatus) === "tugas belajar";

export const excludeStudyAssignmentEmployees = <T extends { employmentStatus?: string | null }>(
  employees: T[]
) => employees.filter((employee) => !isStudyAssignmentEmployee(employee));

export const buildAssessableEmployeeIdSet = (employees: Array<Pick<Employee, "id" | "employmentStatus">>) =>
  new Set(excludeStudyAssignmentEmployees(employees).map((employee) => Number(employee.id)));
