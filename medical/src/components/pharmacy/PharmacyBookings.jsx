import React, { useState, useEffect, useCallback, useMemo, useId } from 'react';
import { Link } from 'react-router-dom';
import {
  RefreshCw,
  FileText,
  CheckCircle2,
  UserCheck,
  Search,
  CalendarCheck,
  Clock,
  IndianRupee,
  UserX,
} from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

const STATUS_BADGE = {
  confirmed: 'info',
  checked_in: 'warning',
  in_consultation: 'warning',
  completed: 'success',
  cancelled: 'danger',
  no_show: 'danger',
  pending_payment: 'warning',
};

const todayISO = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const formatTime12h = (hhmm) => {
  if (!hhmm) return '';
  const [hStr, mStr] = String(hhmm).split(':');
  const h = Number(hStr);
  if (Number.isNaN(h)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12}:${mStr || '00'} ${suffix}`;
};

export default function PharmacyBookings() {
  useDocumentTitle('Incoming Bookings Queue');
  const toast = useToast();

  const [bookings, setBookings] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const searchId = useId();
  const tableCaptionId = useId();

  const fetchBookings = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (dateFilter) params.set('date', dateFilter);
      const data = await api.get(`/api/pharmacy/bookings?${params.toString()}`);
      setBookings(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error(err.message || 'Failed to load incoming bookings.');
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter, dateFilter, toast]);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  const filteredBookings = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return bookings;
    return bookings.filter(
      (b) =>
        (b.patient_name || '').toLowerCase().includes(q) ||
        (b.patient_phone || '').toLowerCase().includes(q) ||
        (b.doctor_name || '').toLowerCase().includes(q) ||
        (b.booking_code || '').toLowerCase().includes(q) ||
        String(b.token_number || '').includes(q)
    );
  }, [bookings, search]);

  const metrics = useMemo(() => {
    const waiting = filteredBookings.filter((b) => b.status === 'confirmed').length;
    const checkedIn = filteredBookings.filter((b) =>
      ['checked_in', 'in_consultation'].includes(b.status)
    ).length;
    const dueTotal = filteredBookings
      .filter((b) => ['confirmed', 'checked_in', 'in_consultation'].includes(b.status))
      .reduce((sum, b) => sum + Number(b.due_at_pharmacy || 0), 0);
    return { total: filteredBookings.length, waiting, checkedIn, dueTotal };
  }, [filteredBookings]);

  const handleStatusChange = async (id, nextStatus) => {
    setBusyId(id);
    try {
      await api.patch(`/api/pharmacy/bookings/${id}/status`, { status: nextStatus });
      toast.success(`Booking marked as ${nextStatus.replace('_', ' ')}.`);
      await fetchBookings();
    } catch (err) {
      toast.error(err.message || 'Failed to update status.');
    } finally {
      setBusyId(null);
    }
  };

  const today = todayISO();

  return (
    <div className="cp-portal-page">
      <header className="cp-page-header">
        <div>
          <h1>
            Bookings <span className="cp-accent-store">Queue</span>
          </h1>
          <p className="cp-page-subtitle">
            Manage patient check-ins, track counter balances due, and jump directly to PDF prescriptions.
          </p>
        </div>
        <button
          type="button"
          className="cp-btn cp-btn--secondary cp-btn--sm"
          onClick={fetchBookings}
          disabled={isLoading}
        >
          <RefreshCw size={15} className={isLoading ? 'cp-spin' : ''} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </header>

      <section className="cp-kpi-grid cp-kpi-grid--4" aria-label="Queue summary">
        <div className="cp-kpi-card">
          <div className="cp-kpi-card__top">
            <span className="cp-kpi-card__label">Bookings in View</span>
            <span className="cp-kpi-icon cp-kpi-icon--blue" aria-hidden="true">
              <CalendarCheck size={16} />
            </span>
          </div>
          <p className="cp-kpi-card__value">{isLoading ? '—' : metrics.total}</p>
        </div>
        <div className="cp-kpi-card">
          <div className="cp-kpi-card__top">
            <span className="cp-kpi-card__label">Waiting Check-In</span>
            <span className="cp-kpi-icon cp-kpi-icon--sky" aria-hidden="true">
              <Clock size={16} />
            </span>
          </div>
          <p className="cp-kpi-card__value">{isLoading ? '—' : metrics.waiting}</p>
        </div>
        <div className="cp-kpi-card">
          <div className="cp-kpi-card__top">
            <span className="cp-kpi-card__label">Checked In Now</span>
            <span className="cp-kpi-icon cp-kpi-icon--emerald" aria-hidden="true">
              <UserCheck size={16} />
            </span>
          </div>
          <p className="cp-kpi-card__value">{isLoading ? '—' : metrics.checkedIn}</p>
        </div>
        <div className="cp-kpi-card">
          <div className="cp-kpi-card__top">
            <span className="cp-kpi-card__label">Due at Counter</span>
            <span className="cp-kpi-icon cp-kpi-icon--indigo" aria-hidden="true">
              <IndianRupee size={16} />
            </span>
          </div>
          <p className="cp-kpi-card__value">
            {isLoading ? '—' : `₹${metrics.dueTotal.toLocaleString('en-IN')}`}
          </p>
        </div>
      </section>

      <div className="cp-toolbar-card">
        <div className="cp-search-inline cp-toolbar-search">
          <label htmlFor={searchId} className="visually-hidden">
            Search queue by patient, phone, token, or doctor
          </label>
          <Search size={16} className="cp-search-inline__icon" aria-hidden="true" />
          <input
            id={searchId}
            type="search"
            placeholder="Search patient, phone, token #, booking code, or doctor…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="cp-filter-pills" role="group" aria-label="Quick date filter">
          <button
            type="button"
            className={`cp-filter-pill ${dateFilter === '' ? 'cp-filter-pill--active' : ''}`}
            aria-pressed={dateFilter === ''}
            onClick={() => setDateFilter('')}
          >
            All Dates
          </button>
          <button
            type="button"
            className={`cp-filter-pill ${dateFilter === today ? 'cp-filter-pill--active' : ''}`}
            aria-pressed={dateFilter === today}
            onClick={() => setDateFilter(today)}
          >
            Today
          </button>
        </div>

        <input
          type="date"
          className="cp-select-control cp-select-control--compact"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          aria-label="Filter bookings by specific date"
        />

        <select
          className="cp-select-control cp-select-control--compact"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter bookings by status"
        >
          <option value="all">All statuses</option>
          <option value="confirmed">Confirmed (Paid)</option>
          <option value="checked_in">Checked In</option>
          <option value="in_consultation">In Consultation</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
          <option value="no_show">No Show</option>
        </select>
      </div>

      <div tabIndex={0} role="region" aria-labelledby={tableCaptionId} className="cp-table-wrapper">
        <table className="cp-table">
          <caption id={tableCaptionId} className="visually-hidden">
            Pharmacy incoming patient slot bookings
          </caption>
          <thead>
            <tr>
              <th scope="col">Token / Ref</th>
              <th scope="col">Patient</th>
              <th scope="col">Doctor</th>
              <th scope="col">Visit Slot</th>
              <th scope="col">Payment Split</th>
              <th scope="col">Status</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={7} className="cp-table__empty">
                  Loading bookings…
                </td>
              </tr>
            ) : filteredBookings.length === 0 ? (
              <tr>
                <td colSpan={7} className="cp-table__empty">
                  No bookings match this filter yet.
                </td>
              </tr>
            ) : (
              filteredBookings.map((b) => (
                <tr key={b.id}>
                  <td className="cp-mono">
                    <strong>{b.token_number ? `#${b.token_number}` : 'Hold'}</strong>
                    <div className="cp-cell-sub">{b.booking_code}</div>
                  </td>
                  <td>
                    <strong>{b.patient_name}</strong>
                    <div className="cp-cell-sub">
                      {b.patient_phone}
                      {b.patient_age ? ` · ${b.patient_age}y` : ''}
                      {b.patient_gender ? ` · ${b.patient_gender}` : ''}
                    </div>
                    {b.patient_notes && (
                      <div className="cp-cell-sub" style={{ color: 'var(--primary)' }}>
                        Note: {b.patient_notes}
                      </div>
                    )}
                  </td>
                  <td>
                    <strong>Dr. {b.doctor_name}</strong>
                    <div className="cp-cell-sub">{b.doctor_specialization}</div>
                  </td>
                  <td className="cp-mono">
                    <strong>{b.appointment_date}</strong>
                    <div className="cp-cell-sub">
                      {formatTime12h(b.slot_start_time)} – {formatTime12h(b.slot_end_time)}
                    </div>
                  </td>
                  <td className="cp-mono">
                    <span className={`cp-badge cp-badge--${b.payment_status === 'paid' ? 'success' : 'warning'}`}>
                      ₹{b.booking_fee_paid} {b.payment_status}
                    </span>
                    <div className="cp-cell-sub">Due: ₹{b.due_at_pharmacy}</div>
                  </td>
                  <td>
                    <span className={`cp-badge cp-badge--${STATUS_BADGE[b.status] || 'info'}`}>
                      {b.status.replace('_', ' ')}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      {b.status === 'confirmed' && (
                        <>
                          <button
                            type="button"
                            className="cp-btn cp-btn--secondary cp-btn--sm"
                            disabled={busyId === b.id}
                            onClick={() => handleStatusChange(b.id, 'checked_in')}
                          >
                            <UserCheck size={14} aria-hidden="true" />
                            <span>Check In</span>
                          </button>
                          <button
                            type="button"
                            className="cp-icon-btn cp-icon-btn--danger"
                            disabled={busyId === b.id}
                            onClick={() => handleStatusChange(b.id, 'no_show')}
                            aria-label={`Mark ${b.patient_name} as no-show`}
                            title="Mark No-Show"
                          >
                            <UserX size={14} aria-hidden="true" />
                          </button>
                        </>
                      )}
                      {['checked_in', 'in_consultation'].includes(b.status) && (
                        <button
                          type="button"
                          className="cp-btn cp-btn--secondary cp-btn--sm"
                          disabled={busyId === b.id}
                          onClick={() => handleStatusChange(b.id, 'completed')}
                        >
                          <CheckCircle2 size={14} aria-hidden="true" />
                          <span>Complete</span>
                        </button>
                      )}
                      {['confirmed', 'checked_in', 'in_consultation', 'completed'].includes(b.status) && (
                        <Link
                          to={`/pharmacy/prescriptions?appointmentId=${b.id}`}
                          className="cp-btn cp-btn--store cp-btn--sm"
                        >
                          <FileText size={14} aria-hidden="true" />
                          <span>{b.rx_number ? 'Edit Rx' : 'PDF Rx'}</span>
                        </Link>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
