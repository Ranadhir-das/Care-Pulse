import React, { useState, useEffect } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  Home,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import NotificationBell from './NotificationBell';
import ThemeToggle from './ThemeToggle';
import logo from '../../assets/img/logo1.png';

const COLLAPSE_STORAGE_KEY = 'carepulse_sidebar_collapsed';

const readCollapsedPref = () => {
  try {
    return localStorage.getItem(COLLAPSE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
};

export default function PortalShell({
  portalTone = 'admin', // 'admin' | 'store' | 'patient'
  roleLabel,
  brandSubtitle,
  homePath,
  routeTitles = {},
  sections = [],
  primaryCta = null, // { label, path, icon: Icon }
  topBarAction = null, // { label, path, icon: Icon }
  profileName,
  profileSubtitle,
  logoutMessage = 'You have been signed out.',
}) {
  const { user, logout } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(readCollapsedPref);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  // Close mobile drawer on Escape
  useEffect(() => {
    if (!mobileOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const toggleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(COLLAPSE_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleLogout = () => {
    logout();
    toast.info(logoutMessage);
    navigate('/login');
  };

  const sectionTitle = routeTitles[location.pathname] || roleLabel;
  const displayName = profileName || user?.name || roleLabel;
  const displayEmail = profileSubtitle || user?.email || '';
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase() || 'CP';

  const CtaIcon = primaryCta?.icon;
  const TopActionIcon = topBarAction?.icon;

  return (
    <div
      className={`cp-portal-shell cp-portal-shell--${portalTone} ${
        collapsed ? 'cp-portal-shell--collapsed' : ''
      }`}
    >
      <a href="#main-content" className="cp-skip-link visually-hidden">
        Skip to main content
      </a>

      {/* Mobile drawer backdrop */}
      {mobileOpen && (
        <div
          className="cp-drawer-backdrop"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Professional Collapsible Sidebar */}
      <aside
        className={`cp-pro-sidebar cp-pro-sidebar--${portalTone} ${
          collapsed ? 'cp-pro-sidebar--collapsed' : ''
        } ${mobileOpen ? 'cp-pro-sidebar--mobile-open' : ''}`}
        aria-label={`${roleLabel} navigation sidebar`}
      >
        <div className="cp-pro-sidebar__head">
          <Link to={homePath} className="cp-pro-sidebar__brand">
            <img src={logo} alt="" className="cp-pro-sidebar__logo" aria-hidden="true" />
            <div className="cp-pro-sidebar__brand-text">
              <span className="cp-pro-sidebar__title">
                Care<span>Pulse</span>
              </span>
              <span className={`cp-pro-sidebar__sub cp-pro-sidebar__sub--${portalTone}`}>
                {brandSubtitle || roleLabel}
              </span>
            </div>
          </Link>

          <button
            type="button"
            className="cp-pro-sidebar__collapse-btn"
            onClick={toggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <PanelLeftOpen size={17} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <PanelLeftClose size={17} strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            className="cp-pro-sidebar__mobile-close"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <nav className="cp-pro-sidebar__nav" aria-label={`${roleLabel} navigation`}>
          {sections.map((section) => (
            <div key={section.label} className="cp-pro-sidebar__group">
              <p className="cp-pro-sidebar__group-label">{section.label}</p>
              <div className="cp-pro-sidebar__group-list">
                {section.items.map(({ name, path, icon: Icon, badge, matchPaths }) => {
                  const active =
                    location.pathname === path ||
                    (Array.isArray(matchPaths) && matchPaths.includes(location.pathname));
                  return (
                    <Link
                      key={path}
                      to={path}
                      className={`cp-pro-nav-link ${
                        active ? `cp-pro-nav-link--active cp-pro-nav-link--active-${portalTone}` : ''
                      }`}
                      aria-current={active ? 'page' : undefined}
                      title={collapsed ? name : undefined}
                    >
                      <Icon size={18} strokeWidth={1.75} className="cp-pro-nav-link__icon" aria-hidden="true" />
                      <span className="cp-pro-nav-link__text">{name}</span>
                      {badge !== undefined && badge !== null && Number(badge) > 0 && (
                        <span className="cp-pro-nav-link__badge" aria-label={`${badge} items`}>
                          {badge > 99 ? '99+' : badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}

          {primaryCta && (
            <div className="cp-pro-sidebar__cta">
              <Link
                to={primaryCta.path}
                className="cp-btn cp-btn--primary cp-btn--sm cp-btn--full"
                title={collapsed ? primaryCta.label : undefined}
              >
                {CtaIcon && <CtaIcon size={15} aria-hidden="true" />}
                <span className="cp-pro-nav-link__text">{primaryCta.label}</span>
              </Link>
            </div>
          )}
        </nav>

        <div className="cp-pro-sidebar__foot">
          <div className="cp-pro-user-card" title={`${displayName} (${displayEmail})`}>
            <div className={`cp-store-profile__avatar cp-avatar--${portalTone}`} aria-hidden="true">
              {initials}
            </div>
            <div className="cp-pro-user-card__meta">
              <span className="cp-pro-user-card__name">{displayName}</span>
              <span className="cp-pro-user-card__email">{displayEmail}</span>
            </div>
          </div>

          <div className="cp-pro-sidebar__foot-actions">
            <Link to="/" className="cp-sidebar__action-btn" title="Go to public website">
              <Home size={15} aria-hidden="true" />
              <span className="cp-pro-nav-link__text">Public Site</span>
            </Link>
            <button
              type="button"
              className="cp-sidebar__action-btn cp-sidebar__action-btn--danger"
              onClick={handleLogout}
              title="Sign out"
            >
              <LogOut size={15} aria-hidden="true" />
              <span className="cp-pro-nav-link__text">Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area with Sticky Top Nav */}
      <div className="cp-portal-body">
        <header className="cp-topbar">
          <div className="cp-topbar__left">
            <button
              type="button"
              className="cp-topbar__menu-btn"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileOpen}
            >
              <Menu size={19} aria-hidden="true" />
            </button>

            <div className="cp-portal-bar__crumb">
              <span className={`cp-role-pill cp-role-pill--${portalTone}`}>{roleLabel}</span>
              <span className="cp-portal-bar__sep" aria-hidden="true">/</span>
              <span className="cp-portal-bar__current">{sectionTitle}</span>
            </div>
          </div>

          <div className="cp-topbar__right">
            {topBarAction && (
              <Link to={topBarAction.path} className="cp-btn cp-btn--secondary cp-btn--sm cp-topbar__cta">
                {TopActionIcon && <TopActionIcon size={14} aria-hidden="true" />}
                <span>{topBarAction.label}</span>
              </Link>
            )}
            <ThemeToggle />
            <NotificationBell />
          </div>
        </header>

        <main id="main-content" className="cp-portal-main">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
