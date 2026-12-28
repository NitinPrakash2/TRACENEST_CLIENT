import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import AppShell from './components/AppShell';
import Toaster from './components/Toaster';
import AlertDialogHost from './components/AlertDialogHost';
import ErrorBoundary from './components/ErrorBoundary';
import { LoadingState } from './components/ui';

// Keep landing page eager for instant first paint; lazy-load all other routes
import LandingPage from './pages/landing';

const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const LegalPage = lazy(() => import('./pages/LegalPage'));
const RepositoriesPage = lazy(() => import('./pages/RepositoriesPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const JobsPage = lazy(() => import('./pages/JobsPage'));
const CodebasePage = lazy(() => import('./pages/CodebasePage'));
const DependencyGraphPage = lazy(() => import('./pages/DependencyGraphPage'));
const ApisPage = lazy(() => import('./pages/ApisPage'));
const DatabasePage = lazy(() => import('./pages/DatabasePage'));
const ImpactPage = lazy(() => import('./pages/ImpactPage'));
const PullRequestsPage = lazy(() => import('./pages/PullRequestsPage'));
const BugsPage = lazy(() => import('./pages/BugsPage'));
const TestsPage = lazy(() => import('./pages/TestsPage'));

function PageFallback() {
  return (
    <div className="min-h-screen bg-[#fcfcfd] p-6">
      <LoadingState />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Toaster />
      <AlertDialogHost />
      <ErrorBoundary>
        <Suspense fallback={<PageFallback />}>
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
        </Suspense>
      </ErrorBoundary>
    </BrowserRouter>
  );
}
