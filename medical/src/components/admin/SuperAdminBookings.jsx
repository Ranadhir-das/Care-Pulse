import React, { useState, useEffect, useCallback, useId } from 'react';
import { RefreshCw } from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export default function SuperAdminBookings() {
  useDocumentTitle('Platform Bookings & Inquiries');
  const toast = useToast();

  const [bookings, setBookings] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const bookingsCaptionId = useId();
  const inquiriesCaptionId = useId();

  const loadAll = useCallback(async () => {
    setIsLoading(true);
    try {
      const [bData, iData] = await Promise.all([
        api.get('/api/super-admin/bookings'),
        api.get('/api/super-admin/inquiries'),
      ]);
      setBookings(Array.isArray(bData) ? bData : []);
      setInquiries(Array.isArray(iData) ? iData : []);
    } catch (err) {
      toast.error(err.message || 'Failed to load bookings and inquiries.');
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleInquiryStatus = async (id, status) => {
    try {
      await api.patch(`/api/super-admin/inquiries/${id}`, { status });
      toast.success(`Inquiry marked ${status}.`);
      loadAll();
    } catch (err) {
      toast.error(err.message || 'Could not update inquiry.');
    }
  };

  return (
    <div className="cp-portal-page">
      <header className="cp-page-header">
        <div>
          <h1>
            Global <span>Bookings &amp; Inquiries</span>
          </h1>
          <p className="cp-page-subtitle">
            Complete audit ledger of slot bookings, booking payments, prescriptions, and onboarding requests.
          </p>
        </div>
        <button type="button" className="cp-btn cp-btn--secondary cp-btn--sm" onClick={loadAll}>
          <RefreshCw size={15} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </header>

      <div tabIndex={0} role="region" aria-labelledby={bookingsCaptionId} className="cp-table-wrapper">
        <table className="cp-table">
          <caption id={bookingsCaptionId} className="visually-hidden">
            All platform bookings and payments
          </caption>
          <thead>
            <tr>
              <th scope="col">Booking Ref</th>
              <th scope="col">Patient</th>
              <th scope="col">Doctor &amp; Pharmacy</th>
              <th scope="col">Slot</th>
              <th scope="col">Fee Paid / Due</th>
              <th scope="col">Status / Rx</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={6} className="cp-table__empty">
                  Loading bookings…
                </td>
              </tr>
            ) : bookings.length === 0 ? (
              <tr>
                <td colSpan={6} className="cp-table__empty">
                  No bookings recorded across the platform yet.
                </td>
              </tr>
            ) : (
              bookings.map((b) => (
                <tr key={b.id}>
                  <td className="cp-mono">
                    <strong>{b.booking_code}</strong>
                    <div className="cp-cell-sub">Token #{b.token_number || '-'}</div>
                  </td>
                  <td>
                    <strong>{b.patient_name}</strong>
                    <div className="cp-cell-sub">{b.patient_email}</div>
                  </td>
                  <td>
                    <strong>Dr. {b.doctor_name}</strong>
                    <div className="cp-cell-sub">{b.pharmacy_name}</div>
                  </td>
                  <td className="cp-mono">
                    {b.appointment_date}
                    <div className="cp-cell-sub">{b.slot_start_time}</div>
                  </td>
                  <td className="cp-mono">
                    <strong style={{ color: 'var(--store)' }}>₹{b.booking_fee_paid}</strong>
                    <div className="cp-cell-sub">Due: ₹{b.due_at_pharmacy}</div>
                  </td>
                  <td>
                    <span className="cp-badge cp-badge--info">{b.status.replace('_', ' ')}</span>
                    {b.rx_number && (
                      <div className="cp-cell-sub cp-mono" style={{ marginTop: '4px' }}>
                        {b.rx_number}
                      </div>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <h2 style={{ fontSize: '18px', margin: '8px 0 0' }}>Contact &amp; Pharmacy Onboarding Inquiries</h2>
      <div tabIndex={0} role="region" aria-labelledby={inquiriesCaptionId} className="cp-table-wrapper">
        <table className="cp-table">
          <caption id={inquiriesCaptionId} className="visually-hidden">
            Contact and onboarding inquiries
          </caption>
          <thead>
            <tr>
              <th scope="col">Reference</th>
              <th scope="col">Sender</th>
              <th scope="col">Topic</th>
              <th scope="col">Message</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {inquiries.length === 0 ? (
              <tr>
                <td colSpan={5} className="cp-table__empty">
                  No inquiries received yet.
                </td>
              </tr>
            ) : (
              inquiries.map((inq) => (
                <tr key={inq.id}>
                  <td className="cp-mono">{inq.reference_id}</td>
                  <td>
                    <strong>{inq.name}</strong>
                    <div className="cp-cell-sub">
                      {inq.email} {inq.phone ? `· ${inq.phone}` : ''}
                    </div>
                  </td>
                  <td>
                    <span className="cp-badge cp-badge--info">{inq.topic}</span>
                  </td>
                  <td style={{ maxWidth: '300px' }}>{inq.message}</td>
                  <td>
                    <select
                      className="cp-select-control"
                      style={{ minBlockSize: '34px', padding: '4px 8px', fontSize: '13px' }}
                      value={inq.status}
                      onChange={(e) => handleInquiryStatus(inq.id, e.target.value)}
                      aria-label={`Status for inquiry ${inq.reference_id}`}
                    >
                      <option value="open">Open</option>
                      <option value="reviewed">Reviewed</option>
                      <option value="resolved">Resolved</option>
                    </select>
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
