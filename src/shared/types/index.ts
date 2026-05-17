export type DashboardTotals = {
  totalEmployees: number;
  totalEvaluations: number;
  averageScore: number;
};

export type DashboardTopEmployee = {
  id: number;
  nip: string;
  full_name: string;
  position: string;
  department: string;
  average_score: number;
};

export type DashboardDepartmentSummary = {
  department: string;
  total_employees: number;
  average_score: number;
};

export type DashboardResponse = {
  totals: DashboardTotals;
  topEmployees: DashboardTopEmployee[];
  departmentSummary: DashboardDepartmentSummary[];
};

export type Department = {
  id: number;
  name: string;
};

export type Position = {
  id: number;
  name: string;
  totalPositions: number;
  createdAt?: string;
};

export type PositionPayload = {
  name: string;
  totalPositions: number;
};

export type PerformanceIndicator = {
  id: number;
  teamId: number | null;
  teamName: string;
  name: string;
  createdAt?: string;
};

export type PerformanceIndicatorPayload = {
  teamId: number;
  name: string;
};

export type PerformanceActivityCategory =
  | "persiapan"
  | "pendataan"
  | "pengolahan"
  | "diseminasi"
  | "laporan"
  | "evaluasi";

export type PerformanceActivity = {
  id: number;
  indicatorId: number;
  indicatorName: string;
  teamId: number | null;
  teamName: string;
  name: string;
  category: PerformanceActivityCategory | string;
  startDate: string;
  endDate: string;
  target: string;
  unit: string;
  note: string;
  createdAt?: string;
};

export type PerformanceActivityPayload = {
  indicatorId: number;
  name: string;
  category: PerformanceActivityCategory | string;
  startDate: string;
  endDate: string;
  target: string;
  unit: string;
  note: string;
};


export type KinerjaPeriodType = "tahunan" | "semester" | "triwulan" | "bulanan";
export type KinerjaPeriodStatus = "draft" | "aktif" | "ditutup" | "arsip";
export type ReferenceArchiveStatus = "aktif" | "arsip";

export type KinerjaPeriod = {
  id: number;
  tahun: number;
  namaPeriode: string;
  jenisPeriode: KinerjaPeriodType;
  tanggalMulai: string;
  tanggalSelesai: string;
  status: KinerjaPeriodStatus | string;
};

export type KinerjaPeriodPayload = {
  tahun: number;
  namaPeriode: string;
  jenisPeriode: KinerjaPeriodType;
  tanggalMulai: string;
  tanggalSelesai: string;
  status: KinerjaPeriodStatus;
};

export type KinerjaUnit = {
  id: number;
  namaSatuan: string;
  keterangan?: string | null;
  status: ReferenceArchiveStatus | string;
};

export type KinerjaUnitPayload = {
  namaSatuan: string;
  keterangan: string;
  status: ReferenceArchiveStatus;
};

export type ActivityCategory = {
  id: number;
  kode: string;
  namaKategori: string;
  urutan: number;
  status: ReferenceArchiveStatus | string;
};

export type ActivityCategoryPayload = {
  kode: string;
  namaKategori: string;
  urutan: number;
  status: ReferenceArchiveStatus;
};

export type Period = {
  id: number;
  name: string;
  startDate: string;
  endDate: string;
  status: string;
};

export type Criterion = {
  id: number;
  code: string;
  name: string;
  weight: number;
};

export type AccountRole = "super_admin" | "admin_satker" | "kepala_satker" | "kasubbag_umum" | "ketua_tim" | "pejabat_penilai" | "pegawai" | "reviewer";

export type EmployeeEducation = "SD/SMP" | "SMA" | "D3" | "D4" | "S1" | "S2" | "S3";

export type EmployeeGender = "Laki-laki" | "Perempuan";

export type Employee = {
  id: number;
  nip: string;
  fullName: string;
  oldNip?: string | null;
  placeOfBirth?: string | null;
  birthDate?: string | null;
  gender?: EmployeeGender | string | null;
  rankGroup?: string | null;
  rankStartDate?: string | null;
  email?: string | null;
  education?: EmployeeEducation | string | null;
  diplomaDate?: string | null;
  positionId?: number | null;
  positionName?: string | null;
  position: string;
  employmentStatus: "PNS" | "CPNS" | "PPPK" | string;
  activeStatus: "aktif" | "tidak_aktif" | string;
  joinDate?: string | null;
  exitDate?: string | null;
  effectiveDate?: string | null;
  departmentId?: number | null;
  departmentName?: string | null;
  accountRole?: AccountRole | null;
  accountRoleMatrix?: AccountRole[] | null;
  accountUsername?: string | null;
  accountActive?: number | boolean | null;
  profilePhotoPath?: string | null;
  profilePhotoUrl?: string | null;
};

