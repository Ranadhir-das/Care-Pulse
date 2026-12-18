import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';

import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import ErrorBoundary from './components/shared/ErrorBoundary';
import PublicLayout from './components/shared/PublicLayout';
import NotFound from './components/shared/NotFound';

import AutoLogout from './components/auth/AutoLogout';
import ProtectedRoute from './components/auth/ProtectedRoute';
import Login from './components/auth/Login';
import Signup from './components/auth/Signup';

import Home from './components/user/Home';
import FindDoctors from './components/user/FindDoctors';

import AdminLayout from './components/admin/AdminLayout';
import AdminDashboard from './components/admin/AdminDashboard';
import ManageDoctors from './components/admin/ManageDoctors';
import PatientRecords from './components/admin/PatientRecords';
import LinkDoctor from './components/admin/LinkDoctor';
import ManageStores from './components/admin/ManageStores';

import StoreLayout from './components/medical-store/StoreLayout';
import Inventory from './components/medical-store/Inventory';
import OrderManagement from './components/medical-store/OrderManagement';

export function AppRoutes() {
  return (
    <AutoLogout>
      <Routes>
        {/* Public routes with shared Navbar & Footer */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/find-doctors" element={<FindDoctors />} />
          <Route path="/FindDoctors" element={<Navigate to="/find-doctors" replace />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/Signup" element={<Navigate to="/signup" replace />} />
          <Route path="*" element={<NotFound />} />
        </Route>

        {/* Protected Admin routes (single AdminSidebar via AdminLayout) */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRole="admin">
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<AdminDashboard />} />
          <Route path="doctors" element={<ManageDoctors />} />
          <Route path="patients" element={<PatientRecords />} />
          <Route path="link-doctor" element={<LinkDoctor />} />
          <Route path="stores" element={<ManageStores />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Route>

        {/* Protected Store routes */}
        <Route
          path="/store"
          element={
            <ProtectedRoute allowedRole="store">
              <StoreLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Inventory />} />
          <Route path="orders" element={<OrderManagement />} />
          <Route path="*" element={<Navigate to="/store" replace />} />
        </Route>
      </Routes>
    </AutoLogout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <Router>
            <AppRoutes />
          </Router>
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
