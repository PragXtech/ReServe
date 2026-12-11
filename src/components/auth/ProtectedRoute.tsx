import React from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Loader2, LogOut, ShieldAlert } from 'lucide-react';
import { getDashboardPathForRole, getRoleLabel, useReServe } from '../../context/ReServeContext';
import type { UserRole } from '../../types/reserve';

interface ProtectedRouteProps {
  allowedRoles?: UserRole[];
  children: React.ReactNode;
}

export function ProtectedRoute({ allowedRoles, children }: ProtectedRouteProps) {
  const { currentUser, isAuthenticated, authLoading, logout } = useReServe();
  const location = useLocation();
  const navigate = useNavigate();

  if (authLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-6">
        <div className="flex items-center gap-2.5 text-sm text-slate-600 dark:text-slate-300">
          <Loader2 className="w-5 h-5 animate-spin text-emerald-700" />
          <span>Verifying session and role permissions...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !currentUser) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(currentUser.role)) {
    const authorizedPath = getDashboardPathForRole(currentUser.role);
    return (
      <div className="min-h-[65vh] flex items-center justify-center p-6">
        <div className="reserve-card max-w-md w-full rounded-2xl p-6 text-center">
          <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
            Restricted Role Workspace
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
            Your account is registered as{' '}
            <strong className="text-slate-900 dark:text-white">{getRoleLabel(currentUser.role)}</strong>.
            Role-based access control prevents opening unauthorized dashboards.
          </p>
          <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate(authorizedPath, { replace: true })}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl reserve-accent-bg text-white text-sm font-medium hover:opacity-95 transition-opacity cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4" />
              Return to My Dashboard
            </button>
            <button
              type="button"
              onClick={async () => {
                await logout();
                navigate('/login');
              }}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" />
              Switch Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