export type EmployeePayload = {
  fullName: string;
  nip: string;
  oldNip: string;
  placeOfBirth: string;
  birthDate: string;
  gender: EmployeeGender | "";
  rankGroup: string;
  rankStartDate: string;
  email: string;
  education: EmployeeEducation;
  diplomaDate: string;
  positionId: number;
  employmentStatus: "PNS" | "CPNS" | "PPPK" | "Tugas Belajar";
  activeStatus: "aktif" | "tidak_aktif";
  effectiveDate: string;
  username: string;
  password: string;
  roleMatrix: AccountRole[];
  profilePhotoFile?: File | null;
  profilePhotoPath?: string | null;
  profilePhotoUrl?: string | null;
  removeProfilePhoto?: boolean;
};

export type UserAccount = {
  id: number;
  employeeId: number;
  fullName: string;
  nip: string;
  position: string;
  departmentName: string;
  username: string;
  roleMatrix: AccountRole[];
  isActive: boolean;
  createdAt: string;
};

export type AccountPayload = {
  employeeId: number;
  username: string;
  password: string;
  roleMatrix: AccountRole[];
  isActive: boolean;
};

export type Evaluation = {
  id: number;
  employeeId: number;
  employeeName: string;
  nip: string;
  departmentName: string;
  periodId: number;
  periodName: string;
  evaluatorName: string;
  teamwork: number;
  discipline: number;
  productivity: number;
  initiative: number;
  communication: number;
  finalScore: number;
  performanceAchievement: number;
  evaluationYear: number;
  evaluationMonth: number;
  note: string;
  createdAt: string;
};

export type EvaluationPayload = {
  employeeId: number;
  evaluationYear: number;
  evaluationMonth: number;
  performanceAchievement: number;
  note: string;
  periodId?: number;
  evaluatorName?: string;
  teamwork?: number;
  discipline?: number;
  productivity?: number;
  initiative?: number;
  communication?: number;
};

export type RankingItem = {
  rank: number;
  id: number;
  nip: string;
  fullName: string;
  position: string;
  departmentName: string;
  averageScore: number;
  totalEvaluations: number;
  performanceScore: number;
  berakhlakScore: number;
  attendanceScore: number;
  competencyScore: number;
  performanceRecords: number;
  berakhlakRecords: number;
  attendanceRecords: number;
  competencyRecords: number;
  sourceCoverage: number;
};


export type KinerjaSummary = {
  totalEmployees: number;
  totalUnits: number;
  totalTeams: number;
  totalAssignments: number;
  totalLogbooks: number;
};

export type KinerjaEmployeePreview = {
  id: number;
  nip: string;
  fullName: string;
  position: string;
  activeStatus: string;
  assignmentCount: number;
  logbookCount: number;
};

export type KinerjaWorkUnitPreview = {
  id: number;
  unitCode: string;
  unitName: string;
  leaderName: string;
  totalTeams: number;
  totalMembers: number;
};

export type KinerjaTeamPreview = {
  id: number;
  teamName: string;
  workUnitName: string;
  leaderName: string;
  focus: string;
  status: string;
  totalMembers: number;
};

export type KinerjaAssignmentPreview = {
  id: number;
  title: string;
  employeeName: string;
  teamName: string;
  status: string;
  progress: number;
  startDate: string | null;
  endDate: string | null;
};

export type KinerjaLogbookPreview = {
  id: number;
  activityDate: string;
  employeeName: string;
  assignmentTitle: string;
  activity: string;
  output: string;
  status: string;
};

export type KinerjaRecommendationPreview = {
  id: number;
  employeeName: string;
  tahun: number;
  bulan: number;
  recommendationScore: number;
  status: string;
  summary: string;
};

export type KinerjaReportPreview = {
  employeeName: string;
  periodLabel: string;
  totalActivities: number;
  approvedActivities: number;
};

export type KinerjaTimelineItem = {
  date: string;
  title: string;
  description: string;
  status: string;
};

export type KinerjaBootstrap = {
  summary: KinerjaSummary;
  employeePreview: KinerjaEmployeePreview[];
  workUnitPreview: KinerjaWorkUnitPreview[];
  teamPreview: KinerjaTeamPreview[];
  assignmentPreview: KinerjaAssignmentPreview[];
  logbookPreview: KinerjaLogbookPreview[];
  recommendationPreview: KinerjaRecommendationPreview[];
  reportPreview: KinerjaReportPreview[];
  activityTimeline: KinerjaTimelineItem[];
};


