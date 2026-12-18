import React from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { CalendarCheck, FileText, User, Search, Home, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import NotificationBell from '../shared/NotificationBell';
import logo from '../../assets/img/logo1.png';

const PATIENT_MENU = [
  { name: 'Dashboard', path: '/dashboard', icon: CalendarCheck },
  { name: 'Prescriptions', path: '/dashboard/prescriptions', icon: FileText },
  { name: 'My Profile', path: '/dashboard/profile', icon: User },
];

const ROUTE_TITLES = {
  '/dashboard': 'Dashboard',
  '/dashboard/prescriptions': 'My Prescriptions',
  '/dashboard/profile': 'My Profile',
};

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

  const sectionTitle = ROUTE_TITLES[location.pathname] || 'Patient Portal';

  return (
    <div className="cp-portal-shell">
      <a href="#main-content" className="cp-skip-link visually-hidden">
        Skip to main content
      </a>

      <aside className="cp-sidebar cp-sidebar--light" aria-label="Patient account sidebar">
        <div className="cp-sidebar__brand-bar">
          <Link to="/dashboard" className="cp-sidebar__brand-link">
            <img src={logo} alt="" className="cp-sidebar__logo" aria-hidden="true" />
            <div className="cp-sidebar__brand">
              <span className="cp-sidebar__title">
                Care<span>Pulse</span>
              </span>
              <span className="cp-sidebar__role">Patient Account</span>
            </div>
          </Link>
        </div>

        <nav className="cp-sidebar__nav" aria-label="Patient navigation">
          {PATIENT_MENU.map(({ name, path, icon: Icon }) => {
            const active = location.pathname === path;
            return (
              <Link
                key={path}
                to={path}
                className={`cp-sidebar__nav-item ${active ? 'cp-sidebar__nav-item--active' : ''}`}
                aria-current={active ? 'page' : undefined}
                title={name}
              >
                <Icon size={18} strokeWidth={1.75} className="cp-sidebar__icon" aria-hidden="true" />
                <span className="cp-sidebar__label">{name}</span>
              </Link>
            );
          })}

          <div className="cp-sidebar__cta-wrap">
            <Link
              to="/specialists"
              className="cp-btn cp-btn--primary cp-btn--sm cp-btn--full"
              title="Find & Book Doctor"
            >
              <Search size={15} aria-hidden="true" />
              <span className="cp-sidebar__label">Find &amp; Book Doctor</span>
            </Link>
          </div>
        </nav>

        <div className="cp-sidebar__footer cp-sidebar__footer--light">
          <div className="cp-store-profile">
            <div className="cp-store-profile__avatar cp-avatar--patient" aria-hidden="true">
              {(user?.name || 'PT').slice(0, 2).toUpperCase()}
            </div>
            <div className="cp-store-profile__info">
              <span className="cp-store-profile__name">{user?.name || 'Patient'}</span>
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
            <span className="cp-role-pill cp-role-pill--patient">Patient</span>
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
