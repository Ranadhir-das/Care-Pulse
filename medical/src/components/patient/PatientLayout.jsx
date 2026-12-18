import React from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { CalendarCheck, FileText, User, Search, Home, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import NotificationBell from '../shared/NotificationBell';
import logo from '../../assets/img/logo1.png';

const PATIENT_MENU = [
  { name: 'My Bookings', path: '/dashboard', icon: CalendarCheck },
  { name: 'My Prescriptions', path: '/dashboard/prescriptions', icon: FileText },
  { name: 'My Profile', path: '/dashboard/profile', icon: User },
];

export default function PatientLayout() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    toast.info('Signed out of your patient account.');
    navigate('/login');
  };

  return (
    <div className="cp-portal-shell">
      <a href="#main-content" className="cp-skip-link visually-hidden">
        Skip to main content
      </a>

      <aside className="cp-sidebar cp-sidebar--store" aria-label="Patient account sidebar">
        <div className="cp-sidebar__header" style={{ background: 'var(--grad-primary)', color: '#fff', borderBottom: 'none' }}>
          <img src={logo} alt="" className="cp-sidebar__logo" aria-hidden="true" />
          <div className="cp-sidebar__brand">
            <span className="cp-sidebar__title">
              Care<span style={{ color: '#bfdbfe' }}>Pulse</span>
            </span>
            <span className="cp-sidebar__role">Patient Account</span>
          </div>
        </div>

        <nav className="cp-sidebar__nav" aria-label="Patient navigation">
          {PATIENT_MENU.map(({ name, path, icon: Icon }) => {
            const active = location.pathname === path;
            return (
              <Link
                key={path}
                to={path}
                className={`cp-sidebar__link cp-sidebar__link--store ${
                  active ? 'cp-sidebar__link--active' : ''
                }`}
                aria-current={active ? 'page' : undefined}
                title={name}
              >
                <Icon size={19} className="cp-sidebar__icon" aria-hidden="true" />
                <span className="cp-sidebar__label">{name}</span>
              </Link>
            );
          })}
          <Link to="/specialists" className="cp-sidebar__link cp-sidebar__link--store" title="Book New Slot">
            <Search size={19} className="cp-sidebar__icon" aria-hidden="true" />
            <span className="cp-sidebar__label">Book New Slot</span>
          </Link>
        </nav>

        <div className="cp-sidebar__footer cp-sidebar__footer--store">
          <div className="cp-store-profile">
            <div
              className="cp-store-profile__avatar"
              style={{ background: 'var(--grad-primary)' }}
              aria-hidden="true"
            >
              {(user?.name || 'PT').slice(0, 2).toUpperCase()}
            </div>
            <div className="cp-store-profile__info">
              <span className="cp-store-profile__name">{user?.name || 'Patient'}</span>
              <span className="cp-store-profile__role">{user?.email}</span>
            </div>
          </div>

          <Link
            to="/"
            className="cp-sidebar__secondary-btn cp-sidebar__secondary-btn--store"
            title="Public site"
          >
            <Home size={16} aria-hidden="true" />
            <span className="cp-sidebar__label">Home</span>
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
          <span className="cp-muted">Welcome, {user?.name}</span>
          <NotificationBell />
        </div>
        <Outlet />
      </main>
    </div>
  );
}
