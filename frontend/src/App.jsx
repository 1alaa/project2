import { Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from './context/AuthContext.jsx';
import { AppShell } from './components/layout/AppShell.jsx';
import { LoginPage } from './pages/auth/LoginPage.jsx';
import { SignupPage } from './pages/auth/SignupPage.jsx';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage.jsx';
import { SubscribersPage } from './pages/admin/SubscribersPage.jsx';
import { SubscriberDetailPage } from './pages/admin/SubscriberDetailPage.jsx';
import { SubscriptionsPage } from './pages/admin/SubscriptionsPage.jsx';
import { BillsPage } from './pages/admin/BillsPage.jsx';
import { TariffsPage } from './pages/admin/TariffsPage.jsx';
import { MeterReadingsPage } from './pages/admin/MeterReadingsPage.jsx';
import { NotificationsPage } from './pages/admin/NotificationsPage.jsx';
import { SubscriberDashboardPage } from './pages/subscriber/SubscriberDashboardPage.jsx';
import { SubscriberBillsPage } from './pages/subscriber/SubscriberBillsPage.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';
import { PricingSettingsPage } from './pages/admin/PricingSettingsPage.jsx';

function FullPageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-canvas text-sm text-slate-500">
      <Loader2 className="h-5 w-5 animate-spin mr-2" />
      Loading workspace...
    </div>
  );
}

function HomeRedirect() {
  const { isAuthenticated, isAdmin, initializing } = useAuth();
  if (initializing) return <FullPageLoader />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <Navigate to={isAdmin ? '/admin' : '/dashboard'} replace />;
}

function PublicOnlyRoute({ children }) {
  const { isAuthenticated, isAdmin, initializing } = useAuth();
  if (initializing) return <FullPageLoader />;
  if (isAuthenticated) {
    return <Navigate to={isAdmin ? '/admin' : '/dashboard'} replace />;
  }
  return children;
}

function ProtectedRoute({ allowedRoles, children }) {
  const { isAuthenticated, user, initializing } = useAuth();
  if (initializing) return <FullPageLoader />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (allowedRoles && !allowedRoles.includes(user?.role)) {
    return <Navigate to={user?.role === 'admin' ? '/admin' : '/dashboard'} replace />;
  }
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />

      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <LoginPage />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/signup"
        element={
          <PublicOnlyRoute>
            <SignupPage />
          </PublicOnlyRoute>
        }
      />

      {/* Admin Routes */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AppShell />
          </ProtectedRoute>
        }
      >
        <Route index element={<AdminDashboardPage />} />
        <Route path="subscribers" element={<SubscribersPage />} />
        <Route path="subscribers/:id" element={<SubscriberDetailPage />} />
        <Route path="subscriptions" element={<SubscriptionsPage />} />
        <Route path="meter-readings" element={<MeterReadingsPage />} />
        <Route path="tariffs" element={<TariffsPage />} />
        <Route path="pricing-settings" element={<PricingSettingsPage />} />
        <Route path="bills" element={<BillsPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
      </Route>

      {/* Subscriber Routes */}
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute allowedRoles={['subscriber', 'admin']}>
            <AppShell />
          </ProtectedRoute>
        }
      >
        <Route index element={<SubscriberDashboardPage />} />
        <Route path="bills" element={<SubscriberBillsPage />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
