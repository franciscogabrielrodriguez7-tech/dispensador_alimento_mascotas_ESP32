import { AlertTriangle, Ban, CheckCircle2, Send, ShieldAlert } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useApi } from '@/app/providers/ApiProvider';
import { useDevices } from '@/app/providers/DeviceProvider';
import { AlertBanner } from '@/components/AlertBanner';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Input } from '@/components/Input';
import { CardSkeleton } from '@/components/Skeleton';
import { StatusBadge } from '@/components/StatusBadge';
import { env } from '@/config/env';
import { createOrderRequestSchema } from '@/schemas/apiSchemas';
import { toSafeUserMessage } from '@/services/api/errors';
import {
  isTerminalOrderStatus,
  type FeedingOrder,
  type Measurement,
} from '@/types/api';
import { formatDateTime, formatDurationSeconds } from '@/utils/format';
import { generateUuidV4 } from '@/utils/idempotency';
import {
  mapFoodLevel,
  mapOrderStatus,
  mapRejectionReason,
} from '@/utils/statusMapping';

const QUICK_DURATIONS = [1.0, 2.0, 2.5, 4.0];

export function FeedingPage() {
  const api = useApi();
  const { selectedDevice, refreshDevices } = useDevices();

  const [durationInput, setDurationInput] = useState('2.5');
  const [durationError, setDurationError] = useState<string | null>(null);
  const [latestMeasurement, setLatestMeasurement] =
    useState<Measurement | null>(null);
  const [activeOrder, setActiveOrder] = useState<FeedingOrder | null>(null);
  const [recentOrders, setRecentOrders] = useState<FeedingOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [sendingRequest, setSendingRequest] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Prevents duplicate physical commands on double clicks / concurrent triggers
  const inFlightRef = useRef(false);
  const pendingIdempotencyKeyRef = useRef<string | null>(null);

  const loadFeedingState = useCallback(async () => {
    if (!selectedDevice) return;
    setLoading(true);
    setError(null);
    try {
      const [measurements, ordersRes, config] = await Promise.all([
        api.listMeasurements(selectedDevice.deviceId, { limit: 1 }),
        api.listOrders(selectedDevice.deviceId, { limit: 10, offset: 0 }),
        api.getDeviceConfig(selectedDevice.deviceId).catch(() => null),
      ]);

      setLatestMeasurement(measurements[0] ?? null);
      setRecentOrders(ordersRes.items);

      const nonTerminal = ordersRes.items.find(
        (o) => !isTerminalOrderStatus(o.status)
      );
      if (nonTerminal) {
        setActiveOrder(nonTerminal);
      }
      if (config) {
        setDurationInput(String(config.servo.openDuration));
      }
    } catch (err) {
      setError(toSafeUserMessage(err));
    } finally {
      setLoading(false);
    }
  }, [api, selectedDevice]);

  useEffect(() => {
    setActiveOrder(null);
    void loadFeedingState();
  }, [loadFeedingState]);

  // Poll active non-terminal order status until terminal
  useEffect(() => {
    if (!selectedDevice || !activeOrder) return;
    if (isTerminalOrderStatus(activeOrder.status)) return;

    let cancelled = false;
    const timer = window.setInterval(async () => {
      try {
        const updated = await api.getOrder(
          selectedDevice.deviceId,
          activeOrder.orderId
        );
        if (cancelled) return;
        setActiveOrder(updated);
        setRecentOrders((prev) =>
          prev.map((o) => (o.orderId === updated.orderId ? updated : o))
        );
        if (isTerminalOrderStatus(updated.status)) {
          void refreshDevices();
        }
      } catch {
        // Keep last known order state; do not fabricate status
      }
    }, env.orderPollIntervalMs);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [api, selectedDevice, activeOrder, refreshDevices]);

  if (!selectedDevice) {
    return (
      <Card title="Alimentación manual">
        <p>Selecciona o registra un dispensador para enviar órdenes.</p>
      </Card>
    );
  }

  const foodState = mapFoodLevel(
    latestMeasurement?.foodLevel ?? selectedDevice.lastFoodLevel,
    Boolean(latestMeasurement?.valid)
  );
  const isFoodEmpty =
    Boolean(latestMeasurement?.valid) &&
    latestMeasurement?.foodLevel === 'EMPTY';
  // Only block when we KNOW the tank is empty. Unknown/no-measurement is a
  // warning, not a hard block — the ESP32 will measure at cycle start and
  // reject the order itself if the tank is empty (the firmware enforces this).
  const isSensorUnconfirmed =
    !latestMeasurement || !latestMeasurement.valid;
  const hasActiveOrder =
    activeOrder !== null && !isTerminalOrderStatus(activeOrder.status);
  const isBlockedBySafety =
    isFoodEmpty || hasActiveOrder || sendingRequest;

  function handleOpenConfirm() {
    setError(null);
    const parsedNum = Number.parseFloat(durationInput);
    const check = createOrderRequestSchema.safeParse({
      openDuration: parsedNum,
    });
    if (!check.success) {
      setDurationError(
        check.error.issues[0]?.message ?? 'Duración inválida (0.1 a 30.0 s).'
      );
      return;
    }
    setDurationError(null);
    pendingIdempotencyKeyRef.current = generateUuidV4();
    setConfirmOpen(true);
  }

  async function handleConfirmOrder() {
    if (!selectedDevice || inFlightRef.current) return;
    const parsedNum = Number.parseFloat(durationInput);
    const check = createOrderRequestSchema.safeParse({
      openDuration: parsedNum,
    });
    if (!check.success) {
      setDurationError(check.error.issues[0]?.message ?? 'Duración inválida.');
      setConfirmOpen(false);
      return;
    }

    inFlightRef.current = true;
    setSendingRequest(true);
    setError(null);

    const idempotencyKey =
      pendingIdempotencyKeyRef.current ?? generateUuidV4();

    try {
      const created = await api.createOrder(
        selectedDevice.deviceId,
        check.data,
        idempotencyKey
      );
      setActiveOrder(created);
      setRecentOrders((prev) => [
        created,
        ...prev.filter((o) => o.orderId !== created.orderId),
      ]);
      setConfirmOpen(false);
      pendingIdempotencyKeyRef.current = null;
    } catch (err) {
      setError(toSafeUserMessage(err));
      setConfirmOpen(false);
    } finally {
      inFlightRef.current = false;
      setSendingRequest(false);
    }
  }

  async function handleCancelPendingOrder() {
    if (!selectedDevice || !activeOrder || activeOrder.status !== 'pending') {
      return;
    }
    setCancelling(true);
    setError(null);
    try {
      const cancelledOrder = await api.cancelOrder(
        selectedDevice.deviceId,
        activeOrder.orderId
      );
      setActiveOrder(cancelledOrder);
      setRecentOrders((prev) =>
        prev.map((o) =>
          o.orderId === cancelledOrder.orderId ? cancelledOrder : o
        )
      );
    } catch (err) {
      setError(toSafeUserMessage(err));
    } finally {
      setCancelling(false);
    }
  }

  return (
    <div className="stack">
      <div className="page-header">
        <h1>Alimentación manual</h1>
        <p>
          Controla la porción mediante el tiempo de apertura del servo (en
          segundos). El sistema no mide gramos exactos.
        </p>
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      {loading && !latestMeasurement ? (
        <CardSkeleton />
      ) : (
        <>
          {/* Safety Preconditions */}
          {isFoodEmpty && (
            <AlertBanner
              tone="error"
              title="Alimentación bloqueada: depósito vacío"
            >
              La última medición indica que no queda alimento. Recarga el
              depósito antes de enviar una nueva orden.
            </AlertBanner>
          )}

          {!isFoodEmpty && isSensorUnconfirmed && (
            <AlertBanner
              tone="warning"
              title="Nivel de alimento no confirmado por el servidor"
            >
              No hay mediciones registradas aún. El dispensador medirá el nivel
              en el momento de ejecutar la orden y la rechazará automáticamente
              si el depósito está vacío — no es necesario esperar una lectura
              previa para alimentar.
            </AlertBanner>
          )}

          {selectedDevice.connectionStatus === 'offline' && (
            <AlertBanner
              tone="warning"
              title="Dispensador sin conexión Wi-Fi"
            >
              Las órdenes manuales creadas sin conexión expiran tras su tiempo
              límite y no se ejecutan automáticamente al reconectarse.
            </AlertBanner>
          )}

          {/* Manual Order Form */}
          <Card
            title="Crear orden manual"
            subtitle={`Dispensador: ${selectedDevice.label}`}
            action={<StatusBadge tone={foodState.tone}>{foodState.label}</StatusBadge>}
            decorated
          >
            <div className="stack">
              <div className="stack-sm">
                <span className="field-label">Duraciones rápidas</span>
                <div className="row" role="group" aria-label="Duraciones predefinidas">
                  {QUICK_DURATIONS.map((sec) => (
                    <Button
                      key={sec}
                      variant={
                        Number.parseFloat(durationInput) === sec
                          ? 'primary'
                          : 'secondary'
                      }
                      size="sm"
                      disabled={isBlockedBySafety}
                      onClick={() => {
                        setDurationInput(String(sec));
                        setDurationError(null);
                      }}
                    >
                      {formatDurationSeconds(sec)}
                    </Button>
                  ))}
                </div>
              </div>

              <Input
                label="Duración de apertura (segundos)"
                type="number"
                step="0.1"
                min="0.1"
                max="30"
                inputMode="decimal"
                value={durationInput}
                onChange={(e) => setDurationInput(e.target.value)}
                hint="Rango permitido por el contrato API: 0.1 a 30.0 segundos."
                error={durationError ?? undefined}
                disabled={isBlockedBySafety}
              />

              <div className="row-between">
                <span className="field-hint">
                  Cada confirmación incluye una clave de idempotencia única para
                  evitar órdenes duplicadas.
                </span>
                <Button
                  variant="primary"
                  disabled={isBlockedBySafety}
                  loading={sendingRequest}
                  onClick={handleOpenConfirm}
                >
                  <Send size={16} aria-hidden="true" />
                  {sendingRequest
                    ? 'Enviando solicitud...'
                    : hasActiveOrder
                      ? 'Orden en curso...'
                      : 'Solicitar alimentación'}
                </Button>
              </div>
            </div>
          </Card>

          {/* Active / Latest Order Lifecycle Tracker */}
          {(sendingRequest || activeOrder) && (
            <OrderLifecycleCard
              sending={sendingRequest}
              order={activeOrder}
              cancelling={cancelling}
              onCancel={() => void handleCancelPendingOrder()}
            />
          )}

          {/* Recent Manual Orders */}
          {recentOrders.length > 0 && (
            <Card title="Órdenes recientes" subtitle="Últimas solicitudes enviadas">
              <ul
                className="stack-sm"
                style={{ listStyle: 'none', padding: 0, margin: 0 }}
              >
                {recentOrders.slice(0, 5).map((order) => {
                  const st = mapOrderStatus(order.status);
                  const reason = mapRejectionReason(order.rejectionReason);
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
                          {formatDateTime(order.createdAt)}
                        </span>
                        {reason && <span className="field-error">{reason}</span>}
                      </div>
                      <StatusBadge tone={st.tone}>{st.label}</StatusBadge>
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}
        </>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title="Confirmar alimentación manual"
        description={
          <div className="stack-sm">
            <p>
              Se creará una orden para abrir la compuerta de{' '}
              <strong>{selectedDevice.label}</strong> durante{' '}
              <strong>
                {formatDurationSeconds(Number.parseFloat(durationInput) || 0)}
              </strong>
              .
            </p>
            <p>
              El servidor registrará la orden como <strong>pendiente</strong>{' '}
              hasta que el dispensador ESP32 la acepte y reporte su ejecución.
            </p>
          </div>
        }
        confirmLabel="Enviar orden"
        loading={sendingRequest}
        onConfirm={() => void handleConfirmOrder()}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}

interface OrderLifecycleCardProps {
  sending: boolean;
  order: FeedingOrder | null;
  cancelling: boolean;
  onCancel: () => void;
}

function OrderLifecycleCard({
  sending,
  order,
  cancelling,
  onCancel,
}: OrderLifecycleCardProps) {
  const statusInfo = order ? mapOrderStatus(order.status) : null;
  const rejectionText = mapRejectionReason(order?.rejectionReason);

  const step1State = sending ? 'active' : order ? 'done' : 'idle';
  const step2State = !order
    ? 'idle'
    : order.status === 'pending'
      ? 'active'
      : order.status === 'cancelled' || order.status === 'expired'
        ? 'error'
        : 'done';
  const step3State = !order
    ? 'idle'
    : order.status === 'accepted' || order.status === 'executing'
      ? 'active'
      : order.status === 'completed'
        ? 'done'
        : order.status === 'failed' ||
            order.status === 'interrupted' ||
            order.status === 'rejected'
          ? 'error'
          : 'idle';
  const step4State = !order
    ? 'idle'
    : order.status === 'completed'
      ? 'done'
      : isTerminalOrderStatus(order.status)
        ? 'error'
        : 'idle';

  return (
    <Card
      title="Seguimiento de la orden"
      subtitle={
        order
          ? `Apertura solicitada: ${formatDurationSeconds(order.openDuration)}`
          : 'Enviando solicitud al servidor...'
      }
      action={
        sending ? (
          <StatusBadge tone="running">Solicitud enviada</StatusBadge>
        ) : statusInfo ? (
          <StatusBadge tone={statusInfo.tone}>{statusInfo.label}</StatusBadge>
        ) : null
      }
    >
      <div className="stack">
        <ol className="order-timeline" aria-label="Etapas de la orden">
          <li className={`order-step order-step--${step1State}`}>
            <span>1. Enviada</span>
            <small>{sending ? 'En tránsito' : 'Recibida'}</small>
          </li>
          <li className={`order-step order-step--${step2State}`}>
            <span>2. Pendiente</span>
            <small>
              {order?.status === 'pending'
                ? 'Esperando equipo'
                : order?.status === 'expired'
                  ? 'Expirada'
                  : order?.status === 'cancelled'
                    ? 'Cancelada'
                    : order
                      ? 'Tomada'
                      : '—'}
            </small>
          </li>
          <li className={`order-step order-step--${step3State}`}>
            <span>3. Ejecución</span>
            <small>
              {order?.status === 'accepted'
                ? 'Aceptada'
                : order?.status === 'executing'
                  ? 'Comando enviado'
                  : order?.status === 'completed'
                    ? 'Finalizada'
                    : order?.status === 'rejected'
                      ? 'Rechazada'
                      : order?.status === 'interrupted'
                        ? 'Interrumpida'
                        : '—'}
            </small>
          </li>
          <li className={`order-step order-step--${step4State}`}>
            <span>4. Resultado</span>
            <small>{statusInfo ? statusInfo.label : 'En espera'}</small>
          </li>
        </ol>

        {order && statusInfo && (
          <AlertBanner
            tone={statusInfo.tone}
            title={
              order.status === 'completed'
                ? 'Ciclo reportado como completado'
                : statusInfo.label
            }
          >
            <div className="stack-sm" style={{ gap: '0.25rem' }}>
              <span>{statusInfo.description}</span>
              {rejectionText && (
                <span className="row" style={{ gap: '0.35rem' }}>
                  <ShieldAlert size={15} aria-hidden="true" />
                  <strong>Motivo: {rejectionText}</strong>
                </span>
              )}
              {order.status === 'pending' && (
                <span>
                  Expira el: <strong>{formatDateTime(order.expiresAt)}</strong>.
                  No se considera completada hasta que el ESP32 reporte el
                  resultado.
                </span>
              )}
              {order.status === 'interrupted' && (
                <span className="row" style={{ gap: '0.35rem' }}>
                  <AlertTriangle size={15} aria-hidden="true" />
                  <span>
                    Verifica el plato antes de decidir si envías una nueva
                    orden.
                  </span>
                </span>
              )}
              {order.status === 'completed' && (
                <span className="row" style={{ gap: '0.35rem' }}>
                  <CheckCircle2 size={15} aria-hidden="true" />
                  <span>
                    Nota del hardware: el servo SG90 no tiene sensor de posición
                    física; el estado refleja el ciclo comandado por el firmware.
                  </span>
                </span>
              )}
            </div>
          </AlertBanner>
        )}

        {order?.status === 'pending' && (
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <Button
              variant="secondary"
              size="sm"
              loading={cancelling}
              onClick={onCancel}
            >
              <Ban size={15} aria-hidden="true" />
              Cancelar orden pendiente
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
}
