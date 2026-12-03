import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore, getRoleRedirectPath } from '../../store/authStore';
import { UserRole } from '../../types';

interface RoleGuardProps {
  children: React.ReactNode;
  allowedRoles: UserRole[];
}

export const RoleGuard: React.FC<RoleGuardProps> = ({ children, allowedRoles }) => {
  const { user, isAuthenticated } = useAuthStore();
  const location = useLocation();

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    // Redirect to user's own dashboard instead of root
    return <Navigate to={getRoleRedirectPath(user.role)} replace />;
  }

  return <>{children}</>;
};