export type KinerjaLookupOption = {
  id: number;
  name: string;
  nip?: string;
  position?: string;
  unitCode?: string;
};

export type KinerjaTeamStatus = "aktif" | "arsip";
export type KinerjaAssignmentStatus = "draft" | "berjalan" | "selesai" | "tertunda";
export type KinerjaActivityStatus = "berjalan" | "jeda" | "selesai";
export type KinerjaLogbookStatus = "draft" | "berjalan" | "jeda" | "dijeda" | "selesai" | "dikirim" | "disetujui" | "revisi";
export type KinerjaTaskType = "individu" | "tim" | "lintas_tim" | "lapangan" | "pengolahan" | "pst";
export type KinerjaPriority = "rendah" | "sedang" | "tinggi";
export type KinerjaEvidenceType = "foto" | "pdf" | "xlsx" | "link" | "surat_tugas" | "draft_publikasi" | "lainnya";
export type KinerjaEvidenceVerificationStatus = "uploaded" | "verified" | "invalid";
export type KinerjaRealizationStatus = "draft" | "submitted" | "verified" | "corrected" | "finalized";

export type KinerjaTeamRecord = {
  id: number;
  workUnitId: number | null;
  workUnitName: string;
  teamName: string;
  leaderEmployeeId: number | null;
  leaderName: string;
  focus: string;
  status: KinerjaTeamStatus | string;
  formedDate: string | null;
  totalMembers: number;
  memberIds: number[];
  memberNames: string[];
};

export type KinerjaTeamPayload = {
  workUnitId: number | null;
  teamName: string;
  leaderEmployeeId: number | null;
  focus: string;
  status: KinerjaTeamStatus;
  formedDate: string;
  memberIds: number[];
};

