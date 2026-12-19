import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, LayoutDashboard, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import NotificationBell from './NotificationBell';
import ThemeToggle from './ThemeToggle';

const NAV_LINKS = [
  { label: 'Specialists', path: '/specialists' },
  { label: 'Pharmacies', path: '/pharmacies' },
  { label: 'Care services', path: '/care-services' },
  { label: 'About', path: '/about' },
  { label: 'Contact', path: '/contact' },
];

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const closeMenu = () => setMenuOpen(false);

  const handleLogout = () => {
    logout();
    closeMenu();
    toast.info('You have been signed out.');
    navigate('/login');
  };

  const portalPath =
    user?.role === 'super_admin'
      ? '/admin'
      : user?.role === 'pharmacy'
        ? '/pharmacy'
        : user?.role === 'user'
          ? '/dashboard'
          : null;
  const portalLabel =
    user?.role === 'super_admin'
      ? 'Super Admin'
      : user?.role === 'pharmacy'
        ? 'Pharmacy Portal'
        : user?.role === 'user'
          ? 'My Dashboard'
          : null;

  return (
    <header className="cp-header">
      <a href="#main-content" className="cp-skip-link visually-hidden">
        Skip to main content
      </a>

      <div className="cp-header__inner">
        <Link to="/" className="cp-brand" onClick={closeMenu}>
          <span className="cp-brand__mark" aria-hidden="true" />
          <span>
            Care<span className="cp-brand__accent">Pulse</span>
          </span>
        </Link>

        <button
          type="button"
          className="cp-nav-toggle"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          aria-controls="primary-navigation"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
        >
          {menuOpen ? <X size={20} strokeWidth={1.5} aria-hidden="true" /> : <Menu size={20} strokeWidth={1.5} aria-hidden="true" />}
        </button>

        <nav
          id="primary-navigation"
          aria-label="Primary"
          className={`cp-nav ${menuOpen ? 'cp-nav--open' : ''}`}
        >
          <ul className="cp-nav__list">
            {NAV_LINKS.map((item) => (
              <li key={item.path}>
                <Link
                  to={item.path}
                  aria-current={location.pathname === item.path ? 'page' : undefined}
                  onClick={closeMenu}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>

          <div className="cp-nav__actions">
            <ThemeToggle />
            {isAuthenticated ? (
              <>
                <NotificationBell />
                {portalPath && (
                  <Link
                    to={portalPath}
                    className="cp-btn cp-btn--primary cp-btn--sm"
                    onClick={closeMenu}
                  >
                    <LayoutDashboard size={15} strokeWidth={1.5} aria-hidden="true" />
                    <span>{portalLabel}</span>
                  </Link>
                )}
                <span className="cp-user-greeting">{user.name}</span>
                <button
                  type="button"
                  className="cp-btn cp-btn--secondary cp-btn--sm"
                  onClick={handleLogout}
                >
                  <LogOut size={15} strokeWidth={1.5} aria-hidden="true" />
                  <span>Sign out</span>
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="cp-nav__text-link" onClick={closeMenu}>
                  Sign in
                </Link>
                <Link
                  to="/specialists"
                  className="cp-btn cp-btn--primary cp-btn--sm"
                  onClick={closeMenu}
                >
                  Find a specialist
                </Link>
              </>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}
