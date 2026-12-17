import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../contexts/authContext'
import type { UserRole } from '../types/api'

interface ProtectedRouteProps {
  allowedRoles: UserRole[]
}

export function ProtectedRoute({ allowedRoles }: ProtectedRouteProps) {
  const { user, isAuthenticated, isLoading } = useAuth()
  const location = useLocation()

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <p className="text-sm text-slate-600">Memverifikasi sesi login...</p>
      </div>
    )
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />
  }

  if (!allowedRoles.includes(user.role)) {
    return <Navigate to={user.role === 'AdminHR' ? '/admin/overview' : '/ess/leaves'} replace />
  }

  return <Outlet />
}
