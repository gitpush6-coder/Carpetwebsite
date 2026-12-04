import React from 'react';
import AdminSidebar from './AdminSidebar';
import './AdminLayout.css';
import { Outlet } from 'react-router-dom';
import AdminHeader from './AdminHeader';

/**
 * AdminLayout – wrapper for all admin pages.
 * Renders a responsive sidebar and a main content area where child routes are displayed.
 */
const AdminLayout = () => {
  return (
    <div className="admin-layout">
      <AdminSidebar />
      <div className="admin-workspace"><AdminHeader /><main className="admin-main"><Outlet /></main></div>
    </div>
  );
};

export default AdminLayout;
