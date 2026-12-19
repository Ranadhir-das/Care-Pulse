import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, within, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ThemeProvider } from './context/ThemeContext';
import { AppRoutes } from './App';

const renderAt = (initialPath = '/') =>
  render(
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={[initialPath]}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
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

  it('redirects unauthenticated users accessing /admin, /pharmacy, /dashboard, and /store to /login', async () => {
    for (const protectedPath of ['/admin', '/pharmacy', '/dashboard', '/store']) {
      const { unmount } = renderAt(protectedPath);
      expect(await screen.findByRole('heading', { level: 1, name: /sign in/i })).toBeInTheDocument();
      unmount();
    }
  });

  it('renders Specialists directory with chamber cards and Book Slot link', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      headers: { get: () => 'application/json' },
      json: async () => [
        {
          schedule_id: 1,
          doctor_id: 1,
          pharmacy_id: 1,
          doctor_name: 'Arijit Sen',
          qualification: 'MD Cardiology',
          specialization: 'Cardiology',
          disease_expertise: ['Chest Pain', 'Hypertension'],
          pharmacy_name: 'Apollo Medical',
          pharmacy_address: 'Ghatal Main Road',
          city: 'Ghatal',
          consultation_fee: 500,
          booking_fee: 100,
          due_at_pharmacy: 400,
          available_days: 'Mon, Thu, Sat',
          time_range: '10:30 AM – 2:00 PM',
          upcoming_dates: [{ date: '2026-12-21', label: 'Mon, 21 Dec' }],
          next_available_date: { date: '2026-12-21', label: 'Mon, 21 Dec' },
        },
      ],
    });

    renderAt('/specialists');

    expect(await screen.findByText(/Dr\. Arijit Sen/i)).toBeInTheDocument();
    expect(screen.getByText(/Apollo Medical/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /book slot/i })).toHaveAttribute('href', '/book/1');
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

  it('toggles light and dark theme cleanly from the top navbar', () => {
    renderAt('/care-services');

    const toggle = screen.getByRole('button', { name: /switch to dark mode/i });
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');

    fireEvent.click(toggle);
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(localStorage.getItem('carepulse_theme')).toBe('dark');
    expect(screen.getByRole('button', { name: /switch to light mode/i })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });
});
