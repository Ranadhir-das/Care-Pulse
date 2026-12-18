import React, { useState, useEffect, useCallback, useId } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, FileText, CheckCircle2, UserCheck } from 'lucide-react';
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

export default function PharmacyBookings() {
  useDocumentTitle('Incoming Patient Bookings');
  const toast = useToast();

  const [bookings, setBookings] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [isLoading, setIsLoading] = useState(true);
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

  const handleStatusChange = async (id, nextStatus) => {
    try {
      await api.patch(`/api/pharmacy/bookings/${id}/status`, { status: nextStatus });
      toast.success(`Booking marked as ${nextStatus.replace('_', ' ')}.`);
      fetchBookings();
    } catch (err) {
      toast.error(err.message || 'Failed to update status.');
    }
  };

  return (
    <div className="cp-portal-page">
      <header className="cp-page-header">
        <div>
          <h1>
            Incoming <span className="cp-accent-store">Bookings Queue</span>
          </h1>
          <p className="cp-page-subtitle">
            All paid patient slot bookings routed to your pharmacy, with token numbers and Rx handoff.
          </p>
        </div>
        <button type="button" className="cp-btn cp-btn--secondary cp-btn--sm" onClick={fetchBookings}>
          <RefreshCw size={15} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </header>

      <div className="cp-card" style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center' }}>
        <select
          className="cp-select-control"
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
        </select>

        <input
          type="date"
          className="cp-select-control"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          aria-label="Filter bookings by visit date"
        />

        {dateFilter && (
          <button type="button" className="cp-btn cp-btn--ghost cp-btn--sm" onClick={() => setDateFilter('')}>
            Clear date
          </button>
        )}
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
              <th scope="col">Slot Date &amp; Time</th>
              <th scope="col">Payment</th>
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
            ) : bookings.length === 0 ? (
              <tr>
                <td colSpan={7} className="cp-table__empty">
                  No bookings match this filter yet.
                </td>
              </tr>
            ) : (
              bookings.map((b) => (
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
                      {b.slot_start_time} – {b.slot_end_time}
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
                        <button
                          type="button"
                          className="cp-btn cp-btn--secondary cp-btn--sm"
                          onClick={() => handleStatusChange(b.id, 'checked_in')}
                        >
                          <UserCheck size={14} aria-hidden="true" />
                          <span>Check In</span>
                        </button>
                      )}
                      {b.status === 'checked_in' && (
                        <button
                          type="button"
                          className="cp-btn cp-btn--secondary cp-btn--sm"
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
                          <span>{b.rx_number ? 'Edit Rx' : 'Create PDF Rx'}</span>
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
