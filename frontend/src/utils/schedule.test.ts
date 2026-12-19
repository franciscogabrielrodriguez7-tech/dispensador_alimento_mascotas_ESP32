import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MockDispenserApi } from '@/services/api/mockDispenserApi';
import { renderApp } from '@/test/testUtils';
import type { Schedule } from '@/types/api';
import { formatDaysOfWeek, getNextScheduledFeeding } from './schedule';

describe('Schedule utilities and loading states', () => {
  it('computes the next enabled feeding schedule accurately', () => {
    const schedules: Schedule[] = [
      {
        scheduleId: '11111111-1111-4111-8111-111111111111',
        deviceId: 'a1b2c3d4-e5f6-4890-abcd-ef1234567890',
        label: 'Desayuno',
        enabled: true,
        hour: 8,
        minute: 0,
        daysOfWeek: [1, 2, 3, 4, 5],
        openDuration: 2.5,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      },
      {
        scheduleId: '22222222-2222-4222-8222-222222222222',
        deviceId: 'a1b2c3d4-e5f6-4890-abcd-ef1234567890',
        label: 'Cena pausada',
        enabled: false,
        hour: 19,
        minute: 0,
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        openDuration: 2.0,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      },
    ];

    // Monday 2026-12-14 at 07:00 local time
    const now = new Date(2026, 11, 14, 7, 0, 0);
    const next = getNextScheduledFeeding(schedules, now);
    expect(next?.schedule.label).toBe('Desayuno');
    expect(next?.label).toBe('Hoy a las 08:00');
    expect(formatDaysOfWeek([1, 2, 3, 4, 5])).toBe('Lun a Vie');
  });

  it('shows accessible loading skeletons while initial data is pending', () => {
    const slowApi = new MockDispenserApi({ latencyMs: 500 });
    renderApp({ initialEntries: ['/'], authenticated: true, api: slowApi });

    expect(
      screen.getAllByLabelText(/Cargando contenido/i).length
    ).toBeGreaterThan(0);
  });
});
