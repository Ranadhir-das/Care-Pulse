import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { AppRoutes } from './App';

const renderAt = (initialPath = '/') =>
  render(
    <ToastProvider>
      <AuthProvider>
        <MemoryRouter initialEntries={[initialPath]}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    </ToastProvider>
  );

describe('CarePulse frontend pages, routing & resilience', () => {
  beforeEach(() => {
    localStorage.clear();
    window.scrollTo = vi.fn();
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      headers: { get: () => 'application/json' },
      json: async () => [],
    });
  });

  it('renders the redesigned Home page with search and primary navigation', async () => {
    renderAt('/');

    expect(
      screen.getByRole('heading', { level: 1, name: /specialist care at your neighborhood pharmacy/i })
    ).toBeInTheDocument();

    const primaryNav = screen.getByRole('navigation', { name: /primary/i });
    expect(within(primaryNav).getByRole('link', { name: 'Specialists' })).toHaveAttribute(
      'href',
      '/specialists'
    );
    expect(within(primaryNav).getByRole('link', { name: 'Pharmacies' })).toHaveAttribute(
      'href',
      '/pharmacies'
    );
    expect(within(primaryNav).getByRole('link', { name: 'Care services' })).toHaveAttribute(
      'href',
      '/care-services'
    );
    expect(within(primaryNav).getByRole('link', { name: 'About' })).toHaveAttribute('href', '/about');
    expect(within(primaryNav).getByRole('link', { name: 'Contact' })).toHaveAttribute(
      'href',
      '/contact'
    );

    await waitFor(() => {
      expect(screen.queryByText(/loading current visiting schedules/i)).not.toBeInTheDocument();
    });
  });

  it('renders the Specialists directory and redirects legacy /FindDoctors route', async () => {
    renderAt('/FindDoctors');

    expect(
      await screen.findByRole('heading', { level: 1, name: /find visiting specialists/i })
    ).toBeInTheDocument();
  });

  it('renders the Partner Pharmacies page', async () => {
    renderAt('/pharmacies');

    expect(
      await screen.findByRole('heading', { level: 1, name: /neighborhood pharmacies/i })
    ).toBeInTheDocument();
  });

  it('renders Care Services page', () => {
    renderAt('/care-services');
    expect(
      screen.getByRole('heading', { level: 1, name: /practical outpatient care close to home/i })
    ).toBeInTheDocument();
  });

  it('renders About CarePulse page', async () => {
    renderAt('/about');
    expect(
      screen.getByRole('heading', { level: 1, name: /making local specialist care easier/i })
    ).toBeInTheDocument();
    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalled());
  });

  it('renders Contact & Help page with preselected topic and emergency notice', () => {
    renderAt('/contact?topic=partner-store');

    expect(
      screen.getByRole('heading', { level: 1, name: /reach the carepulse desk/i })
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/topic/i)).toHaveValue('partner-store');
    expect(screen.getByText(/medical emergency notice/i)).toBeInTheDocument();
  });

  it('does not crash when localStorage contains corrupted user JSON', async () => {
    localStorage.setItem('carepulse_user', '{invalid-json');
    renderAt('/');

    expect(
      screen.getByRole('heading', { level: 1, name: /specialist care at your neighborhood pharmacy/i })
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.queryByText(/loading current visiting schedules/i)).not.toBeInTheDocument();
    });
  });

  it('redirects unauthenticated users accessing /admin to /login', async () => {
    renderAt('/admin');

    expect(await screen.findByRole('heading', { level: 1, name: /sign in/i })).toBeInTheDocument();
  });

  it('renders a 404 Not Found page for unknown routes', () => {
    renderAt('/non-existent-route');

    expect(screen.getByRole('heading', { level: 1, name: /page not found/i })).toBeInTheDocument();
  });

  it('renders Login form with properly associated labels and password toggle', () => {
    renderAt('/login');

    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^password/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /show password/i })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
  });
});
