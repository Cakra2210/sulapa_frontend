export type KinerjaRecommendationPriority = "rendah" | "sedang" | "tinggi";
export type KinerjaRecommendationStatus = "draft" | "diajukan" | "disetujui" | "ditolak" | "ditindaklanjuti";
export type KinerjaTalentStatus = "draft" | "direkomendasikan" | "ditetapkan" | "arsip";
export type KinerjaTalentCategory = "unggul" | "potensial" | "siap_promosi";
export type KinerjaReadinessLevel = "dasar" | "menengah" | "tinggi";

export type KinerjaRewardRecommendationRecord = {
  id: number;
  periodeId: number;
  periodeName: string;
  employeeId: number;
  employeeName: string;
  finalEvaluationId: number | null;
  rewardType: string;
  reason: string;
  priority: KinerjaRecommendationPriority | string;
  status: KinerjaRecommendationStatus | string;
  followUpNote: string;
  note: string;
  finalScore: number | null;
  predicate: string;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type KinerjaRewardRecommendationPayload = {
  periodeId: number;
  employeeId: number;
  finalEvaluationId: number | null;
  rewardType: string;
  reason: string;
  priority: KinerjaRecommendationPriority;
  status: KinerjaRecommendationStatus;
  followUpNote: string;
  note: string;
};

export type KinerjaCoachingRecommendationRecord = {
  id: number;
  periodeId: number;
  periodeName: string;
  employeeId: number;
  employeeName: string;
  finalEvaluationId: number | null;
  coachingFocus: string;
  reason: string;
  improvementTarget: string;
  followUpRecommendation: string;
  priority: KinerjaRecommendationPriority | string;
  status: KinerjaRecommendationStatus | string;
  note: string;
  finalScore: number | null;
  predicate: string;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type KinerjaCoachingRecommendationPayload = {
  periodeId: number;
  employeeId: number;
  finalEvaluationId: number | null;
  coachingFocus: string;
  reason: string;
  improvementTarget: string;
  followUpRecommendation: string;
  priority: KinerjaRecommendationPriority;
  status: KinerjaRecommendationStatus;
  note: string;
};

export type KinerjaTrainingRecommendationRecord = {
  id: number;
  periodeId: number;
  periodeName: string;
  employeeId: number;
  employeeName: string;
  finalEvaluationId: number | null;
  trainingTheme: string;
  targetCompetency: string;
  reason: string;
  priority: KinerjaRecommendationPriority | string;
  status: KinerjaRecommendationStatus | string;
  note: string;
  finalScore: number | null;
  predicate: string;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type KinerjaTrainingRecommendationPayload = {
  periodeId: number;
  employeeId: number;
  finalEvaluationId: number | null;
  trainingTheme: string;
  targetCompetency: string;
  reason: string;
  priority: KinerjaRecommendationPriority;
  status: KinerjaRecommendationStatus;
  note: string;
};

export type KinerjaTalentPoolRecord = {
  id: number;
  periodeId: number;
  periodeName: string;
  employeeId: number;
  employeeName: string;
  finalEvaluationId: number | null;
  talentCategory: KinerjaTalentCategory | string;
  readinessLevel: KinerjaReadinessLevel | string;
  reason: string;
  status: KinerjaTalentStatus | string;
  note: string;
  finalScore: number | null;
  predicate: string;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type KinerjaTalentPoolPayload = {
  periodeId: number;
  employeeId: number;
  finalEvaluationId: number | null;
  talentCategory: KinerjaTalentCategory;
  readinessLevel: KinerjaReadinessLevel;
  reason: string;
  status: KinerjaTalentStatus;
  note: string;
};
