import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Stethoscope,
  Users,
  Link2,
  Store,
  LogOut,
  Home,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import logo from '../../assets/img/logo1.png';

const MENU_ITEMS = [
  { name: 'Dashboard', path: '/admin', icon: LayoutDashboard },
  { name: 'Manage Doctors', path: '/admin/doctors', icon: Stethoscope },
  { name: 'Patient Records', path: '/admin/patients', icon: Users },
  { name: 'Link Doctor', path: '/admin/link-doctor', icon: Link2 },
  { name: 'Manage Stores', path: '/admin/stores', icon: Store },
];

export default function AdminSidebar() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    toast.info('Signed out of Admin Portal.');
    navigate('/login');
  };

  return (
    <aside className="cp-sidebar cp-sidebar--admin" aria-label="Admin sidebar">
      <div className="cp-sidebar__header">
        <img src={logo} alt="" className="cp-sidebar__logo" aria-hidden="true" />
        <div className="cp-sidebar__brand">
          <span className="cp-sidebar__title">
            Care<span>Pulse</span>
          </span>
          <span className="cp-sidebar__role">Admin Portal</span>
        </div>
      </div>

      <nav className="cp-sidebar__nav" aria-label="Admin navigation">
        {MENU_ITEMS.map(({ name, path, icon: Icon }) => {
          const active = location.pathname === path;
          return (
            <Link
              key={path}
              to={path}
              className={`cp-sidebar__link ${active ? 'cp-sidebar__link--active' : ''}`}
              aria-current={active ? 'page' : undefined}
              title={name}
            >
              <Icon size={20} className="cp-sidebar__icon" aria-hidden="true" />
              <span className="cp-sidebar__label">{name}</span>
            </Link>
          );
        })}
      </nav>

      <div className="cp-sidebar__footer">
        {user && (
          <div className="cp-sidebar__user">
            <span className="cp-sidebar__user-name">{user.name}</span>
            <span className="cp-sidebar__user-email">{user.email}</span>
          </div>
        )}
        <Link to="/" className="cp-sidebar__secondary-btn" title="Public site">
          <Home size={18} aria-hidden="true" />
          <span className="cp-sidebar__label">Public Site</span>
        </Link>
        <button
          type="button"
          className="cp-sidebar__logout"
          onClick={handleLogout}
          aria-label="Logout"
          title="Logout"
        >
          <LogOut size={18} aria-hidden="true" />
          <span className="cp-sidebar__label">Logout</span>
        </button>
      </div>
    </aside>
  );
}
