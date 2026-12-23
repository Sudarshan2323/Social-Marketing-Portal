import { useEffect, useRef, type ReactNode } from 'react';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AppShell } from '@/components/AppShell';
import { GpsGate } from '@/components/GpsGate';
import { PageTransition } from '@/components/motion';
import { AdminConsolePage } from '@/pages/AdminConsolePage';
import { LoginPage, RegisterPage } from '@/pages/AuthPages';
import { BusinessBillingPage } from '@/pages/BusinessBillingPage';
import { BusinessCampaignsPage } from '@/pages/BusinessCampaignsPage';
import { BusinessDashboardPage } from '@/pages/BusinessDashboardPage';
import { BusinessOnboardingPage } from '@/pages/BusinessOnboardingPage';
import { BusinessPostsPage } from '@/pages/BusinessPostsPage';
import { CampaignDetailPage } from '@/pages/CampaignDetailPage';
import { CreativeStudioPage } from '@/pages/CreativeStudioPage';
import { FeedPage } from '@/pages/FeedPage';
import { LandingPage } from '@/pages/LandingPage';
import { NotificationsPage } from '@/pages/NotificationsPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { ReferralsPage } from '@/pages/ReferralsPage';
import { SearchPage } from '@/pages/SearchPage';
import { SettingsActivityPage } from '@/pages/SettingsActivityPage';
import { UserProfilePage } from '@/pages/UserProfilePage';
import { WalletPage } from '@/pages/WalletPage';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { hydrateSession } from '@/store/slices/authSlice';
import type { UserRole } from '@/types';

function ProtectedRoute({
  allowedRoles,
  children,
}: {
  allowedRoles?: UserRole[];
  children: ReactNode;
}) {
  const { user, initialized } = useAppSelector((s) => s.auth);

  if (!initialized) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-[#64748B]">
        Restoring session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const fallback =
      user.role === 'admin' ? '/admin' : user.role === 'business' ? '/business' : '/feed';
    return <Navigate to={fallback} replace />;
  }

  return <>{children}</>;
}

export function AppRoutes() {
  const dispatch = useAppDispatch();
  const location = useLocation();
  const { initialized } = useAppSelector((s) => s.auth);
  const startedHydration = useRef(false);

  useEffect(() => {
    if (!initialized && !startedHydration.current) {
      startedHydration.current = true;
      dispatch(hydrateSession());
    }
  }, [dispatch, initialized]);

  return (
    <AppShell>
      <AnimatePresence mode="wait">
        <PageTransition key={location.pathname}>
          <Routes location={location}>
            <Route path="/" element={<GpsGate><FeedPage /></GpsGate>} />
            <Route path="/pricing" element={<LandingPage />} />
            <Route path="/plans" element={<LandingPage />} />
            <Route path="/login" element={<GpsGate><LoginPage /></GpsGate>} />
            <Route path="/register" element={<GpsGate><RegisterPage /></GpsGate>} />
            <Route path="/feed" element={<GpsGate><FeedPage /></GpsGate>} />
            <Route path="/search" element={<GpsGate><SearchPage /></GpsGate>} />
            <Route path="/u/:handle" element={<GpsGate><UserProfilePage /></GpsGate>} />
            <Route path="/campaigns/:id" element={<GpsGate><CampaignDetailPage /></GpsGate>} />
            <Route path="/post/:slug" element={<GpsGate><CampaignDetailPage /></GpsGate>} />

            <Route
              path="/referrals"
              element={
                <ProtectedRoute>
                  <ReferralsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/wallet"
              element={
                <ProtectedRoute>
                  <WalletPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/notifications"
              element={
                <ProtectedRoute>
                  <NotificationsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/settings"
              element={
                <ProtectedRoute>
                  <SettingsActivityPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/studio"
              element={
                <ProtectedRoute allowedRoles={['business']}>
                  <CreativeStudioPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/upgrade-business"
              element={
                <ProtectedRoute allowedRoles={['public', 'business']}>
                  <BusinessOnboardingPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/billing"
              element={
                <ProtectedRoute allowedRoles={['public', 'business']}>
                  <BusinessBillingPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/business"
              element={
                <ProtectedRoute allowedRoles={['business']}>
                  <BusinessDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/business/onboarding"
              element={
                <ProtectedRoute allowedRoles={['public', 'business']}>
                  <BusinessOnboardingPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/business/studio"
              element={
                <ProtectedRoute allowedRoles={['business']}>
                  <CreativeStudioPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/business/campaigns"
              element={
                <ProtectedRoute allowedRoles={['business']}>
                  <BusinessCampaignsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/business/posts"
              element={
                <ProtectedRoute allowedRoles={['business']}>
                  <BusinessPostsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/business/billing"
              element={
                <ProtectedRoute allowedRoles={['public', 'business']}>
                  <BusinessBillingPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminConsolePage />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </PageTransition>
      </AnimatePresence>
    </AppShell>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <AppRoutes />
        <Toaster position="top-right" richColors closeButton />
      </BrowserRouter>
    </MotionConfig>
  );
}
