export type KinerjaAnalyticsPeriodInfo = {
  periodId: number | null;
  periodName: string;
  periodStatus: string;
};

export type KinerjaExecutiveSummary = {
  totalTeams: number;
  activeTeams: number;
  totalEmployees: number;
  totalIki: number;
  totalFinalEvaluations: number;
  finalizedFinalEvaluations: number;
  averageFinalScore: number;
  highestFinalScore: number;
  totalAssignments: number;
  openAssignments: number;
  completedAssignments: number;
  overdueAssignments: number;
  totalActivities: number;
  approvedActivities: number;
  averageActivityHours: number;
  totalRealizations: number;
  finalizedRealizations: number;
  averageAchievement: number;
  highRiskIndicators: number;
  mediumRiskIndicators: number;
  lowRiskIndicators: number;
  totalPstServices: number;
  completedPstServices: number;
  totalPublications: number;
  publishedOutputs: number;
  averageFieldCompletion: number;
  averageProcessingBacklog: number;
};

export type KinerjaExecutiveTeam = {
  id: number;
  teamName: string;
  memberCount: number;
  indicatorCount: number;
  averageScore: number;
  averageAchievement: number;
  overdueAssignments: number;
};

export type KinerjaExecutiveEmployee = {
  employeeId: number;
  employeeName: string;
  nip: string;
  positionName: string;
  finalScore: number;
  predicate: string;
};

export type KinerjaExecutiveAlert = {
  id: number;
  employeeName: string;
  title: string;
  content: string;
  readStatus: string;
  createdAt: string;
};

export type KinerjaExecutiveAnalytics = {
  period: KinerjaAnalyticsPeriodInfo;
  summary: KinerjaExecutiveSummary;
  topTeams: KinerjaExecutiveTeam[];
  topEmployees: KinerjaExecutiveEmployee[];
  latestAlerts: KinerjaExecutiveAlert[];
};

export type KinerjaTeamRankingRecord = {
  rank: number;
  teamId: number;
  teamName: string;
  leaderName: string;
  memberCount: number;
  averageScore: number;
  finalizedEvaluations: number;
  averageAchievement: number;
  finalizedRealizations: number;
  totalAssignments: number;
  completedAssignments: number;
  totalActivities: number;
  totalEvidence: number;
  highRiskAssignments: number;
};

export type KinerjaTeamRankingResponse = {
  period: KinerjaAnalyticsPeriodInfo;
  items: KinerjaTeamRankingRecord[];
};

export type KinerjaScoreDistributionRange = {
  label: string;
  total: number;
};

export type KinerjaScoreDistributionPredicate = {
  predicateName: string;
  total: number;
  averageScore: number;
};

export type KinerjaScoreDistributionStatus = {
  status: string;
  total: number;
};

export type KinerjaScoreDistributionResponse = {
  period: KinerjaAnalyticsPeriodInfo;
  summary: {
    totalEvaluations: number;
    averageScore: number;
    minimumScore: number;
    maximumScore: number;
  };
  ranges: KinerjaScoreDistributionRange[];
  predicates: KinerjaScoreDistributionPredicate[];
  statuses: KinerjaScoreDistributionStatus[];
};

export type KinerjaWorkloadRecord = {
  employeeId: number;
  employeeName: string;
  nip: string;
  positionName: string;
  teamName: string;
  totalAssignments: number;
  openAssignments: number;
  completedAssignments: number;
  totalActivities: number;
  totalEvidence: number;
  totalHours: number;
  averageAchievement: number;
  workloadIndex: number;
};

export type KinerjaWorkloadResponse = {
  period: KinerjaAnalyticsPeriodInfo;
  summary: {
    totalAssignments: number;
    totalActivities: number;
    totalEvidence: number;
    activeEmployees: number;
    averageActivityHours: number;
  };
  items: KinerjaWorkloadRecord[];
};

export type KinerjaContributionIkuSummary = {
  ikuId: number;
  ikuName: string;
  strategicTarget: string;
  targetValue: number;
  unitName: string;
  teamCount: number;
  employeeCount: number;
  averageAchievement: number;
};

export type KinerjaContributionTeam = {
  ikuId: number;
  ikuName: string;
  teamId: number | null;
  teamName: string;
  contributionWeight: number;
  ikiCount: number;
  employeeCount: number;
  averageAchievement: number;
  finalizedRealizations: number;
};

export type KinerjaContributionResponse = {
  period: KinerjaAnalyticsPeriodInfo;
  ikuSummary: KinerjaContributionIkuSummary[];
  teamContributions: KinerjaContributionTeam[];
};
