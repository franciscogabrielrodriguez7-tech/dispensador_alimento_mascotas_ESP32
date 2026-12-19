import { BrowserRouter } from 'react-router-dom';
import type { DispenserApiClient } from '@/services/api/client';
import { ApiProvider } from './providers/ApiProvider';
import { AuthProvider } from './providers/AuthProvider';
import { DeviceProvider } from './providers/DeviceProvider';
import { ThemeProvider } from './providers/ThemeProvider';
import { AppRoutes } from './router';

export interface AppProps {
  apiClient?: DispenserApiClient;
}

export function App({ apiClient }: AppProps) {
  return (
    <ThemeProvider>
      <ApiProvider client={apiClient}>
        <AuthProvider>
          <DeviceProvider>
            <BrowserRouter>
              <AppRoutes />
            </BrowserRouter>
          </DeviceProvider>
        </AuthProvider>
      </ApiProvider>
    </ThemeProvider>
  );
}
