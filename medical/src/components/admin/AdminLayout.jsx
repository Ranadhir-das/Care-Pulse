import React from 'react';
import { Outlet } from 'react-router-dom';
import AdminSidebar from './AdminSidebar';

export default function AdminLayout() {
  return (
    <div className="cp-portal-shell cp-portal-shell--admin">
      <a href="#main-content" className="cp-skip-link visually-hidden">
        Skip to main content
      </a>
      <AdminSidebar />
      <main id="main-content" className="cp-portal-main">
        <Outlet />
      </main>
    </div>
  );
}
