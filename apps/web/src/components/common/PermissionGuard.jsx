import { useSelector } from 'react-redux';
import { Navigate, useLocation } from 'react-router-dom';
import { hasPermission } from '@edunexus/shared';
import { ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export function usePermission() {
  const user = useSelector((state) => state.auth.user);
  const can = (moduleKey, action) => hasPermission(user, moduleKey, action);
  const hasRole = (...roles) => {
    const roleKey = user?.role?.key || user?.roleKey;
    return roles.includes(roleKey);
  };
  return { user, can, hasRole };
}

export function PermissionGuard({ module, action, roles, fallback = null, children }) {
  const { user, can, hasRole } = usePermission();
  if (!user) return fallback;
  if (roles && roles.length > 0 && !hasRole(...roles)) {
    return fallback;
  }
  if (module && action && !can(module, action)) {
    return fallback;
  }
  return children;
}

export function ProtectedRoute({ module, action, roles, children }) {
  const { user, isAuthenticated, initialized } = useSelector((state) => state.auth);
  const location = useLocation();

  if (!initialized) {
    return (
      <div className="min-h-screen edunexus-canvas flex items-center justify-center">
        <div className="glass-card rounded-2xl p-8 flex flex-col items-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-3 border-[#635BFF] border-t-transparent" />
          <p className="text-sm font-medium text-slate-400">Verifying EduNexus session...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  const roleKey = user?.role?.key || user?.roleKey;
  const roleAllowed = !roles || roles.length === 0 || roles.includes(roleKey);
  const permAllowed = !module || !action || hasPermission(user, module, action);

  if (!roleAllowed || !permAllowed) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-6">
        <div className="glass-card-elevated max-w-md rounded-2xl p-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400 border border-rose-500/30">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Access Restricted</h2>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Your role does not have permission to view this resource. Contact your administrator if you require access.
          </p>
          <Button className="mt-5" onClick={() => window.history.back()}>
            Go Back
          </Button>
        </div>
      </div>
    );
  }

  return children;
}
