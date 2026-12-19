import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';

import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ThemeProvider } from './context/ThemeContext';
import ErrorBoundary from './components/shared/ErrorBoundary';
import PublicLayout from './components/shared/PublicLayout';
import NotFound from './components/shared/NotFound';

import AutoLogout from './components/auth/AutoLogout';
import ProtectedRoute from './components/auth/ProtectedRoute';
import Login from './components/auth/Login';
import Signup from './components/auth/Signup';

import Home from './components/user/Home';
import CareServices from './components/user/CareServices';
import About from './components/user/About';
import Contact from './components/user/Contact';

// Route-level code splitting for zero initial load lag
const Specialists = lazy(() => import('./components/user/Specialists'));
const BookSlot = lazy(() => import('./components/user/BookSlot'));
const Pharmacies = lazy(() => import('./components/user/Pharmacies'));

const AdminLayout = lazy(() => import('./components/admin/AdminLayout'));
const AdminDashboard = lazy(() => import('./components/admin/AdminDashboard'));
const AdminClinics = lazy(() => import('./components/admin/AdminClinics'));
const AdminDoctors = lazy(() => import('./components/admin/AdminDoctors'));
const AdminBookings = lazy(() => import('./components/admin/AdminBookings'));
const AdminUsers = lazy(() => import('./components/admin/AdminUsers'));

const ClinicLayout = lazy(() => import('./components/clinic/ClinicLayout'));
const ClinicDashboard = lazy(() => import('./components/clinic/ClinicDashboard'));
const ClinicBookings = lazy(() => import('./components/clinic/ClinicBookings'));
const ClinicDoctors = lazy(() => import('./components/clinic/ClinicDoctors'));
const ClinicPrescriptions = lazy(() => import('./components/clinic/ClinicPrescriptions'));
const ClinicSettings = lazy(() => import('./components/clinic/ClinicSettings'));

const PatientLayout = lazy(() => import('./components/patient/PatientLayout'));
const PatientDashboard = lazy(() => import('./components/patient/PatientDashboard'));
const PatientPrescriptions = lazy(() => import('./components/patient/PatientPrescriptions'));
const PatientProfile = lazy(() => import('./components/patient/PatientProfile'));

function PageFallback() {
  return (
    <main className="cp-state-page" aria-busy="true">
      <div className="cp-state-card">
        <div className="cp-spinner" aria-hidden="true" />
        <p>Loading…</p>
      </div>
    </main>
  );
}

export function AppRoutes() {
  return (
    <AutoLogout>
      <Suspense fallback={<PageFallback />}>
        <Routes>
          {/* Public Pages */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/doctors" element={<Specialists />} />
            <Route path="/book/:doctorId" element={<BookSlot />} />
            <Route path="/clinics" element={<Pharmacies />} />
            <Route path="/care-services" element={<CareServices />} />
            <Route path="/about" element={<About />} />
            <Route path="/contact" element={<Contact />} />

            {/* Clean backward-compatible aliases */}
            <Route path="/specialists" element={<Navigate to="/doctors" replace />} />
            <Route path="/find-doctors" element={<Navigate to="/doctors" replace />} />
            <Route path="/FindDoctors" element={<Navigate to="/doctors" replace />} />
            <Route path="/pharmacies" element={<Navigate to="/clinics" replace />} />
            <Route path="/services" element={<Navigate to="/care-services" replace />} />
            <Route path="/Signup" element={<Navigate to="/signup" replace />} />
            <Route path="/pharmacy/*" element={<Navigate to="/clinic" replace />} />
            <Route path="/store/*" element={<Navigate to="/clinic" replace />} />

            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="*" element={<NotFound />} />
          </Route>

          {/* Admin Portal */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRole="admin">
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<AdminDashboard />} />
            <Route path="clinics" element={<AdminClinics />} />
            <Route path="doctors" element={<AdminDoctors />} />
            <Route path="bookings" element={<AdminBookings />} />
            <Route path="users" element={<AdminUsers />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Route>

          {/* Clinic / Pharmacy Portal */}
          <Route
            path="/clinic"
            element={
              <ProtectedRoute allowedRole="clinic">
                <ClinicLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<ClinicDashboard />} />
            <Route path="bookings" element={<ClinicBookings />} />
            <Route path="doctors" element={<ClinicDoctors />} />
            <Route path="prescriptions" element={<ClinicPrescriptions />} />
            <Route path="settings" element={<ClinicSettings />} />
            <Route path="*" element={<Navigate to="/clinic" replace />} />
          </Route>

          {/* Patient Portal */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute allowedRole="patient">
                <PatientLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<PatientDashboard />} />
            <Route path="prescriptions" element={<PatientPrescriptions />} />
            <Route path="profile" element={<PatientProfile />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Route>
        </Routes>
      </Suspense>
    </AutoLogout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <Router>
              <AppRoutes />
            </Router>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
