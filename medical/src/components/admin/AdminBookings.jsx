import React, { useState, useEffect, useCallback, useMemo, useId } from 'react';
import { RefreshCw, Search, CalendarCheck, IndianRupee, CheckCircle2, MessageSquare } from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

const STATUS_TONE = {
  confirmed: 'info',
  checked_in: 'warning',
  completed: 'success',
  cancelled: 'danger',
  no_show: 'danger',
};

export default function AdminBookings() {
  useDocumentTitle('Bookings & Inquiries');
  const toast = useToast();

  const [bookings, setBookings] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [tab, setTab] = useState('bookings');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [isLoading, setIsLoading] = useState(true);

  const searchId = useId();
  const captionId = useId();

  const loadAll = useCallback(async () => {
    setIsLoading(true);
    try {
      const [bData, iData] = await Promise.all([
        api.get('/api/admin/bookings'),
        api.get('/api/admin/inquiries'),
      ]);
      setBookings(Array.isArray(bData) ? bData : []);
      setInquiries(Array.isArray(iData) ? iData : []);
    } catch (err) {
      toast.error(err.message || 'Failed to load ledger.');
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const metrics = useMemo(() => {
    const paid = bookings
      .filter((b) => b.payment_status === 'paid')
      .reduce((s, b) => s + Number(b.booking_fee_paid || 0), 0);
    return {
      total: bookings.length,
      paid,
      completed: bookings.filter((b) => b.status === 'completed').length,
      openInq: inquiries.filter((i) => i.status === 'open').length,
    };
  }, [bookings, inquiries]);

  const filteredBookings = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (b.booking_code || '').toLowerCase().includes(q) ||
        (b.patient_name || '').toLowerCase().includes(q) ||
        (b.doctor_name || '').toLowerCase().includes(q) ||
        (b.clinic_name || '').toLowerCase().includes(q)
      );
    });
  }, [bookings, search, statusFilter]);

  const filteredInquiries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inquiries.filter((i) => {
      if (statusFilter !== 'all' && i.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (i.name || '').toLowerCase().includes(q) ||
        (i.email || '').toLowerCase().includes(q) ||
        (i.topic || '').toLowerCase().includes(q) ||
        (i.message || '').toLowerCase().includes(q)
      );
    });
  }, [inquiries, search, statusFilter]);

  const updateInquiry = async (id, status) => {
    try {
      await api.patch(`/api/admin/inquiries/${id}`, { status });
      toast.success(`Inquiry marked ${status}.`);
      loadAll();
    } catch (err) {
      toast.error(err.message || 'Update failed.');
    }
  };

  return (
    <div className="cp-portal-page">
      <header className="cp-page-header">
        <div>
          <h1>
            Bookings &amp; <span>Inquiries</span>
          </h1>
          <p className="cp-page-subtitle">
            Complete live feed of patient appointments, prescriptions, follow-ups, and contact requests.
          </p>
        </div>
        <button type="button" className="cp-btn cp-btn--secondary cp-btn--sm" onClick={loadAll}>
          <RefreshCw size={15} className={isLoading ? 'cp-spin' : ''} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </header>

      <section className="cp-kpi-grid cp-kpi-grid--4">
        <div className="cp-kpi-card">
          <div className="cp-kpi-card__top">
            <span className="cp-kpi-card__label">Total Bookings</span>
            <span className="cp-kpi-icon cp-kpi-icon--blue"><CalendarCheck size={16} /></span>
          </div>
          <p className="cp-kpi-card__value">{metrics.total}</p>
        </div>
        <div className="cp-kpi-card">
          <div className="cp-kpi-card__top">
            <span className="cp-kpi-card__label">Paid Online</span>
            <span className="cp-kpi-icon cp-kpi-icon--emerald"><IndianRupee size={16} /></span>
          </div>
          <p className="cp-kpi-card__value">₹{metrics.paid.toLocaleString('en-IN')}</p>
        </div>
        <div className="cp-kpi-card">
          <div className="cp-kpi-card__top">
            <span className="cp-kpi-card__label">Completed Visits</span>
            <span className="cp-kpi-icon cp-kpi-icon--sky"><CheckCircle2 size={16} /></span>
          </div>
          <p className="cp-kpi-card__value">{metrics.completed}</p>
        </div>
        <div className="cp-kpi-card">
          <div className="cp-kpi-card__top">
            <span className="cp-kpi-card__label">Open Inquiries</span>
            <span className="cp-kpi-icon cp-kpi-icon--indigo"><MessageSquare size={16} /></span>
          </div>
          <p className="cp-kpi-card__value">{metrics.openInq}</p>
        </div>
      </section>

      <div className="cp-toolbar-card">
        <div className="cp-filter-pills" role="group" aria-label="Switch table">
          <button
            type="button"
            className={`cp-filter-pill ${tab === 'bookings' ? 'cp-filter-pill--active' : ''}`}
            aria-pressed={tab === 'bookings'}
            onClick={() => { setTab('bookings'); setStatusFilter('all'); }}
          >
            Bookings ({bookings.length})
          </button>
          <button
            type="button"
            className={`cp-filter-pill ${tab === 'inquiries' ? 'cp-filter-pill--active' : ''}`}
            aria-pressed={tab === 'inquiries'}
            onClick={() => { setTab('inquiries'); setStatusFilter('all'); }}
          >
            Inquiries ({inquiries.length})
          </button>
        </div>

        <div className="cp-search-inline cp-toolbar-search">
          <label htmlFor={searchId} className="visually-hidden">Search</label>
          <Search size={16} className="cp-search-inline__icon" aria-hidden="true" />
          <input
            id={searchId}
            type="search"
            placeholder={tab === 'bookings' ? 'Search ref, patient, doctor, or clinic…' : 'Search sender or topic…'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          className="cp-select-control cp-select-control--compact"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter status"
        >
          <option value="all">All statuses</option>
          {tab === 'bookings' ? (
            <>
              <option value="confirmed">Confirmed</option>
              <option value="checked_in">Checked In</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
              <option value="no_show">No Show</option>
            </>
          ) : (
            <>
              <option value="open">Open</option>
              <option value="reviewed">Reviewed</option>
              <option value="resolved">Resolved</option>
            </>
          )}
        </select>
      </div>

      {tab === 'bookings' ? (
        <div tabIndex={0} role="region" aria-labelledby={captionId} className="cp-table-wrapper">
          <table className="cp-table">
            <caption id={captionId} className="visually-hidden">All platform bookings</caption>
            <thead>
              <tr>
                <th scope="col">Token / Ref</th>
                <th scope="col">Patient</th>
                <th scope="col">Doctor &amp; Clinic</th>
                <th scope="col">Visit Slot</th>
                <th scope="col">Fee Paid / Due</th>
                <th scope="col">Status / Rx / Follow-Up</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td colSpan={6} className="cp-table__empty">Loading bookings…</td></tr>
              ) : filteredBookings.length === 0 ? (
                <tr><td colSpan={6} className="cp-table__empty">No bookings found.</td></tr>
              ) : (
                filteredBookings.map((b) => (
                  <tr key={b.id}>
                    <td className="cp-mono">
                      <strong>#{b.token_number}</strong>
                      <div className="cp-cell-sub">{b.booking_code}</div>
                    </td>
                    <td>
                      <strong>{b.patient_name}</strong>
                      <div className="cp-cell-sub">{b.patient_phone}</div>
                    </td>
                    <td>
                      <strong>Dr. {b.doctor_name}</strong> ({b.room_label})
                      <div className="cp-cell-sub">{b.clinic_name}</div>
                    </td>
                    <td className="cp-mono">
                      <strong>{b.appointment_date}</strong>
                      <div className="cp-cell-sub">{b.slot_label}</div>
                    </td>
                    <td className="cp-mono">
                      <strong style={{ color: 'var(--store)' }}>₹{b.booking_fee_paid}</strong>
                      <div className="cp-cell-sub">Due: ₹{b.due_at_clinic}</div>
                    </td>
                    <td>
                      <span className={`cp-badge cp-badge--${STATUS_TONE[b.status] || 'info'}`}>
                        {b.status.replace('_', ' ')}
                      </span>
                      {b.rx_number && <div className="cp-cell-sub cp-mono">Rx: {b.rx_number}</div>}
                      {b.follow_up_date && <div className="cp-cell-sub cp-mono">Follow-up: {b.follow_up_date}</div>}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div tabIndex={0} role="region" aria-labelledby={captionId} className="cp-table-wrapper">
          <table className="cp-table">
            <caption id={captionId} className="visually-hidden">Contact inquiries</caption>
            <thead>
              <tr>
                <th scope="col">Ref</th>
                <th scope="col">Sender</th>
                <th scope="col">Topic</th>
                <th scope="col">Message</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredInquiries.length === 0 ? (
                <tr><td colSpan={5} className="cp-table__empty">No inquiries found.</td></tr>
              ) : (
                filteredInquiries.map((i) => (
                  <tr key={i.id}>
                    <td className="cp-mono">{i.reference_id}</td>
                    <td>
                      <strong>{i.name}</strong>
                      <div className="cp-cell-sub">{i.email}</div>
                    </td>
                    <td><span className="cp-badge cp-badge--info">{i.topic}</span></td>
                    <td style={{ maxWidth: '320px' }}>{i.message}</td>
                    <td>
                      <select
                        className="cp-select-control cp-select-control--compact"
                        value={i.status}
                        onChange={(e) => updateInquiry(i.id, e.target.value)}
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
      )}
    </div>
  );
}
