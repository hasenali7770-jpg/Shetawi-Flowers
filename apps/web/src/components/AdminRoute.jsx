import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';

// Guards routes that require an admin (role === 'admin') account.
// Signed-out users are sent to /login; signed-in non-admins are bounced home.
const AdminRoute = ({ children }) => {
  const { user, isAuthed } = useAuth();

  if (!isAuthed) return <Navigate to="/login" replace />;
  if (!user || user.role !== 'admin') return <Navigate to="/" replace />;

  return children;
};

export default AdminRoute;
export { AdminRoute };
