import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function ProtectedRoute({ children, allowedRole }) {
  const { isAuthenticated, isLoading, user } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <main className="cp-state-page" aria-busy="true">
        <div className="cp-state-card">
          <div className="cp-spinner" aria-hidden="true" />
          <p>Verifying your session…</p>
        </div>
      </main>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (allowedRole && user?.role !== allowedRole) {
    const fallback =
      user?.role === 'super_admin'
        ? '/admin'
        : user?.role === 'pharmacy'
          ? '/pharmacy'
          : user?.role === 'user'
            ? '/dashboard'
            : '/';
    return <Navigate to={fallback} replace />;
  }

  return children;
}
