import { api } from "@/shared/api/client";
import { ApiResponse } from "@/shared/types";
import {
  KinerjaContributionResponse,
  KinerjaExecutiveAnalytics,
  KinerjaScoreDistributionResponse,
  KinerjaTeamRankingResponse,
  KinerjaWorkloadResponse
} from "@/shared/types/kinerjaAnalytics";

const toNumber = (value: unknown, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const toNullableNumber = (value: unknown) => (value === null || value === undefined || value === "" ? null : toNumber(value));
const toText = (value: unknown, fallback = "") => (typeof value === "string" ? value : fallback);

const normalizePeriod = (item: any) => ({
  periodId: toNullableNumber(item?.periodId),
  periodName: toText(item?.periodName, "Semua periode"),
  periodStatus: toText(item?.periodStatus, "semua")
});

export const fetchKinerjaExecutiveAnalytics = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<KinerjaExecutiveAnalytics>>("/kinerja/analytics/executive-overview", { params });
  const payload = response.data.data;
  return {
    period: normalizePeriod(payload?.period),
    summary: {
      totalTeams: toNumber(payload?.summary?.totalTeams),
      activeTeams: toNumber(payload?.summary?.activeTeams),
      totalEmployees: toNumber(payload?.summary?.totalEmployees),
      totalIki: toNumber(payload?.summary?.totalIki),
      totalFinalEvaluations: toNumber(payload?.summary?.totalFinalEvaluations),
      finalizedFinalEvaluations: toNumber(payload?.summary?.finalizedFinalEvaluations),
      averageFinalScore: toNumber(payload?.summary?.averageFinalScore),
      highestFinalScore: toNumber(payload?.summary?.highestFinalScore),
      totalAssignments: toNumber(payload?.summary?.totalAssignments),
      openAssignments: toNumber(payload?.summary?.openAssignments),
      completedAssignments: toNumber(payload?.summary?.completedAssignments),
      overdueAssignments: toNumber(payload?.summary?.overdueAssignments),
      totalActivities: toNumber(payload?.summary?.totalActivities),
      approvedActivities: toNumber(payload?.summary?.approvedActivities),
      averageActivityHours: toNumber(payload?.summary?.averageActivityHours),
      totalRealizations: toNumber(payload?.summary?.totalRealizations),
      finalizedRealizations: toNumber(payload?.summary?.finalizedRealizations),
      averageAchievement: toNumber(payload?.summary?.averageAchievement),
      highRiskIndicators: toNumber(payload?.summary?.highRiskIndicators),
      mediumRiskIndicators: toNumber(payload?.summary?.mediumRiskIndicators),
      lowRiskIndicators: toNumber(payload?.summary?.lowRiskIndicators),
      totalPstServices: toNumber(payload?.summary?.totalPstServices),
      completedPstServices: toNumber(payload?.summary?.completedPstServices),
      totalPublications: toNumber(payload?.summary?.totalPublications),
      publishedOutputs: toNumber(payload?.summary?.publishedOutputs),
      averageFieldCompletion: toNumber(payload?.summary?.averageFieldCompletion),
      averageProcessingBacklog: toNumber(payload?.summary?.averageProcessingBacklog)
    },
    topTeams: Array.isArray(payload?.topTeams) ? payload.topTeams.map((item) => ({
      id: toNumber(item.id),
      teamName: toText(item.teamName, "-"),
      memberCount: toNumber(item.memberCount),
      indicatorCount: toNumber(item.indicatorCount),
      averageScore: toNumber(item.averageScore),
      averageAchievement: toNumber(item.averageAchievement),
      overdueAssignments: toNumber(item.overdueAssignments)
    })) : [],
    topEmployees: Array.isArray(payload?.topEmployees) ? payload.topEmployees.map((item) => ({
      employeeId: toNumber(item.employeeId),
      employeeName: toText(item.employeeName, "-"),
      nip: toText(item.nip, "-"),
      positionName: toText(item.positionName, "-"),
      finalScore: toNumber(item.finalScore),
      predicate: toText(item.predicate, "-")
    })) : [],
    latestAlerts: Array.isArray(payload?.latestAlerts) ? payload.latestAlerts.map((item) => ({
      id: toNumber(item.id),
      employeeName: toText(item.employeeName, "-"),
      title: toText(item.title, "-"),
      content: toText(item.content, "-"),
      readStatus: toText(item.readStatus, "baru"),
      createdAt: toText(item.createdAt, "-")
    })) : []
  } satisfies KinerjaExecutiveAnalytics;
};

