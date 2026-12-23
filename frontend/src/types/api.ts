/**
 * Domain types strictly aligned with docs/api/openapi.yaml (v1.0.0 — Approved).
 * Do not invent fields or endpoints outside the official contract.
 */

export type ConnectionStatus = 'online' | 'offline';

export type OperationalState =
  | 'IDLE'
  | 'MEASURING'
  | 'OPENING'
  | 'HOLDING'
  | 'CLOSING'
  | 'FAILED'
  | 'UNKNOWN';

export type FoodLevel = 'AVAILABLE' | 'LOW' | 'EMPTY' | 'UNKNOWN';

export type SensorError = 'TIMEOUT' | 'OUT_OF_RANGE' | 'INSUFFICIENT_SAMPLES';

export type OrderSource = 'manual' | 'scheduled';

export type OrderStatus =
  | 'pending'
  | 'accepted'
  | 'executing'
  | 'completed'
  | 'failed'
  | 'interrupted'
  | 'expired'
  | 'cancelled'
  | 'rejected';

export type OrderResult =
  | 'completed'
  | 'failed'
  | 'interrupted'
  | 'rejected'
  | 'expired'
  | 'cancelled';

export type RejectionReason =
  | 'FOOD_EMPTY'
  | 'SENSOR_INVALID'
  | 'CYCLE_ACTIVE'
  | 'ORDER_EXPIRED'
  | 'SERVO_FAULT';

export type EventType =
  | 'BOOT'
  | 'RESET'
  | 'INTERRUPTED_OPERATION'
  | 'SENSOR_FAILED'
  | 'RTC_HALTED'
  | 'STORAGE_FAILED'
  | 'CONFIG_FALLBACK'
  | 'DISPENSE_BLOCKED';

export type EventSeverity = 'INFO' | 'WARN' | 'ERROR';

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  expiresIn: number;
}

export interface User {
  userId: string;
  email: string;
  displayName: string;
  createdAt: string;
}

export interface UserPatch {
  displayName?: string;
}

export interface Device {
  deviceId: string;
  ownerId: string;
  label: string;
  firmwareVersion?: string | null;
  registeredAt: string;
  lastSeenAt?: string | null;
  connectionStatus: ConnectionStatus;
  operationalState: OperationalState;
  configVersion: number;
  scheduleVersion: number;
  // These fields come from the last device status report stored on the backend.
  // They are not in the OpenAPI Device schema but are included in lastStatusJson.
  lastFoodLevel?: FoodLevel | null;
  lastDistanceCm?: number | null;
}

export interface DeviceRegistrationRequest {
  label: string;
}

export interface DeviceRegistrationResponse {
  deviceId: string;
  label: string;
  deviceApiKey: string;
}

export interface ServoConfig {
  closedAngle: number;
  openAngle: number;
  openDuration: number;
  minAngle: number;
  maxAngle: number;
}

export interface SensorConfig {
  fullDistance: number;
  lowDistance: number;
  emptyDistance: number;
  minValidDist: number;
  maxValidDist: number;
  numSamples: number;
  minValidSamples: number;
  sampleInterval: number;
  measureTimeout: number;
}

export interface RTCConfig {
  timezoneOffset: number;
}

export interface ConnectivityConfig {
  reconnectInterval: number;
  statusReportInterval: number;
  configPollInterval: number;
  orderPollInterval: number;
  schedulePollInterval: number;
}

export interface DeviceConfig {
  version: number;
  updatedAt: string;
  servo: ServoConfig;
  sensor: SensorConfig;
  rtc: RTCConfig;
  connectivity: ConnectivityConfig;
}

export interface DeviceConfigUpdate {
  servo: ServoConfig;
  sensor: SensorConfig;
  rtc: RTCConfig;
  connectivity: ConnectivityConfig;
}

export interface CreateOrderRequest {
  openDuration: number;
}

export interface FeedingOrder {
  orderId: string;
  deviceId: string;
  createdBy: string;
  source: OrderSource;
  openDuration: number;
  status: OrderStatus;
  createdAt: string;
  expiresAt: string;
  acceptedAt?: string | null;
  executedAt?: string | null;
  completedAt?: string | null;
  result?: OrderResult | null;
  rejectionReason?: RejectionReason | null;
}

export interface OrderList {
  total: number;
  items: FeedingOrder[];
}

export interface CreateScheduleRequest {
  label: string;
  enabled: boolean;
  hour: number;
  minute: number;
  daysOfWeek: number[];
  openDuration: number;
}

export interface Schedule extends CreateScheduleRequest {
  scheduleId: string;
  deviceId: string;
  createdAt: string;
  updatedAt: string;
}

export interface Measurement {
  measurementId: string;
  deviceId: string;
  recordedAt: string;
  distanceCm?: number | null;
  foodLevel?: FoodLevel | null;
  valid: boolean;
  sensorError?: SensorError | null;
}

export interface SystemEvent {
  eventId: string;
  deviceId: string;
  eventType: EventType;
  occurredAt?: string | null;
  severity: EventSeverity;
  details?: Record<string, unknown> | null;
  receivedAt: string;
}

export interface HistoryResponse {
  total: number;
  items: FeedingOrder[];
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown> | null;
  };
}

export const TERMINAL_ORDER_STATUSES: ReadonlySet<OrderStatus> = new Set([
  'completed',
  'failed',
  'interrupted',
  'expired',
  'cancelled',
  'rejected',
]);

export function isTerminalOrderStatus(status: OrderStatus): boolean {
  return TERMINAL_ORDER_STATUSES.has(status);
}
