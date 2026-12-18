import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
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

describe('CarePulse frontend routing & resilience', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('renders the Home page with accessible landmarks and links', () => {
    renderAt('/');

    expect(screen.getByRole('heading', { level: 1, name: /your health is our/i })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: /primary/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /get started/i })).toHaveAttribute('href', '/signup');
  });

  it('does not crash when localStorage contains corrupted user JSON', () => {
    localStorage.setItem('carepulse_user', '{invalid-json');
    renderAt('/');

    expect(screen.getByRole('heading', { level: 1, name: /your health is our/i })).toBeInTheDocument();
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
    expect(screen.getByRole('button', { name: /show password/i })).toHaveAttribute('aria-pressed', 'false');
  });
});
