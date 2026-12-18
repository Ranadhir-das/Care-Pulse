import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

export default function NotificationBell() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const wrapperRef = useRef(null);

  const loadNotifications = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const data = await api.get('/api/notifications');
      setItems(Array.isArray(data?.notifications) ? data.notifications : []);
      setUnreadCount(Number(data?.unreadCount || 0));
    } catch {
      // Ignore silent polling errors
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadNotifications();
    if (!isAuthenticated) return undefined;
    const interval = window.setInterval(loadNotifications, 30000);
    return () => window.clearInterval(interval);
  }, [isAuthenticated, loadNotifications]);

  useEffect(() => {
    const onDocClick = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  if (!isAuthenticated) return null;

  const handleMarkAll = async () => {
    try {
      await api.patch('/api/notifications/read-all');
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch {
      // Ignore
    }
  };

  const handleOpenItem = async (item) => {
    if (!item.is_read) {
      try {
        await api.patch(`/api/notifications/${item.id}/read`);
        setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n)));
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch {
        // Ignore
      }
    }
    setOpen(false);
    if (item.link) navigate(item.link);
  };

  return (
    <div className="cp-notif-wrap" ref={wrapperRef}>
      <button
        type="button"
        className="cp-icon-btn cp-notif-trigger"
        onClick={() => {
          setOpen((prev) => !prev);
          if (!open) loadNotifications();
        }}
        aria-expanded={open}
        aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
      >
        <Bell size={18} strokeWidth={1.75} aria-hidden="true" />
        {unreadCount > 0 && <span className="cp-notif-badge">{unreadCount > 9 ? '9+' : unreadCount}</span>}
      </button>

      {open && (
        <div className="cp-notif-panel" role="region" aria-label="Notifications">
          <div className="cp-notif-panel__head">
            <strong>Notifications</strong>
            {unreadCount > 0 && (
              <button type="button" className="cp-link-btn" onClick={handleMarkAll}>
                <CheckCheck size={14} aria-hidden="true" />
                <span>Mark all read</span>
              </button>
            )}
          </div>
          {items.length === 0 ? (
            <p className="cp-muted" style={{ padding: '20px 16px', margin: 0, textAlign: 'center' }}>
              No notifications yet.
            </p>
          ) : (
            <ul className="cp-notif-list">
              {items.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    className={`cp-notif-item ${!n.is_read ? 'cp-notif-item--unread' : ''}`}
                    onClick={() => handleOpenItem(n)}
                  >
                    <strong>{n.title}</strong>
                    <span>{n.message}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
