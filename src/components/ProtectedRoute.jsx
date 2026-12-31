import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LoadingState } from './ui';

function isValidJwtFormat(token) {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  try {
    const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
    if (payload?.exp && payload.exp * 1000 <= Date.now()) return false;
    return true;
  } catch {
    return false;
  }
}

export default function ProtectedRoute({ children }) {
  const location = useLocation();
  const { token, isAuthenticated, authLoading } = useAuth();

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#fcfcfd] p-6">
        <LoadingState label="Restoring session..." />
      </div>
    );
  }

  // Block direct access to /dashboard or any protected route if missing, malformed, or expired
  if (!isAuthenticated || !isValidJwtFormat(token)) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return children;
}
