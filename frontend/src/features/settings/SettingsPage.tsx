import { FlaskConical, LogOut, Save } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useApi } from '@/app/providers/ApiProvider';
import { useAuth } from '@/app/providers/AuthProvider';
import { useDevices } from '@/app/providers/DeviceProvider';
import { AlertBanner } from '@/components/AlertBanner';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Input } from '@/components/Input';
import { ThemeSelector } from '@/components/ThemeSelector';
import { userPatchSchema } from '@/schemas/apiSchemas';
import type { MockOrderOutcome } from '@/services/api/client';
import { toSafeUserMessage } from '@/services/api/errors';
import type { FoodLevel } from '@/types/api';

export function SettingsPage() {
  const api = useApi();
  const { user, updateDisplayName, logout } = useAuth();
  const { selectedDevice, refreshDevices } = useDevices();

  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSaved, setProfileSaved] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  const [simTick, setSimTick] = useState(0);

  async function handleSaveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileError(null);
    setProfileSaved(false);
    const parsed = userPatchSchema.safeParse({ displayName });
    if (!parsed.success) {
      setProfileError(parsed.error.issues[0]?.message ?? 'Nombre inválido.');
      return;
    }

    setSavingProfile(true);
    try {
      await updateDisplayName(parsed.data.displayName);
      setProfileSaved(true);
    } catch (err) {
      setProfileError(toSafeUserMessage(err));
    } finally {
      setSavingProfile(false);
    }
  }

  const mockControls = api.mode === 'mock' ? api.mockControls : undefined;
  const simState =
    mockControls && selectedDevice
      ? mockControls.getSimulationState(selectedDevice.deviceId)
      : null;

  function patchSimulation(
    patch: Partial<{
      deviceOffline: boolean;
      foodLevel: FoodLevel;
      sensorValid: boolean;
      nextOrderOutcome: MockOrderOutcome;
    }>
  ) {
    if (!mockControls || !selectedDevice) return;
    mockControls.updateSimulationState(selectedDevice.deviceId, patch);
    setSimTick((t) => t + 1);
    void refreshDevices();
  }

  return (
    <div className="stack" data-sim-tick={simTick}>
      <div className="page-header">
        <h1>Ajustes y personalización</h1>
        <p>
          Elige la apariencia inspirada en el pelaje de tu mascota y gestiona tu
          perfil.
        </p>
      </div>

      {/* Theme & Pet Appearance */}
      <Card
        title="Apariencia y pelaje"
        subtitle="Selección automática por animal y pelaje, con ajuste manual opcional"
        decorated
      >
        <ThemeSelector />
      </Card>

      {/* User Profile (GET/PATCH /users/me) */}
      <Card
        title="Tu perfil"
        subtitle="Sincronizado con el contrato API (/users/me)"
      >
        <form onSubmit={handleSaveProfile} noValidate className="stack">
          {profileError && (
            <AlertBanner tone="error">{profileError}</AlertBanner>
          )}
          {profileSaved && (
            <AlertBanner tone="success">
              Nombre actualizado correctamente.
            </AlertBanner>
          )}

          <div className="grid-2">
            <Input
              label="Nombre para mostrar"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              required
            />
            <Input
              label="Correo electrónico"
              value={user?.email ?? ''}
              disabled
              hint="El correo no se modifica desde /users/me en la versión 1.0.0."
            />
          </div>

          <div className="row-between">
            <Button
              variant="ghost"
              onClick={() => void logout()}
            >
              <LogOut size={16} aria-hidden="true" />
              Cerrar sesión
            </Button>
            <Button type="submit" variant="primary" loading={savingProfile}>
              <Save size={16} aria-hidden="true" />
              Guardar perfil
            </Button>
          </div>
        </form>
      </Card>

      {/* Interactive Mock Controls (only visible in mock mode) */}
      {simState && selectedDevice && (
        <Card
          title="Simulador de escenarios (solo modo mock)"
          subtitle={`Prueba estados del equipo "${selectedDevice.label}" sin backend real`}
          subtle
        >
          <div className="stack">
            <div className="row" style={{ gap: '0.5rem' }}>
              <FlaskConical size={16} aria-hidden="true" />
              <span className="field-hint">
                Estos controles solo aparecen cuando <code>VITE_API_MODE=mock</code>.
              </span>
            </div>

            <div className="grid-2">
              <div className="field">
                <label htmlFor="mock-conn-select" className="field-label">
                  Conectividad del equipo
                </label>
                <select
                  id="mock-conn-select"
                  className="field-select"
                  value={simState.deviceOffline ? 'offline' : 'online'}
                  onChange={(e) =>
                    patchSimulation({
                      deviceOffline: e.target.value === 'offline',
                    })
                  }
                >
                  <option value="online">En línea (online)</option>
                  <option value="offline">Desconectado (offline)</option>
                </select>
              </div>

              <div className="field">
                <label htmlFor="mock-food-select" className="field-label">
                  Estado del depósito / sensor
                </label>
                <select
                  id="mock-food-select"
                  className="field-select"
                  value={simState.sensorValid ? simState.foodLevel : 'INVALID'}
                  onChange={(e) => {
                    if (e.target.value === 'INVALID') {
                      patchSimulation({
                        sensorValid: false,
                        foodLevel: 'UNKNOWN',
                      });
                    } else {
                      patchSimulation({
                        sensorValid: true,
                        foodLevel: e.target.value as FoodLevel,
                      });
                    }
                  }}
                >
                  <option value="AVAILABLE">Disponible (AVAILABLE)</option>
                  <option value="LOW">Nivel bajo (LOW)</option>
                  <option value="EMPTY">Vacío (EMPTY — bloquea)</option>
                  <option value="INVALID">Lectura inválida (sensor fallando)</option>
                </select>
              </div>
            </div>

            <div className="field">
              <label htmlFor="mock-outcome-select" className="field-label">
                Resultado de la próxima orden manual
              </label>
              <select
                id="mock-outcome-select"
                className="field-select"
                value={simState.nextOrderOutcome}
                onChange={(e) =>
                  patchSimulation({
                    nextOrderOutcome: e.target.value as MockOrderOutcome,
                  })
                }
              >
                <option value="completed">Completada (pending → accepted → executing → completed)</option>
                <option value="interrupted">Interrumpida por corte (interrupted)</option>
                <option value="rejected_empty">Rechazada por depósito vacío (FOOD_EMPTY)</option>
                <option value="rejected_sensor">Rechazada por sensor inválido (SENSOR_INVALID)</option>
                <option value="expired">Expirada sin respuesta (expired)</option>
              </select>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
