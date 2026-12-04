import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import './AdminSidebar.css';
import {
  BarChart3,
  Image,
  Layers,
  LayoutDashboard,
  MessagesSquare,
  Package,
  Star,
  Tag,
  Users,
  Warehouse,
  ShoppingCart,
  Store,
  BookOpen,
  Phone,
} from 'lucide-react';

const AdminSidebar = () => {
  const { user } = useAuth();
  return (
    <nav className="admin-sidebar">
      <div className="admin-sidebar-brand"><span className="admin-brand-mark">S</span><div className="admin-brand-copy"><strong>SultanCarpet</strong><small>Atelier · Administration</small></div></div>
      <div className="admin-sidebar-nav">
        <div className="admin-nav-group">
          <span className="admin-nav-heading">Overview</span>
          <NavLink to="/admin" end title="Dashboard" aria-label="Dashboard" className={({ isActive }) => (isActive ? 'active' : undefined)}><LayoutDashboard className="icon" /><span className="admin-sidebar-label">Dashboard</span></NavLink>
        </div>
        <div className="admin-nav-group">
          <span className="admin-nav-heading">Catalog</span>
          <NavLink to="/admin/products" end title="All Products" aria-label="All Products" className={({ isActive }) => (isActive ? 'active' : undefined)}><Package className="icon" /><span className="admin-sidebar-label">All Products</span></NavLink>
          <NavLink to="/admin/categories" title="Categories" aria-label="Categories" className={({ isActive }) => (isActive ? 'active' : undefined)}><Tag className="icon" /><span className="admin-sidebar-label">Categories</span></NavLink>
          <NavLink to="/admin/collections" title="Collections" aria-label="Collections" className={({ isActive }) => (isActive ? 'active' : undefined)}><Layers className="icon" /><span className="admin-sidebar-label">Collections</span></NavLink>
          <NavLink to="/admin/featured" title="Featured Products" aria-label="Featured Products" className={({ isActive }) => (isActive ? 'active' : undefined)}><Star className="icon" /><span className="admin-sidebar-label">Featured Products</span></NavLink>
          <NavLink to="/admin/inventory" title="Inventory" aria-label="Inventory" className={({ isActive }) => (isActive ? 'active' : undefined)}><Warehouse className="icon" /><span className="admin-sidebar-label">Inventory</span></NavLink>
          <NavLink to="/admin/media" title="Media Library" aria-label="Media Library" className={({ isActive }) => (isActive ? 'active' : undefined)}><Image className="icon" /><span className="admin-sidebar-label">Media Library</span></NavLink>
        </div>
        <div className="admin-nav-group">
          <span className="admin-nav-heading">Sales</span>
          <NavLink to="/admin/orders" title="All Orders" aria-label="All Orders" className={({ isActive }) => (isActive ? 'active' : undefined)}><ShoppingCart className="icon" /><span className="admin-sidebar-label">All Orders</span></NavLink>
          <NavLink to="/admin/customers" title="User Management" aria-label="User Management" className={({ isActive }) => (isActive ? 'active' : undefined)}><Users className="icon" /><span className="admin-sidebar-label">User Management</span></NavLink>
          {['admin','superAdmin'].includes(user?.role) && <NavLink to="/admin/admin-users" title="Admin Users" aria-label="Admin Users" className={({ isActive }) => (isActive ? 'active' : undefined)}><Users className="icon" /><span className="admin-sidebar-label">Admin Users</span></NavLink>}
          <NavLink to="/admin/inquiries" title="Bespoke Enquiries" aria-label="Bespoke Enquiries" className={({ isActive }) => (isActive ? 'active' : undefined)}><MessagesSquare className="icon" /><span className="admin-sidebar-label">Bespoke Enquiries</span></NavLink>
        </div>
        <div className="admin-nav-group">
          <span className="admin-nav-heading">Store Management</span>
          <NavLink to="/admin/storefront" title="Homepage & Banners" aria-label="Homepage & Banners" className={({ isActive }) => (isActive ? 'active' : undefined)}><Store className="icon" /><span className="admin-sidebar-label">Homepage &amp; Banners</span></NavLink>
          <NavLink to="/admin/heritage" title="Our Heritage" aria-label="Our Heritage" className={({ isActive }) => (isActive ? 'active' : undefined)}><BookOpen className="icon" /><span className="admin-sidebar-label">Our Heritage</span></NavLink>
          <NavLink to="/admin/contact-settings" title="Contact & Footer" aria-label="Contact & Footer" className={({ isActive }) => (isActive ? 'active' : undefined)}><Phone className="icon" /><span className="admin-sidebar-label">Contact &amp; Footer</span></NavLink>
        </div>
        <div className="admin-nav-group">
          <span className="admin-nav-heading">Reports</span>
          <NavLink to="/admin/reports" title="Store Reports" aria-label="Store Reports" className={({ isActive }) => (isActive ? 'active' : undefined)}><BarChart3 className="icon" /><span className="admin-sidebar-label">Store Reports</span></NavLink>
        </div>
      </div>
      <div className="admin-sidebar-footer">Protected administrator access</div>
    </nav>
  );
};

export default AdminSidebar;
