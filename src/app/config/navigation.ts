import { AccountRole } from "@/shared/types";

export type NavigationItem = {
  path: string;
  label: string;
  allowedRoles?: AccountRole[];
};

export type NavigationSection = {
  label: string;
  items: NavigationItem[];
  allowedRoles?: AccountRole[];
};

export const allAccessRoles: AccountRole[] = [
  "super_admin",
  "admin_satker",
  "kepala_satker",
  "kasubbag_umum",
  "ketua_tim",
  "pejabat_penilai",
  "pegawai",
  "reviewer"
];

export const configurationAccessRoles: AccountRole[] = ["super_admin", "admin_satker"];
export const planningAccessRoles: AccountRole[] = [
  "super_admin",
  "admin_satker",
  "kepala_satker",
  "kasubbag_umum",
  "ketua_tim",
  "pejabat_penilai",
  "reviewer"
];
export const automationAccessRoles: AccountRole[] = ["super_admin", "admin_satker"];
export const monitoringAccessRoles: AccountRole[] = [
  "super_admin",
  "admin_satker",
  "kepala_satker",
  "kasubbag_umum",
  "ketua_tim",
  "pejabat_penilai",
  "pegawai",
  "reviewer"
];
export const workspaceManagementAccessRoles: AccountRole[] = [
  "super_admin",
  "admin_satker",
  "kepala_satker",
  "kasubbag_umum",
  "ketua_tim",
  "pejabat_penilai",
  "reviewer"
];
export const activityAccessRoles: AccountRole[] = workspaceManagementAccessRoles;
export const assignmentAccessRoles: AccountRole[] = workspaceManagementAccessRoles;
export const policyAccessRoles: AccountRole[] = ["super_admin", "admin_satker", "kepala_satker", "reviewer"];
export const evaluationAccessRoles: AccountRole[] = [
  "super_admin",
  "admin_satker",
  "kepala_satker",
  "kasubbag_umum",
  "ketua_tim",
  "pejabat_penilai",
  "reviewer"
];
export const analyticsAccessRoles: AccountRole[] = [
  "super_admin",
  "admin_satker",
  "kepala_satker",
  "kasubbag_umum",
  "ketua_tim",
  "pejabat_penilai",
  "reviewer"
];
export const securityAccessRoles: AccountRole[] = ["super_admin"];
export const systemSettingsAccessRoles: AccountRole[] = Array.from(new Set([
  ...configurationAccessRoles,
  ...policyAccessRoles,
  ...automationAccessRoles,
  ...securityAccessRoles
]));
export const hrFollowUpAccessRoles: AccountRole[] = [
  "super_admin",
  "admin_satker",
  "kepala_satker",
  "kasubbag_umum",
  "pejabat_penilai",
  "reviewer"
];
export const bpsAccessRoles: AccountRole[] = allAccessRoles;

export const bpsLeadershipRoles: AccountRole[] = [
  "super_admin",
  "admin_satker",
  "kepala_satker",
  "kasubbag_umum",
  "ketua_tim",
  "pejabat_penilai",
  "reviewer"
];
export const employeeManagementAccessRoles: AccountRole[] = allAccessRoles;
export const employeeAssessment360AccessRoles: AccountRole[] = allAccessRoles;
export const employeeDynamicTableAccessRoles: AccountRole[] = allAccessRoles;
export const managementAccessRoles: AccountRole[] = allAccessRoles;

export const hasRoleAccess = (currentRole: AccountRole, allowedRoles?: AccountRole[]) =>
  !allowedRoles || allowedRoles.includes(currentRole);

export const filterSectionsByRole = (
  sections: NavigationSection[],
  currentRole: AccountRole
): NavigationSection[] =>
  sections
    .filter((section) => hasRoleAccess(currentRole, section.allowedRoles))
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => hasRoleAccess(currentRole, item.allowedRoles))
    }))
    .filter((section) => section.items.length > 0);

export const kinerjaSections: NavigationSection[] = [
  {
    label: "Ruang Kerja",
    items: [
      { path: "/kinerja/assignment", label: "Penugasan", allowedRoles: assignmentAccessRoles },
      { path: "/kinerja/logbook", label: "Aktivitas", allowedRoles: activityAccessRoles },
      { path: "/kinerja/operasional", label: "Ruang Kerja Terpadu", allowedRoles: allAccessRoles },
      { path: "/kinerja/evidence", label: "Bukti Dukung", allowedRoles: allAccessRoles },
      { path: "/kinerja/activity-report", label: "Laporan Aktivitas", allowedRoles: allAccessRoles }
    ]
  },
  {
    label: "Perencanaan",
    allowedRoles: planningAccessRoles,
    items: [
      { path: "/kinerja/planning/iku-satker", label: "Rencana Satker", allowedRoles: planningAccessRoles },
      { path: "/kinerja/planning/iki", label: "Rencana Pegawai", allowedRoles: planningAccessRoles },
      { path: "/kinerja/planning/initial-dialogs", label: "Dialog & Target", allowedRoles: planningAccessRoles }
    ]
  },
  {
    label: "Monitoring & Evaluasi",
    items: [
      { path: "/kinerja/monitoring", label: "Monitoring Terpadu", allowedRoles: monitoringAccessRoles },
      { path: "/kinerja/evaluation", label: "Penilaian Kinerja", allowedRoles: evaluationAccessRoles },
      { path: "/kinerja/analytics/executive", label: "Analitik & Tindak Lanjut", allowedRoles: analyticsAccessRoles }
    ]
  }
];

