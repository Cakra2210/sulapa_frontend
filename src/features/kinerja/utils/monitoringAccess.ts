export type MonitoringRole = string | null | undefined;

export const normalizeMonitoringRole = (role: MonitoringRole) =>
  String(role || "")
    .trim()
    .toLowerCase();

export const isMonitoringEmployeeRole = (role: MonitoringRole) => normalizeMonitoringRole(role) === "pegawai";

export const canManageMonitoringData = (role: MonitoringRole) => {
  const normalizedRole = normalizeMonitoringRole(role);

  return Boolean(normalizedRole && normalizedRole !== "pegawai");
};

export const canEditMonitoringAssignment = (role: MonitoringRole) => canManageMonitoringData(role);

export const canValidateMonitoringEvidence = (role: MonitoringRole) => canManageMonitoringData(role);

export const canExportMonitoringData = (role: MonitoringRole) => Boolean(normalizeMonitoringRole(role));
