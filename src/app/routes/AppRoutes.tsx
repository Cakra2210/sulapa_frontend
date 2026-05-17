import { Navigate, Route, Routes } from "react-router-dom";
import { HomeDashboardPage } from "@/features/dashboard/pages/HomeDashboardPage";
import { ProtectedRoute } from "@/features/auth/components/ProtectedRoute";
import { AppLayout } from "@/app/layouts/AppLayout";
import {
  activityAccessRoles,
  analyticsAccessRoles,
  assignmentAccessRoles,
  configurationAccessRoles,
  employeeAssessment360AccessRoles,
  employeeDynamicTableAccessRoles,
  employeeManagementAccessRoles,
  evaluationAccessRoles,
  monitoringAccessRoles,
  planningAccessRoles,
  policyAccessRoles,
  automationAccessRoles,
  securityAccessRoles
} from "@/app/config/navigation";
import { AccountsPage } from "@/features/accounts";
import { AttendanceAssessmentPage } from "@/features/attendance";
import { CompetencyDevelopmentPage } from "@/features/competency";
import { ChangePasswordPage, LoginPage, UnauthorizedPage } from "@/features/auth";
import { Berakhlak360Page } from "@/features/berakhlak";
import {
  KinerjaActivityReportPage,
  KinerjaAssignmentPage,
  KinerjaAccessMatrixPage,
  KinerjaAuditTrailPage,
  KinerjaAutomationPage,
  KinerjaBackupCenterPage,
  KinerjaCascadingPage,
  KinerjaCkpRecommendationPage,
  KinerjaDashboardPage,
  KinerjaExecutiveAnalyticsPage,
  KinerjaEvaluatorMappingPage,
  KinerjaDialogAwalPage,
  KinerjaEvidenceArchivePage,
  KinerjaEvidencePage,
  KinerjaFeedbackPage,
  KinerjaIkuSatkerPage,
  KinerjaIkiPegawaiPage,
  KinerjaLogbookPage,
  KinerjaTimeKeeperPage,
  KinerjaIntegratedMonitoringPage,
  KinerjaMonitoringRiskPage,
  KinerjaNotificationPage,
  KinerjaPolicyFormulaPage,
  KinerjaPolicyPage,
  KinerjaPredicatePage,
  KinerjaFinalEvaluationPage,
  KinerjaMidYearEvaluationPage,
  KinerjaCalibrationPage,
  KinerjaPstServicePage,
  KinerjaPublicationPage,
  KinerjaSectoralCoachingPage,
  KinerjaFieldMonitoringPage,
  KinerjaProcessingMonitoringPage,
  KinerjaRealizationPage,
  KinerjaTeamRankingPage,
  KinerjaScoreDistributionPage,
  KinerjaSecuritySettingPage,
  KinerjaSessionLogPage,
  KinerjaRewardRecommendationPage,
  KinerjaCoachingRecommendationPage,
  KinerjaTrainingRecommendationPage,
  KinerjaTalentPoolPage,
  KinerjaWorkloadAnalysisPage,
  KinerjaContributionMapPage,
  KinerjaTargetChangePage,
  KinerjaTargetPeriodikPage,
  KinerjaTeamsPage
} from "@/features/kinerja";
import { DatabaseImportPage, DynamicDatabaseTablesPage, EmployeeConditionDashboardPage, EmployeesPage } from "@/features/employees";
import { EvaluationsPage, RankingsPage } from "@/features/evaluations";
import {
  ActivityCategoryPage,
  HolidayPage,
  KinerjaPeriodPage,
  KinerjaUnitPage,
  PerformanceActivityPage,
  PerformanceIndicatorPage,
  PositionManagementPage
} from "@/features/references";
import { NotFoundPage } from "@/shared/components/NotFoundPage";