export const employeeManagementSections: NavigationSection[] = [
  {
    label: "Penilaian Pegawai",
    items: [
      { path: "/employee-management/rankings", label: "Rangking", allowedRoles: employeeManagementAccessRoles },
      { path: "/employee-management/evaluations", label: "Penilaian Kinerja", allowedRoles: employeeManagementAccessRoles },
      { path: "/employee-management/berakhlak-360", label: "Penilaian 360 BerAKHLAK", allowedRoles: employeeAssessment360AccessRoles },
      { path: "/employee-management/attendance-assessment", label: "Penilaian Kehadiran", allowedRoles: employeeManagementAccessRoles }
    ]
  },
  {
    label: "Pengembangan",
    allowedRoles: employeeManagementAccessRoles,
    items: [
      { path: "/employee-management/competency-development", label: "Pengembangan Kompetensi", allowedRoles: employeeManagementAccessRoles }
    ]
  },
  {
    label: "Database",
    allowedRoles: employeeDynamicTableAccessRoles,
    items: [
      { path: "/employee-management/dynamic-tables", label: "Tabel Dinamis", allowedRoles: employeeDynamicTableAccessRoles }
    ]
  }
];

export const configurationSections: NavigationSection[] = [
  {
    label: "Data Pegawai dan Akses",
    allowedRoles: configurationAccessRoles,
    items: [
      { path: "/configuration/employees", label: "Pegawai", allowedRoles: configurationAccessRoles },
      { path: "/configuration/database-import", label: "Import Excel", allowedRoles: configurationAccessRoles },
      { path: "/configuration/accounts", label: "Akun Pegawai", allowedRoles: configurationAccessRoles },
      { path: "/configuration/positions", label: "Manajemen Jabatan", allowedRoles: configurationAccessRoles }
    ]
  },
  {
    label: "Master Data Kinerja",
    allowedRoles: configurationAccessRoles,
    items: [
      { path: "/kinerja/teams", label: "Tim Kerja", allowedRoles: configurationAccessRoles },
      { path: "/configuration/indicators", label: "Indikator Kinerja", allowedRoles: configurationAccessRoles },
      { path: "/configuration/activities", label: "Kegiatan", allowedRoles: configurationAccessRoles },
      { path: "/configuration/kinerja-periods", label: "Periode Kinerja", allowedRoles: configurationAccessRoles },
      { path: "/configuration/kinerja-units", label: "Satuan", allowedRoles: configurationAccessRoles },
      { path: "/configuration/activity-categories", label: "Kategori Aktivitas", allowedRoles: configurationAccessRoles },
      { path: "/configuration/holidays", label: "Hari Libur", allowedRoles: configurationAccessRoles }
    ]
  },
  {
    label: "Aturan dan Otomatisasi Kinerja",
    allowedRoles: systemSettingsAccessRoles,
    items: [
      { path: "/kinerja/policies", label: "Kebijakan Penilaian", allowedRoles: policyAccessRoles },
      { path: "/kinerja/policy-formulas", label: "Formula Penilaian", allowedRoles: policyAccessRoles },
      { path: "/kinerja/predicates", label: "Predikat Kinerja", allowedRoles: policyAccessRoles },
      { path: "/kinerja/automation/evaluator-mappings", label: "Pemetaan Penilai", allowedRoles: automationAccessRoles },
      { path: "/kinerja/automation", label: "Otomatisasi Kinerja", allowedRoles: automationAccessRoles }
    ]
  },
  {
    label: "Keamanan dan Audit",
    allowedRoles: securityAccessRoles,
    items: [
      { path: "/kinerja/security/audit-trail", label: "Audit Trail", allowedRoles: securityAccessRoles },
      { path: "/kinerja/security/access-matrix", label: "Matriks Akses", allowedRoles: securityAccessRoles },
      { path: "/kinerja/security/settings", label: "Pengaturan Keamanan", allowedRoles: securityAccessRoles },
      { path: "/kinerja/security/backups", label: "Backup dan Restore", allowedRoles: securityAccessRoles },
      { path: "/kinerja/security/session-logs", label: "Log Sesi", allowedRoles: securityAccessRoles }
    ]
  }
];
