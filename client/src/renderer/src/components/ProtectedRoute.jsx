import { Navigate } from 'react-router-dom';
import { useAuth } from './AuthProvider';

/**
 * We wrap any element that should only be visible to authenticated users with this component:
 * <ProtectedRoute><Dashboard /></ProtectedRoute>
 */
export default function ProtectedRoute({ children }) {
  const { session, loading } = useAuth();

  if (loading) {
    // While we are still checking (loading is true), render nothing / splash‑screen / spinner
    return null;
  }

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  return children;
}
