import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { toSafeUserMessage } from '@/services/api/errors';
import type { Device } from '@/types/api';
import { useApi } from './ApiProvider';
import { useAuth } from './AuthProvider';

export interface DeviceContextValue {
  devices: Device[];
  selectedDevice: Device | null;
  selectedDeviceId: string | null;
  loading: boolean;
  error: string | null;
  selectDevice: (deviceId: string) => void;
  refreshDevices: () => Promise<void>;
}

const DeviceContext = createContext<DeviceContextValue | null>(null);

export interface DeviceProviderProps {
  children: ReactNode;
}

const SELECTED_DEVICE_STORAGE_KEY = 'dispenser_selected_device_v1';

function loadSelectedDeviceId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage.getItem(SELECTED_DEVICE_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function DeviceProvider({ children }: DeviceProviderProps) {
  const api = useApi();
  const { status } = useAuth();
  const [devices, setDevices] = useState<Device[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(
    loadSelectedDeviceId
  );
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const refreshDevices = useCallback(async () => {
    if (status !== 'authenticated') {
      setDevices([]);
      setSelectedDeviceId(null);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const list = await api.listDevices();
      setDevices(list);
      setSelectedDeviceId((prev) => {
        if (prev && list.some((d) => d.deviceId === prev)) {
          return prev;
        }
        return list[0]?.deviceId ?? null;
      });
    } catch (err) {
      setError(toSafeUserMessage(err));
    } finally {
      setLoading(false);
    }
  }, [api, status]);

  useEffect(() => {
    void refreshDevices();
  }, [refreshDevices]);

  const selectedDevice = useMemo(
    () => devices.find((d) => d.deviceId === selectedDeviceId) ?? null,
    [devices, selectedDeviceId]
  );

  const selectDevice = useCallback((deviceId: string) => {
    setSelectedDeviceId(deviceId);
    try {
      window.sessionStorage.setItem(SELECTED_DEVICE_STORAGE_KEY, deviceId);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const value = useMemo<DeviceContextValue>(
    () => ({
      devices,
      selectedDevice,
      selectedDeviceId,
      loading,
      error,
      selectDevice,
      refreshDevices,
    }),
    [
      devices,
      selectedDevice,
      selectedDeviceId,
      loading,
      error,
      selectDevice,
      refreshDevices,
    ]
  );

  return (
    <DeviceContext.Provider value={value}>{children}</DeviceContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useDevices(): DeviceContextValue {
  const ctx = useContext(DeviceContext);
  if (!ctx) {
    throw new Error('useDevices must be used within DeviceProvider');
  }
  return ctx;
}
