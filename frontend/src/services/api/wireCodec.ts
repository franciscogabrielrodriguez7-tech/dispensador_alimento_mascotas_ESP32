const SYSTEM_UUID_FALLBACK = '00000000-0000-4000-8000-000000000000';

function snakeToCamelKey(key: string): string {
  return key.replace(/_([a-z0-9])/g, (_, char: string) => char.toUpperCase());
}

function camelToSnakeKey(key: string): string {
  return key.replace(/[A-Z]/g, (char) => `_${char.toLowerCase()}`);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Recursively converts snake_case keys to camelCase so responses from both
 * strict OpenAPI v1.0.0 (camelCase) and FastAPI snake_case schemas normalize cleanly.
 */
export function keysToCamel(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(keysToCamel);
  }
  if (!isPlainObject(value)) {
    return value;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) {
    out[snakeToCamelKey(k)] = keysToCamel(v);
  }
  return out;
}

/**
 * Recursively converts camelCase keys to snake_case for outgoing request bodies
 * when VITE_API_WIRE_CASE=snake is configured.
 */
export function keysToSnake(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(keysToSnake);
  }
  if (!isPlainObject(value)) {
    return value;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) {
    out[camelToSnakeKey(k)] = keysToSnake(v);
  }
  return out;
}

/**
 * Normalizes FeedingOrder records where backend scheduled orders may return
 * `createdBy: null` or omit optional fields.
 */
export function normalizeOrderRecord(
  raw: unknown,
  fallbackDeviceId?: string
): unknown {
  if (!isPlainObject(raw)) return raw;
  const createdAt =
    typeof raw.createdAt === 'string'
      ? raw.createdAt
      : new Date().toISOString();
  return {
    ...raw,
    deviceId:
      typeof raw.deviceId === 'string'
        ? raw.deviceId
        : fallbackDeviceId ?? SYSTEM_UUID_FALLBACK,
    createdBy:
      typeof raw.createdBy === 'string' ? raw.createdBy : SYSTEM_UUID_FALLBACK,
    createdAt,
    expiresAt: typeof raw.expiresAt === 'string' ? raw.expiresAt : createdAt,
  };
}

/**
 * Accepts both the OpenAPI HistoryResponse `{ total, items }` and the flat array
 * currently returned by backend branch `b7dfc64` on GET /devices/{id}/history.
 */
export function normalizeHistoryResponse(
  raw: unknown,
  deviceId: string
): unknown {
  if (Array.isArray(raw)) {
    const items = raw.map((item) => normalizeOrderRecord(item, deviceId));
    return {
      total: items.length,
      items,
    };
  }
  if (isPlainObject(raw) && Array.isArray(raw.items)) {
    return {
      ...raw,
      items: raw.items.map((item) => normalizeOrderRecord(item, deviceId)),
    };
  }
  return raw;
}
