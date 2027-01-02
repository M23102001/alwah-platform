import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MobileBackHandler } from './components/MobileBackHandler';
import { PersistentSessionHost } from './components/PersistentSessionHost';
import { MoqPocPage } from './modules/alwah-connect/poc/MoqPocPage';
import { PwaInstallBanner } from './components/PwaInstallBanner';
import { RoleGuard } from './components/RoleGuard';
import { SplashScreen } from './components/SplashScreen';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { ThemeLangProvider } from './hooks/useThemeAndLang';
import { ToastProvider } from './hooks/useToast';
import { AssistantPage } from './pages/AssistantPage';
import { ClassReportsPage } from './pages/ClassReportsPage';
import { CompetitionsPage } from './pages/CompetitionsPage';
import { HelpPage } from './pages/HelpPage';
import { IjazatPage } from './pages/IjazatPage';
import { LoginPage } from './pages/LoginPage';
import { MushafPage } from './pages/MushafPage';
import { ParentDashboardPage } from './pages/ParentDashboardPage';
import { PortalCalendarPage } from './pages/PortalCalendarPage';
import { PortalInboxPage } from './pages/PortalInboxPage';
import { ProfilePage } from './pages/ProfilePage';
import { SettingsPage } from './pages/SettingsPage';
import { TeacherSalaryPage } from './pages/TeacherSalaryPage';
import { TeacherTimetablePage } from './pages/TeacherTimetablePage';
import { AdminBooksPage } from './pages/admin/AdminBooksPage';
import { AdminBotControlPage } from './pages/admin/AdminBotControlPage';
import { AdminAiComponentsPage } from './pages/admin/AdminAiComponentsPage';
import { AdminAiProvidersPage } from './pages/admin/AdminAiProvidersPage';
import { AdminAiModelsPage } from './pages/admin/AdminAiModelsPage';
import { AdminAiRoutingPage } from './pages/admin/AdminAiRoutingPage';
import { AdminAiUsagePage } from './pages/admin/AdminAiUsagePage';
import { AdminCertificatesPage } from './pages/admin/AdminCertificatesPage';
import { AdminClassesPage } from './pages/admin/AdminClassesPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminFinancesPage } from './pages/admin/AdminFinancesPage';
import { AdminReportsPage } from './pages/admin/AdminReportsPage';
import { AdminSalariesPage } from './pages/admin/AdminSalariesPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { StudentCertificatesPage } from './pages/student/StudentCertificatesPage';
import { StudentDashboardPage } from './pages/student/StudentDashboardPage';
import { StudentLibraryPage } from './pages/student/StudentLibraryPage';
import { StudentSchedulePage } from './pages/student/StudentSchedulePage';
import { StudentSessionsPage } from './pages/student/StudentSessionsPage';
import { TeacherDashboardPage } from './pages/teacher/TeacherDashboardPage';
import { TeacherRecitationPage } from './pages/teacher/TeacherRecitationPage';
import { TeacherSessionsPage } from './pages/teacher/TeacherSessionsPage';
import { TeacherStudentsPage } from './pages/teacher/TeacherStudentsPage';

function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  const home =
    user.role === 'admin'
      ? '/admin'
      : user.role === 'teacher'
      ? '/teacher'
      : user.role === 'parent'
      ? '/parent'
      : '/student';
  return <Navigate to={home} replace />;
}