export type KinerjaAssignmentRecord = {
  id: number;
  employeeId: number;
  employeeName: string;
  periodeId: number | null;
  periodeName: string;
  teamId: number | null;
  teamName: string;
  indicatorId: number | null;
  indicatorName: string;
  activityId: number | null;
  activityName: string;
  taskType: KinerjaTaskType | string;
  title: string;
  startDate: string | null;
  endDate: string | null;
  priority: KinerjaPriority | string;
  outputTarget: string;
  targetUnitId?: number | null;
  targetUnitName?: string | null;
  workRegion: string;
  status: KinerjaAssignmentStatus | string;
  isAdditionalAssignment?: boolean;
  progress: number;
  note: string;
  completedAt?: string | null;
  lastActivityDate?: string | null;
  lastActivityAt?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type KinerjaAssignmentPayload = {
  employeeId: number;
  periodeId: number | null;
  teamId: number | null;
  indicatorId: number | null;
  activityId: number | null;
  taskType: KinerjaTaskType;
  title: string;
  startDate: string;
  endDate: string;
  priority: KinerjaPriority;
  outputTarget: string;
  workRegion: string;
  status: KinerjaAssignmentStatus;
  progress: number;
  note: string;
};

export type KinerjaLogbookRecord = {
  id: number;
  employeeId: number;
  employeeName: string;
  periodeId: number | null;
  periodeName: string;
  assignmentId: number | null;
  assignmentTitle: string;
  assignmentStartDate?: string | null;
  assignmentEndDate?: string | null;
  teamId: number | null;
  teamName: string;
  indicatorId: number | null;
  indicatorName: string;
  activityId: number | null;
  activityName: string;
  categoryId: number | null;
  categoryName: string;
  unitId: number | null;
  unitName: string;
  activityDate: string;
  startTime: string | null;
  endTime: string | null;
  activity: string;
  volume: number | null;
  durationMinutes: number | null;
  startedAt?: string | null;
  pausedAt?: string | null;
  resumedAt?: string | null;
  finishedAt?: string | null;
  totalPausedSeconds?: number;
  activeDurationSeconds?: number | null;
  serverNow?: string | null;
  output: string;
  evidenceCount: number;
  activityStatus?: KinerjaActivityStatus | string | null;
  administrativeStatus?: KinerjaLogbookStatus | string;
  status: KinerjaLogbookStatus | KinerjaActivityStatus | string;
  lastActivityAt?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type KinerjaLogbookPayload = {
  employeeId: number;
  periodeId: number | null;
  assignmentId: number | null;
  teamId: number | null;
  indicatorId: number | null;
  activityId: number | null;
  categoryId: number | null;
  unitId: number | null;
  activityDate: string;
  startTime: string;
  endTime: string;
  activity: string;
  volume: number | null;
  durationMinutes: number | null;
  startedAt?: string | null;
  pausedAt?: string | null;
  resumedAt?: string | null;
  finishedAt?: string | null;
  totalPausedSeconds?: number;
  activityStatus?: KinerjaActivityStatus | string | null;
  output: string;
  status: KinerjaLogbookStatus;
};

export type KinerjaEvidenceRecord = {
  id: number;
  activityId: number;
  activityDate: string;
  employeeName: string;
  activityName: string;
  evidenceType: KinerjaEvidenceType | string;
  fileName: string;
  originalFileName?: string;
  evidenceUrl: string;
  filePath?: string;
  fileUrl?: string;
  note: string;
  verificationStatus: KinerjaEvidenceVerificationStatus | string;
  fileSize?: number | null;
  mimeType?: string;
  currentVersion?: number;
  isUpload?: boolean;
  isArchived?: boolean;
  archivedAt?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type KinerjaEvidencePayload = {
  activityId: number;
  evidenceType: KinerjaEvidenceType;
  fileName: string;
  evidenceUrl: string;
  note: string;
  verificationStatus: KinerjaEvidenceVerificationStatus;
};

export type KinerjaEvidenceUploadPayload = {
  activityId: number;
  evidenceType: KinerjaEvidenceType;
  fileName: string;
  evidenceUrl: string;
  note: string;
  verificationStatus: KinerjaEvidenceVerificationStatus;
  evidenceFile?: File | null;
};

export type KinerjaEvidenceVersionRecord = {
  id: number;
  evidenceId: number;
  versionNumber: number;
  evidenceType: KinerjaEvidenceType | string;
  fileName: string;
  originalFileName?: string;
  evidenceUrl: string;
  filePath?: string;
  fileUrl?: string;
  mimeType?: string;
  fileSize?: number | null;
  note: string;
  verificationStatus: KinerjaEvidenceVerificationStatus | string;
  createdAt?: string | null;
  isCurrent?: boolean;
};

export type KinerjaRealizationRecord = {
  id: number;
  ikiPegawaiId: number;
  ikiName: string;
  pegawaiId: number;
  pegawaiName: string;
  targetPeriodikId: number | null;
  targetPeriodikLabel: string;
  target: number | null;
  realization: number | null;
  achievementPercentage: number;
  initialScore: number;
  verificationScore: number | null;
  reportDate: string;
  periodLabel: string;
  employeeNote: string;
  verifierNote: string;
  status: KinerjaRealizationStatus | string;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type KinerjaRealizationPayload = {
  ikiPegawaiId: number;
  targetPeriodikId: number | null;
  periodLabel: string;
  target: number | null;
  realization: number | null;
  verificationScore: number | null;
  reportDate: string;
  employeeNote: string;
  verifierNote: string;
  status: KinerjaRealizationStatus;
};

export type KinerjaLookups = {
  employees: KinerjaLookupOption[];
  workUnits: KinerjaLookupOption[];
  teams: KinerjaLookupOption[];
  teamStatuses: KinerjaTeamStatus[];
  assignmentStatuses: KinerjaAssignmentStatus[];
  logbookStatuses: KinerjaLogbookStatus[];
  recommendationStatuses: KinerjaRecommendationStatus[];
  years?: number[];
  months: Array<{ value: number; label: string }>;
};


export type KinerjaPlanningStatus = "draft" | "aktif" | "arsip";
export type KinerjaIkiStatus = "draft" | "diajukan" | "disetujui" | "revisi" | "dikunci";
export type KinerjaTargetPeriodikType = "bulanan" | "triwulan" | "semester";
export type KinerjaTargetPeriodikStatus = "draft" | "aktif" | "dikunci";
export type KinerjaDialogAwalStatus = "draft" | "diajukan" | "disetujui";

export type KinerjaIkuSatkerRecord = {
  id: number;
  periodeId: number;
  periodeNama: string;
  sasaranStrategis: string;
  namaIku: string;
  definisi: string;
  formula: string;
  target: number | null;
  satuanId: number | null;
  satuanNama: string;
  bobot: number | null;
  sumberData: string;
  penanggungJawabPegawaiId: number | null;
  penanggungJawabNama: string;
  status: KinerjaPlanningStatus | string;
};

export type KinerjaIkuSatkerPayload = {
  periodeId: number;
  sasaranStrategis: string;
  namaIku: string;
  /** Legacy columns kept in database but removed from IKU Satker form. */
  definisi?: string;
  formula?: string;
  target: number | null;
  satuanId: number | null;
  bobot: number | null;
  sumberData: string;
  penanggungJawabPegawaiId: number | null;
  status: KinerjaPlanningStatus;
};

export type KinerjaCascadingIkuRecord = {
  id: number;
  ikuSatkerId: number;
  ikuSatkerNama: string;
  indikatorKinerjaId: number;
  indikatorKinerjaNama: string;
  timKerjaId: number | null;
  timKerjaNama: string;
  pegawaiId: number | null;
  pegawaiNama: string;
  persentaseKontribusi: number | null;
  catatan: string;
  status: KinerjaPlanningStatus | string;
};

export type KinerjaCascadingIkuPayload = {
  ikuSatkerId: number;
  indikatorKinerjaId: number;
  timKerjaId: number | null;
  pegawaiId: number | null;
  persentaseKontribusi: number | null;
  catatan: string;
  status: KinerjaPlanningStatus;
};

export type KinerjaIkiPegawaiRecord = {
  id: number;
  periodeId: number;
  periodeNama: string;
  pegawaiId: number;
  pegawaiNama: string;
  timKerjaId: number | null;
  timKerjaNama: string;
  indikatorKinerjaId: number | null;
  indikatorKinerjaNama: string;
  namaIki: string;
  target: number | null;
  satuanId: number | null;
  satuanNama: string;
  bobot: number | null;
  metodeUkur: string;
  sumberBukti: string;
  status: KinerjaIkiStatus | string;
};

export type KinerjaIkiPegawaiPayload = {
  periodeId: number;
  pegawaiId: number;
  timKerjaId: number | null;
  indikatorKinerjaId: number | null;
  namaIki: string;
  target: number | null;
  satuanId: number | null;
  bobot: number | null;
  metodeUkur: string;
  sumberBukti: string;
  status?: KinerjaIkiStatus;
};

export type KinerjaTargetPeriodikRecord = {
  id: number;
  ikiPegawaiId: number;
  ikiNama: string;
  pegawaiNama: string;
  jenisPeriode: KinerjaTargetPeriodikType | string;
  periodeKe: number;
  tanggalMulai: string;
  tanggalSelesai: string;
  target: number | null;
  milestone: string;
  status: KinerjaTargetPeriodikStatus | string;
};

export type KinerjaTargetPeriodikPayload = {
  ikiPegawaiId: number;
  jenisPeriode: KinerjaTargetPeriodikType;
  periodeKe: number;
  tanggalMulai: string;
  tanggalSelesai: string;
  target: number | null;
  milestone: string;
  status?: KinerjaTargetPeriodikStatus;
};

export type KinerjaDialogAwalRecord = {
  id: number;
  periodeId: number;
  periodeNama: string;
  pegawaiId: number;
  pegawaiNama: string;
  penilaiPegawaiId: number;
  penilaiNama: string;
  ringkasanTarget: string;
  ekspektasiHasil: string;
  ekspektasiPerilaku: string;
  risiko: string;
  dukunganDibutuhkan: string;
  catatanDialog: string;
  status: KinerjaDialogAwalStatus | string;
};

export type KinerjaDialogAwalPayload = {
  periodeId: number;
  pegawaiId: number;
  penilaiPegawaiId: number;
  ringkasanTarget: string;
  ekspektasiHasil: string;
  ekspektasiPerilaku: string;
  risiko: string;
  dukunganDibutuhkan: string;
  catatanDialog: string;
  status?: KinerjaDialogAwalStatus;
};

export type KinerjaMonitoringLogbook = {
  summary: {
    totalRecords: number;
    approvedRecords: number;
    sentRecords: number;
    revisionRecords: number;
  };
  records: KinerjaLogbookRecord[];
};


export type KinerjaActivityHistoryRecord = {
  id: number;
  activityId: number;
  employeeId: number | null;
  action: string;
  oldStatus: string | null;
  newStatus: string | null;
  oldValue: string | null;
  newValue: string | null;
  note: string | null;
  createdAt: string | null;
};

export type KinerjaActivityHistoryDetail = {
  record: KinerjaLogbookRecord & {
    departmentName?: string | null;
  };
  histories: KinerjaActivityHistoryRecord[];
};

export type KinerjaMonitoringAssignment = {
  summary: {
    totalRecords: number;
    completedRecords: number;
    runningRecords: number;
    averageProgress: number;
  };
  records: KinerjaAssignmentRecord[];
};

export type KinerjaActivityReportType = "daily" | "weekly" | "monthly" | "yearly";

export type KinerjaActivityReportSummary = {
  totalEmployees: number;
  totalActivities: number;
  totalDurationSeconds: number;
  totalPausedSeconds: number;
  completedActivities: number;
  runningActivities: number;
  pausedActivities: number;
  totalVolume: number;
};

export type KinerjaActivityReportRecord = {
  reportType: KinerjaActivityReportType;
  employeeId: number;
  employeeName: string;
  nip: string;
  workUnitName: string;
  periodKey: string;
  periodStart: string;
  periodEnd: string;
  periodLabel: string;
  totalActivities: number;
  totalDurationSeconds: number;
  totalPausedSeconds: number;
  averageDurationPerDaySeconds: number;
  activeDays: number;
  completedActivities: number;
  runningActivities: number;
  pausedActivities: number;
  totalVolume: number;
  volumeSummary: string;
  activityDescriptions: string[];
};

export type KinerjaActivityReport = {
  reportType: KinerjaActivityReportType;
  serverNow: string | null;
  summary: KinerjaActivityReportSummary;
  records: KinerjaActivityReportRecord[];
};

export type KinerjaActivityReportDetailItem = {
  id: number;
  employeeId: number;
  employeeName: string;
  nip: string;
  workUnitName: string;
  teamName: string;
  date: string;
  description: string;
  volume: number;
  unit: string;
  activityStatus: KinerjaActivityStatus | string;
  startedAt: string | null;
  pausedAt: string | null;
  resumedAt: string | null;
  finishedAt: string | null;
  totalPausedSeconds: number;
  activeDurationSeconds: number;
  output: string;
  updatedAt: string | null;
};

export type KinerjaActivityReportDetail = {
  serverNow: string | null;
  summary: Omit<KinerjaActivityReportSummary, "totalEmployees" | "totalVolume">;
  activities: KinerjaActivityReportDetailItem[];
};

export type KinerjaRecommendationStatus =
  | "draf"
  | "ditinjau"
  | "direkomendasikan"
  | "ditindaklanjuti"
  | "ditolak";

export type KinerjaApprovalStageStatus = "menunggu" | "disetujui" | "ditolak";

export type KinerjaRecommendationReviewAction = "approval-1" | "approval-2" | "follow-up";

export type KinerjaRecommendationRecord = {
  id: number;
  employeeId: number;
  employeeName: string;
  nip: string;
  position: string;
  year: number;
  month: number;
  periodLabel: string;
  recommendationScore: number;
  status: KinerjaRecommendationStatus | string;
  summary: string;
  followUpNote: string;
  reviewerEmployeeId: number | null;
  reviewerName: string;
  reviewedAt: string | null;
  approvalStage1Status: KinerjaApprovalStageStatus | string;
  approvalStage1ReviewerId: number | null;
  approvalStage1ReviewerName: string;
  approvalStage1ReviewedAt: string | null;
  approvalStage1Note: string;
  approvalStage2Status: KinerjaApprovalStageStatus | string;
  approvalStage2ReviewerId: number | null;
  approvalStage2ReviewerName: string;
  approvalStage2ReviewedAt: string | null;
  approvalStage2Note: string;
  createdAt: string | null;
  updatedAt: string | null;
};

export type KinerjaRecommendationReviewPayload = {
  action: KinerjaRecommendationReviewAction;
  stageStatus?: KinerjaApprovalStageStatus;
  summary: string;
  followUpNote: string;
  stageNote?: string;
};

export type KinerjaRecommendationRecap = {
  summary: {
    totalRecords: number;
    reviewedRecords: number;
    approvedRecords: number;
    followedUpRecords: number;
    averageScore: number;
    stage1ApprovedRecords: number;
    stage2ApprovedRecords: number;
  };
  records: KinerjaRecommendationRecord[];
};

export type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};


export type AttendanceAssessment = {
  id: number;
  employeeId: number;
  employeeName: string;
  nip: string;
  position: string;
  assessmentYear: number;
  assessmentMonth: number;
  monthLabel: string;
  quarterNumber: number;
  quarterLabel: string;
  attendanceDays: number;
  tl1Count: number;
  tl2Count: number;
  tl3Count: number;
  tl4Count: number;
  psw1Count: number;
  psw2Count: number;
  psw3Count: number;
  psw4Count: number;
  totalPenaltyIndex: number;
  monthlyScore: number;
  quarterScore: number;
  totalInfractions: number;
  note: string;
  createdAt?: string;
  updatedAt?: string;
};

export type AttendanceAssessmentPayload = {
  employeeId: number;
  assessmentYear: number;
  assessmentMonth: number;
  attendanceDays: number;
  tl1Count: number;
  tl2Count: number;
  tl3Count: number;
  tl4Count: number;
  psw1Count: number;
  psw2Count: number;
  psw3Count: number;
  psw4Count: number;
  note: string;
};

export type AttendanceAssessmentMeta = {
  indexWeights?: Record<string, number>;
};


export type CompetencyDevelopmentActivity = {
  id: number;
  employeeId: number;
  employeeName: string;
  nip: string;
  position: string;
  activityName: string;
  activityType: string;
  activityDate: string;
  startDate: string;
  endDate: string;
  activityYear: number;
  activityQuarter: number;
  activityRole: "narasumber" | "peserta";
  learningHours: number;
  roleIndex: number;
  equivalentHours: number;
  invitationOriginalName?: string | null;
  invitationFilePath?: string | null;
  invitationFileUrl?: string | null;
  certificateOriginalName?: string | null;
  certificateFilePath?: string | null;
  certificateFileUrl?: string | null;
  note: string;
  createdAt?: string;
  updatedAt?: string;
};

export type CompetencyDevelopmentPayload = {
  employeeId: number;
  activityName: string;
  activityType: string;
  startDate: string;
  endDate: string;
  activityRole: "narasumber" | "peserta";
  learningHours: number;
  invitationFile?: File | null;
  certificateFile?: File | null;
  note: string;
};

export type CompetencyDevelopmentRecap = {
  employeeId: number;
  employeeName: string;
  nip: string;
  position: string;
  activeStatus: string;
  activityCount: number;
  actualHours: number;
  equivalentHours: number;
  narasumberCount: number;
  pesertaCount: number;
  quarterScore: number;
  remainingHours: number;
  lastActivityDate?: string | null;
};

export type CompetencyDevelopmentMeta = {
  quarterTargetHours: number;
  roleIndexes: Record<string, number>;
};


export type PerformanceAssignmentStatus = "Belum Submit" | "Siap Submit" | "Selesai";
export type PerformanceActivityType = "kegiatan" | "persentase" | "file" | "dokumen" | "laporan";

export type PerformanceLookupOption = {
  id: number;
  name: string;
  fullName?: string;
  nip?: string;
  position?: string;
  activityType?: string;
};

export type PerformanceAssignment = {
  id: number;
  employeeId: number;
  assignee: string;
  activityId: number | null;
  activity: string;
  description: string;
  priority: string | null;
  month: number;
  monthLabel: string;
  year: number;
  date: string;
  startDate: string;
  endDate: string;
  target: string;
  targetValue: number;
  targetUnit: string;
  realization: string;
  realizationValue: number;
  proof: string;
  status: string;
  activityType: string;
  teamProvinsiId: number | null;
  teamProvinsiName: string | null;
  teamKabupatenId: number | null;
  teamKabupatenName: string | null;
  percentage: number;
  createdAt: string | null;
  updatedAt: string | null;
};

export type PerformanceAssignmentPayload = {
  employeeId: number;
  activityId: number | null;
  activityName: string;
  description: string;
  priorityLabel: string;
  month: number;
  year: number;
  startDate: string;
  endDate: string;
  activityType: string;
  targetUnit: string;
  targetValue: number;
  realizationValue: number;
  proof: string;
  status: string;
  teamProvinsiId: number | null;
  teamKabupatenId: number | null;
  active?: boolean;
};

export type PerformanceLogbookEntry = {
  id: number;
  assignmentId: number | null;
  entryDate: string;
  workHours: number;
  dayStatus: "kerja" | "libur" | "cuti" | string;
  summary: string;
  activityName: string | null;
  assignmentStatus: string | null;
};

export type PerformanceLogbookPayload = {
  employeeId: number;
  assignmentId: number | null;
  entryDate: string;
  workHours: number;
  dayStatus: "kerja" | "libur" | "cuti";
  summary: string;
};

export type PerformanceCalendarDay = {
  date: string;
  day: number;
  muted: boolean;
  weekend: boolean;
  current: boolean;
  entries: PerformanceLogbookEntry[];
};

export type PerformanceMonitoringHeatmapRow = {
  employeeId: number;
  name: string;
  days: string[];
};

export type PerformanceMonitoringAssignmentRecord = {
  id: number;
  assignee: string;
  activity: string;
  activityType: string;
  deadline: string;
  target: number;
  realization: number;
  percentage: number;
};

export type KinerjaRiskLevel = "rendah" | "sedang" | "tinggi";
export type KinerjaFeedbackType = "apresiasi" | "koreksi" | "pembinaan";
export type KinerjaReadStatus = "baru" | "dibaca";
export type KinerjaTargetChangeStatus = "diajukan" | "disetujui" | "ditolak";

export type KinerjaDashboardOverview = {
  summary: {
    totalIki: number;
    approvedIki: number;
    totalEmployees: number;
    totalTeams: number;
    totalRealization: number;
    averageAchievement: number;
    totalFeedback: number;
    unreadFeedback: number;
    totalTargetChanges: number;
    pendingTargetChanges: number;
    unreadNotifications: number;
  };
  riskSummary: {
    total: number;
    high: number;
    medium: number;
    low: number;
  };
  topTeams: Array<{
    id: number;
    teamName: string;
    totalIndicators: number;
    averageAchievement: number;
    highRiskCount: number;
  }>;
  latestNotifications: KinerjaNotificationRecord[];
};

export type KinerjaRiskRecord = {
  id: number;
  pegawaiId: number;
  pegawaiName: string;
  timKerjaId: number | null;
  timKerjaName: string;
  periodeId: number | null;
  periodeName: string;
  ikiName: string;
  target: number | null;
  realization: number | null;
  achievementPercentage: number;
  latestReportDate: string | null;
  totalFeedback: number;
  unreadFeedback: number;
  totalTargetChanges: number;
  pendingTargetChanges: number;
  riskLevel: KinerjaRiskLevel | string;
  recommendation: string;
};

export type KinerjaRiskMonitoring = {
  summary: {
    totalRecords: number;
    highRisk: number;
    mediumRisk: number;
    lowRisk: number;
  };
  records: KinerjaRiskRecord[];
};

export type KinerjaFeedbackRecord = {
  id: number;
  periodeId: number | null;
  periodeName: string;
  pegawaiId: number;
  pegawaiName: string;
  pemberiFeedbackId: number;
  pemberiFeedbackName: string;
  indikatorKinerjaId: number | null;
  indikatorKinerjaName: string;
  assignmentId: number | null;
  assignmentTitle: string;
  feedbackType: KinerjaFeedbackType | string;
  content: string;
  feedbackDate: string;
  readStatus: KinerjaReadStatus | string;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type KinerjaFeedbackPayload = {
  periodeId: number | null;
  pegawaiId: number;
  pemberiFeedbackId: number;
  indikatorKinerjaId: number | null;
  assignmentId: number | null;
  feedbackType: KinerjaFeedbackType;
  content: string;
  feedbackDate: string;
  readStatus: KinerjaReadStatus;
};

export type KinerjaTargetChangeRecord = {
  id: number;
  ikiPegawaiId: number;
  ikiName: string;
  pegawaiId: number;
  pegawaiName: string;
  periodeId: number | null;
  periodeName: string;
  oldTarget: number | null;
  newTarget: number | null;
  reason: string;
  impactNote: string;
  requestedBy: number;
  requestedByName: string;
  requestedAt: string;
  processedBy: number | null;
  processedByName: string;
  processedAt: string | null;
  approvalNote: string;
  status: KinerjaTargetChangeStatus | string;
};

export type KinerjaTargetChangePayload = {
  ikiPegawaiId: number;
  oldTarget: number | null;
  newTarget: number | null;
  reason: string;
  impactNote: string;
  requestedBy: number | null;
  approvalNote: string;
};

export type KinerjaNotificationRecord = {
  id: number;
  pegawaiId: number;
  pegawaiName: string;
  notificationType: string;
  title: string;
  content: string;
  targetLink: string;
  referenceType: string;
  referenceId: number | null;
  readStatus: KinerjaReadStatus | string;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type HolidayType = "nasional" | "cuti_bersama" | "internal" | "unit";
export type HolidayScope = "semua" | "unit";

export type Holiday = {
  id: number;
  date: string;
  name: string;
  type: HolidayType | string;
  scope: HolidayScope | string;
  unitId: number | null;
  isActive: boolean;
  sourceName?: string | null;
  sourceUrl?: string | null;
  sourceYear?: number | null;
  importedAt?: string | null;
  importedBy?: number | null;
  lastSyncedAt?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type HolidayPayload = {
  date: string;
  name: string;
  type: HolidayType;
  scope: HolidayScope;
  unitId: number | null;
  isActive: boolean;
};

export type HolidayOnlinePreview = {
  year: number;
  sourceName: string;
  sourceUrl: string;
  total: number;
  records: HolidayPayload[];
};

export type HolidayOnlineImportResult = {
  year: number;
  sourceName: string;
  sourceUrl: string;
  totalOnline: number;
  created: number;
  updated: number;
  skipped: number;
  conflicts: Array<{ date: string; name: string; existingName: string }>;
  records: HolidayPayload[];
};
