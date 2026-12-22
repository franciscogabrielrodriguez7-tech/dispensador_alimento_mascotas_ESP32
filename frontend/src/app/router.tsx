import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from '@/app/providers/AuthProvider';
import { AppShell } from '@/components/AppShell';
import { CardSkeleton } from '@/components/Skeleton';
import { LoginPage } from '@/features/auth/LoginPage';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { DevicePage } from '@/features/device/DevicePage';
import { FeedingPage } from '@/features/feeding/FeedingPage';
import { HistoryPage } from '@/features/history/HistoryPage';
import { SchedulesPage } from '@/features/schedules/SchedulesPage';
import { SettingsPage } from '@/features/settings/SettingsPage';

function getSafeReturnPath(state: unknown): string {
  if (
    typeof state === 'object' &&
    state !== null &&
    'from' in state &&
    typeof (state as { from?: unknown }).from === 'string'
  ) {
    const candidate = (state as { from: string }).from;
    if (
      candidate.startsWith('/') &&
      !candidate.startsWith('//') &&
      candidate !== '/login'
    ) {
      return candidate;
    }
  }
  return '/';
}

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'checking') {
    return (
      <main className="app-main" aria-busy="true">
        <CardSkeleton />
        <CardSkeleton />
      </main>
    );
  }

  if (status === 'unauthenticated') {
    const from = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to="/login" state={{ from }} replace />;
  }

  return <>{children}</>;
}

function PublicOnly({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'checking') {
    return (
      <main className="app-main" aria-busy="true">
        <CardSkeleton />
      </main>
    );
  }

  if (status === 'authenticated') {
    return <Navigate to={getSafeReturnPath(location.state)} replace />;
  }

  return <>{children}</>;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <PublicOnly>
            <LoginPage />
          </PublicOnly>
        }
      />

      <Route
        element={
          <RequireAuth>
            <AppShell />
          </RequireAuth>
        }
      >
        <Route path="/" element={<DashboardPage />} />
        <Route path="/feeding" element={<FeedingPage />} />
        <Route path="/schedules" element={<SchedulesPage />} />
        <Route path="/history" element={<HistoryPage />} />
        <Route path="/device" element={<DevicePage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
