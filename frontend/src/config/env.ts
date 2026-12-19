export type ApiMode = 'mock' | 'http';
export type ApiWireCase = 'camel' | 'snake';

export interface AppEnv {
  apiBaseUrl: string;
  apiMode: ApiMode;
  apiWireCase: ApiWireCase;
  orderPollIntervalMs: number;
  staleDataThresholdSec: number;
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function parseApiMode(raw: string | undefined): ApiMode {
  return raw === 'http' ? 'http' : 'mock';
}

function parseWireCase(raw: string | undefined): ApiWireCase {
  return raw === 'snake' ? 'snake' : 'camel';
}

function normalizeBaseUrl(raw: string | undefined): string {
  const value = (raw ?? 'http://localhost:8000/api/v1').trim();
  return value.endsWith('/') ? value.slice(0, -1) : value;
}

export const env: AppEnv = {
  apiBaseUrl: normalizeBaseUrl(import.meta.env.VITE_API_BASE_URL),
  apiMode: parseApiMode(import.meta.env.VITE_API_MODE),
  apiWireCase: parseWireCase(import.meta.env.VITE_API_WIRE_CASE),
  orderPollIntervalMs: parsePositiveInt(
    import.meta.env.VITE_ORDER_POLL_INTERVAL_MS,
    3000
  ),
  staleDataThresholdSec: parsePositiveInt(
    import.meta.env.VITE_STALE_DATA_THRESHOLD_SEC,
    120
  ),
};