export function App() {
  return (
    <BrowserRouter>
      <ThemeLangProvider>
        <ToastProvider>
          <AuthProvider>
            <MobileBackHandler />
            <SplashScreen />
            <PwaInstallBanner />
            <PersistentSessionHost />
            <Routes>
              <Route path="/" element={<RootRedirect />} />
              <Route path="/login" element={<LoginPage />} />

              {/* Smart AI Assistant (All Authenticated Roles) */}
              <Route
                path="/assistant"
                element={
                  <RoleGuard allowedRoles={['admin', 'teacher', 'student']}>
                    <AssistantPage />
                  </RoleGuard>
                }
              />
              <Route
                path="/competitions"
                element={
                  <RoleGuard allowedRoles={['admin', 'teacher', 'student']}>
                    <CompetitionsPage />
                  </RoleGuard>
                }
              />
              <Route
                path="/mushaf"
                element={
                  <RoleGuard allowedRoles={['admin', 'teacher', 'student']}>
                    <MushafPage />
                  </RoleGuard>
                }
              />
              <Route
                path="/ijazat"
                element={
                  <RoleGuard allowedRoles={['admin', 'teacher', 'student']}>
                    <IjazatPage />
                  </RoleGuard>
                }
              />
              <Route
                path="/calendar"
                element={
                  <RoleGuard allowedRoles={['admin', 'teacher', 'student']}>
                    <PortalCalendarPage />
                  </RoleGuard>
                }
              />
              <Route
                path="/inbox"
                element={
                  <RoleGuard allowedRoles={['admin', 'teacher', 'student']}>
                    <PortalInboxPage />
                  </RoleGuard>
                }
              />
              <Route
                path="/profile"
                element={
                  <RoleGuard allowedRoles={['admin', 'teacher', 'student']}>
                    <ProfilePage />
                  </RoleGuard>
                }
              />
              <Route
                path="/teacher/timetable"
                element={
                  <RoleGuard allowedRoles={['admin', 'teacher']}>
                    <TeacherTimetablePage />
                  </RoleGuard>
                }
              />
              <Route
                path="/teacher/salary"
                element={
                  <RoleGuard allowedRoles={['admin', 'teacher']}>
                    <TeacherSalaryPage />
                  </RoleGuard>
                }
              />
              <Route
                path="/settings"
                element={
                  <RoleGuard allowedRoles={['admin', 'teacher', 'student']}>
                    <SettingsPage />
                  </RoleGuard>
                }
              />
              <Route
                path="/class-reports"
                element={
                  <RoleGuard allowedRoles={['admin', 'teacher', 'student']}>
                    <ClassReportsPage />
                  </RoleGuard>
                }
              />
              <Route
                path="/help"
                element={
                  <RoleGuard allowedRoles={['admin', 'teacher', 'student']}>
                    <HelpPage />
                  </RoleGuard>
                }
              />

            {/* Public / Authenticated Session Room (rendered persistently by PersistentSessionHost) */}
            <Route path="/session/:roomSlug" element={null} />

            {/* Alwah Connect Phase B: MoQ proof of concept (isolated, temporary) */}
            <Route path="/connect-poc" element={<MoqPocPage />} />

            {/* Admin Portal */}
            <Route
              path="/admin"
              element={
                <RoleGuard allowedRoles={['admin']}>
                  <AdminDashboardPage />
                </RoleGuard>
              }
            />
            <Route
              path="/admin/users"
              element={
                <RoleGuard allowedRoles={['admin']}>
                  <AdminUsersPage section="staff" />
                </RoleGuard>
              }
            />
            <Route
              path="/admin/students"
              element={
                <RoleGuard allowedRoles={['admin']}>
                  <AdminUsersPage section="students" />
                </RoleGuard>
              }
            />
            <Route
              path="/admin/classes"
              element={
                <RoleGuard allowedRoles={['admin']}>
                  <AdminClassesPage />
                </RoleGuard>
              }
            />
            <Route
              path="/admin/finances"
              element={
                <RoleGuard allowedRoles={['admin', 'teacher']}>
                  <AdminFinancesPage section="collections" />
                </RoleGuard>
              }
            />
            <Route
              path="/admin/expenses"
              element={
                <RoleGuard allowedRoles={['admin']}>
                  <AdminFinancesPage section="expenses" />
                </RoleGuard>
              }
            />
            <Route
              path="/admin/salaries"
              element={
                <RoleGuard allowedRoles={['admin']}>
                  <AdminSalariesPage />
                </RoleGuard>
              }
            />
            <Route
              path="/admin/reports"
              element={
                <RoleGuard allowedRoles={['admin']}>
                  <AdminReportsPage />
                </RoleGuard>
              }
            />
            <Route
              path="/admin/bot-control"
              element={
                <RoleGuard allowedRoles={['admin']}>
                  <AdminBotControlPage />
                </RoleGuard>
              }
            />
            <Route
              path="/admin/ai-components"
              element={
                <RoleGuard allowedRoles={['admin']}>
                  <AdminAiComponentsPage />
                </RoleGuard>
              }
            />
            <Route
              path="/admin/ai-providers"
              element={
                <RoleGuard allowedRoles={['admin']}>
                  <AdminAiProvidersPage />
                </RoleGuard>
              }
            />
            <Route
              path="/admin/ai-models"
              element={
                <RoleGuard allowedRoles={['admin']}>
                  <AdminAiModelsPage />
                </RoleGuard>
              }
            />
            <Route
              path="/admin/ai-routing"
              element={
                <RoleGuard allowedRoles={['admin']}>
                  <AdminAiRoutingPage />
                </RoleGuard>
              }
            />
            <Route
              path="/admin/ai-usage"
              element={
                <RoleGuard allowedRoles={['admin']}>
                  <AdminAiUsagePage />
                </RoleGuard>
              }
            />
            <Route
              path="/parent"
              element={
                <RoleGuard allowedRoles={['parent', 'admin']}>
                  <ParentDashboardPage />
                </RoleGuard>
              }
            />
            <Route
              path="/admin/certificates"
              element={
                <RoleGuard allowedRoles={['admin']}>
                  <AdminCertificatesPage />
                </RoleGuard>
              }
            />
            <Route
              path="/admin/books"
              element={
                <RoleGuard allowedRoles={['admin']}>
                  <AdminBooksPage />
                </RoleGuard>
              }
            />

            {/* Teacher Portal */}
            <Route
              path="/teacher"
              element={
                <RoleGuard allowedRoles={['teacher', 'admin']}>
                  <TeacherDashboardPage />
                </RoleGuard>
              }
            />
            <Route
              path="/teacher/students"
              element={
                <RoleGuard allowedRoles={['teacher', 'admin']}>
                  <TeacherStudentsPage />
                </RoleGuard>
              }
            />
            <Route
              path="/teacher/recitation"
              element={
                <RoleGuard allowedRoles={['teacher', 'admin']}>
                  <TeacherRecitationPage />
                </RoleGuard>
              }
            />
            <Route
              path="/teacher/sessions"
              element={
                <RoleGuard allowedRoles={['teacher', 'admin']}>
                  <TeacherSessionsPage />
                </RoleGuard>
              }
            />

            {/* Student Portal */}
            <Route
              path="/student"
              element={
                <RoleGuard allowedRoles={['student']}>
                  <StudentDashboardPage />
                </RoleGuard>
              }
            />
            <Route
              path="/student/schedule"
              element={
                <RoleGuard allowedRoles={['student']}>
                  <StudentSchedulePage />
                </RoleGuard>
              }
            />
            <Route
              path="/student/sessions"
              element={
                <RoleGuard allowedRoles={['student']}>
                  <StudentSessionsPage />
                </RoleGuard>
              }
            />
            <Route
              path="/student/certificates"
              element={
                <RoleGuard allowedRoles={['student']}>
                  <StudentCertificatesPage />
                </RoleGuard>
              }
            />
            <Route
              path="/student/library"
              element={
                <RoleGuard allowedRoles={['student']}>
                  <StudentLibraryPage />
                </RoleGuard>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </AuthProvider>
        </ToastProvider>
      </ThemeLangProvider>
    </BrowserRouter>
  );
}

export default App;
