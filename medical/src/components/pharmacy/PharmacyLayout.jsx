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
  { name: 'Overview', path: '/pharmacy', icon: LayoutDashboard },
  { name: 'Location & Rx Format', path: '/pharmacy/location', icon: MapPin },
  { name: 'Doctors & Schedules', path: '/pharmacy/doctors', icon: Stethoscope },
  { name: 'Incoming Bookings', path: '/pharmacy/bookings', icon: CalendarCheck },
  { name: 'Prescription Desk', path: '/pharmacy/prescriptions', icon: FileText },
];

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

  return (
    <div className="cp-portal-shell cp-portal-shell--store">
      <a href="#main-content" className="cp-skip-link visually-hidden">
        Skip to main content
      </a>

      <aside className="cp-sidebar cp-sidebar--store" aria-label="Pharmacy navigation sidebar">
        <div className="cp-sidebar__header cp-sidebar__header--store">
          <img src={logo} alt="" className="cp-sidebar__logo" aria-hidden="true" />
          <div className="cp-sidebar__brand">
            <span className="cp-sidebar__title">
              Care<span>Pulse</span>
            </span>
            <span className="cp-sidebar__role">Pharmacy Portal</span>
          </div>
        </div>

        <nav className="cp-sidebar__nav" aria-label="Pharmacy navigation">
          {PHARMACY_MENU.map(({ name, path, icon: Icon }) => {
            const active = location.pathname === path;
            return (
              <Link
                key={path}
                to={path}
                className={`cp-sidebar__link cp-sidebar__link--store ${
                  active ? 'cp-sidebar__link--store-active' : ''
                }`}
                aria-current={active ? 'page' : undefined}
                title={name}
              >
                <Icon size={19} className="cp-sidebar__icon" aria-hidden="true" />
                <span className="cp-sidebar__label">{name}</span>
              </Link>
            );
          })}
        </nav>

        <div className="cp-sidebar__footer cp-sidebar__footer--store">
          <div className="cp-store-profile">
            <div className="cp-store-profile__avatar" aria-hidden="true">
              {(user?.pharmacy?.store_name || user?.name || 'PH').slice(0, 2).toUpperCase()}
            </div>
            <div className="cp-store-profile__info">
              <span className="cp-store-profile__name">
                {user?.pharmacy?.store_name || user?.name || 'Pharmacy'}
              </span>
              <span className="cp-store-profile__role">{user?.email}</span>
            </div>
          </div>

          <Link
            to="/"
            className="cp-sidebar__secondary-btn cp-sidebar__secondary-btn--store"
            title="Public site"
          >
            <Home size={16} aria-hidden="true" />
            <span className="cp-sidebar__label">Public Site</span>
          </Link>

          <button
            type="button"
            className="cp-sidebar__logout cp-sidebar__logout--store"
            onClick={handleLogout}
          >
            <LogOut size={16} aria-hidden="true" />
            <span className="cp-sidebar__label">Logout</span>
          </button>
        </div>
      </aside>

      <main id="main-content" className="cp-portal-main">
        <div className="cp-portal-topbar">
          <span className="cp-muted">
            {user?.pharmacy?.store_name
              ? `${user.pharmacy.store_name} · ${user.pharmacy.city || user.pharmacy.address || ''}`
              : 'Complete your pharmacy setup'}
          </span>
          <NotificationBell />
        </div>
        <Outlet />
      </main>
    </div>
  );
}
