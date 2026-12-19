import { describe, expect, it } from 'vitest';
import {
  historyResponseSchema,
  loginResponseSchema,
} from '@/schemas/apiSchemas';
import {
  keysToCamel,
  keysToSnake,
  normalizeHistoryResponse,
} from './wireCodec';

describe('wireCodec compatibility with OpenAPI camelCase and FastAPI snake_case', () => {
  it('normalizes snake_case login responses to camelCase matching OpenAPI schema', () => {
    const backendRaw = {
      access_token: 'eyJhbGciOiJIUzI1NiJ9.live',
      expires_in: 900,
    };
    const parsed = loginResponseSchema.parse(keysToCamel(backendRaw));
    expect(parsed.accessToken).toBe('eyJhbGciOiJIUzI1NiJ9.live');
    expect(parsed.expiresIn).toBe(900);
  });

  it('serializes camelCase request payloads to snake_case when configured', () => {
    const req = {
      openDuration: 2.5,
      daysOfWeek: [1, 2, 3],
      servo: { closedAngle: 0, openAngle: 90 },
    };
    expect(keysToSnake(req)).toEqual({
      open_duration: 2.5,
      days_of_week: [1, 2, 3],
      servo: { closed_angle: 0, open_angle: 90 },
    });
  });

  it('accepts flat array history payloads from backend branch b7dfc64', () => {
    const deviceId = 'a1b2c3d4-e5f6-4890-abcd-ef1234567890';
    const rawArray = [
      {
        order_id: '7f3d1234-ab56-4890-8def-123456789001',
        source: 'manual',
        open_duration: 2.5,
        status: 'completed',
        created_at: '2026-12-18T12:00:00Z',
        completed_at: '2026-12-18T12:00:05Z',
        result: 'completed',
      },
    ];
    const normalized = normalizeHistoryResponse(keysToCamel(rawArray), deviceId);
    const parsed = historyResponseSchema.parse(normalized);
    expect(parsed.total).toBe(1);
    expect(parsed.items[0]?.deviceId).toBe(deviceId);
    expect(parsed.items[0]?.openDuration).toBe(2.5);
  });
});
