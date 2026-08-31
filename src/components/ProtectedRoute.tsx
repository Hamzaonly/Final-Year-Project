
import React, { ReactNode } from 'react';
import { useAuth } from '@/src/lib/auth';
import { Navigate, useLocation } from 'react-router-dom';

export default function ProtectedRoute({ 
  children, 
  allowUnverified = false 
}: { 
  children: ReactNode; 
  allowUnverified?: boolean; 
}) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-10 h-10 border-4 border-teal-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!user.emailVerified && !allowUnverified) {
    return <Navigate to="/verify-email" replace />;
  }

  return <>{children}</>;
}
