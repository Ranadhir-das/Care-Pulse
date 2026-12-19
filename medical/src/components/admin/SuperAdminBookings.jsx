import React, { useState, useEffect, useCallback, useMemo, useId } from 'react';
import { RefreshCw, Search, CalendarCheck, IndianRupee, CheckCircle2, MessageSquare } from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

const STATUS_TONE = {
  confirmed: 'info',
  checked_in: 'warning',
  in_consultation: 'warning',
  completed: 'success',
  cancelled: 'danger',
  no_show: 'danger',
  pending_payment: 'warning',
};

export default function SuperAdminBookings() {
  useDocumentTitle('Bookings & Inquiries');
  const toast = useToast();

  const [bookings, setBookings] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [activeView, setActiveView] = useState('bookings');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [isLoading, setIsLoading] = useState(true);

  const searchId = useId();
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

  const metrics = useMemo(() => {
    const paidRevenue = bookings
      .filter((b) => b.payment_status === 'paid')
      .reduce((sum, b) => sum + Number(b.booking_fee_paid || 0), 0);
    const completed = bookings.filter((b) => b.status === 'completed').length;
    const openInquiries = inquiries.filter((i) => i.status === 'open').length;
    return { total: bookings.length, paidRevenue, completed, openInquiries };
  }, [bookings, inquiries]);

  const filteredBookings = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (b.booking_code || '').toLowerCase().includes(q) ||
        (b.patient_name || '').toLowerCase().includes(q) ||
        (b.patient_email || '').toLowerCase().includes(q) ||
        (b.doctor_name || '').toLowerCase().includes(q) ||
        (b.pharmacy_name || '').toLowerCase().includes(q) ||
        (b.rx_number || '').toLowerCase().includes(q)
      );
    });
  }, [bookings, search, statusFilter]);

  const filteredInquiries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inquiries.filter((inq) => {
      if (statusFilter !== 'all' && inq.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (inq.reference_id || '').toLowerCase().includes(q) ||
        (inq.name || '').toLowerCase().includes(q) ||
        (inq.email || '').toLowerCase().includes(q) ||
        (inq.topic || '').toLowerCase().includes(q) ||
        (inq.message || '').toLowerCase().includes(q)
      );
    });
  }, [inquiries, search, statusFilter]);

  const handleViewSwitch = (view) => {
    setActiveView(view);
    setStatusFilter('all');
    setSearch('');
  };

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
            Bookings &amp; <span>Inquiries</span>
          </h1>
          <p className="cp-page-subtitle">
            Monitor slot reservations, booking payments, prescriptions, and onboarding requests.
          </p>
        </div>
        <button
          type="button"
          className="cp-btn cp-btn--secondary cp-btn--sm"
          onClick={loadAll}
          disabled={isLoading}
        >
          <RefreshCw size={15} className={isLoading ? 'cp-spin' : ''} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </header>

      {/* Summary Strip */}
      <section className="cp-kpi-grid cp-kpi-grid--4" aria-label="Booking ledger metrics">
        <div className="cp-kpi-card">
          <div className="cp-kpi-card__top">
            <span className="cp-kpi-card__label">Total Bookings</span>
            <span className="cp-kpi-icon cp-kpi-icon--blue" aria-hidden="true">
              <CalendarCheck size={16} />
            </span>
          </div>
          <p className="cp-kpi-card__value">{isLoading ? '—' : metrics.total}</p>
        </div>

        <div className="cp-kpi-card">
          <div className="cp-kpi-card__top">
            <span className="cp-kpi-card__label">Paid Online Fees</span>
            <span className="cp-kpi-icon cp-kpi-icon--emerald" aria-hidden="true">
              <IndianRupee size={16} />
            </span>
          </div>
          <p className="cp-kpi-card__value">
            {isLoading ? '—' : `₹${metrics.paidRevenue.toLocaleString('en-IN')}`}
          </p>
        </div>

        <div className="cp-kpi-card">
          <div className="cp-kpi-card__top">
            <span className="cp-kpi-card__label">Completed Visits</span>
            <span className="cp-kpi-icon cp-kpi-icon--sky" aria-hidden="true">
              <CheckCircle2 size={16} />
            </span>
          </div>
          <p className="cp-kpi-card__value">{isLoading ? '—' : metrics.completed}</p>
        </div>

        <div className="cp-kpi-card">
          <div className="cp-kpi-card__top">
            <span className="cp-kpi-card__label">Open Inquiries</span>
            <span className="cp-kpi-icon cp-kpi-icon--indigo" aria-hidden="true">
              <MessageSquare size={16} />
            </span>
          </div>
          <p className="cp-kpi-card__value">{isLoading ? '—' : metrics.openInquiries}</p>
        </div>
      </section>

      {/* View Toggle + Search + Status Filter */}
      <div className="cp-toolbar-card">
        <div className="cp-filter-pills" role="group" aria-label="Select ledger section">
          <button
            type="button"
            className={`cp-filter-pill ${activeView === 'bookings' ? 'cp-filter-pill--active' : ''}`}
            aria-pressed={activeView === 'bookings'}
            onClick={() => handleViewSwitch('bookings')}
          >
            Bookings Ledger ({bookings.length})
          </button>
          <button
            type="button"
            className={`cp-filter-pill ${activeView === 'inquiries' ? 'cp-filter-pill--active' : ''}`}
            aria-pressed={activeView === 'inquiries'}
            onClick={() => handleViewSwitch('inquiries')}
          >
            Contact Inquiries ({inquiries.length})
          </button>
        </div>

        <div className="cp-search-inline cp-toolbar-search">
          <label htmlFor={searchId} className="visually-hidden">
            Search records
          </label>
          <Search size={16} className="cp-search-inline__icon" aria-hidden="true" />
          <input
            id={searchId}
            type="search"
            placeholder={
              activeView === 'bookings'
                ? 'Search booking ref, patient, doctor, or pharmacy…'
                : 'Search sender, email, topic, or message…'
            }
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          className="cp-select-control cp-select-control--compact"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
        >
          <option value="all">All statuses</option>
          {activeView === 'bookings' ? (
            <>
              <option value="confirmed">Confirmed</option>
              <option value="checked_in">Checked In</option>
              <option value="in_consultation">In Consultation</option>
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

      {activeView === 'bookings' ? (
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
                <th scope="col">Status &amp; Rx</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="cp-table__empty">
                    Loading bookings…
                  </td>
                </tr>
              ) : filteredBookings.length === 0 ? (
                <tr>
                  <td colSpan={6} className="cp-table__empty">
                    No matching bookings found.
                  </td>
                </tr>
              ) : (
                filteredBookings.map((b) => (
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
                      <div className="cp-cell-sub">
                        {b.slot_start_time} – {b.slot_end_time}
                      </div>
                    </td>
                    <td className="cp-mono">
                      <strong style={{ color: 'var(--store)' }}>₹{b.booking_fee_paid}</strong>
                      <div className="cp-cell-sub">Due: ₹{b.due_at_pharmacy}</div>
                    </td>
                    <td>
                      <span className={`cp-badge cp-badge--${STATUS_TONE[b.status] || 'info'}`}>
                        {b.status.replace('_', ' ')}
                      </span>
                      {b.rx_number && (
                        <div className="cp-cell-sub cp-mono" style={{ marginTop: '4px' }}>
                          Rx: {b.rx_number}
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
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
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="cp-table__empty">
                    Loading inquiries…
                  </td>
                </tr>
              ) : filteredInquiries.length === 0 ? (
                <tr>
                  <td colSpan={5} className="cp-table__empty">
                    No matching inquiries found.
                  </td>
                </tr>
              ) : (
                filteredInquiries.map((inq) => (
                  <tr key={inq.id}>
                    <td className="cp-mono">
                      <strong>{inq.reference_id}</strong>
                      {inq.created_at && (
                        <div className="cp-cell-sub">
                          {new Date(inq.created_at).toLocaleDateString('en-IN')}
                        </div>
                      )}
                    </td>
                    <td>
                      <strong>{inq.name}</strong>
                      <div className="cp-cell-sub">
                        {inq.email}
                        {inq.phone ? ` · ${inq.phone}` : ''}
                      </div>
                    </td>
                    <td>
                      <span className="cp-badge cp-badge--info">{inq.topic}</span>
                    </td>
                    <td style={{ maxWidth: '340px' }}>{inq.message}</td>
                    <td>
                      <select
                        className="cp-select-control cp-select-control--compact"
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
      )}
    </div>
  );
}
