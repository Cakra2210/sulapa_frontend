export type KinerjaPolicyStatus = "draft" | "aktif" | "nonaktif";
export type KinerjaArchiveStatus = "aktif" | "arsip";
export type KinerjaFormulaComponent = "iku" | "iki" | "penugasan" | "aktivitas" | "perilaku";
export type KinerjaRoundingType = "normal" | "ke_atas" | "ke_bawah";
export type KinerjaMidyearStatus = "draft" | "ditinjau" | "final";
export type KinerjaFinalStatus = "draft" | "generated" | "reviewed" | "calibrated" | "finalized";
export type KinerjaCalibrationStatus = "draft" | "closed";

export type KinerjaPolicyRecord = {
  id: number;
  periodeId: number | null;
  periodeName: string;
  policyName: string;
  version: string;
  effectiveDate: string;
  status: KinerjaPolicyStatus | string;
  note: string;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type KinerjaPolicyPayload = {
  periodeId: number | null;
  policyName: string;
  version: string;
  effectiveDate: string;
  status: KinerjaPolicyStatus;
  note: string;
};

export type KinerjaPolicyFormulaRecord = {
  id: number;
  policyId: number;
  policyName: string;
  component: KinerjaFormulaComponent | string;
  jobType: string;
  weight: number | null;
  formula: string;
  minScore: number | null;
  maxScore: number | null;
  roundingType: KinerjaRoundingType | string;
  penalty: number | null;
  bonus: number | null;
  status: KinerjaArchiveStatus | string;
};

export type KinerjaPolicyFormulaPayload = {
  policyId: number;
  component: KinerjaFormulaComponent;
  jobType: string;
  weight: number | null;
  formula: string;
  minScore: number | null;
  maxScore: number | null;
  roundingType: KinerjaRoundingType;
  penalty: number | null;
  bonus: number | null;
  status: KinerjaArchiveStatus;
};

export type KinerjaPredicateRecord = {
  id: number;
  policyId: number;
  policyName: string;
  minScore: number;
  maxScore: number;
  predicateName: string;
  recommendation: string;
  status: KinerjaArchiveStatus | string;
};

export type KinerjaPredicatePayload = {
  policyId: number;
  minScore: number;
  maxScore: number;
  predicateName: string;
  recommendation: string;
  status: KinerjaArchiveStatus;
};

export type KinerjaMidyearEvaluationRecord = {
  id: number;
  periodeId: number;
  periodeName: string;
  employeeId: number;
  employeeName: string;
  evaluatorId: number;
  evaluatorName: string;
  policyId: number | null;
  policyName: string;
  achievementSummary: string;
  obstacles: string;
  improvementPlan: string;
  temporaryScore: number | null;
  evaluatorNote: string;
  evaluationDate: string;
  status: KinerjaMidyearStatus | string;
};

export type KinerjaMidyearEvaluationPayload = {
  periodeId: number;
  employeeId: number;
  evaluatorId: number | null;
  policyId: number | null;
  achievementSummary: string;
  obstacles: string;
  improvementPlan: string;
  temporaryScore: number | null;
  evaluatorNote: string;
  evaluationDate: string;
  status: KinerjaMidyearStatus;
};

export type KinerjaFinalEvaluationRecord = {
  id: number;
  periodeId: number;
  periodeName: string;
  employeeId: number;
  employeeName: string;
  evaluatorId: number;
  evaluatorName: string;
  policyId: number | null;
  policyName: string;
  ikuScore: number | null;
  ikiScore: number | null;
  assignmentScore: number | null;
  activityScore: number | null;
  behaviorScore: number | null;
  finalScore: number | null;
  predicate: string;
  evaluatorNote: string;
  evaluationDate: string;
  status: KinerjaFinalStatus | string;
};

export type KinerjaFinalEvaluationPayload = {
  periodeId: number;
  employeeId: number;
  evaluatorId: number | null;
  policyId: number | null;
  ikuScore: number | null;
  ikiScore: number | null;
  assignmentScore: number | null;
  activityScore: number | null;
  behaviorScore: number | null;
  finalScore: number | null;
  predicate: string;
  evaluatorNote: string;
  evaluationDate: string;
  status: KinerjaFinalStatus;
};

export type KinerjaCalibrationItemRecord = {
  id: number;
  evaluationId: number;
  employeeId: number;
  employeeName: string;
  previousScore: number | null;
  adjustedScore: number | null;
  reason: string;
  reviewerId: number | null;
  reviewerName: string;
  predicate: string;
};

export type KinerjaCalibrationRecord = {
  id: number;
  periodeId: number;
  periodeName: string;
  sessionName: string;
  calibrationDate: string;
  chairpersonId: number;
  chairpersonName: string;
  note: string;
  status: KinerjaCalibrationStatus | string;
  totalItems: number;
  items: KinerjaCalibrationItemRecord[];
};

export type KinerjaCalibrationPayload = {
  periodeId: number;
  sessionName: string;
  calibrationDate: string;
  chairpersonId: number | null;
  note: string;
  status: KinerjaCalibrationStatus;
};

export type KinerjaCalibrationItemPayload = {
  evaluationId: number;
  employeeId: number;
  previousScore: number | null;
  adjustedScore: number | null;
  reason: string;
  reviewerId: number | null;
};
