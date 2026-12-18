import React, { useState } from 'react';
import { Info } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

const INITIAL_ORDERS = [
  {
    id: 'ORD-101',
    patient: 'John Doe',
    doctor: 'Dr. Smith',
    items: 'Paracetamol (2), Amoxicillin (1)',
    date: '2026-12-17',
    status: 'Pending',
  },
  {
    id: 'ORD-102',
    patient: 'Alice Brown',
    doctor: 'Dr. Wilson',
    items: 'Insulin Pen (1)',
    date: '2026-12-16',
    status: 'Dispatched',
  },
  {
    id: 'ORD-103',
    patient: 'Robert Fox',
    doctor: 'Dr. Smith',
    items: 'Vitamin C (30)',
    date: '2026-12-15',
    status: 'Cancelled',
  },
];

const STATUS_TONE = {
  Pending: 'warning',
  Dispatched: 'success',
  Cancelled: 'danger',
};

export default function OrderManagement() {
  useDocumentTitle('Medicine Orders');
  const toast = useToast();
  const [orders, setOrders] = useState(INITIAL_ORDERS);

  const updateStatus = (id, newStatus) => {
    setOrders((prev) =>
      prev.map((order) => (order.id === id ? { ...order, status: newStatus } : order))
    );
    toast.success(`Order ${id} marked as ${newStatus}.`);
  };

  return (
    <div className="cp-portal-page">
      <header className="cp-page-header">
        <div>
          <h1>
            Medicine <span className="cp-accent-store">Orders</span>
          </h1>
          <p className="cp-page-subtitle">Manage incoming prescriptions and dispatch medicines.</p>
        </div>
      </header>

      <div className="cp-alert cp-alert--info" role="status">
        <Info size={18} aria-hidden="true" />
        <span>
          Preview mode: sample prescription orders shown until the store order API is implemented.
        </span>
      </div>

      <div className="cp-order-list">
        {orders.map((order) => (
          <article key={order.id} className="cp-order-card">
            <div className="cp-order-card__info">
              <div className="cp-order-card__top">
                <h2>{order.id}</h2>
                <span className={`cp-badge cp-badge--${STATUS_TONE[order.status] || 'info'}`}>
                  {order.status}
                </span>
              </div>
              <p>
                <strong>Patient:</strong> {order.patient}
              </p>
              <p>
                <strong>Prescribed by:</strong> {order.doctor}
              </p>
              <p className="cp-order-card__items">
                <strong>Items:</strong> {order.items}
              </p>
              <p className="cp-muted">{order.date}</p>
            </div>

            <div className="cp-order-card__actions">
              {order.status === 'Pending' ? (
                <>
                  <button
                    type="button"
                    className="cp-btn cp-btn--store cp-btn--sm"
                    onClick={() => updateStatus(order.id, 'Dispatched')}
                  >
                    Dispatch
                  </button>
                  <button
                    type="button"
                    className="cp-btn cp-btn--danger cp-btn--sm"
                    onClick={() => updateStatus(order.id, 'Cancelled')}
                  >
                    Reject
                  </button>
                </>
              ) : (
                <span className="cp-muted">No actions required</span>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
