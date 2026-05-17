import type { KinerjaAssignmentRecord } from "@/shared/types";
import {
  clampMonitoringProgress,
  getMonitoringAssignmentLateDays,
  getMonitoringAssignmentStatusView,
  getMonitoringComparableTimestamp,
  getMonitoringOwnerName,
  isEmptyActivityMonitoringAssignment
} from "@/features/kinerja/utils/monitoringStatus";

export type MonitoringStatusKey = "berjalan" | "selesai" | "lewatDeadline" | "jeda" | "belumDimulai" | "kegiatanKosong";

export type MonitoringStatusCounts = Record<MonitoringStatusKey, number>;

export type MonitoringKpiSummary = {
  totalPenugasan: number;
  berjalan: number;
  selesai: number;
  lewatDeadline: number;
  jeda: number;
  kegiatanKosong?: number;
};

export type MonitoringOverdueAssignment = {
  id: number;
  title: string;
  owner: string;
  deadline: string | null;
  daysLate: number;
  progress: number;
  statusLabel: string;
};

export type MonitoringTopEmployee = {
  name: string;
  averageProgress: number;
  totalAssignments: number;
};

export type MonitoringDashboardSummary = {
  statusCounts: MonitoringStatusCounts;
  averageProgress: number;
  totalTarget: number;
  totalRealisasi: number;
  realizationPercentage: number;
  sparklineValues: number[];
  overdueAssignments: MonitoringOverdueAssignment[];
  topEmployees: MonitoringTopEmployee[];
};

export const emptyMonitoringStatusCounts: MonitoringStatusCounts = {
  berjalan: 0,
  selesai: 0,
  lewatDeadline: 0,
  jeda: 0,
  belumDimulai: 0,
  kegiatanKosong: 0
};

export const emptyMonitoringKpiSummary: MonitoringKpiSummary = {
  totalPenugasan: 0,
  berjalan: 0,
  selesai: 0,
  lewatDeadline: 0,
  jeda: 0,
  kegiatanKosong: 0
};

export const emptyMonitoringDashboardSummary: MonitoringDashboardSummary = {
  statusCounts: emptyMonitoringStatusCounts,
  averageProgress: 0,
  totalTarget: 0,
  totalRealisasi: 0,
  realizationPercentage: 0,
  sparklineValues: [],
  overdueAssignments: [],
  topEmployees: []
};

export const mapAssignmentsToMonitoringDashboardSummary = (
  records: KinerjaAssignmentRecord[],
  averageProgressFromSummary: number,
  todayTimestamp: number,
  fallbackPausedCount: number
): MonitoringDashboardSummary => {
  const statusCounts: MonitoringStatusCounts = { ...emptyMonitoringStatusCounts };
  let totalProgress = 0;

  records.forEach((item) => {
    const progress = clampMonitoringProgress(item.progress);
    const statusView = getMonitoringAssignmentStatusView(item, todayTimestamp);
    totalProgress += progress;

    if (isEmptyActivityMonitoringAssignment(item)) {
      statusCounts.kegiatanKosong += 1;
    }

    if (statusView.label === "Selesai") {
      statusCounts.selesai += 1;
      return;
    }

    if (statusView.label === "Terlambat") {
      statusCounts.lewatDeadline += 1;
      return;
    }

    if (statusView.label === "Jeda") {
      statusCounts.jeda += 1;
      return;
    }

    if (statusView.label === "Belum Dimulai") {
      statusCounts.belumDimulai += 1;
      return;
    }

    statusCounts.berjalan += 1;
  });

  if (!records.length && fallbackPausedCount > 0) {
    statusCounts.jeda = fallbackPausedCount;
  }

  const averageProgress = records.length ? totalProgress / records.length : clampMonitoringProgress(averageProgressFromSummary);
  const totalTarget = records.length;
  const totalRealisasi = records.reduce((total, item) => total + clampMonitoringProgress(item.progress) / 100, 0);
  const realizationPercentage = totalTarget > 0 ? (totalRealisasi / totalTarget) * 100 : averageProgress;
  const sparklineValues = [...records]
    .sort((first, second) => {
      const firstTimestamp = getMonitoringComparableTimestamp(first.updatedAt || first.endDate || first.startDate) ?? 0;
      const secondTimestamp = getMonitoringComparableTimestamp(second.updatedAt || second.endDate || second.startDate) ?? 0;
      return firstTimestamp - secondTimestamp;
    })
    .slice(-10)
    .map((item) => clampMonitoringProgress(item.progress));

  const overdueAssignments = records
    .filter((item) => getMonitoringAssignmentStatusView(item, todayTimestamp).label === "Terlambat")
    .map((item) => ({
      id: item.id,
      title: item.title || item.activityName || "Penugasan tanpa judul",
      owner: getMonitoringOwnerName(item.employeeName, item.teamName),
      deadline: item.endDate,
      daysLate: getMonitoringAssignmentLateDays(item, todayTimestamp),
      progress: clampMonitoringProgress(item.progress),
      statusLabel: "Terlambat"
    }))
    .sort((first, second) => second.daysLate - first.daysLate || first.title.localeCompare(second.title))
    .slice(0, 5);

  const employeeMap = new Map<string, { totalProgress: number; totalAssignments: number }>();
  records.forEach((item) => {
    const name = item.employeeName?.trim() || "Pegawai tidak tersedia";
    const current = employeeMap.get(name) || { totalProgress: 0, totalAssignments: 0 };
    current.totalProgress += clampMonitoringProgress(item.progress);
    current.totalAssignments += 1;
    employeeMap.set(name, current);
  });

  const topEmployees = Array.from(employeeMap.entries())
    .map(([name, value]) => ({
      name,
      averageProgress: value.totalAssignments ? value.totalProgress / value.totalAssignments : 0,
      totalAssignments: value.totalAssignments
    }))
    .sort((first, second) => second.averageProgress - first.averageProgress || second.totalAssignments - first.totalAssignments)
    .slice(0, 5);

  return {
    statusCounts,
    averageProgress,
    totalTarget,
    totalRealisasi,
    realizationPercentage,
    sparklineValues,
    overdueAssignments,
    topEmployees
  };
};

export const mapAssignmentsToMonitoringKpiSummary = (
  totalRecords: number,
  recordsLength: number,
  completedRecords: number,
  dashboardData: MonitoringDashboardSummary
): MonitoringKpiSummary => ({
  totalPenugasan: totalRecords || recordsLength,
  berjalan: dashboardData.statusCounts.berjalan,
  selesai: dashboardData.statusCounts.selesai || completedRecords,
  lewatDeadline: dashboardData.statusCounts.lewatDeadline,
  jeda: dashboardData.statusCounts.jeda,
  kegiatanKosong: dashboardData.statusCounts.kegiatanKosong
});
