import { Navigate } from 'react-router-dom';
import { useAuth, homeForRole } from '../context/AuthContext';

// Auth guard; pass roles={['student']} etc. to also restrict by account role.
// Users of the wrong role are sent to their own home page.
export default function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="page"><p className="muted">Loading…</p></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role || 'student')) {
    return <Navigate to={homeForRole(user.role)} replace />;
  }
  return children;
}
