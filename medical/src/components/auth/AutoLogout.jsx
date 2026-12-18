import React, { useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

const INACTIVITY_TIMEOUT_MS = 15 * 60 * 1000; // 15 minutes
const ACTIVITY_THROTTLE_MS = 5 * 1000; // Throttle timer resets to once per 5s

export default function AutoLogout({ children }) {
  const { isAuthenticated, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const timerRef = useRef(null);
  const lastResetRef = useRef(0);

  const handleSessionTimeout = useCallback(() => {
    logout();
    toast.info('Your session expired after 15 minutes of inactivity.');
    navigate('/login', { replace: true });
  }, [logout, toast, navigate]);

  const scheduleTimer = useCallback(
    (force = false) => {
      if (!isAuthenticated) return;

      const now = Date.now();
      if (!force && now - lastResetRef.current < ACTIVITY_THROTTLE_MS) {
        return;
      }

      lastResetRef.current = now;
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(handleSessionTimeout, INACTIVITY_TIMEOUT_MS);
    },
    [isAuthenticated, handleSessionTimeout]
  );

  useEffect(() => {
    if (!isAuthenticated) {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      return undefined;
    }

    const events = ['mousedown', 'mousemove', 'keydown', 'scroll', 'touchstart'];
    const handleActivity = () => scheduleTimer(false);

    events.forEach((eventName) => {
      window.addEventListener(eventName, handleActivity, { passive: true });
    });

    scheduleTimer(true);

    return () => {
      events.forEach((eventName) => {
        window.removeEventListener(eventName, handleActivity);
      });
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [isAuthenticated, scheduleTimer]);

  return <>{children}</>;
}
