import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { AppShell } from './components/layout/AppShell';
import { ReServeProvider } from './context/ReServeContext';
import { AuthCallbackPage } from './pages/AuthCallbackPage';
import { CommunityPage } from './pages/CommunityPage';
import { HelpSupportPage } from './pages/HelpSupportPage';
import { LandingHomePage } from './pages/LandingHomePage';
import { LoginPage } from './pages/LoginPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { RegisterPage } from './pages/RegisterPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { SettingsPage } from './pages/SettingsPage';
import { BuyerDashboard } from './pages/dashboards/BuyerDashboard';
import { DeliveryDashboard } from './pages/dashboards/DeliveryDashboard';
import { DonorDashboard } from './pages/dashboards/DonorDashboard';
import { NgoDashboard } from './pages/dashboards/NgoDashboard';

function AuthCallbackBridge() {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (location.pathname === '/auth/callback') return;
    if (location.pathname !== '/' && location.pathname !== '/login') return;

    const search = new URLSearchParams(location.search);
    const hash = location.hash || '';
    const hasAuthPayload =
      search.has('code') ||
      search.has('token_hash') ||
      hash.includes('access_token=') ||
      (hash.includes('error=') && hash.includes('error_description='));

    if (hasAuthPayload) {
      navigate(`/auth/callback${location.search}${location.hash}`, { replace: true });
    }
  }, [location.pathname, location.search, location.hash, navigate]);

  return null;
}

export default function App() {
  return (
    <ReServeProvider>
      <BrowserRouter>
        <AuthCallbackBridge />
        <AppShell>
          <Routes>
            <Route path="/" element={<LandingHomePage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/auth/callback" element={<AuthCallbackPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />

            {/* Strictly Role-Protected Dashboards */}
            <Route
              path="/dashboard/donor"
              element={
                <ProtectedRoute allowedRoles={['donor']}>
                  <DonorDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/ngo"
              element={
                <ProtectedRoute allowedRoles={['ngo']}>
                  <NgoDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/delivery"
              element={
                <ProtectedRoute allowedRoles={['delivery']}>
                  <DeliveryDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard/buyer"
              element={
                <ProtectedRoute allowedRoles={['buyer']}>
                  <BuyerDashboard />
                </ProtectedRoute>
              }
            />

            {/* Shared System Pages */}
            <Route path="/community" element={<CommunityPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/help" element={<HelpSupportPage />} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppShell>
      </BrowserRouter>
    </ReServeProvider>
  );
}
