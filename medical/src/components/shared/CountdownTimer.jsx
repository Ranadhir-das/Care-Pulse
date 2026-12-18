import React, { useState, useEffect } from 'react';
import { Clock } from 'lucide-react';

const formatRemaining = (diffMs) => {
  if (diffMs <= 0) return null;
  const totalSec = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;

  if (days > 0) return `${days}d ${hours}h ${mins}m left`;
  if (hours > 0) return `${hours}h ${mins}m ${secs}s left`;
  return `${mins}m ${secs}s left`;
};

export default function CountdownTimer({
  targetISO,
  endISO = null,
  status = 'confirmed',
  compact = false,
}) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  if (status === 'completed') {
    return (
      <span className="cp-countdown cp-countdown--done">
        <Clock size={14} aria-hidden="true" />
        <span>Visit completed</span>
      </span>
    );
  }
  if (status === 'cancelled') {
    return (
      <span className="cp-countdown cp-countdown--muted">
        <Clock size={14} aria-hidden="true" />
        <span>Cancelled</span>
      </span>
    );
  }

  const targetTime = new Date(targetISO).getTime();
  const endTime = endISO ? new Date(endISO).getTime() : targetTime + 30 * 60 * 1000;

  if (Number.isNaN(targetTime)) return null;

  const diffStart = targetTime - now;
  const diffEnd = endTime - now;

  if (diffStart > 0) {
    return (
      <span className={`cp-countdown cp-countdown--live ${compact ? 'cp-countdown--compact' : ''}`}>
        <Clock size={14} aria-hidden="true" />
        <span className="cp-mono">{formatRemaining(diffStart)}</span>
      </span>
    );
  }

  if (diffEnd > 0) {
    return (
      <span className="cp-countdown cp-countdown--active">
        <Clock size={14} aria-hidden="true" />
        <span>Your slot is live now</span>
      </span>
    );
  }

  return (
    <span className="cp-countdown cp-countdown--muted">
      <Clock size={14} aria-hidden="true" />
      <span>Scheduled time passed</span>
    </span>
  );
}
