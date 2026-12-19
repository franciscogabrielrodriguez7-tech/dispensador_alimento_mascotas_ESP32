import { useCallback, useEffect, useState } from 'react';
import { useApi } from '@/app/providers/ApiProvider';
import { useDevices } from '@/app/providers/DeviceProvider';
import { AlertBanner } from '@/components/AlertBanner';
import { Card } from '@/components/Card';
import { CardSkeleton } from '@/components/Skeleton';
import { StatusBadge } from '@/components/StatusBadge';
import { toSafeUserMessage } from '@/services/api/errors';
import type { FeedingOrder, Measurement, SystemEvent } from '@/types/api';
import { formatDateTime, formatDurationSeconds } from '@/utils/format';
import {
  mapEventSeverity,
  mapEventTypeLabel,
  mapFoodLevel,
  mapOrderStatus,
  mapRejectionReason,
  mapSensorError,
} from '@/utils/statusMapping';

type HistoryTab = 'feeding' | 'measurements' | 'events';

export function HistoryPage() {
  const api = useApi();
  const { selectedDevice } = useDevices();

  const [tab, setTab] = useState<HistoryTab>('feeding');
  const [orders, setOrders] = useState<FeedingOrder[]>([]);
  const [totalOrders, setTotalOrders] = useState(0);
  const [measurements, setMeasurements] = useState<Measurement[]>([]);
  const [events, setEvents] = useState<SystemEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!selectedDevice) return;
    setLoading(true);
    setError(null);
    try {
      const [historyRes, measurementList, eventList] = await Promise.all([
        api.listHistory(selectedDevice.deviceId, { limit: 50, offset: 0 }),
        api.listMeasurements(selectedDevice.deviceId, { limit: 50 }),
        api.listEvents(selectedDevice.deviceId, { limit: 50, offset: 0 }),
      ]);
      setOrders(historyRes.items);
      setTotalOrders(historyRes.total);
      setMeasurements(measurementList);
      setEvents(eventList);
    } catch (err) {
      setError(toSafeUserMessage(err));
    } finally {
      setLoading(false);
    }
  }, [api, selectedDevice]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (!selectedDevice) {
    return (
      <Card title="Historial">
        <p>Selecciona un dispensador para ver su historial y diagnósticos.</p>
      </Card>
    );
  }

  return (
    <div className="stack">
      <div className="page-header">
        <h1>Historial y registros</h1>
        <p>
          Consulta alimentaciones ({totalOrders}), lecturas del sensor
          ultrasónico y eventos del dispositivo.
        </p>
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      <div className="segmented" role="tablist" aria-label="Tipo de registro">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'feeding'}
          className="segmented-btn"
          onClick={() => setTab('feeding')}
        >
          Alimentaciones ({orders.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'measurements'}
          className="segmented-btn"
          onClick={() => setTab('measurements')}
        >
          Sensor ({measurements.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'events'}
          className="segmented-btn"
          onClick={() => setTab('events')}
        >
          Eventos ({events.length})
        </button>
      </div>

      {loading ? (
        <div className="stack">
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : tab === 'feeding' ? (
        <Card
          title="Historial de alimentación"
          subtitle="Órdenes manuales y ejecuciones programadas"
        >
          {orders.length === 0 ? (
            <p className="field-hint">No hay alimentaciones registradas.</p>
          ) : (
            <ul
              className="stack-sm"
              style={{ listStyle: 'none', padding: 0, margin: 0 }}
            >
              {orders.map((order) => {
                const st = mapOrderStatus(order.status);
                const reason = mapRejectionReason(order.rejectionReason);
                return (
                  <li
                    key={order.orderId}
                    className="stack-sm"
                    style={{
                      padding: 'var(--space-3)',
                      borderRadius: 'var(--radius-md)',
                      background: 'var(--color-surface-subtle)',
                    }}
                  >
                    <div className="row-between">
                      <strong>
                        {order.source === 'manual' ? 'Manual' : 'Programada'} ·{' '}
                        {formatDurationSeconds(order.openDuration)}
                      </strong>
                      <StatusBadge tone={st.tone}>{st.label}</StatusBadge>
                    </div>
                    <span className="field-hint">
                      Creada: {formatDateTime(order.createdAt)}
                      {order.completedAt
                        ? ` · Finalizada: ${formatDateTime(order.completedAt)}`
                        : ''}
                    </span>
                    {reason && <span className="field-error">{reason}</span>}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      ) : tab === 'measurements' ? (
        <Card
          title="Mediciones del sensor HC-SR04"
          subtitle="Las lecturas inválidas se muestran explícitamente y nunca implican disponibilidad"
        >
          {measurements.length === 0 ? (
            <p className="field-hint">No hay mediciones registradas.</p>
          ) : (
            <ul
              className="stack-sm"
              style={{ listStyle: 'none', padding: 0, margin: 0 }}
            >
              {measurements.map((m) => {
                const food = mapFoodLevel(m.foodLevel, m.valid);
                const errText = mapSensorError(m.sensorError);
                return (
                  <li
                    key={m.measurementId}
                    className="stack-sm"
                    style={{
                      padding: 'var(--space-3)',
                      borderRadius: 'var(--radius-md)',
                      background: 'var(--color-surface-subtle)',
                    }}
                  >
                    <div className="row-between">
                      <div className="row">
                        <StatusBadge tone={food.tone}>{food.label}</StatusBadge>
                        <StatusBadge tone={m.valid ? 'success' : 'error'}>
                          {m.valid ? 'Lectura válida' : 'Lectura inválida'}
                        </StatusBadge>
                      </div>
                      {m.valid && m.distanceCm != null && (
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--text-sm)' }}>
                          {m.distanceCm.toFixed(1)} cm
                        </span>
                      )}
                    </div>
                    <span className="field-hint">
                      RTC: {formatDateTime(m.recordedAt)}
                    </span>
                    {errText && <span className="field-error">{errText}</span>}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      ) : (
        <Card
          title="Eventos del sistema"
          subtitle="Diagnósticos, reinicios y bloqueos reportados por el firmware"
        >
          {events.length === 0 ? (
            <p className="field-hint">No hay eventos del sistema registrados.</p>
          ) : (
            <ul
              className="stack-sm"
              style={{ listStyle: 'none', padding: 0, margin: 0 }}
            >
              {events.map((ev) => (
                <li
                  key={ev.eventId}
                  className="stack-sm"
                  style={{
                    padding: 'var(--space-3)',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--color-surface-subtle)',
                  }}
                >
                  <div className="row-between">
                    <strong>{mapEventTypeLabel(ev.eventType)}</strong>
                    <StatusBadge tone={mapEventSeverity(ev.severity)}>
                      {ev.severity}
                    </StatusBadge>
                  </div>
                  <span className="field-hint">
                    Recibido: {formatDateTime(ev.receivedAt)}
                    {ev.occurredAt
                      ? ` · RTC: ${formatDateTime(ev.occurredAt)}`
                      : ''}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </div>
  );
}
