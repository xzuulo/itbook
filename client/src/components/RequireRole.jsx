import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../store/auth.js';

export function RequireRole({ role }) {
  const user = useAuth((s) => s.user);
  if (user?.role !== role) return <Navigate to="/" replace />;
  return <Outlet />;
}
