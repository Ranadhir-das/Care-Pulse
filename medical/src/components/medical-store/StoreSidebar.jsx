import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Package, ClipboardList, LogOut, Home } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import logo from '../../assets/img/logo1.png';

const STORE_MENU = [
  { name: 'Inventory', path: '/store', icon: Package },
  { name: 'Order Requests', path: '/store/orders', icon: ClipboardList },
];

const getInitials = (name) => {
  if (!name) return 'ST';
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
};

export default function StoreSidebar() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    toast.info('Signed out of Store Portal.');
    navigate('/login');
  };

  return (
    <aside className="cp-sidebar cp-sidebar--store" aria-label="Store sidebar">
      <div className="cp-sidebar__header cp-sidebar__header--store">
        <img src={logo} alt="" className="cp-sidebar__logo" aria-hidden="true" />
        <div className="cp-sidebar__brand">
          <span className="cp-sidebar__title">
            Care<span>Pulse</span>
          </span>
          <span className="cp-sidebar__role">Pharmacy Hub</span>
        </div>
      </div>

      <nav className="cp-sidebar__nav" aria-label="Store navigation">
        {STORE_MENU.map(({ name, path, icon: Icon }) => {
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
              <Icon size={20} className="cp-sidebar__icon" aria-hidden="true" />
              <span className="cp-sidebar__label">{name}</span>
            </Link>
          );
        })}
      </nav>

      <div className="cp-sidebar__footer cp-sidebar__footer--store">
        <div className="cp-store-profile">
          <div className="cp-store-profile__avatar" aria-hidden="true">
            {getInitials(user?.name)}
          </div>
          <div className="cp-store-profile__info">
            <span className="cp-store-profile__name">{user?.name || 'Store Account'}</span>
            <span className="cp-store-profile__role">Medical Store</span>
          </div>
        </div>

        <Link to="/" className="cp-sidebar__secondary-btn cp-sidebar__secondary-btn--store" title="Public site">
          <Home size={18} aria-hidden="true" />
          <span className="cp-sidebar__label">Public Site</span>
        </Link>

        <button
          type="button"
          className="cp-sidebar__logout cp-sidebar__logout--store"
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
