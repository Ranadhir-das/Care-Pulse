import React from 'react';
import { Outlet } from 'react-router-dom';
import AdminSidebar from './AdminSidebar';
import NotificationBell from '../shared/NotificationBell';

export default function AdminLayout() {
  return (
    <div className="cp-portal-shell cp-portal-shell--admin">
      <a href="#main-content" className="cp-skip-link visually-hidden">
        Skip to main content
      </a>
      <AdminSidebar />
      <main id="main-content" className="cp-portal-main">
        <div className="cp-portal-topbar">
          <span className="cp-muted">CarePulse Super Admin — Full Platform Control</span>
          <NotificationBell />
        </div>
        <Outlet />
      </main>
    </div>
  );
}
