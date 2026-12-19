import type {
  CreateOrderRequest,
  CreateScheduleRequest,
  Device,
  DeviceConfig,
  DeviceConfigUpdate,
  DeviceRegistrationRequest,
  DeviceRegistrationResponse,
  FeedingOrder,
  FoodLevel,
  HistoryResponse,
  LoginRequest,
  LoginResponse,
  Measurement,
  OrderList,
  OrderStatus,
  Schedule,
  SystemEvent,
  User,
  UserPatch,
} from '@/types/api';

export interface ListOrdersParams {
  status?: OrderStatus;
  limit?: number;
  offset?: number;
}

export interface ListMeasurementsParams {
  from?: string;
  to?: string;
  limit?: number;
}

export interface ListEventsParams {
  limit?: number;
  offset?: number;
}

export interface ListHistoryParams {
  limit?: number;
  offset?: number;
  from?: string;
  to?: string;
}

export type MockOrderOutcome =
  | 'completed'
  | 'rejected_empty'
  | 'rejected_sensor'
  | 'interrupted'
  | 'expired';

export interface MockSimulationState {
  deviceOffline: boolean;
  foodLevel: FoodLevel;
  sensorValid: boolean;
  nextOrderOutcome: MockOrderOutcome;
}

export interface MockControlPlane {
  getSimulationState(deviceId: string): MockSimulationState;
  updateSimulationState(
    deviceId: string,
    patch: Partial<MockSimulationState>
  ): MockSimulationState;
}

export interface DispenserApiClient {
  readonly mode: 'mock' | 'http';
  readonly mockControls?: MockControlPlane;

  setAccessToken(token: string | null): void;
  getAccessToken(): string | null;

  // Auth
  login(payload: LoginRequest): Promise<LoginResponse>;
  refreshSession(): Promise<LoginResponse>;
  logout(): Promise<void>;

  // Users
  getCurrentUser(): Promise<User>;
  updateCurrentUser(payload: UserPatch): Promise<User>;

  // Devices
  listDevices(): Promise<Device[]>;
  registerDevice(
    payload: DeviceRegistrationRequest
  ): Promise<DeviceRegistrationResponse>;
  getDevice(deviceId: string): Promise<Device>;
  deleteDevice(deviceId: string): Promise<void>;

  // Configuration
  getDeviceConfig(deviceId: string): Promise<DeviceConfig>;
  updateDeviceConfig(
    deviceId: string,
    payload: DeviceConfigUpdate
  ): Promise<DeviceConfig>;

  // Feeding Orders
  createOrder(
    deviceId: string,
    payload: CreateOrderRequest,
    idempotencyKey: string
  ): Promise<FeedingOrder>;
  listOrders(deviceId: string, params?: ListOrdersParams): Promise<OrderList>;
  getOrder(deviceId: string, orderId: string): Promise<FeedingOrder>;
  cancelOrder(deviceId: string, orderId: string): Promise<FeedingOrder>;

  // Schedules
  listSchedules(deviceId: string): Promise<Schedule[]>;
  createSchedule(
    deviceId: string,
    payload: CreateScheduleRequest
  ): Promise<Schedule>;
  getSchedule(deviceId: string, scheduleId: string): Promise<Schedule>;
  updateSchedule(
    deviceId: string,
    scheduleId: string,
    payload: CreateScheduleRequest
  ): Promise<Schedule>;
  deleteSchedule(deviceId: string, scheduleId: string): Promise<void>;

  // Measurements, Events & History
  listMeasurements(
    deviceId: string,
    params?: ListMeasurementsParams
  ): Promise<Measurement[]>;
  listEvents(
    deviceId: string,
    params?: ListEventsParams
  ): Promise<SystemEvent[]>;
  listHistory(
    deviceId: string,
    params?: ListHistoryParams
  ): Promise<HistoryResponse>;
}
