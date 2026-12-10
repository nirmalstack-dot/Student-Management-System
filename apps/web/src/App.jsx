import { useEffect } from 'react';
import { useDispatch } from 'react-redux';
import { Navigate, Route, Routes } from 'react-router-dom';
import { ACTIONS, MODULES, ROLES } from '@edunexus/constants';
import { fetchCurrentUser, forceLogout } from './store/authSlice';
import { DashboardLayout } from './components/common/DashboardLayout';
import { ProtectedRoute } from './components/common/PermissionGuard';
import { LoginPage } from './pages/auth/LoginPage';
import { DashboardPage } from './pages/dashboard/DashboardPage';
import { CollegesPage } from './pages/colleges/CollegesPage';
import { RbacManagementPage } from './pages/rbac/RbacManagementPage';
import { AuditLogsPage } from './pages/audit/AuditLogsPage';
import { SettingsPage } from './pages/settings/SettingsPage';
import { DepartmentsPage } from './pages/academics/DepartmentsPage';
import { AcademicsPage } from './pages/academics/AcademicsPage';
import { StudentsPage } from './pages/students/StudentsPage';
import { StudentDetailPage } from './pages/students/StudentDetailPage';
import { StaffPage } from './pages/staff/StaffPage';
import { AttendancePage } from './pages/attendance/AttendancePage';
import { ExaminationsPage } from './pages/examinations/ExaminationsPage';
import { ResultsPage } from './pages/examinations/ResultsPage';
import { FeesPage } from './pages/fees/FeesPage';
import { TimetablePage } from './pages/timetable/TimetablePage';
import { AssignmentsPage } from './pages/assignments/AssignmentsPage';
import { ReportsPage } from './pages/reports/ReportsPage';
import { NotificationsPage } from './pages/communication/NotificationsPage';
import {
  CertificatesPage,
  HostelPage,
  LibraryPage,
  TransportPage,
} from './pages/campus/CampusServicesPages';
import { AdmissionsCrmPage } from './pages/admissions/AdmissionsCrmPage';
import { ParentPortalPage } from './pages/parent/ParentPortalPage';
import { SmartAttendancePage } from './pages/attendance/SmartAttendancePage';
import { AiInsightsPage } from './pages/insights/AiInsightsPage';
import { PlacementPage } from './pages/placement/PlacementPage';
import { OnlineExamsPage } from './pages/examinations/OnlineExamsPage';
import { GrievancePage } from './pages/grievance/GrievancePage';
import { PortfolioPage } from './pages/portfolio/PortfolioPage';
import { CampusOperationsPage } from './pages/operations/CampusOperationsPage';
import { SaasAdminPage } from './pages/saas/SaasAdminPage';
import { AiAssistantPage } from './pages/ai/AiAssistantPage';

