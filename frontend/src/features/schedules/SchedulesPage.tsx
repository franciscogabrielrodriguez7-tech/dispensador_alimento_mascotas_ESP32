import { CalendarClock, Pencil, Plus, Trash2 } from 'lucide-react';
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
import { createScheduleRequestSchema } from '@/schemas/apiSchemas';
import { toSafeUserMessage } from '@/services/api/errors';
import type { CreateScheduleRequest, Schedule } from '@/types/api';
import { formatDurationSeconds } from '@/utils/format';
import {
  DAY_LABELS_SHORT,
  formatDaysOfWeek,
  formatScheduleTime,
} from '@/utils/schedule';

interface ScheduleFormState {
  label: string;
  time: string;
  daysOfWeek: number[];
  openDuration: string;
  enabled: boolean;
}

const EMPTY_FORM: ScheduleFormState = {
  label: '',
  time: '08:00',
  daysOfWeek: [1, 2, 3, 4, 5],
  openDuration: '2.5',
  enabled: true,
};

export function SchedulesPage() {
  const api = useApi();
  const { selectedDevice, refreshDevices } = useDevices();

  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ScheduleFormState>(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Schedule | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadSchedules = useCallback(async () => {
    if (!selectedDevice) return;
    setLoading(true);
    setError(null);
    try {
      const list = await api.listSchedules(selectedDevice.deviceId);
      setSchedules(list);
    } catch (err) {
      setError(toSafeUserMessage(err));
    } finally {
      setLoading(false);
    }
  }, [api, selectedDevice]);

  useEffect(() => {
    void loadSchedules();
  }, [loadSchedules]);

  if (!selectedDevice) {
    return (
      <Card title="Horarios programados">
        <p>Selecciona o registra un dispensador para administrar horarios.</p>
      </Card>
    );
  }

  function startCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormErrors({});
    setFormOpen(true);
  }

  function startEdit(schedule: Schedule) {
    setEditingId(schedule.scheduleId);
    setForm({
      label: schedule.label,
      time: formatScheduleTime(schedule.hour, schedule.minute),
      daysOfWeek: [...schedule.daysOfWeek],
      openDuration: String(schedule.openDuration),
      enabled: schedule.enabled,
    });
    setFormErrors({});
    setFormOpen(true);
  }

  function toggleDay(day: number) {
    setForm((prev) => {
      const exists = prev.daysOfWeek.includes(day);
      const next = exists
        ? prev.daysOfWeek.filter((d) => d !== day)
        : [...prev.daysOfWeek, day].sort((a, b) => a - b);
      return { ...prev, daysOfWeek: next };
    });
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedDevice) return;

    const [hourStr = '0', minStr = '0'] = form.time.split(':');
    const payload: CreateScheduleRequest = {
      label: form.label,
      enabled: form.enabled,
      hour: Number.parseInt(hourStr, 10),
      minute: Number.parseInt(minStr, 10),
      daysOfWeek: form.daysOfWeek,
      openDuration: Number.parseFloat(form.openDuration),
    };

    const parsed = createScheduleRequestSchema.safeParse(payload);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!errs[key]) errs[key] = issue.message;
      }
      setFormErrors(errs);
      return;
    }

    setFormErrors({});
    setSaving(true);
    setError(null);
    try {
      if (editingId) {
        const updated = await api.updateSchedule(
          selectedDevice.deviceId,
          editingId,
          parsed.data
        );
        setSchedules((prev) =>
          prev.map((s) => (s.scheduleId === updated.scheduleId ? updated : s))
        );
      } else {
        const created = await api.createSchedule(
          selectedDevice.deviceId,
          parsed.data
        );
        setSchedules((prev) => [...prev, created]);
      }
      setFormOpen(false);
      setEditingId(null);
      void refreshDevices();
    } catch (err) {
      setError(toSafeUserMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleEnabled(schedule: Schedule) {
    if (!selectedDevice) return;
    setError(null);
    try {
      const updated = await api.updateSchedule(
        selectedDevice.deviceId,
        schedule.scheduleId,
        {
          label: schedule.label,
          enabled: !schedule.enabled,
          hour: schedule.hour,
          minute: schedule.minute,
          daysOfWeek: schedule.daysOfWeek,
          openDuration: schedule.openDuration,
        }
      );
      setSchedules((prev) =>
        prev.map((s) => (s.scheduleId === updated.scheduleId ? updated : s))
      );
    } catch (err) {
      setError(toSafeUserMessage(err));
    }
  }

  async function handleConfirmDelete() {
    if (!selectedDevice || !deleteTarget) return;
    setDeleting(true);
    setError(null);
    try {
      await api.deleteSchedule(
        selectedDevice.deviceId,
        deleteTarget.scheduleId
      );
      setSchedules((prev) =>
        prev.filter((s) => s.scheduleId !== deleteTarget.scheduleId)
      );
      setDeleteTarget(null);
      void refreshDevices();
    } catch (err) {
      setError(toSafeUserMessage(err));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="stack">
      <div className="row-between">
        <div className="page-header">
          <h1>Horarios programados</h1>
          <p>
            Los horarios activos se sincronizan al ESP32 y se ejecutan
            autónomamente con su reloj RTC incluso sin Wi-Fi.
          </p>
        </div>
        <Button variant="primary" onClick={startCreate}>
          <Plus size={16} aria-hidden="true" />
          Nuevo horario
        </Button>
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      <AlertBanner tone="info">
        Los cambios realizados mientras el dispensador esté desconectado se
        sincronizarán automáticamente cuando recupere conexión.
      </AlertBanner>

      {formOpen && (
        <Card
          title={editingId ? 'Editar horario' : 'Crear horario'}
          decorated
        >
          <form onSubmit={handleSave} noValidate className="stack">
            <Input
              label="Nombre del horario"
              value={form.label}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, label: e.target.value }))
              }
              placeholder="Ej. Desayuno"
              error={formErrors.label}
              required
            />

            <div className="grid-2">
              <Input
                label="Hora local"
                type="time"
                value={form.time}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, time: e.target.value }))
                }
                error={formErrors.hour ?? formErrors.minute}
                required
              />

              <Input
                label="Duración de apertura (segundos)"
                type="number"
                step="0.1"
                min="0.1"
                max="30"
                inputMode="decimal"
                value={form.openDuration}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, openDuration: e.target.value }))
                }
                hint="Entre 0.1 y 30.0 s"
                error={formErrors.openDuration}
                required
              />
            </div>

            <div className="stack-sm">
              <span className="field-label" id="days-of-week-label">
                Días de la semana
              </span>
              <div
                className="row"
                role="group"
                aria-labelledby="days-of-week-label"
              >
                {DAY_LABELS_SHORT.map((dayLabel, dayIndex) => (
                  <button
                    key={dayLabel}
                    type="button"
                    className="day-pill"
                    aria-pressed={form.daysOfWeek.includes(dayIndex)}
                    onClick={() => toggleDay(dayIndex)}
                  >
                    {dayLabel}
                  </button>
                ))}
              </div>
              {formErrors.daysOfWeek && (
                <span role="alert" className="field-error">
                  {formErrors.daysOfWeek}
                </span>
              )}
            </div>

            <label className="row" style={{ cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={form.enabled}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, enabled: e.target.checked }))
                }
              />
              <span style={{ fontSize: 'var(--text-sm)', fontWeight: 500 }}>
                Horario activo (se ejecutará en el dispensador)
              </span>
            </label>

            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <Button
                variant="secondary"
                onClick={() => {
                  setFormOpen(false);
                  setEditingId(null);
                }}
              >
                Cancelar
              </Button>
              <Button type="submit" variant="primary" loading={saving}>
                {editingId ? 'Guardar cambios' : 'Crear horario'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {loading ? (
        <div className="stack">
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : schedules.length === 0 ? (
        <Card title="Sin horarios configurados">
          <p
            style={{
              fontSize: 'var(--text-sm)',
              color: 'var(--color-text-secondary)',
            }}
          >
            Agrega un horario recurrente para automatizar las comidas diarias.
          </p>
        </Card>
      ) : (
        <div className="stack">
          {schedules.map((schedule) => (
            <Card key={schedule.scheduleId}>
              <div className="row-between">
                <div className="stack-sm" style={{ gap: '0.25rem' }}>
                  <div className="row">
                    <CalendarClock size={18} aria-hidden="true" />
                    <strong style={{ fontSize: 'var(--text-xl)' }}>
                      {formatScheduleTime(schedule.hour, schedule.minute)}
                    </strong>
                    <StatusBadge tone={schedule.enabled ? 'success' : 'unknown'}>
                      {schedule.enabled ? 'Activo' : 'Pausado'}
                    </StatusBadge>
                  </div>
                  <strong>{schedule.label}</strong>
                  <span className="field-hint">
                    {formatDaysOfWeek(schedule.daysOfWeek)} · Apertura:{' '}
                    {formatDurationSeconds(schedule.openDuration)}
                  </span>
                </div>

                <div className="row">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void handleToggleEnabled(schedule)}
                  >
                    {schedule.enabled ? 'Pausar' : 'Activar'}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Editar horario ${schedule.label}`}
                    onClick={() => startEdit(schedule)}
                  >
                    <Pencil size={15} aria-hidden="true" />
                    Editar
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Eliminar horario ${schedule.label}`}
                    onClick={() => setDeleteTarget(schedule)}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                    Eliminar
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Eliminar horario"
        description={
          deleteTarget ? (
            <>
              ¿Seguro que deseas eliminar <strong>{deleteTarget.label}</strong>{' '}
              ({formatScheduleTime(deleteTarget.hour, deleteTarget.minute)})? El
              dispensador lo quitará en su próxima sincronización.
            </>
          ) : null
        }
        confirmLabel="Eliminar"
        confirmVariant="danger"
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
