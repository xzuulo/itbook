import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../store/auth.js';

export function RequireAuth() {
  const token = useAuth((s) => s.token);
  if (!token) return <Navigate to="/login" replace />;
  return <Outlet />;
}
