import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import AppShell from './components/AppShell';
import Toaster from './components/Toaster';
import AlertDialogHost from './components/AlertDialogHost';

import LandingPage from './pages/landing';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import LegalPage from './pages/LegalPage';
import RepositoriesPage from './pages/RepositoriesPage';
import SettingsPage from './pages/SettingsPage';
import DashboardPage from './pages/DashboardPage';
import JobsPage from './pages/JobsPage';
import CodebasePage from './pages/CodebasePage';
import DependencyGraphPage from './pages/DependencyGraphPage';
import ApisPage from './pages/ApisPage';
import DatabasePage from './pages/DatabasePage';
import ImpactPage from './pages/ImpactPage';
import PullRequestsPage from './pages/PullRequestsPage';
import BugsPage from './pages/BugsPage';
import TestsPage from './pages/TestsPage';

export default function App() {
  return (
    <BrowserRouter>
      <Toaster />
      <AlertDialogHost />
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<Navigate to="/login?reset=1" replace />} />
        <Route path="/terms" element={<LegalPage type="terms" />} />
        <Route path="/privacy" element={<LegalPage type="privacy" />} />

        {/* Protected Workspace Routes */}
        <Route
          element={
            <ProtectedRoute>
              <AppShell />
            </ProtectedRoute>
          }
        >
          <Route path="/repositories" element={<RepositoriesPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />

          {/* Repository Intelligence Routes */}
          <Route path="/repos/:repoId" element={<DashboardPage />} />
          <Route path="/repos/:repoId/jobs" element={<JobsPage />} />
          <Route path="/repos/:repoId/codebase" element={<CodebasePage />} />
          <Route path="/repos/:repoId/graph" element={<DependencyGraphPage />} />
          <Route path="/repos/:repoId/apis" element={<ApisPage />} />
          <Route path="/repos/:repoId/database" element={<DatabasePage />} />
          <Route path="/repos/:repoId/impact" element={<ImpactPage />} />
          <Route path="/repos/:repoId/prs" element={<PullRequestsPage />} />
          <Route path="/repos/:repoId/assistant" element={<Navigate to="/dashboard" replace />} />
          <Route path="/repos/:repoId/bugs" element={<BugsPage />} />
          <Route path="/repos/:repoId/tests" element={<TestsPage />} />
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
