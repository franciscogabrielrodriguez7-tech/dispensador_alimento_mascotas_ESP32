import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { ApiProvider } from '@/app/providers/ApiProvider';
import { AuthProvider } from '@/app/providers/AuthProvider';
import { DeviceProvider } from '@/app/providers/DeviceProvider';
import { ThemeProvider } from '@/app/providers/ThemeProvider';
import { AppRoutes } from '@/app/router';
import {
  MockDispenserApi,
  type MockDispenserOptions,
} from '@/services/api/mockDispenserApi';

export interface RenderAppOptions {
  initialEntries?: string[];
  authenticated?: boolean;
  mockOptions?: MockDispenserOptions;
  api?: MockDispenserApi;
}

export function renderApp(options: RenderAppOptions = {}) {
  const api =
    options.api ??
    new MockDispenserApi({
      latencyMs: 0,
      autoAdvanceOrders: false,
      ...options.mockOptions,
    });

  if (options.authenticated) {
    api.setAccessToken('test-memory-token');
  }

  const result = render(
    <ThemeProvider>
      <ApiProvider client={api}>
        <AuthProvider>
          <DeviceProvider>
            <MemoryRouter initialEntries={options.initialEntries ?? ['/']}>
              <AppRoutes />
            </MemoryRouter>
          </DeviceProvider>
        </AuthProvider>
      </ApiProvider>
    </ThemeProvider>
  );

  return { ...result, api };
}

export function renderWithTheme(ui: ReactNode) {
  return render(<ThemeProvider>{ui}</ThemeProvider>);
}
