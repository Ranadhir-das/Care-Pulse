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

describe('CarePulse v3 frontend routing, e-commerce search & theme system', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    window.scrollTo = vi.fn();
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      headers: { get: () => 'application/json' },
      json: async () => [],
    });
  });

  it('renders the Home page with updated v3 navigation links', async () => {
    renderAt('/');

    expect(
      screen.getByRole('heading', { level: 1, name: /specialist care at your neighborhood pharmacy/i })
    ).toBeInTheDocument();

    const primaryNav = screen.getByRole('navigation', { name: /primary/i });
    expect(within(primaryNav).getByRole('link', { name: 'Find Doctors' })).toHaveAttribute(
      'href',
      '/doctors'
    );
    expect(within(primaryNav).getByRole('link', { name: 'Clinics & Pharmacies' })).toHaveAttribute(
      'href',
      '/clinics'
    );

    await waitFor(() => {
      expect(screen.queryByText(/loading current visiting schedules/i)).not.toBeInTheDocument();
    });
  });

  it('renders e-commerce Doctor Finder with filters, room labels, and ratings', async () => {
    globalThis.fetch = vi.fn().mockImplementation((url) => {
      if (String(url).includes('/api/discover/overview')) {
        return Promise.resolve({
          ok: true,
          headers: { get: () => 'application/json' },
          json: async () => ({
            counts: { clinics: 3, doctors: 7 },
            specialties: [{ specialization: 'Cardiology', doctor_count: 1 }],
          }),
        });
      }
      return Promise.resolve({
        ok: true,
        headers: { get: () => 'application/json' },
        json: async () => [
          {
            id: 1,
            name: 'Abir Das',
            qualification: 'MD Cardiology',
            specialization: 'Cardiology',
            diseases: ['Chest Pain', 'Hypertension'],
            experience_years: 12,
            room_label: 'Chamber 1',
            clinic_name: 'Apollo Medical & Clinic',
            clinic_address: 'Ghatal Main Road',
            city: 'Ghatal',
            consultation_fee: 600,
            booking_fee: 100,
            available_days: 'Mon, Wed, Fri, Sat',
            time_range: '10:30 AM – 2:00 PM',
            rating_avg: 4.8,
            rating_count: 14,
            distance_km: 1.2,
            next_available_date: { date: '2026-12-21', weekday: 'Mon' },
          },
        ],
      });
    });

    renderAt('/FindDoctors');

    expect(await screen.findByRole('heading', { level: 1, name: /find & book visiting doctors/i })).toBeInTheDocument();
    expect(await screen.findByText(/Dr\. Abir Das/i)).toBeInTheDocument();
    expect(screen.getByText(/Chamber 1/i)).toBeInTheDocument();
    expect(screen.getByText(/1\.2 km/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /book slot/i })).toHaveAttribute('href', '/book/1');
  });

  it('renders Clinics & Pharmacies directory cleanly', async () => {
    renderAt('/clinics');
    expect(
      await screen.findByRole('heading', { level: 1, name: /neighborhood clinics & pharmacies/i })
    ).toBeInTheDocument();
  });

  it('redirects unauthenticated users accessing /admin, /clinic, /dashboard, and legacy /pharmacy to /login', async () => {
    for (const protectedPath of ['/admin', '/clinic', '/dashboard', '/pharmacy']) {
      const { unmount } = renderAt(protectedPath);
      expect(await screen.findByRole('heading', { level: 1, name: /sign in/i })).toBeInTheDocument();
      unmount();
    }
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

  it('renders 404 page for unknown routes', () => {
    renderAt('/unknown-path-xyz');
    expect(screen.getByRole('heading', { level: 1, name: /page not found/i })).toBeInTheDocument();
  });
});
