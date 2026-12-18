import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Shield,
  Store,
  Stethoscope,
  CalendarCheck,
  Users,
  Link2,
  LogOut,
  Home,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import logo from '../../assets/img/logo1.png';

const MENU_ITEMS = [
  { name: 'Platform Overview', path: '/admin', icon: LayoutDashboard },
  { name: 'Users & Roles', path: '/admin/users', icon: Shield },
  { name: 'Pharmacies', path: '/admin/stores', icon: Store },
  { name: 'All Doctors', path: '/admin/doctors', icon: Stethoscope },
  { name: 'Link Schedules', path: '/admin/link-doctor', icon: Link2 },
  { name: 'Bookings & Inquiries', path: '/admin/bookings', icon: CalendarCheck },
  { name: 'Patients', path: '/admin/patients', icon: Users },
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
    <aside className="cp-sidebar cp-sidebar--admin" aria-label="Super Admin sidebar">
      <div className="cp-sidebar__header">
        <img src={logo} alt="" className="cp-sidebar__logo" aria-hidden="true" />
        <div className="cp-sidebar__brand">
          <span className="cp-sidebar__title">
            Care<span>Pulse</span>
          </span>
          <span className="cp-sidebar__role">Super Admin</span>
        </div>
      </div>

      <nav className="cp-sidebar__nav" aria-label="Super Admin navigation">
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
              <Icon size={19} className="cp-sidebar__icon" aria-hidden="true" />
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
          <Home size={16} aria-hidden="true" />
          <span className="cp-sidebar__label">Public Site</span>
        </Link>
        <button type="button" className="cp-sidebar__logout" onClick={handleLogout}>
          <LogOut size={16} aria-hidden="true" />
          <span className="cp-sidebar__label">Logout</span>
        </button>
      </div>
    </aside>
  );
}
