import { Check, Copy, Cpu, Plus, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useApi } from '@/app/providers/ApiProvider';
import { useDevices } from '@/app/providers/DeviceProvider';
import { AlertBanner } from '@/components/AlertBanner';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Input } from '@/components/Input';
import { CardSkeleton } from '@/components/Skeleton';
import { StatusBadge } from '@/components/StatusBadge';
import {
  deviceConfigUpdateSchema,
  deviceRegistrationRequestSchema,
} from '@/schemas/apiSchemas';
import { toSafeUserMessage } from '@/services/api/errors';
import type {
  Device,
  DeviceConfig,
  DeviceRegistrationResponse,
} from '@/types/api';
import {
  formatDateTime,
  formatRelativeAge,
  formatTimezoneOffset,
} from '@/utils/format';
import { mapConnectionStatus, mapOperationalState } from '@/utils/statusMapping';

export function DevicePage() {
  const api = useApi();
  const {
    devices,
    selectedDevice,
    selectDevice,
    refreshDevices,
  } = useDevices();

  const [config, setConfig] = useState<DeviceConfig | null>(null);
  const [configLoading, setConfigLoading] = useState(false);
  const [configSaving, setConfigSaving] = useState(false);
  const [configSavedMsg, setConfigSavedMsg] = useState<string | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);

  const [newLabel, setNewLabel] = useState('');
  const [registerError, setRegisterError] = useState<string | null>(null);
  const [registering, setRegistering] = useState(false);
  const [registeredSecret, setRegisteredSecret] =
    useState<DeviceRegistrationResponse | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Device | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadConfig = useCallback(async () => {
    if (!selectedDevice) {
      setConfig(null);
      return;
    }
    setConfigLoading(true);
    setConfigError(null);
    setConfigSavedMsg(null);
    try {
      const cfg = await api.getDeviceConfig(selectedDevice.deviceId);
      setConfig(cfg);
    } catch (err) {
      setConfigError(toSafeUserMessage(err));
    } finally {
      setConfigLoading(false);
    }
  }, [api, selectedDevice]);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  async function handleRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRegisterError(null);
    const parsed = deviceRegistrationRequestSchema.safeParse({
      label: newLabel,
    });
    if (!parsed.success) {
      setRegisterError(
        parsed.error.issues[0]?.message ?? 'Nombre de dispositivo inválido.'
      );
      return;
    }

    setRegistering(true);
    try {
      const res = await api.registerDevice(parsed.data);
      setRegisteredSecret(res);
      setNewLabel('');
      await refreshDevices();
      selectDevice(res.deviceId);
    } catch (err) {
      setRegisterError(toSafeUserMessage(err));
    } finally {
      setRegistering(false);
    }
  }

  async function handleCopyKey(key: string) {
    try {
      await navigator.clipboard.writeText(key);
      setCopiedKey(true);
      window.setTimeout(() => setCopiedKey(false), 2000);
    } catch {
      // Clipboard unavailable in restricted context
    }
  }

  async function handleDeleteDevice() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteDevice(deleteTarget.deviceId);
      setDeleteTarget(null);
      await refreshDevices();
    } catch (err) {
      setConfigError(toSafeUserMessage(err));
    } finally {
      setDeleting(false);
    }
  }

  async function handleSaveConfig(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedDevice || !config) return;
    setConfigError(null);
    setConfigSavedMsg(null);

    const payload = {
      servo: config.servo,
      sensor: config.sensor,
      rtc: config.rtc,
      connectivity: config.connectivity,
    };

    const parsed = deviceConfigUpdateSchema.safeParse(payload);
    if (!parsed.success) {
      setConfigError(
        parsed.error.issues[0]?.message ??
          'Revisa los rangos permitidos en la configuración.'
      );
      return;
    }

    setConfigSaving(true);
    try {
      const updated = await api.updateDeviceConfig(
        selectedDevice.deviceId,
        parsed.data
      );
      setConfig(updated);
      setConfigSavedMsg(
        `Configuración guardada (v${updated.version}). El ESP32 la aplicará en su próximo ciclo de sincronización.`
      );
      void refreshDevices();
    } catch (err) {
      setConfigError(toSafeUserMessage(err));
    } finally {
      setConfigSaving(false);
    }
  }

  const configPendingSync =
    selectedDevice && config && selectedDevice.configVersion < config.version;

  return (
    <div className="stack">
      <div className="page-header">
        <h1>Dispositivos y configuración</h1>
        <p>
          Administra tus dispensadores registrados y sus parámetros remotos
          seguros (servo, sensor HC-SR04, zona horaria RTC e intervalos).
        </p>
      </div>

      {/* One-time deviceApiKey reveal */}
      {registeredSecret && (
        <AlertBanner
          tone="warning"
          title="Guarda la clave API del nuevo dispositivo (solo se muestra una vez)"
        >
          <div className="stack-sm">
            <p>
              Dispensador <strong>{registeredSecret.label}</strong> registrado
              correctamente. Provisiona esta clave en la memoria NVS del ESP32;
              por seguridad no volverá a mostrarse ni se guarda en el navegador.
            </p>
            <div className="row-between" style={{ gap: 'var(--space-2)' }}>
              <code
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 'var(--text-xs)',
                  wordBreak: 'break-all',
                  padding: '0.4rem 0.6rem',
                  background: 'rgba(255,255,255,0.75)',
                  borderRadius: 'var(--radius-sm)',
                }}
              >
                {registeredSecret.deviceApiKey}
              </code>
              <div className="row">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    void handleCopyKey(registeredSecret.deviceApiKey)
                  }
                >
                  {copiedKey ? (
                    <Check size={14} aria-hidden="true" />
                  ) : (
                    <Copy size={14} aria-hidden="true" />
                  )}
                  {copiedKey ? 'Copiada' : 'Copiar'}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setRegisteredSecret(null)}
                >
                  Ocultar
                </Button>
              </div>
            </div>
          </div>
        </AlertBanner>
      )}

      {/* Devices List & Registration */}
      <div className="grid-2">
        <Card title="Tus dispensadores" decorated>
          {devices.length === 0 ? (
            <p className="field-hint">Aún no hay equipos registrados.</p>
          ) : (
            <ul
              className="stack-sm"
              style={{ listStyle: 'none', padding: 0, margin: 0 }}
            >
              {devices.map((dev) => {
                const isSelected = dev.deviceId === selectedDevice?.deviceId;
                const conn = mapConnectionStatus(dev.connectionStatus);
                const op = mapOperationalState(dev.operationalState);
                return (
                  <li
                    key={dev.deviceId}
                    className="stack-sm"
                    style={{
                      padding: 'var(--space-3)',
                      borderRadius: 'var(--radius-md)',
                      background: 'var(--color-surface-subtle)',
                      border: isSelected
                        ? '2px solid var(--color-primary)'
                        : '1px solid var(--color-border)',
                    }}
                  >
                    <div className="row-between">
                      <div className="row">
                        <Cpu size={16} aria-hidden="true" />
                        <strong>{dev.label}</strong>
                      </div>
                      <StatusBadge tone={conn.tone}>{conn.label}</StatusBadge>
                    </div>
                    <span className="field-hint">
                      Estado: {op.label} · Último reporte:{' '}
                      {formatRelativeAge(dev.lastSeenAt)}
                    </span>
                    <div className="row-between">
                      <Button
                        variant={isSelected ? 'primary' : 'secondary'}
                        size="sm"
                        onClick={() => selectDevice(dev.deviceId)}
                      >
                        {isSelected ? 'Seleccionado' : 'Seleccionar'}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Desvincular ${dev.label}`}
                        onClick={() => setDeleteTarget(dev)}
                      >
                        <Trash2 size={15} aria-hidden="true" />
                        Quitar
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card
          title="Registrar nuevo dispensador"
          subtitle="Genera un identificador y una clave única para provisionar el ESP32"
        >
          <form onSubmit={handleRegister} noValidate className="stack">
            <Input
              label="Nombre del dispensador"
              placeholder="Ej. Comedero cocina"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              error={registerError ?? undefined}
              required
            />
            <Button type="submit" variant="primary" loading={registering}>
              <Plus size={16} aria-hidden="true" />
              Registrar equipo
            </Button>
            <p className="field-hint">
              Las credenciales Wi-Fi nunca se envían por la API; se configuran
              directamente en la NVS del ESP32.
            </p>
          </form>
        </Card>
      </div>

      {/* Selected Device Remote Configuration */}
      {selectedDevice && (
        <Card
          title={`Configuración remota — ${selectedDevice.label}`}
          subtitle={
            config
              ? `Versión en servidor: v${config.version} · Aplicada en equipo: v${selectedDevice.configVersion} · Actualizada: ${formatDateTime(config.updatedAt)}`
              : 'Parámetros sincronizados hacia la memoria NVS del dispositivo'
          }
          action={
            configPendingSync ? (
              <StatusBadge tone="warning">Sincronización pendiente</StatusBadge>
            ) : config ? (
              <StatusBadge tone="success">Sincronizada</StatusBadge>
            ) : null
          }
        >
          {configLoading && !config ? (
            <CardSkeleton />
          ) : config ? (
            <form onSubmit={handleSaveConfig} noValidate className="stack">
              {configError && <AlertBanner tone="error">{configError}</AlertBanner>}
              {configSavedMsg && (
                <AlertBanner tone="success">{configSavedMsg}</AlertBanner>
              )}

              <AlertBanner tone="info">
                Los ángulos del servo y umbrales de distancia son valores
                provisionales hasta completar la calibración física del depósito.
                Los pines GPIO son internos del firmware y no se exponen aquí.
              </AlertBanner>

              <div className="stack-sm">
                <h3 style={{ fontSize: 'var(--text-base)' }}>Servo SG90</h3>
                <div className="grid-3">
                  <Input
                    label="Ángulo cerrado (°)"
                    type="number"
                    min="0"
                    max="180"
                    value={config.servo.closedAngle}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        servo: {
                          ...config.servo,
                          closedAngle: Number.parseInt(e.target.value, 10) || 0,
                        },
                      })
                    }
                  />
                  <Input
                    label="Ángulo abierto (°)"
                    type="number"
                    min="0"
                    max="180"
                    value={config.servo.openAngle}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        servo: {
                          ...config.servo,
                          openAngle: Number.parseInt(e.target.value, 10) || 0,
                        },
                      })
                    }
                  />
                  <Input
                    label="Duración predeterminada (s)"
                    type="number"
                    step="0.1"
                    min="0.1"
                    max="30"
                    value={config.servo.openDuration}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        servo: {
                          ...config.servo,
                          openDuration: Number.parseFloat(e.target.value) || 0.1,
                        },
                      })
                    }
                  />
                  <Input
                    label="Límite mínimo (°)"
                    type="number"
                    min="0"
                    max="180"
                    value={config.servo.minAngle}
                    hint="Límite mecánico inferior del servo"
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        servo: {
                          ...config.servo,
                          minAngle: Number.parseInt(e.target.value, 10) || 0,
                        },
                      })
                    }
                  />
                  <Input
                    label="Límite máximo (°)"
                    type="number"
                    min="0"
                    max="180"
                    value={config.servo.maxAngle}
                    hint="Límite mecánico superior del servo"
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        servo: {
                          ...config.servo,
                          maxAngle: Number.parseInt(e.target.value, 10) || 180,
                        },
                      })
                    }
                  />
                </div>
              </div>

              <div className="stack-sm">
                <h3 style={{ fontSize: 'var(--text-base)' }}>
                  Sensor ultrasónico HC-SR04
                </h3>
                <AlertBanner tone="info">
                  <strong>Calibración de distancias:</strong> mide con el sensor montado en el depósito real.
                  Lleno → distancia corta. Vacío → distancia larga.
                  El ESP32 bloquea automáticamente si lee ≥ Vacío.
                </AlertBanner>
                <div className="grid-3">
                  <Input
                    label="Distancia lleno (cm)"
                    type="number"
                    step="0.5"
                    min="0"
                    value={config.sensor.fullDistance}
                    hint="Lectura cuando el depósito está lleno"
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        sensor: {
                          ...config.sensor,
                          fullDistance: Number.parseFloat(e.target.value) || 0,
                        },
                      })
                    }
                  />
                  <Input
                    label="Distancia nivel bajo (cm)"
                    type="number"
                    step="0.5"
                    min="0"
                    value={config.sensor.lowDistance}
                    hint="A partir de aquí muestra alerta de bajo nivel"
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        sensor: {
                          ...config.sensor,
                          lowDistance: Number.parseFloat(e.target.value) || 0,
                        },
                      })
                    }
                  />
                  <Input
                    label="Distancia vacío (cm)"
                    type="number"
                    step="0.5"
                    min="0"
                    value={config.sensor.emptyDistance}
                    hint="A partir de aquí bloquea la dispensación"
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        sensor: {
                          ...config.sensor,
                          emptyDistance: Number.parseFloat(e.target.value) || 0,
                        },
                      })
                    }
                  />
                  <Input
                    label="Dist. mínima válida (cm)"
                    type="number"
                    step="0.5"
                    min="0"
                    value={config.sensor.minValidDist}
                    hint="Lecturas por debajo se descartan"
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        sensor: {
                          ...config.sensor,
                          minValidDist: Number.parseFloat(e.target.value) || 0,
                        },
                      })
                    }
                  />
                  <Input
                    label="Dist. máxima válida (cm)"
                    type="number"
                    step="0.5"
                    min="0"
                    value={config.sensor.maxValidDist}
                    hint="Lecturas por encima se descartan"
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        sensor: {
                          ...config.sensor,
                          maxValidDist: Number.parseFloat(e.target.value) || 0,
                        },
                      })
                    }
                  />
                  <Input
                    label="Número de muestras"
                    type="number"
                    min="1"
                    max="20"
                    value={config.sensor.numSamples}
                    hint="Lecturas promediadas por medición"
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        sensor: {
                          ...config.sensor,
                          numSamples: Number.parseInt(e.target.value, 10) || 5,
                        },
                      })
                    }
                  />
                </div>
              </div>

              <div className="stack-sm">
                <h3 style={{ fontSize: 'var(--text-base)' }}>
                  Reloj RTC y sondeo
                </h3>
                <div className="grid-3">
                  <Input
                    label="Desfase horario RTC (min)"
                    type="number"
                    min="-840"
                    max="840"
                    value={config.rtc.timezoneOffset}
                    hint={formatTimezoneOffset(config.rtc.timezoneOffset)}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        rtc: {
                          timezoneOffset: Number.parseInt(e.target.value, 10) || 0,
                        },
                      })
                    }
                  />
                  <Input
                    label="Sondeo de órdenes (ms)"
                    type="number"
                    min="1000"
                    max="60000"
                    step="1000"
                    value={config.connectivity.orderPollInterval}
                    hint="Frecuencia con que el ESP32 busca órdenes nuevas"
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        connectivity: {
                          ...config.connectivity,
                          orderPollInterval:
                            Number.parseInt(e.target.value, 10) || 1000,
                        },
                      })
                    }
                  />
                  <Input
                    label="Reporte de estado (ms)"
                    type="number"
                    min="10000"
                    max="3600000"
                    step="5000"
                    value={config.connectivity.statusReportInterval}
                    hint="Frecuencia de envío del estado al servidor"
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        connectivity: {
                          ...config.connectivity,
                          statusReportInterval:
                            Number.parseInt(e.target.value, 10) || 10000,
                        },
                      })
                    }
                  />
                  <Input
                    label="Sync de horarios (ms)"
                    type="number"
                    min="30000"
                    max="3600000"
                    step="30000"
                    value={config.connectivity.schedulePollInterval ?? 300000}
                    hint="Frecuencia de sincronización de horarios"
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        connectivity: {
                          ...config.connectivity,
                          schedulePollInterval:
                            Number.parseInt(e.target.value, 10) || 300000,
                        },
                      })
                    }
                  />
                </div>
              </div>

              <div className="row" style={{ justifyContent: 'flex-end' }}>
                <Button type="submit" variant="primary" loading={configSaving}>
                  Guardar configuración
                </Button>
              </div>
            </form>
          ) : (
            <p className="field-hint">No se pudo cargar la configuración.</p>
          )}
        </Card>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Desvincular dispensador"
        description={
          deleteTarget ? (
            <>
              ¿Seguro que deseas quitar <strong>{deleteTarget.label}</strong> de
              tu cuenta?
            </>
          ) : null
        }
        confirmLabel="Quitar equipo"
        confirmVariant="danger"
        loading={deleting}
        onConfirm={() => void handleDeleteDevice()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
