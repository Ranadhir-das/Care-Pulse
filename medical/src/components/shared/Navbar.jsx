import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, LayoutDashboard, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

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
    user?.role === 'admin' ? '/admin' : user?.role === 'store' ? '/store' : null;
  const portalLabel =
    user?.role === 'admin' ? 'Admin Portal' : user?.role === 'store' ? 'Store Portal' : null;

  const isCurrent = (path) => (location.pathname === path ? 'page' : undefined);

  return (
    <header className="cp-header">
      <a href="#main-content" className="cp-skip-link visually-hidden">
        Skip to main content
      </a>

      <div className="cp-header__inner">
        <Link to="/" className="cp-brand" onClick={closeMenu}>
          Care<span>Pulse</span>
        </Link>

        <button
          type="button"
          className="cp-nav-toggle"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          aria-controls="primary-navigation"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
        >
          {menuOpen ? <X size={24} aria-hidden="true" /> : <Menu size={24} aria-hidden="true" />}
        </button>

        <nav
          id="primary-navigation"
          aria-label="Primary"
          className={`cp-nav ${menuOpen ? 'cp-nav--open' : ''}`}
        >
          <ul className="cp-nav__list">
            <li>
              <Link to="/" aria-current={isCurrent('/')} onClick={closeMenu}>
                Home
              </Link>
            </li>
            <li>
              <Link
                to="/find-doctors"
                aria-current={isCurrent('/find-doctors')}
                onClick={closeMenu}
              >
                Find Doctors
              </Link>
            </li>
            <li>
              <Link to="/#services" onClick={closeMenu}>
                Services
              </Link>
            </li>
            <li>
              <Link to="/#about" onClick={closeMenu}>
                About Us
              </Link>
            </li>
          </ul>

          <div className="cp-nav__actions">
            {isAuthenticated ? (
              <>
                {portalPath && (
                  <Link
                    to={portalPath}
                    className="cp-btn cp-btn--secondary cp-btn--sm"
                    onClick={closeMenu}
                  >
                    <LayoutDashboard size={16} aria-hidden="true" />
                    <span>{portalLabel}</span>
                  </Link>
                )}
                <span className="cp-user-greeting">
                  Hello, <strong>{user.name}</strong>
                </span>
                <button
                  type="button"
                  className="cp-btn cp-btn--danger cp-btn--sm"
                  onClick={handleLogout}
                >
                  <LogOut size={16} aria-hidden="true" />
                  <span>Logout</span>
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="cp-btn cp-btn--secondary cp-btn--sm" onClick={closeMenu}>
                  Sign In
                </Link>
                <Link to="/find-doctors" className="cp-btn cp-btn--primary cp-btn--sm" onClick={closeMenu}>
                  Find a Doctor
                </Link>
              </>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}
