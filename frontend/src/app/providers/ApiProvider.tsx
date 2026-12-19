import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { env } from '@/config/env';
import type { DispenserApiClient } from '@/services/api/client';
import { HttpDispenserApi } from '@/services/api/httpDispenserApi';
import { MockDispenserApi } from '@/services/api/mockDispenserApi';

const ApiContext = createContext<DispenserApiClient | null>(null);

export interface ApiProviderProps {
  client?: DispenserApiClient;
  children: ReactNode;
}

export function ApiProvider({ client, children }: ApiProviderProps) {
  const resolvedClient = useMemo<DispenserApiClient>(() => {
    if (client) return client;
    if (env.apiMode === 'http') {
      return new HttpDispenserApi(env.apiBaseUrl, env.apiWireCase);
    }
    return new MockDispenserApi();
  }, [client]);

  return (
    <ApiContext.Provider value={resolvedClient}>{children}</ApiContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useApi(): DispenserApiClient {
  const ctx = useContext(ApiContext);
  if (!ctx) {
    throw new Error('useApi must be used within ApiProvider');
  }
  return ctx;
}