export const AppRoutes = () => {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/unauthorized" element={<UnauthorizedPage />} />

      <Route element={<ProtectedRoute />}>
        <Route path="/change-password" element={<ChangePasswordPage />} />

        <Route element={<AppLayout />}>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<HomeDashboardPage />} />

          <Route path="/kinerja" element={<Navigate to="/kinerja/operasional" replace />} />
          <Route path="/kinerja/dashboard" element={<Navigate to="/dashboard" replace />} />

          <Route path="/kinerja/operasional" element={<KinerjaTimeKeeperPage />} />
          <Route path="/kinerja/timekeeper" element={<Navigate to="/kinerja/operasional" replace />} />
          <Route path="/kinerja/realization" element={<Navigate to="/kinerja/operasional" replace />} />
          <Route path="/kinerja/activity-report" element={<KinerjaActivityReportPage />} />
          <Route path="/kinerja/evidence" element={<KinerjaEvidencePage />} />
          <Route path="/kinerja/evidence-archive" element={<Navigate to="/kinerja/evidence" replace />} />

          <Route element={<ProtectedRoute allowedRoles={activityAccessRoles} />}>
            <Route path="/kinerja/logbook" element={<KinerjaLogbookPage />} />
          </Route>

          <Route element={<ProtectedRoute allowedRoles={assignmentAccessRoles} />}>
            <Route path="/kinerja/assignment" element={<KinerjaAssignmentPage />} />
            <Route path="/kinerja/bps/pst-services" element={<Navigate to="/kinerja/assignment" replace />} />
            <Route path="/kinerja/bps/publications" element={<Navigate to="/kinerja/assignment" replace />} />
            <Route path="/kinerja/bps/sectoral-coaching" element={<Navigate to="/kinerja/assignment" replace />} />
            <Route path="/kinerja/bps/field-monitoring" element={<Navigate to="/kinerja/assignment" replace />} />
            <Route path="/kinerja/bps/processing-monitoring" element={<Navigate to="/kinerja/assignment" replace />} />
          </Route>

          <Route element={<ProtectedRoute allowedRoles={planningAccessRoles} />}>
            <Route path="/kinerja/planning/iku-satker" element={<KinerjaIkuSatkerPage />} />
            <Route path="/kinerja/planning/cascading" element={<Navigate to="/kinerja/planning/iku-satker" replace />} />
            <Route path="/kinerja/planning/iki" element={<KinerjaIkiPegawaiPage />} />
            <Route path="/kinerja/planning/periodic-targets" element={<Navigate to="/kinerja/planning/initial-dialogs" replace />} />
            <Route path="/kinerja/planning/initial-dialogs" element={<KinerjaDialogAwalPage />} />
            <Route path="/kinerja/target-changes" element={<Navigate to="/kinerja/planning/initial-dialogs" replace />} />
          </Route>

          <Route element={<ProtectedRoute allowedRoles={monitoringAccessRoles} />}>
            <Route path="/kinerja/monitoring" element={<KinerjaIntegratedMonitoringPage />} />
            <Route path="/kinerja/monitoring-logbook" element={<Navigate to="/kinerja/monitoring" replace />} />
            <Route path="/kinerja/monitoring-assignment" element={<Navigate to="/kinerja/monitoring?tab=penugasan" replace />} />
            <Route path="/kinerja/monitoring-risk" element={<Navigate to="/kinerja/monitoring" replace />} />
            <Route path="/kinerja/notifications" element={<Navigate to="/kinerja/monitoring" replace />} />
            <Route path="/kinerja/feedback" element={<Navigate to="/kinerja/monitoring" replace />} />
          </Route>

          <Route element={<ProtectedRoute allowedRoles={evaluationAccessRoles} />}>
            <Route path="/kinerja/evaluation" element={<KinerjaFinalEvaluationPage />} />
            <Route path="/kinerja/evaluations/midyear" element={<Navigate to="/kinerja/evaluation" replace />} />
            <Route path="/kinerja/evaluations/final" element={<Navigate to="/kinerja/evaluation" replace />} />
            <Route path="/kinerja/calibrations" element={<Navigate to="/kinerja/evaluation" replace />} />
            <Route path="/kinerja/ckp-recommendation" element={<Navigate to="/kinerja/evaluation" replace />} />
          </Route>

          <Route element={<ProtectedRoute allowedRoles={analyticsAccessRoles} />}>
            <Route path="/kinerja/analytics/executive" element={<KinerjaExecutiveAnalyticsPage />} />
            <Route path="/kinerja/analytics/team-rankings" element={<Navigate to="/kinerja/analytics/executive" replace />} />
            <Route path="/kinerja/analytics/score-distribution" element={<Navigate to="/kinerja/analytics/executive" replace />} />
            <Route path="/kinerja/analytics/workload" element={<Navigate to="/kinerja/analytics/executive" replace />} />
            <Route path="/kinerja/analytics/contributions" element={<Navigate to="/kinerja/analytics/executive" replace />} />
            <Route path="/kinerja/hr/reward-recommendations" element={<Navigate to="/kinerja/analytics/executive" replace />} />
            <Route path="/kinerja/hr/coaching-recommendations" element={<Navigate to="/kinerja/analytics/executive" replace />} />
            <Route path="/kinerja/hr/training-recommendations" element={<Navigate to="/kinerja/analytics/executive" replace />} />
            <Route path="/kinerja/hr/talent-pool" element={<Navigate to="/kinerja/analytics/executive" replace />} />
          </Route>

          <Route element={<ProtectedRoute allowedRoles={policyAccessRoles} />}>
            <Route path="/kinerja/policies" element={<KinerjaPolicyPage />} />
            <Route path="/kinerja/policy-formulas" element={<KinerjaPolicyFormulaPage />} />
            <Route path="/kinerja/predicates" element={<KinerjaPredicatePage />} />
          </Route>

          <Route element={<ProtectedRoute allowedRoles={automationAccessRoles} />}>
            <Route path="/kinerja/automation/evaluator-mappings" element={<KinerjaEvaluatorMappingPage />} />
            <Route path="/kinerja/automation" element={<KinerjaAutomationPage />} />
          </Route>

          <Route element={<ProtectedRoute allowedRoles={configurationAccessRoles} />}>
            <Route path="/kinerja/teams" element={<KinerjaTeamsPage />} />
          </Route>

          <Route element={<ProtectedRoute allowedRoles={securityAccessRoles} />}>
            <Route path="/kinerja/security/audit-trail" element={<KinerjaAuditTrailPage />} />
            <Route path="/kinerja/security/access-matrix" element={<KinerjaAccessMatrixPage />} />
            <Route path="/kinerja/security/settings" element={<KinerjaSecuritySettingPage />} />
            <Route path="/kinerja/security/backups" element={<KinerjaBackupCenterPage />} />
            <Route path="/kinerja/security/session-logs" element={<KinerjaSessionLogPage />} />
          </Route>

          <Route
            path="/employee-management"
            element={<Navigate to="/employee-management/berakhlak-360" replace />}
          />
          <Route element={<ProtectedRoute allowedRoles={employeeManagementAccessRoles} />}>
            <Route path="/employee-management/condition-dashboard" element={<EmployeeConditionDashboardPage />} />
            <Route path="/employee-management/rankings" element={<RankingsPage />} />
            <Route path="/employee-management/evaluations" element={<EvaluationsPage />} />
            <Route
              path="/employee-management/attendance-assessment"
              element={<AttendanceAssessmentPage />}
            />
            <Route
              path="/employee-management/competency-development"
              element={<CompetencyDevelopmentPage />}
            />
          </Route>
          <Route element={<ProtectedRoute allowedRoles={employeeAssessment360AccessRoles} />}>
            <Route path="/employee-management/berakhlak-360" element={<Berakhlak360Page />} />
          </Route>
          <Route element={<ProtectedRoute allowedRoles={employeeDynamicTableAccessRoles} />}>
            <Route path="/employee-management/dynamic-tables" element={<DynamicDatabaseTablesPage />} />
          </Route>

          <Route
            path="/configuration"
            element={<Navigate to="/configuration/employees" replace />}
          />
          <Route element={<ProtectedRoute allowedRoles={configurationAccessRoles} />}>
            <Route path="/configuration/employees" element={<EmployeesPage />} />
            <Route path="/configuration/database-import" element={<DatabaseImportPage />} />
            <Route path="/configuration/indicators" element={<PerformanceIndicatorPage />} />
            <Route path="/configuration/activities" element={<PerformanceActivityPage />} />
            <Route path="/configuration/kinerja-periods" element={<KinerjaPeriodPage />} />
            <Route path="/configuration/kinerja-units" element={<KinerjaUnitPage />} />
            <Route path="/configuration/activity-categories" element={<ActivityCategoryPage />} />
            <Route path="/configuration/holidays" element={<HolidayPage />} />
            <Route path="/configuration/accounts" element={<AccountsPage />} />
            <Route path="/configuration/positions" element={<PositionManagementPage />} />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
};
