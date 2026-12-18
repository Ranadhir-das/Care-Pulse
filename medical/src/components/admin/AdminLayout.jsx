import React from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import AdminSidebar from './AdminSidebar';
import NotificationBell from '../shared/NotificationBell';

const ROUTE_TITLES = {
  '/admin': 'Dashboard',
  '/admin/stores': 'Pharmacies',
  '/admin/doctors': 'Doctors',
  '/admin/link-doctor': 'Link Schedules',
  '/admin/bookings': 'Bookings & Inquiries',
  '/admin/users': 'Users & Roles',
  '/admin/patients': 'Patient Records',
};

export default function AdminLayout() {
  const { pathname } = useLocation();
  const sectionTitle = ROUTE_TITLES[pathname] || 'Super Admin';

  return (
    <div className="cp-portal-shell cp-portal-shell--admin">
      <a href="#main-content" className="cp-skip-link visually-hidden">
        Skip to main content
      </a>
      <AdminSidebar />
      <main id="main-content" className="cp-portal-main">
        <div className="cp-portal-bar">
          <div className="cp-portal-bar__crumb">
            <span className="cp-role-pill cp-role-pill--admin">Super Admin</span>
            <span className="cp-portal-bar__sep" aria-hidden="true">/</span>
            <span className="cp-portal-bar__current">{sectionTitle}</span>
          </div>
          <NotificationBell />
        </div>
        <Outlet />
      </main>
    </div>
  );
}
