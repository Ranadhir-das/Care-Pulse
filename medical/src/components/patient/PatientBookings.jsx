import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  Clock,
  MapPin,
  Navigation,
  Phone,
  Ticket,
  FileText,
  XCircle,
  Search,
  Map as MapIcon,
} from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import CountdownTimer from '../shared/CountdownTimer';
import LocationMapPicker from '../shared/LocationMapPicker';
import ConfirmDialog from '../shared/ConfirmDialog';

const STATUS_BADGE = {
  confirmed: 'info',
  checked_in: 'warning',
  in_consultation: 'warning',
  completed: 'success',
  cancelled: 'danger',
  pending_payment: 'warning',
};

export default function PatientBookings() {
  useDocumentTitle('My Bookings & Live Pass');
  const toast = useToast();

  const [bookings, setBookings] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [expandedMapId, setExpandedMapId] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const loadBookings = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await api.get('/api/bookings/my');
      setBookings(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error(err.message || 'Unable to load your bookings.');
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const confirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      const res = await api.patch(`/api/bookings/${cancelTarget.id}/cancel`);
      toast.info(res.message || 'Booking cancelled.');
      setCancelTarget(null);
      await loadBookings();
    } catch (err) {
      toast.error(err.message || 'Could not cancel booking.');
      setCancelTarget(null);
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="cp-portal-page">
      <header className="cp-page-header">
        <div>
          <h1>
            My <span>Bookings &amp; Live Passes</span>
          </h1>
          <p className="cp-page-subtitle">
            Track live countdowns to your doctor visit, open turn-by-turn directions, and access your prescriptions.
          </p>
        </div>
        <Link to="/specialists" className="cp-btn cp-btn--primary cp-btn--sm">
          <Search size={15} aria-hidden="true" />
          <span>Book New Slot</span>
        </Link>
      </header>

      {isLoading ? (
        <div className="cp-empty-state" aria-busy="true">
          <div className="cp-spinner" aria-hidden="true" />
          <p>Loading your bookings…</p>
        </div>
      ) : bookings.length === 0 ? (
        <div className="cp-empty-state">
          <Calendar size={34} aria-hidden="true" />
          <h2>No appointments booked yet</h2>
          <p>
            Search doctors by disease, compare consultation fees and distance, and book your slot
            online.
          </p>
          <Link to="/specialists" className="cp-btn cp-btn--primary">
            Find Specialists
          </Link>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '18px' }}>
          {bookings.map((b) => {
            const startISO = `${b.appointment_date}T${b.slot_start_time}:00`;
            const endISO = `${b.appointment_date}T${b.slot_end_time}:00`;
            const showMap = expandedMapId === b.id;

            return (
              <article key={b.id} className="cp-pass-card">
                <div className="cp-pass-card__body">
                  <div className="cp-pass-top-row">
                    <div>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap', marginBottom: '6px' }}>
                        {b.token_number && (
                          <span className="cp-badge cp-badge--info cp-mono">
                            <Ticket size={12} aria-hidden="true" /> Token #{b.token_number}
                          </span>
                        )}
                        <span className={`cp-badge cp-badge--${STATUS_BADGE[b.status] || 'info'}`}>
                          {b.status.replace('_', ' ')}
                        </span>
                        <span className="cp-mono" style={{ fontSize: '12px', color: 'var(--muted)' }}>
                          {b.booking_code}
                        </span>
                      </div>
                      <h2 style={{ fontSize: '20px', margin: '0 0 2px' }}>Dr. {b.doctor_name}</h2>
                      <p style={{ margin: 0, color: 'var(--primary)', fontWeight: 600, fontSize: '13.5px' }}>
                        {b.specialization} · {b.pharmacy_name}
                      </p>
                    </div>

                    <CountdownTimer targetISO={startISO} endISO={endISO} status={b.status} />
                  </div>

                  <div className="cp-pass-grid">
                    <div className="cp-pass-info-box">
                      <h3>Appointment Slot</h3>
                      <p>
                        <Calendar size={14} aria-hidden="true" /> <strong>{b.appointment_date}</strong>
                      </p>
                      <p className="cp-mono">
                        <Clock size={14} aria-hidden="true" /> {b.slot_label}
                      </p>
                      <p>
                        <MapPin size={14} aria-hidden="true" /> {b.pharmacy_address}
                      </p>
                    </div>

                    <div className="cp-pass-info-box">
                      <h3>Fee &amp; Payment</h3>
                      <p>
                        Consultation Fee:{' '}
                        <strong className="cp-mono">₹{b.consultation_fee_snapshot}</strong>
                      </p>
                      <p style={{ color: 'var(--store)' }}>
                        Paid Online:{' '}
                        <strong className="cp-mono">
                          ₹{b.booking_fee_paid} ({b.payment_status})
                        </strong>
                      </p>
                      <p>
                        Due at Pharmacy:{' '}
                        <strong className="cp-mono">₹{b.due_at_pharmacy}</strong>
                      </p>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '14px' }}>
                    {b.directions_url && b.status !== 'cancelled' && (
                      <a
                        href={b.directions_url}
                        target="_blank"
                        rel="noreferrer"
                        className="cp-btn cp-btn--primary cp-btn--sm"
                      >
                        <Navigation size={14} aria-hidden="true" />
                        <span>Get Directions</span>
                      </a>
                    )}

                    {b.latitude && b.longitude && (
                      <button
                        type="button"
                        className="cp-btn cp-btn--secondary cp-btn--sm"
                        onClick={() => setExpandedMapId(showMap ? null : b.id)}
                      >
                        <MapIcon size={14} aria-hidden="true" />
                        <span>{showMap ? 'Hide Map' : 'View Map'}</span>
                      </button>
                    )}

                    {b.pharmacy_phone && (
                      <a
                        href={`tel:${b.pharmacy_phone.replace(/\s+/g, '')}`}
                        className="cp-btn cp-btn--secondary cp-btn--sm"
                      >
                        <Phone size={14} aria-hidden="true" />
                        <span>Call Store</span>
                      </a>
                    )}

                    {b.rx_number && (
                      <Link
                        to="/dashboard/prescriptions"
                        className="cp-btn cp-btn--store cp-btn--sm"
                      >
                        <FileText size={14} aria-hidden="true" />
                        <span>View PDF Rx ({b.rx_number})</span>
                      </Link>
                    )}

                    {['confirmed', 'pending_payment'].includes(b.status) && (
                      <button
                        type="button"
                        className="cp-btn cp-btn--danger cp-btn--sm"
                        onClick={() => setCancelTarget(b)}
                      >
                        <XCircle size={14} aria-hidden="true" />
                        <span>Cancel</span>
                      </button>
                    )}
                  </div>

                  {showMap && (
                    <div style={{ marginTop: '14px' }}>
                      <LocationMapPicker
                        latitude={b.latitude}
                        longitude={b.longitude}
                        editable={false}
                        height="220px"
                        label={b.pharmacy_name}
                      />
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel Appointment"
        message={
          cancelTarget
            ? `Cancel your booking (${cancelTarget.booking_code}) with Dr. ${cancelTarget.doctor_name} at ${cancelTarget.pharmacy_name}?`
            : ''
        }
        confirmLabel="Yes, Cancel Booking"
        isBusy={cancelling}
        onConfirm={confirmCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}
