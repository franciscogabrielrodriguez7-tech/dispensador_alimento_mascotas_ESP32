import { Navigate, Route, Routes } from 'react-router-dom';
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

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();

  if (status === 'checking') {
    return (
      <main className="app-main" aria-busy="true">
        <CardSkeleton />
        <CardSkeleton />
      </main>
    );
  }

  if (status === 'unauthenticated') {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

function PublicOnly({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();
  if (status === 'authenticated') {
    return <Navigate to="/" replace />;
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
