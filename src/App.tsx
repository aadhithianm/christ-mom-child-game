import { HashRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './lib/AuthProvider';
import { AuthCallbackPage } from './pages/AuthCallbackPage';
import { DashboardPage } from './pages/DashboardPage';
import { LandingPage } from './pages/LandingPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { RegisterPage } from './pages/RegisterPage';
import { RegistrationStatusPage } from './pages/RegistrationStatusPage';
import { RevealPage } from './pages/RevealPage';
import { AdminAssignmentsPage } from './pages/admin/AdminAssignmentsPage';
import { AdminAuditPage } from './pages/admin/AdminAuditPage';
import { AdminNotificationsPage } from './pages/admin/AdminNotificationsPage';
import { AdminOverviewPage } from './pages/admin/AdminOverviewPage';
import { AdminRevealPage } from './pages/admin/AdminRevealPage';
import { AdminStudentsPage } from './pages/admin/AdminStudentsPage';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<LandingPage />} path="/" />
      <Route element={<RegisterPage />} path="/register" />
      <Route element={<RegistrationStatusPage />} path="/register/status" />
      <Route element={<AuthCallbackPage />} path="/auth/callback" />
      <Route element={<DashboardPage />} path="/dashboard" />
      <Route element={<RevealPage />} path="/reveal" />
      <Route element={<AdminOverviewPage />} path="/admin" />
      <Route element={<AdminStudentsPage />} path="/admin/students" />
      <Route element={<AdminAssignmentsPage />} path="/admin/assignments" />
      <Route element={<AdminRevealPage />} path="/admin/reveal" />
      <Route element={<AdminNotificationsPage />} path="/admin/notifications" />
      <Route element={<AdminAuditPage />} path="/admin/audit" />
      <Route element={<NotFoundPage />} path="*" />
    </Routes>
  );
}

export function App() {
  return (
    <HashRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </HashRouter>
  );
}

export default App;
