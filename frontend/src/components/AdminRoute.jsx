import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Loading from './Loading';

/**
 * AdminRoute – protects admin‑only sections of the app.
 *
 * - While auth state is loading, show a loading spinner.
 * - If no user is logged in → redirect to admin sign-in.
 * - If logged‑in but role !== 'admin' → redirect to the safe public page (home).
 * - Otherwise render the nested admin routes via <Outlet />.
 */
const AdminRoute = () => {
  const { user, loading } = useAuth();

  if (loading) {
    // Keep the UI stable while we verify the session.
    return <Loading />;
  }

  if (!user) {
    return <Navigate to="/login?redirect=admin" replace />;
  }

  if (!['admin', 'superAdmin', 'productManager', 'orderManager'].includes(user.role)) {
    // Authenticated but not an admin – send to a safe public page.
    return <Navigate to="/" replace />;
  }

  // User is admin – render child routes.
  return <Outlet />;
};

export default AdminRoute;
