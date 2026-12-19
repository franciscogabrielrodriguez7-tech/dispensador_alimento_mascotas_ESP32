export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return 'Sin registro';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('es-ES', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function formatRelativeAge(
  iso: string | null | undefined,
  nowMs: number = Date.now()
): string {
  if (!iso) return 'Nunca conectado';
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return 'Fecha desconocida';
  const diffSec = Math.max(0, Math.round((nowMs - ts) / 1000));
  if (diffSec < 60) return `hace ${diffSec} s`;
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `hace ${diffMin} min`;
  const diffHours = Math.round(diffMin / 60);
  if (diffHours < 24) return `hace ${diffHours} h`;
  const diffDays = Math.round(diffHours / 24);
  return `hace ${diffDays} d`;
}

export function isTimestampStale(
  iso: string | null | undefined,
  thresholdSec: number,
  nowMs: number = Date.now()
): boolean {
  if (!iso) return true;
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return true;
  return (nowMs - ts) / 1000 > thresholdSec;
}

export function formatDurationSeconds(seconds: number): string {
  return `${seconds.toFixed(1)} s`;
}

export function formatTimezoneOffset(offsetMinutes: number): string {
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const abs = Math.abs(offsetMinutes);
  const hours = Math.floor(abs / 60);
  const mins = abs % 60;
  return `UTC${sign}${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}