export const fetchKinerjaTeamRankings = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<KinerjaTeamRankingResponse>>("/kinerja/analytics/team-rankings", { params });
  const payload = response.data.data;
  return {
    period: normalizePeriod(payload?.period),
    items: Array.isArray(payload?.items) ? payload.items.map((item) => ({
      rank: toNumber(item.rank),
      teamId: toNumber(item.teamId),
      teamName: toText(item.teamName, "-"),
      leaderName: toText(item.leaderName, "-"),
      memberCount: toNumber(item.memberCount),
      averageScore: toNumber(item.averageScore),
      finalizedEvaluations: toNumber(item.finalizedEvaluations),
      averageAchievement: toNumber(item.averageAchievement),
      finalizedRealizations: toNumber(item.finalizedRealizations),
      totalAssignments: toNumber(item.totalAssignments),
      completedAssignments: toNumber(item.completedAssignments),
      totalActivities: toNumber(item.totalActivities),
      totalEvidence: toNumber(item.totalEvidence),
      highRiskAssignments: toNumber(item.highRiskAssignments)
    })) : []
  } satisfies KinerjaTeamRankingResponse;
};

export const fetchKinerjaScoreDistribution = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<KinerjaScoreDistributionResponse>>("/kinerja/analytics/score-distribution", { params });
  const payload = response.data.data;
  return {
    period: normalizePeriod(payload?.period),
    summary: {
      totalEvaluations: toNumber(payload?.summary?.totalEvaluations),
      averageScore: toNumber(payload?.summary?.averageScore),
      minimumScore: toNumber(payload?.summary?.minimumScore),
      maximumScore: toNumber(payload?.summary?.maximumScore)
    },
    ranges: Array.isArray(payload?.ranges) ? payload.ranges.map((item) => ({ label: toText(item.label, "-"), total: toNumber(item.total) })) : [],
    predicates: Array.isArray(payload?.predicates) ? payload.predicates.map((item) => ({ predicateName: toText(item.predicateName, "Belum ditetapkan"), total: toNumber(item.total), averageScore: toNumber(item.averageScore) })) : [],
    statuses: Array.isArray(payload?.statuses) ? payload.statuses.map((item) => ({ status: toText(item.status, "draft"), total: toNumber(item.total) })) : []
  } satisfies KinerjaScoreDistributionResponse;
};

export const fetchKinerjaWorkloadAnalytics = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<KinerjaWorkloadResponse>>("/kinerja/analytics/workload", { params });
  const payload = response.data.data;
  return {
    period: normalizePeriod(payload?.period),
    summary: {
      totalAssignments: toNumber(payload?.summary?.totalAssignments),
      totalActivities: toNumber(payload?.summary?.totalActivities),
      totalEvidence: toNumber(payload?.summary?.totalEvidence),
      activeEmployees: toNumber(payload?.summary?.activeEmployees),
      averageActivityHours: toNumber(payload?.summary?.averageActivityHours)
    },
    items: Array.isArray(payload?.items) ? payload.items.map((item) => ({
      employeeId: toNumber(item.employeeId),
      employeeName: toText(item.employeeName, "-"),
      nip: toText(item.nip, "-"),
      positionName: toText(item.positionName, "-"),
      teamName: toText(item.teamName, "-"),
      totalAssignments: toNumber(item.totalAssignments),
      openAssignments: toNumber(item.openAssignments),
      completedAssignments: toNumber(item.completedAssignments),
      totalActivities: toNumber(item.totalActivities),
      totalEvidence: toNumber(item.totalEvidence),
      totalHours: toNumber(item.totalHours),
      averageAchievement: toNumber(item.averageAchievement),
      workloadIndex: toNumber(item.workloadIndex)
    })) : []
  } satisfies KinerjaWorkloadResponse;
};

export const fetchKinerjaContributionAnalytics = async (params: Record<string, unknown> = {}) => {
  const response = await api.get<ApiResponse<KinerjaContributionResponse>>("/kinerja/analytics/contributions", { params });
  const payload = response.data.data;
  return {
    period: normalizePeriod(payload?.period),
    ikuSummary: Array.isArray(payload?.ikuSummary) ? payload.ikuSummary.map((item) => ({
      ikuId: toNumber(item.ikuId),
      ikuName: toText(item.ikuName, "-"),
      strategicTarget: toText(item.strategicTarget, "-"),
      targetValue: toNumber(item.targetValue),
      unitName: toText(item.unitName, "-"),
      teamCount: toNumber(item.teamCount),
      employeeCount: toNumber(item.employeeCount),
      averageAchievement: toNumber(item.averageAchievement)
    })) : [],
    teamContributions: Array.isArray(payload?.teamContributions) ? payload.teamContributions.map((item) => ({
      ikuId: toNumber(item.ikuId),
      ikuName: toText(item.ikuName, "-"),
      teamId: toNullableNumber(item.teamId),
      teamName: toText(item.teamName, "Tanpa Tim"),
      contributionWeight: toNumber(item.contributionWeight),
      ikiCount: toNumber(item.ikiCount),
      employeeCount: toNumber(item.employeeCount),
      averageAchievement: toNumber(item.averageAchievement),
      finalizedRealizations: toNumber(item.finalizedRealizations)
    })) : []
  } satisfies KinerjaContributionResponse;
};
