import React from 'react';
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
import Specialists from './components/user/Specialists';
import BookSlot from './components/user/BookSlot';
import Pharmacies from './components/user/Pharmacies';
import CareServices from './components/user/CareServices';
import About from './components/user/About';
import Contact from './components/user/Contact';

import AdminLayout from './components/admin/AdminLayout';
import AdminDashboard from './components/admin/AdminDashboard';
import ManageUsers from './components/admin/ManageUsers';
import ManageDoctors from './components/admin/ManageDoctors';
import PatientRecords from './components/admin/PatientRecords';
import LinkDoctor from './components/admin/LinkDoctor';
import ManageStores from './components/admin/ManageStores';
import SuperAdminBookings from './components/admin/SuperAdminBookings';

import PharmacyLayout from './components/pharmacy/PharmacyLayout';
import PharmacyDashboard from './components/pharmacy/PharmacyDashboard';
import PharmacyLocationSettings from './components/pharmacy/PharmacyLocationSettings';
import PharmacyDoctors from './components/pharmacy/PharmacyDoctors';
import PharmacyBookings from './components/pharmacy/PharmacyBookings';
import PharmacyPrescriptions from './components/pharmacy/PharmacyPrescriptions';

import PatientLayout from './components/patient/PatientLayout';
import PatientBookings from './components/patient/PatientBookings';
import PatientPrescriptions from './components/patient/PatientPrescriptions';
import PatientProfile from './components/patient/PatientProfile';

export function AppRoutes() {
  return (
    <AutoLogout>
      <Routes>
        {/* Public pages with shared Navbar & Footer */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/specialists" element={<Specialists />} />
          <Route path="/book/:scheduleId" element={<BookSlot />} />
          <Route path="/pharmacies" element={<Pharmacies />} />
          <Route path="/care-services" element={<CareServices />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />

          {/* Backward-compatible route aliases */}
          <Route path="/find-doctors" element={<Navigate to="/specialists" replace />} />
          <Route path="/FindDoctors" element={<Navigate to="/specialists" replace />} />
          <Route path="/services" element={<Navigate to="/care-services" replace />} />
          <Route path="/Signup" element={<Navigate to="/signup" replace />} />
          <Route path="/store/*" element={<Navigate to="/pharmacy" replace />} />

          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="*" element={<NotFound />} />
        </Route>

        {/* Protected Super Admin Portal */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRole="super_admin">
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<AdminDashboard />} />
          <Route path="users" element={<ManageUsers />} />
          <Route path="stores" element={<ManageStores />} />
          <Route path="doctors" element={<ManageDoctors />} />
          <Route path="link-doctor" element={<LinkDoctor />} />
          <Route path="bookings" element={<SuperAdminBookings />} />
          <Route path="patients" element={<PatientRecords />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Route>

        {/* Protected Pharmacy Portal */}
        <Route
          path="/pharmacy"
          element={
            <ProtectedRoute allowedRole="pharmacy">
              <PharmacyLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<PharmacyDashboard />} />
          <Route path="location" element={<PharmacyLocationSettings />} />
          <Route path="doctors" element={<PharmacyDoctors />} />
          <Route path="bookings" element={<PharmacyBookings />} />
          <Route path="prescriptions" element={<PharmacyPrescriptions />} />
          <Route path="*" element={<Navigate to="/pharmacy" replace />} />
        </Route>

        {/* Protected Patient Account Portal */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute allowedRole="user">
              <PatientLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<PatientBookings />} />
          <Route path="prescriptions" element={<PatientPrescriptions />} />
          <Route path="profile" element={<PatientProfile />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Route>
      </Routes>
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
