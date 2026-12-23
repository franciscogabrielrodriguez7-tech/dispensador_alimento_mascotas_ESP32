import {
  CalendarClock,
  Clock,
  Palette,
  RefreshCw,
  Utensils,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApi } from '@/app/providers/ApiProvider';
import { useDevices } from '@/app/providers/DeviceProvider';
import { useTheme } from '@/app/providers/ThemeProvider';
import { AlertBanner } from '@/components/AlertBanner';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { CardSkeleton } from '@/components/Skeleton';
import { StatusBadge } from '@/components/StatusBadge';
import { env } from '@/config/env';
import { toSafeUserMessage } from '@/services/api/errors';
import type { FeedingOrder, FoodLevel, Measurement, Schedule } from '@/types/api';
import {
  formatDateTime,
  formatDurationSeconds,
  formatRelativeAge,
  isTimestampStale,
} from '@/utils/format';
import { getNextScheduledFeeding } from '@/utils/schedule';
import {
  mapConnectionStatus,
  mapFoodLevel,
  mapOperationalState,
  mapOrderStatus,
  mapSensorError,
} from '@/utils/statusMapping';

export function DashboardPage() {
  const api = useApi();
  const { selectedDevice, loading: devicesLoading, refreshDevices } = useDevices();
  const { activeCoat } = useTheme();

  const [latestMeasurement, setLatestMeasurement] =
    useState<Measurement | null>(null);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [recentOrders, setRecentOrders] = useState<FeedingOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    if (!selectedDevice) return;
    setLoading(true);
    setError(null);
    try {
      const [measurements, scheduleList, history] = await Promise.all([
        api.listMeasurements(selectedDevice.deviceId, { limit: 1 }),
        api.listSchedules(selectedDevice.deviceId),
        api.listHistory(selectedDevice.deviceId, { limit: 3, offset: 0 }),
      ]);
      setLatestMeasurement(measurements[0] ?? null);
      setSchedules(scheduleList);
      setRecentOrders(history.items);
    } catch (err) {
      setError(toSafeUserMessage(err));
    } finally {
      setLoading(false);
    }
  }, [api, selectedDevice]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  async function handleRefresh() {
    await refreshDevices();
    await loadDashboard();
  }

  if (devicesLoading && !selectedDevice) {
    return (
      <div className="stack">
        <CardSkeleton />
        <CardSkeleton />
      </div>
    );
  }

  if (!selectedDevice) {
    return (
      <Card
        title="Aún no tienes un dispensador registrado"
        subtitle="Registra tu primer equipo ESP32 para empezar."
        decorated
      >
        <Link to="/device" className="btn btn--primary">
          Registrar dispensador
        </Link>
      </Card>
    );
  }

  const connection = mapConnectionStatus(selectedDevice.connectionStatus);
  const opState = mapOperationalState(selectedDevice.operationalState);
  const food = mapFoodLevel(
    // Prefer validated measurement; fall back to the last food_level reported
    // in the device status (the ESP32 includes it in every PUT /status call).
    latestMeasurement?.valid
      ? latestMeasurement.foodLevel
      : ((selectedDevice.lastFoodLevel as FoodLevel | null | undefined) ?? null),
    Boolean(latestMeasurement?.valid)
  );
  const nextFeeding = getNextScheduledFeeding(schedules);
  const stale =
    selectedDevice.connectionStatus === 'offline' ||
    isTimestampStale(selectedDevice.lastSeenAt, env.staleDataThresholdSec);

  const manualBlockedReason =
    !latestMeasurement || !latestMeasurement.valid
      ? 'Sin lectura válida del sensor: el equipo no puede confirmar disponibilidad de alimento.'
      : latestMeasurement.foodLevel === 'EMPTY'
        ? 'El depósito está vacío: el dispensador bloqueará cualquier alimentación hasta recargar.'
        : selectedDevice.connectionStatus === 'offline'
          ? 'El equipo está desconectado: una orden manual podría expirar antes de ser recibida.'
          : null;

  return (
    <div className="stack">
      <div className="row-between">
        <div className="page-header">
          <h1>{selectedDevice.label}</h1>
          <p>
            Última actualización:{' '}
            <strong>{formatRelativeAge(selectedDevice.lastSeenAt)}</strong>
            {selectedDevice.lastSeenAt
              ? ` (${formatDateTime(selectedDevice.lastSeenAt)})`
              : ''}
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          loading={loading}
          onClick={() => void handleRefresh()}
        >
          <RefreshCw size={15} aria-hidden="true" />
          Actualizar
        </Button>
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      {stale && selectedDevice.connectionStatus === 'online' && (
        <AlertBanner tone="info" title="Datos con antigüedad elevada">
          El último reporte del dispensador supera el umbral esperado. Actualiza
          o verifica la señal Wi-Fi del equipo.
        </AlertBanner>
      )}

      {/* Priority 1: Status + Food Availability */}
      <div className="grid-2">
        <Card
          title="Estado del dispositivo"
          subtitle={
            selectedDevice.firmwareVersion
              ? `Firmware v${selectedDevice.firmwareVersion}`
              : 'Firmware aún sin reportar'
          }
          decorated
          spotPosition="top-right"
        >
          <div className="stack-sm">
            <div className="row">
              <StatusBadge tone={connection.tone}>
                {connection.label}
              </StatusBadge>
              <StatusBadge tone={opState.tone}>{opState.label}</StatusBadge>
            </div>
            <p
              style={{
                fontSize: 'var(--text-sm)',
                color: 'var(--color-text-secondary)',
              }}
            >
              {opState.description}
            </p>
            <div className="field-hint">
              Configuración aplicada: v{selectedDevice.configVersion} · Horarios
              sincronizados: v{selectedDevice.scheduleVersion}
            </div>
          </div>
        </Card>

        <Card
          title="Disponibilidad de alimento"
          subtitle="Según la última medición del sensor ultrasónico HC-SR04"
        >
          {loading && !latestMeasurement ? (
            <CardSkeleton />
          ) : (
            <div className="stack-sm">
              <div className="row-between">
                <StatusBadge tone={food.tone}>{food.label}</StatusBadge>
                {latestMeasurement?.valid &&
                  latestMeasurement.distanceCm != null && (
                    <span
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: 'var(--text-sm)',
                        color: 'var(--color-text-secondary)',
                      }}
                    >
                      {latestMeasurement.distanceCm.toFixed(1)} cm
                    </span>
                  )}
              </div>
              <p
                style={{
                  fontSize: 'var(--text-sm)',
                  color: 'var(--color-text-secondary)',
                }}
              >
                {food.description}
              </p>
              {latestMeasurement && !latestMeasurement.valid && (
                <p className="field-error">
                  {mapSensorError(latestMeasurement.sensorError) ??
                    'Lectura marcada como inválida.'}
                </p>
              )}
              <span className="field-hint">
                {latestMeasurement
                  ? `Medición registrada: ${formatDateTime(latestMeasurement.recordedAt)}`
                  : 'Todavía no existen mediciones registradas.'}
              </span>
            </div>
          )}
        </Card>
      </div>

      {/* Priority 2: Manual Feeding CTA + Next Schedule */}
      <div className="grid-2">
        <Card
          title="Alimentación manual"
          subtitle="Envía una orden al servidor para que el dispensador la ejecute"
          decorated
          spotPosition="bottom-left"
        >
          <div className="stack-sm">
            {manualBlockedReason ? (
              <AlertBanner
                tone={
                  latestMeasurement?.foodLevel === 'EMPTY' ? 'error' : 'warning'
                }
              >
                {manualBlockedReason}
              </AlertBanner>
            ) : (
              <p
                style={{
                  fontSize: 'var(--text-sm)',
                  color: 'var(--color-text-secondary)',
                }}
              >
                La orden se registra como pendiente hasta que el ESP32 la acepta
                y reporta el resultado.
              </p>
            )}
            <div className="row" style={{ marginTop: 'var(--space-1)' }}>
              <Link to="/feeding" className="btn btn--primary">
                <Utensils size={16} aria-hidden="true" />
                Ir a alimentación manual
              </Link>
            </div>
          </div>
        </Card>

        <Card
          title="Próxima alimentación"
          subtitle="Ejecución autónoma local mediante reloj RTC"
          action={
            <Link to="/schedules" className="btn btn--ghost btn--sm">
              Ver horarios
            </Link>
          }
        >
          {nextFeeding ? (
            <div className="stack-sm">
              <div className="row">
                <CalendarClock size={20} aria-hidden="true" />
                <strong style={{ fontSize: 'var(--text-lg)' }}>
                  {nextFeeding.label}
                </strong>
              </div>
              <p
                style={{
                  fontSize: 'var(--text-sm)',
                  color: 'var(--color-text-secondary)',
                }}
              >
                {nextFeeding.schedule.label} · Apertura:{' '}
                <strong>
                  {formatDurationSeconds(nextFeeding.schedule.openDuration)}
                </strong>
              </p>
              <span className="field-hint">
                El dispensador ejecuta sus horarios activos aunque se pierda la
                conexión Wi-Fi.
              </span>
            </div>
          ) : (
            <div className="stack-sm">
              <p
                style={{
                  fontSize: 'var(--text-sm)',
                  color: 'var(--color-text-secondary)',
                }}
              >
                No hay horarios activos configurados para este dispensador.
              </p>
              <Link to="/schedules" className="btn btn--secondary btn--sm">
                Crear primer horario
              </Link>
            </div>
          )}
        </Card>
      </div>

      {/* Priority 3: Recent Feeding History + Appearance Shortcut */}
      <Card
        title="Actividad reciente"
        subtitle="Últimos ciclos registrados (manuales y programados)"
        action={
          <Link to="/history" className="btn btn--ghost btn--sm">
            Ver historial completo
          </Link>
        }
      >
        {recentOrders.length === 0 ? (
          <p
            style={{
              fontSize: 'var(--text-sm)',
              color: 'var(--color-text-secondary)',
            }}
          >
            Sin registros de alimentación todavía.
          </p>
        ) : (
          <ul
            className="stack-sm"
            style={{ listStyle: 'none', padding: 0, margin: 0 }}
          >
            {recentOrders.map((order) => {
              const st = mapOrderStatus(order.status);
              return (
                <li
                  key={order.orderId}
                  className="row-between"
                  style={{
                    padding: 'var(--space-3)',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--color-surface-subtle)',
                  }}
                >
                  <div className="stack-sm" style={{ gap: '0.15rem' }}>
                    <strong style={{ fontSize: 'var(--text-sm)' }}>
                      {order.source === 'manual' ? 'Manual' : 'Programada'} ·{' '}
                      {formatDurationSeconds(order.openDuration)}
                    </strong>
                    <span className="field-hint">
                      <Clock
                        size={12}
                        aria-hidden="true"
                        style={{ verticalAlign: 'middle', marginRight: 4 }}
                      />
                      {formatDateTime(order.createdAt)}
                    </span>
                  </div>
                  <StatusBadge tone={st.tone}>{st.label}</StatusBadge>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <Card subtle>
        <div className="row-between">
          <div className="row">
            <Palette size={18} aria-hidden="true" />
            <div>
              <strong style={{ fontSize: 'var(--text-sm)', display: 'block' }}>
                Apariencia activa: {activeCoat.name}
              </strong>
              <span className="field-hint">
                Personaliza el tema según el pelaje de tu perro o gato.
              </span>
            </div>
          </div>
          <Link to="/settings" className="btn btn--secondary btn--sm">
            Personalizar tema
          </Link>
        </div>
      </Card>
    </div>
  );
}
