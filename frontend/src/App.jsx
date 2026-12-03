import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import ProtectedRoute from "./components/common/ProtectedRoute";
import { AuthProvider } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";

import LandingPage from "./pages/public/LandingPage";
import RegisterPage from "./pages/customer/RegisterPage";
import LoginPage from "./pages/customer/LoginPage";
import CustomerDashboardPage from "./pages/customer/CustomerDashboardPage";
import ServicesPage from "./pages/customer/ServicesPage";
import JoinQueuePage from "./pages/customer/JoinQueuePage";
import TokenDetailsPage from "./pages/customer/TokenDetailsPage";
import LiveQueuePage from "./pages/customer/LiveQueuePage";
import QueueHistoryPage from "./pages/customer/QueueHistoryPage";
import CustomerProfilePage from "./pages/customer/CustomerProfilePage";

import AdminLoginPage from "./pages/admin/AdminLoginPage";
import AdminDashboardPage from "./pages/admin/AdminDashboardPage";
import ServiceManagementPage from "./pages/admin/ServiceManagementPage";
import QueueManagementPage from "./pages/admin/QueueManagementPage";
import CustomerManagementPage from "./pages/admin/CustomerManagementPage";
import QueueAnalyticsPage from "./pages/admin/QueueAnalyticsPage";
import AdminProfilePage from "./pages/admin/AdminProfilePage";

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            {/* Public */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/admin/login" element={<AdminLoginPage />} />

            {/* Customer Protected Routes */}
            <Route
              path="/customer/dashboard"
              element={
                <ProtectedRoute role="customer">
                  <CustomerDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/customer/services"
              element={
                <ProtectedRoute role="customer">
                  <ServicesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/customer/join-queue"
              element={
                <ProtectedRoute role="customer">
                  <JoinQueuePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/customer/join-queue/:serviceId"
              element={
                <ProtectedRoute role="customer">
                  <JoinQueuePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/customer/token"
              element={
                <ProtectedRoute role="customer">
                  <TokenDetailsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/customer/tokens/:tokenId"
              element={
                <ProtectedRoute role="customer">
                  <TokenDetailsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/customer/live-queue"
              element={
                <ProtectedRoute role="customer">
                  <LiveQueuePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/customer/live-queue/:queueId"
              element={
                <ProtectedRoute role="customer">
                  <LiveQueuePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/customer/history"
              element={
                <ProtectedRoute role="customer">
                  <QueueHistoryPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/customer/profile"
              element={
                <ProtectedRoute role="customer">
                  <CustomerProfilePage />
                </ProtectedRoute>
              }
            />

            {/* Admin Protected Routes */}
            <Route
              path="/admin/dashboard"
              element={
                <ProtectedRoute role="admin">
                  <AdminDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/services"
              element={
                <ProtectedRoute role="admin">
                  <ServiceManagementPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/queues"
              element={
                <ProtectedRoute role="admin">
                  <QueueManagementPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/customers"
              element={
                <ProtectedRoute role="admin">
                  <CustomerManagementPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/analytics"
              element={
                <ProtectedRoute role="admin">
                  <QueueAnalyticsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/profile"
              element={
                <ProtectedRoute role="admin">
                  <AdminProfilePage />
                </ProtectedRoute>
              }
            />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
