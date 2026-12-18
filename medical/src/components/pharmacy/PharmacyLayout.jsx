import React from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  MapPin,
  Stethoscope,
  CalendarCheck,
  FileText,
  Home,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import NotificationBell from '../shared/NotificationBell';
import logo from '../../assets/img/logo1.png';

const PHARMACY_MENU = [
  { name: 'Dashboard', path: '/pharmacy', icon: LayoutDashboard },
  { name: 'Bookings Queue', path: '/pharmacy/bookings', icon: CalendarCheck },
  { name: 'Doctors & Timing', path: '/pharmacy/doctors', icon: Stethoscope },
  { name: 'Prescriptions', path: '/pharmacy/prescriptions', icon: FileText },
  { name: 'Location & Rx Pad', path: '/pharmacy/location', icon: MapPin },
];

const ROUTE_TITLES = {
  '/pharmacy': 'Dashboard',
  '/pharmacy/bookings': 'Bookings Queue',
  '/pharmacy/doctors': 'Doctors & Timing',
  '/pharmacy/prescriptions': 'Prescription Desk',
  '/pharmacy/location': 'Location & Rx Letterhead',
};

export default function PharmacyLayout() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    toast.info('Signed out of Pharmacy Portal.');
    navigate('/login');
  };

  const storeName = user?.pharmacy?.store_name?.trim() || user?.name || 'Pharmacy';
  const sectionTitle = ROUTE_TITLES[location.pathname] || 'Pharmacy Portal';

  return (
    <div className="cp-portal-shell cp-portal-shell--store">
      <a href="#main-content" className="cp-skip-link visually-hidden">
        Skip to main content
      </a>

      <aside className="cp-sidebar cp-sidebar--light" aria-label="Pharmacy navigation sidebar">
        <div className="cp-sidebar__brand-bar">
          <Link to="/pharmacy" className="cp-sidebar__brand-link">
            <img src={logo} alt="" className="cp-sidebar__logo" aria-hidden="true" />
            <div className="cp-sidebar__brand">
              <span className="cp-sidebar__title">
                Care<span>Pulse</span>
              </span>
              <span className="cp-sidebar__role cp-sidebar__role--store">Pharmacy Portal</span>
            </div>
          </Link>
        </div>

        <nav className="cp-sidebar__nav" aria-label="Pharmacy navigation">
          {PHARMACY_MENU.map(({ name, path, icon: Icon }) => {
            const active = location.pathname === path;
            return (
              <Link
                key={path}
                to={path}
                className={`cp-sidebar__nav-item ${
                  active ? 'cp-sidebar__nav-item--store-active' : ''
                }`}
                aria-current={active ? 'page' : undefined}
                title={name}
              >
                <Icon size={18} strokeWidth={1.75} className="cp-sidebar__icon" aria-hidden="true" />
                <span className="cp-sidebar__label">{name}</span>
              </Link>
            );
          })}
        </nav>

        <div className="cp-sidebar__footer cp-sidebar__footer--light">
          <div className="cp-store-profile">
            <div className="cp-store-profile__avatar cp-avatar--store" aria-hidden="true">
              {storeName.slice(0, 2).toUpperCase()}
            </div>
            <div className="cp-store-profile__info">
              <span className="cp-store-profile__name">{storeName}</span>
              <span className="cp-store-profile__role">{user?.email}</span>
            </div>
          </div>

          <div className="cp-sidebar__footer-actions">
            <Link to="/" className="cp-sidebar__action-btn" title="Public site">
              <Home size={15} aria-hidden="true" />
              <span className="cp-sidebar__label">Site</span>
            </Link>
            <button
              type="button"
              className="cp-sidebar__action-btn cp-sidebar__action-btn--danger"
              onClick={handleLogout}
              title="Sign out"
            >
              <LogOut size={15} aria-hidden="true" />
              <span className="cp-sidebar__label">Logout</span>
            </button>
          </div>
        </div>
      </aside>

      <main id="main-content" className="cp-portal-main">
        <div className="cp-portal-bar">
          <div className="cp-portal-bar__crumb">
            <span className="cp-role-pill cp-role-pill--store">{storeName}</span>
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
