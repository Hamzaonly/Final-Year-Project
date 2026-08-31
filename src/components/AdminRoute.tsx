import { ReactNode, useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/src/lib/auth';
import { fetchAdminMe, prefetchAdminDashboard } from '@/src/services/adminApi';

export default function AdminRoute({ children }: { children: ReactNode }) {
  const { user, loading, isAdmin, refreshAdminStatus } = useAuth();
  const location = useLocation();
  const [checking, setChecking] = useState(!isAdmin);
  const [allowed, setAllowed] = useState(isAdmin);

  useEffect(() => {
    let cancelled = false;

    async function verify() {
      if (loading) return;

      if (!user) {
        if (!cancelled) {
          setAllowed(false);
          setChecking(false);
        }
        return;
      }

      // Already known admin — render immediately and soft-verify in background.
      if (isAdmin) {
        if (!cancelled) {
          setAllowed(true);
          setChecking(false);
        }
        void prefetchAdminDashboard();
        return;
      }

      if (!cancelled) setChecking(true);

      try {
        const refreshed = await refreshAdminStatus();
        if (refreshed) {
          if (!cancelled) {
            setAllowed(true);
            setChecking(false);
          }
          void prefetchAdminDashboard();
          return;
        }

        const me = await fetchAdminMe();
        if (!cancelled) {
          setAllowed(me.isAdmin);
          setChecking(false);
        }
        if (me.isAdmin) void prefetchAdminDashboard();
      } catch {
        if (!cancelled) {
          setAllowed(isAdmin);
          setChecking(false);
        }
      }
    }

    verify();
    return () => {
      cancelled = true;
    };
  }, [user, loading, location.pathname, refreshAdminStatus, isAdmin]);

  if (loading || checking) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-teal-600 border-t-transparent" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!user.emailVerified) {
    return <Navigate to="/verify-email" replace />;
  }

  if (!allowed) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}
