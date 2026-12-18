import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Store,
  Stethoscope,
  Link2,
  CalendarCheck,
  Shield,
  LogOut,
  Home,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import logo from '../../assets/img/logo1.png';

const MENU_ITEMS = [
  { name: 'Overview', path: '/admin', icon: LayoutDashboard },
  { name: 'Pharmacies', path: '/admin/stores', icon: Store },
  { name: 'Doctors', path: '/admin/doctors', icon: Stethoscope },
  { name: 'Link Schedules', path: '/admin/link-doctor', icon: Link2 },
  { name: 'Bookings & Inquiries', path: '/admin/bookings', icon: CalendarCheck },
  { name: 'Users & Roles', path: '/admin/users', icon: Shield },
];

export default function AdminSidebar() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    toast.info('Signed out of Super Admin Portal.');
    navigate('/login');
  };

  return (
    <aside className="cp-sidebar cp-sidebar--light" aria-label="Super Admin navigation sidebar">
      <div className="cp-sidebar__brand-bar">
        <Link to="/admin" className="cp-sidebar__brand-link">
          <img src={logo} alt="" className="cp-sidebar__logo" aria-hidden="true" />
          <div className="cp-sidebar__brand">
            <span className="cp-sidebar__title">
              Care<span>Pulse</span>
            </span>
            <span className="cp-sidebar__role">Super Admin</span>
          </div>
        </Link>
      </div>

      <nav className="cp-sidebar__nav" aria-label="Super Admin navigation">
        {MENU_ITEMS.map(({ name, path, icon: Icon }) => {
          const active =
            location.pathname === path ||
            (path === '/admin/users' && location.pathname === '/admin/patients');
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
      </nav>

      <div className="cp-sidebar__footer cp-sidebar__footer--light">
        {user && (
          <div className="cp-store-profile">
            <div className="cp-store-profile__avatar cp-avatar--admin" aria-hidden="true">
              {(user.name || 'SA').slice(0, 2).toUpperCase()}
            </div>
            <div className="cp-store-profile__info">
              <span className="cp-store-profile__name">{user.name}</span>
              <span className="cp-store-profile__role">{user.email}</span>
            </div>
          </div>
        )}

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
  );
}
