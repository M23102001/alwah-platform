import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MobileBackHandler } from './components/MobileBackHandler';
import { PwaInstallBanner } from './components/PwaInstallBanner';
import { RoleGuard } from './components/RoleGuard';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { ThemeLangProvider } from './hooks/useThemeAndLang';
import { ToastProvider } from './hooks/useToast';
import { AssistantPage } from './pages/AssistantPage';
import { CompetitionsPage } from './pages/CompetitionsPage';
import { LoginPage } from './pages/LoginPage';
import { MushafPage } from './pages/MushafPage';
import { SessionRoomPage } from './pages/SessionRoomPage';
import { AdminBooksPage } from './pages/admin/AdminBooksPage';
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
  const home = user.role === 'admin' ? '/admin' : user.role === 'teacher' ? '/teacher' : '/student';
  return <Navigate to={home} replace />;
}

export function App() {
  return (
    <BrowserRouter>
      <ThemeLangProvider>
        <ToastProvider>
          <AuthProvider>
            <MobileBackHandler />
            <PwaInstallBanner />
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

            {/* Authenticated Jitsi Room */}
            <Route
              path="/session/:roomSlug"
              element={
                <RoleGuard allowedRoles={['admin', 'teacher', 'student']}>
                  <SessionRoomPage />
                </RoleGuard>
              }
            />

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
                  <AdminUsersPage />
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
                <RoleGuard allowedRoles={['admin']}>
                  <AdminFinancesPage />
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