export default function App() {
  const dispatch = useDispatch();

  useEffect(() => {
    const token = localStorage.getItem('edunexus-access-token');
    if (token) {
      dispatch(fetchCurrentUser());
    } else {
      dispatch(forceLogout());
    }

    const onUnauth = () => dispatch(forceLogout());
    window.addEventListener('edunexus:unauthorized', onUnauth);
    return () => window.removeEventListener('edunexus:unauthorized', onUnauth);
  }, [dispatch]);

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route
        path="/"
        element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />

        <Route
          path="colleges"
          element={
            <ProtectedRoute roles={[ROLES.SUPER_ADMIN]}>
              <CollegesPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="students"
          element={
            <ProtectedRoute module={MODULES.STUDENTS} action={ACTIONS.READ}>
              <StudentsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="students/:id"
          element={
            <ProtectedRoute module={MODULES.STUDENTS} action={ACTIONS.READ}>
              <StudentDetailPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="staff"
          element={
            <ProtectedRoute module={MODULES.STAFF} action={ACTIONS.READ}>
              <StaffPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="departments"
          element={
            <ProtectedRoute module={MODULES.DEPARTMENTS} action={ACTIONS.READ}>
              <DepartmentsPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="academics"
          element={
            <ProtectedRoute module={MODULES.ACADEMICS} action={ACTIONS.READ}>
              <AcademicsPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="attendance"
          element={
            <ProtectedRoute module={MODULES.ATTENDANCE} action={ACTIONS.READ}>
              <AttendancePage />
            </ProtectedRoute>
          }
        />

        <Route
          path="examinations"
          element={
            <ProtectedRoute module={MODULES.EXAMINATIONS} action={ACTIONS.READ}>
              <ExaminationsPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="results"
          element={
            <ProtectedRoute module={MODULES.RESULTS} action={ACTIONS.READ}>
              <ResultsPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="fees"
          element={
            <ProtectedRoute module={MODULES.FEES} action={ACTIONS.READ}>
              <FeesPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="timetable"
          element={
            <ProtectedRoute module={MODULES.TIMETABLE} action={ACTIONS.READ}>
              <TimetablePage />
            </ProtectedRoute>
          }
        />

        <Route
          path="assignments"
          element={
            <ProtectedRoute module={MODULES.ASSIGNMENTS} action={ACTIONS.READ}>
              <AssignmentsPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="reports"
          element={
            <ProtectedRoute module={MODULES.REPORTS} action={ACTIONS.READ}>
              <ReportsPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="notifications"
          element={
            <ProtectedRoute module={MODULES.COMMUNICATION} action={ACTIONS.READ}>
              <NotificationsPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="library"
          element={
            <ProtectedRoute module={MODULES.LIBRARY} action={ACTIONS.READ}>
              <LibraryPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="hostel"
          element={
            <ProtectedRoute module={MODULES.HOSTEL} action={ACTIONS.READ}>
              <HostelPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="transport"
          element={
            <ProtectedRoute module={MODULES.TRANSPORT} action={ACTIONS.READ}>
              <TransportPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="placement"
          element={
            <ProtectedRoute module={MODULES.PLACEMENT} action={ACTIONS.READ}>
              <PlacementPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="certificates"
          element={
            <ProtectedRoute module={MODULES.CERTIFICATES} action={ACTIONS.READ}>
              <CertificatesPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="admissions"
          element={
            <ProtectedRoute module={MODULES.ADMISSIONS} action={ACTIONS.READ}>
              <AdmissionsCrmPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="parent-portal"
          element={
            <ProtectedRoute module={MODULES.PARENT_PORTAL} action={ACTIONS.READ}>
              <ParentPortalPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="smart-attendance"
          element={
            <ProtectedRoute module={MODULES.SMART_ATTENDANCE} action={ACTIONS.READ}>
              <SmartAttendancePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="ai-insights"
          element={
            <ProtectedRoute module={MODULES.AI_INSIGHTS} action={ACTIONS.READ}>
              <AiInsightsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="online-exams"
          element={
            <ProtectedRoute module={MODULES.ONLINE_EXAMS} action={ACTIONS.READ}>
              <OnlineExamsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="grievances"
          element={
            <ProtectedRoute module={MODULES.GRIEVANCES} action={ACTIONS.READ}>
              <GrievancePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="portfolio"
          element={
            <ProtectedRoute module={MODULES.PORTFOLIO} action={ACTIONS.READ}>
              <PortfolioPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="operations"
          element={
            <ProtectedRoute module={MODULES.CAMPUS_OPS} action={ACTIONS.READ}>
              <CampusOperationsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="saas-admin"
          element={
            <ProtectedRoute roles={[ROLES.SUPER_ADMIN, ROLES.ADMIN]}>
              <SaasAdminPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="ai-assistant"
          element={
            <ProtectedRoute module={MODULES.AI_ASSISTANT} action={ACTIONS.READ}>
              <AiAssistantPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="rbac"
          element={
            <ProtectedRoute module={MODULES.ROLES} action={ACTIONS.READ}>
              <RbacManagementPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="audit-logs"
          element={
            <ProtectedRoute module={MODULES.AUDIT_LOGS} action={ACTIONS.READ}>
              <AuditLogsPage />
            </ProtectedRoute>
          }
        />
        <Route path="settings" element={<SettingsPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
