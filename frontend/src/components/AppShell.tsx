import {
  CalendarClock,
  Cpu,
  History,
  Home,
  LogOut,
  Settings,
  Utensils,
  WifiOff,
} from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';
import { useApi } from '@/app/providers/ApiProvider';
import { useAuth } from '@/app/providers/AuthProvider';
import { useDevices } from '@/app/providers/DeviceProvider';
import { useTheme } from '@/app/providers/ThemeProvider';
import { formatRelativeAge } from '@/utils/format';
import { mapConnectionStatus } from '@/utils/statusMapping';
import { AlertBanner } from './AlertBanner';
import { Button } from './Button';
import { StatusBadge } from './StatusBadge';

const MOBILE_NAV_ITEMS = [
  { to: '/', label: 'Inicio', icon: Home, end: true },
  { to: '/feeding', label: 'Alimentar', icon: Utensils, end: false },
  { to: '/schedules', label: 'Horarios', icon: CalendarClock, end: false },
  { to: '/history', label: 'Historial', icon: History, end: false },
  { to: '/device', label: 'Equipo', icon: Cpu, end: false },
];

const DESKTOP_NAV_ITEMS = [
  { to: '/', label: 'Inicio', icon: Home, end: true },
  { to: '/feeding', label: 'Alimentación', icon: Utensils, end: false },
  { to: '/schedules', label: 'Horarios', icon: CalendarClock, end: false },
  { to: '/history', label: 'Historial', icon: History, end: false },
  { to: '/device', label: 'Dispositivo', icon: Cpu, end: false },
  { to: '/settings', label: 'Ajustes', icon: Settings, end: false },
];

export function AppShell() {
  const api = useApi();
  const { user, logout } = useAuth();
  const { devices, selectedDevice, selectedDeviceId, selectDevice } =
    useDevices();
  const { activeCoat } = useTheme();

  const connStatus = selectedDevice
    ? mapConnectionStatus(selectedDevice.connectionStatus)
    : null;

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Saltar al contenido principal
      </a>

      {/* Mobile Top Header */}
      <header className="mobile-header">
        <div className="mobile-header-title">
          <strong>{selectedDevice?.label ?? 'Sin dispensador'}</strong>
          <span
            style={{
              fontSize: 'var(--text-xs)',
              color: 'var(--color-text-secondary)',
            }}
          >
            Tema {activeCoat.name}
            {api.mode === 'mock' ? ' · Modo mock' : ''}
          </span>
        </div>

        <div className="mobile-header-actions">
          {connStatus && (
            <StatusBadge tone={connStatus.tone}>{connStatus.label}</StatusBadge>
          )}
          <NavLink
            to="/settings"
            className="btn btn--ghost btn--icon"
            aria-label="Abrir ajustes y personalización"
          >
            <Settings size={20} aria-hidden="true" />
          </NavLink>
        </div>
      </header>

      {/* Desktop Sidebar */}
      <aside className="desktop-sidebar" aria-label="Navegación principal">
        <div className="stack">
          <div className="stack-sm">
            <div className="row-between">
              <span
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 'var(--text-lg)',
                  fontWeight: 600,
                }}
              >
                Mi dispensador
              </span>
              {api.mode === 'mock' && (
                <StatusBadge tone="info">Mock</StatusBadge>
              )}
            </div>

            {devices.length > 0 && (
              <div className="field">
                <label htmlFor="sidebar-device-select" className="sr-only">
                  Seleccionar dispensador
                </label>
                <select
                  id="sidebar-device-select"
                  className="field-select"
                  style={{ minHeight: 40, fontSize: 'var(--text-sm)' }}
                  value={selectedDeviceId ?? ''}
                  onChange={(e) => selectDevice(e.target.value)}
                >
                  {devices.map((d) => (
                    <option key={d.deviceId} value={d.deviceId}>
                      {d.label} ({d.connectionStatus === 'online' ? 'En línea' : 'Sin conexión'})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {connStatus && (
              <div className="row">
                <StatusBadge tone={connStatus.tone}>{connStatus.label}</StatusBadge>
                <span className="field-hint">
                  {activeCoat.name}
                </span>
              </div>
            )}
          </div>

          <nav className="desktop-sidebar-nav" aria-label="Secciones">
            {DESKTOP_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    ['desktop-nav-link', isActive ? 'active' : '']
                      .filter(Boolean)
                      .join(' ')
                  }
                >
                  <Icon size={19} aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="stack-sm" style={{ borderTop: '1px solid var(--color-border)', paddingTop: 'var(--space-4)' }}>
          {user && (
            <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)' }}>
              <strong style={{ display: 'block', color: 'var(--color-text)', fontSize: 'var(--text-sm)' }}>
                {user.displayName}
              </strong>
              <span>{user.email}</span>
            </div>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void logout()}
            style={{ justifyContent: 'flex-start' }}
          >
            <LogOut size={16} aria-hidden="true" />
            Cerrar sesión
          </Button>
        </div>
      </aside>

      {/* Main Content */}
      <main id="main-content" className="app-main" tabIndex={-1}>
        {selectedDevice && selectedDevice.connectionStatus === 'offline' && (
          <AlertBanner
            tone="warning"
            title="Dispensador desconectado"
          >
            <span className="row" style={{ gap: '0.4rem' }}>
              <WifiOff size={15} aria-hidden="true" />
              <span>
                Último reporte recibido:{' '}
                <strong>{formatRelativeAge(selectedDevice.lastSeenAt)}</strong>.
                Los datos mostrados pueden estar desactualizados. Los horarios
                programados siguen ejecutándose de forma autónoma con el reloj
                RTC del dispositivo.
              </span>
            </span>
          </AlertBanner>
        )}

        <Outlet />
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="mobile-bottom-nav" aria-label="Navegación inferior">
        {MOBILE_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                ['mobile-nav-link', isActive ? 'active' : '']
                  .filter(Boolean)
                  .join(' ')
              }
            >
              <Icon size={20} aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
