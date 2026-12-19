import type { Schedule } from '@/types/api';

/**
 * Contract convention (DATA_MODELS.md Section 7):
 * 0 = Sunday, 1 = Monday, ..., 6 = Saturday.
 */
export const DAY_LABELS_SHORT: readonly string[] = [
  'Dom',
  'Lun',
  'Mar',
  'Mié',
  'Jue',
  'Vie',
  'Sáb',
];

export const DAY_LABELS_FULL: readonly string[] = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
];

export function formatScheduleTime(hour: number, minute: number): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export function formatDaysOfWeek(days: number[]): string {
  const sorted = [...new Set(days)].sort((a, b) => a - b);
  if (sorted.length === 7) return 'Todos los días';
  if (
    sorted.length === 5 &&
    sorted.every((d, idx) => d === idx + 1)
  ) {
    return 'Lun a Vie';
  }
  if (sorted.length === 2 && sorted[0] === 0 && sorted[1] === 6) {
    return 'Fines de semana';
  }
  return sorted.map((d) => DAY_LABELS_SHORT[d] ?? String(d)).join(', ');
}

export interface NextFeedingInfo {
  schedule: Schedule;
  scheduledDate: Date;
  label: string;
}

/**
 * Determines the next upcoming enabled feeding schedule relative to `now`.
 * Note: Physical execution depends on the ESP32 local DS1302 RTC clock.
 */
export function getNextScheduledFeeding(
  schedules: readonly Schedule[],
  now: Date = new Date()
): NextFeedingInfo | null {
  const enabled = schedules.filter((s) => s.enabled && s.daysOfWeek.length > 0);
  if (enabled.length === 0) return null;

  let best: NextFeedingInfo | null = null;

  for (const schedule of enabled) {
    for (let dayOffset = 0; dayOffset <= 7; dayOffset += 1) {
      const candidate = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + dayOffset,
        schedule.hour,
        schedule.minute,
        0,
        0
      );

      if (candidate.getTime() <= now.getTime()) continue;
      if (!schedule.daysOfWeek.includes(candidate.getDay())) continue;

      if (!best || candidate.getTime() < best.scheduledDate.getTime()) {
        const isToday = dayOffset === 0;
        const isTomorrow = dayOffset === 1;
        const dayPrefix = isToday
          ? 'Hoy'
          : isTomorrow
            ? 'Mañana'
            : DAY_LABELS_FULL[candidate.getDay()] ?? '';

        best = {
          schedule,
          scheduledDate: candidate,
          label: `${dayPrefix} a las ${formatScheduleTime(schedule.hour, schedule.minute)}`,
        };
      }
      break;
    }
  }

  return best;
}
