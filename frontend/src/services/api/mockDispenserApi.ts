import {
  createOrderRequestSchema,
  createScheduleRequestSchema,
  deviceConfigUpdateSchema,
  deviceRegistrationRequestSchema,
  loginRequestSchema,
  userPatchSchema,
} from '@/schemas/apiSchemas';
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
  Schedule,
  SystemEvent,
  User,
  UserPatch,
} from '@/types/api';
import { generateUuidV4 } from '@/utils/idempotency';
import type {
  DispenserApiClient,
  ListEventsParams,
  ListHistoryParams,
  ListMeasurementsParams,
  ListOrdersParams,
  MockControlPlane,
  MockOrderOutcome,
  MockSimulationState,
} from './client';
import { ApiError } from './errors';

const DEFAULT_USER_ID = '550e8400-e29b-41d4-a716-446655440000';
const PRIMARY_DEVICE_ID = 'a1b2c3d4-e5f6-4890-abcd-ef1234567890';
const SECONDARY_DEVICE_ID = 'b2c3d4e5-f6a7-4901-bcde-f12345678901';

export interface MockDispenserOptions {
  latencyMs?: number;
  autoAdvanceOrders?: boolean;
  orderStepDelayMs?: number;
}

function minutesAgoIso(minutes: number): string {
  return new Date(Date.now() - minutes * 60_000).toISOString();
}

function localRtcString(minutesAgo: number): string {
  return new Date(Date.now() - minutesAgo * 60_000).toISOString().slice(0, 19);
}

function distanceForFoodLevel(level: FoodLevel): number | null {
  switch (level) {
    case 'AVAILABLE':
      return 5.4;
    case 'LOW':
      return 12.6;
    case 'EMPTY':
      return 19.8;
    case 'UNKNOWN':
      return null;
  }
}

/**
 * Contract-faithful mock adapter implementing OpenAPI 1.0.0.
 * - Reproduces exact JSON shapes, enums, validations, and error codes.
 * - Enforces Idempotency-Key deduplication on manual order creation.
 * - Simulates realistic ESP32 order lifecycle transitions and offline mode.
 */
export class MockDispenserApi implements DispenserApiClient {
  public readonly mode = 'mock' as const;
  public readonly mockControls: MockControlPlane;

  private readonly latencyMs: number;
  private readonly autoAdvanceOrders: boolean;
  private readonly orderStepDelayMs: number;

  private accessToken: string | null = null;
  private hasRefreshCookie = false;

  private user: User = {
    userId: DEFAULT_USER_ID,
    email: 'familia@hogar.test',
    displayName: 'Gabriel',
    createdAt: '2026-06-15T10:00:00Z',
  };

  private devices: Map<string, Device> = new Map();
  private configs: Map<string, DeviceConfig> = new Map();
  private schedules: Map<string, Schedule[]> = new Map();
  private orders: Map<string, FeedingOrder[]> = new Map();
  private measurements: Map<string, Measurement[]> = new Map();
  private events: Map<string, SystemEvent[]> = new Map();
  private idempotencyIndex: Map<string, FeedingOrder> = new Map();
  private simState: Map<string, MockSimulationState> = new Map();

  constructor(options: MockDispenserOptions = {}) {
    this.latencyMs = options.latencyMs ?? 120;
    this.autoAdvanceOrders = options.autoAdvanceOrders ?? true;
    this.orderStepDelayMs = options.orderStepDelayMs ?? 1600;

    this.seedInitialData();

    this.mockControls = {
      getSimulationState: (deviceId) => this.getSimStateInternal(deviceId),
      updateSimulationState: (deviceId, patch) =>
        this.updateSimStateInternal(deviceId, patch),
    };
  }

  public setAccessToken(token: string | null): void {
    this.accessToken = token;
  }

  public getAccessToken(): string | null {
    return this.accessToken;
  }

  private seedInitialData(): void {
    const livingRoom: Device = {
      deviceId: PRIMARY_DEVICE_ID,
      ownerId: DEFAULT_USER_ID,
      label: 'Dispensador Sala',
      firmwareVersion: '1.0.0',
      registeredAt: '2026-11-01T14:00:00Z',
      lastSeenAt: minutesAgoIso(0.5),
      connectionStatus: 'online',
      operationalState: 'IDLE',
      configVersion: 5,
      scheduleVersion: 3,
    };

    const patio: Device = {
      deviceId: SECONDARY_DEVICE_ID,
      ownerId: DEFAULT_USER_ID,
      label: 'Dispensador Terraza',
      firmwareVersion: '1.0.0',
      registeredAt: '2026-11-18T09:30:00Z',
      lastSeenAt: minutesAgoIso(47),
      connectionStatus: 'offline',
      operationalState: 'UNKNOWN',
      configVersion: 2,
      scheduleVersion: 1,
    };

    this.devices.set(livingRoom.deviceId, livingRoom);
    this.devices.set(patio.deviceId, patio);

    this.simState.set(PRIMARY_DEVICE_ID, {
      deviceOffline: false,
      foodLevel: 'AVAILABLE',
      sensorValid: true,
      nextOrderOutcome: 'completed',
    });

    this.simState.set(SECONDARY_DEVICE_ID, {
      deviceOffline: true,
      foodLevel: 'LOW',
      sensorValid: true,
      nextOrderOutcome: 'expired',
    });

    this.configs.set(PRIMARY_DEVICE_ID, {
      version: 5,
      updatedAt: '2026-12-16T18:00:00Z',
      servo: {
        closedAngle: 0,
        openAngle: 90,
        openDuration: 2.5,
        minAngle: 0,
        maxAngle: 180,
      },
      sensor: {
        fullDistance: 3.0,
        lowDistance: 10.0,
        emptyDistance: 18.0,
        minValidDist: 2.0,
        maxValidDist: 25.0,
        numSamples: 5,
        minValidSamples: 3,
        sampleInterval: 50,
        measureTimeout: 2000,
      },
      rtc: {
        timezoneOffset: -300,
      },
      connectivity: {
        reconnectInterval: 15000,
        statusReportInterval: 30000,
        configPollInterval: 60000,
        orderPollInterval: 10000,
      schedulePollInterval: 300000,
      },
    });

    this.configs.set(SECONDARY_DEVICE_ID, {
      version: 3,
      updatedAt: '2026-12-17T08:15:00Z',
      servo: {
        closedAngle: 5,
        openAngle: 85,
        openDuration: 3.0,
        minAngle: 0,
        maxAngle: 180,
      },
      sensor: {
        fullDistance: 3.5,
        lowDistance: 11.0,
        emptyDistance: 18.5,
        minValidDist: 2.0,
        maxValidDist: 25.0,
        numSamples: 5,
        minValidSamples: 3,
        sampleInterval: 50,
        measureTimeout: 2000,
      },
      rtc: {
        timezoneOffset: -300,
      },
      connectivity: {
        reconnectInterval: 15000,
        statusReportInterval: 30000,
        configPollInterval: 60000,
        orderPollInterval: 10000,
      schedulePollInterval: 300000,
      },
    });

    this.schedules.set(PRIMARY_DEVICE_ID, [
      {
        scheduleId: '11111111-1111-4111-8111-111111111111',
        deviceId: PRIMARY_DEVICE_ID,
        label: 'Desayuno',
        enabled: true,
        hour: 7,
        minute: 30,
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        openDuration: 2.5,
        createdAt: '2026-11-05T12:00:00Z',
        updatedAt: '2026-12-10T12:00:00Z',
      },
      {
        scheduleId: '22222222-2222-4222-8222-222222222222',
        deviceId: PRIMARY_DEVICE_ID,
        label: 'Cena',
        enabled: true,
        hour: 19,
        minute: 0,
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        openDuration: 3.0,
        createdAt: '2026-11-05T12:05:00Z',
        updatedAt: '2026-12-12T08:00:00Z',
      },
      {
        scheduleId: '33333333-3333-4333-8333-333333333333',
        deviceId: PRIMARY_DEVICE_ID,
        label: 'Merienda fin de semana',
        enabled: false,
        hour: 14,
        minute: 0,
        daysOfWeek: [0, 6],
        openDuration: 1.5,
        createdAt: '2026-11-20T15:00:00Z',
        updatedAt: '2026-12-01T15:00:00Z',
      },
    ]);

    this.schedules.set(SECONDARY_DEVICE_ID, [
      {
        scheduleId: '44444444-4444-4444-8444-444444444444',
        deviceId: SECONDARY_DEVICE_ID,
        label: 'Almuerzo diario',
        enabled: true,
        hour: 12,
        minute: 30,
        daysOfWeek: [1, 2, 3, 4, 5],
        openDuration: 2.0,
        createdAt: '2026-11-19T10:00:00Z',
        updatedAt: '2026-11-19T10:00:00Z',
      },
    ]);

    this.measurements.set(PRIMARY_DEVICE_ID, [
      {
        measurementId: 'c1111111-1111-4111-8111-111111111111',
        deviceId: PRIMARY_DEVICE_ID,
        recordedAt: localRtcString(1),
        distanceCm: 5.4,
        foodLevel: 'AVAILABLE',
        valid: true,
        sensorError: null,
      },
      {
        measurementId: 'c2222222-2222-4222-8222-222222222222',
        deviceId: PRIMARY_DEVICE_ID,
        recordedAt: localRtcString(32),
        distanceCm: 5.2,
        foodLevel: 'AVAILABLE',
        valid: true,
        sensorError: null,
      },
      {
        measurementId: 'c3333333-3333-4333-8333-333333333333',
        deviceId: PRIMARY_DEVICE_ID,
        recordedAt: localRtcString(180),
        distanceCm: null,
        foodLevel: 'UNKNOWN',
        valid: false,
        sensorError: 'INSUFFICIENT_SAMPLES',
      },
    ]);

    this.measurements.set(SECONDARY_DEVICE_ID, [
      {
        measurementId: 'c4444444-4444-4444-8444-444444444444',
        deviceId: SECONDARY_DEVICE_ID,
        recordedAt: localRtcString(47),
        distanceCm: 12.8,
        foodLevel: 'LOW',
        valid: true,
        sensorError: null,
      },
    ]);

    this.orders.set(PRIMARY_DEVICE_ID, [
      {
        orderId: '7f3d1234-ab56-4890-8def-123456789001',
        deviceId: PRIMARY_DEVICE_ID,
        createdBy: DEFAULT_USER_ID,
        source: 'scheduled',
        openDuration: 2.5,
        status: 'completed',
        createdAt: minutesAgoIso(240),
        expiresAt: minutesAgoIso(235),
        acceptedAt: minutesAgoIso(240),
        executedAt: minutesAgoIso(240),
        completedAt: minutesAgoIso(239.9),
        result: 'completed',
        rejectionReason: null,
      },
      {
        orderId: '7f3d1234-ab56-4890-8def-123456789002',
        deviceId: PRIMARY_DEVICE_ID,
        createdBy: DEFAULT_USER_ID,
        source: 'manual',
        openDuration: 2.0,
        status: 'completed',
        createdAt: minutesAgoIso(95),
        expiresAt: minutesAgoIso(90),
        acceptedAt: minutesAgoIso(94.8),
        executedAt: minutesAgoIso(94.7),
        completedAt: minutesAgoIso(94.6),
        result: 'completed',
        rejectionReason: null,
      },
      {
        orderId: '7f3d1234-ab56-4890-8def-123456789003',
        deviceId: PRIMARY_DEVICE_ID,
        createdBy: DEFAULT_USER_ID,
        source: 'manual',
        openDuration: 3.0,
        status: 'rejected',
        createdAt: minutesAgoIso(720),
        expiresAt: minutesAgoIso(715),
        acceptedAt: minutesAgoIso(719.8),
        executedAt: null,
        completedAt: minutesAgoIso(719.7),
        result: 'rejected',
        rejectionReason: 'FOOD_EMPTY',
      },
      {
        orderId: '7f3d1234-ab56-4890-8def-123456789004',
        deviceId: PRIMARY_DEVICE_ID,
        createdBy: DEFAULT_USER_ID,
        source: 'scheduled',
        openDuration: 2.5,
        status: 'interrupted',
        createdAt: minutesAgoIso(1440),
        expiresAt: minutesAgoIso(1435),
        acceptedAt: minutesAgoIso(1440),
        executedAt: minutesAgoIso(1440),
        completedAt: minutesAgoIso(1439.9),
        result: 'interrupted',
        rejectionReason: null,
      },
    ]);

    this.orders.set(SECONDARY_DEVICE_ID, [
      {
        orderId: '7f3d1234-ab56-4890-8def-123456789005',
        deviceId: SECONDARY_DEVICE_ID,
        createdBy: DEFAULT_USER_ID,
        source: 'manual',
        openDuration: 2.0,
        status: 'expired',
        createdAt: minutesAgoIso(60),
        expiresAt: minutesAgoIso(55),
        acceptedAt: null,
        executedAt: null,
        completedAt: minutesAgoIso(55),
        result: 'expired',
        rejectionReason: null,
      },
    ]);

    this.events.set(PRIMARY_DEVICE_ID, [
      {
        eventId: 'd1111111-1111-4111-8111-111111111111',
        deviceId: PRIMARY_DEVICE_ID,
        eventType: 'BOOT',
        occurredAt: localRtcString(360),
        severity: 'INFO',
        details: { resetReason: 'POWERON' },
        receivedAt: minutesAgoIso(359),
      },
      {
        eventId: 'd2222222-2222-4222-8222-222222222222',
        deviceId: PRIMARY_DEVICE_ID,
        eventType: 'DISPENSE_BLOCKED',
        occurredAt: localRtcString(720),
        severity: 'INFO',
        details: { reason: 'FOOD_EMPTY' },
        receivedAt: minutesAgoIso(719),
      },
      {
        eventId: 'd3333333-3333-4333-8333-333333333333',
        deviceId: PRIMARY_DEVICE_ID,
        eventType: 'INTERRUPTED_OPERATION',
        occurredAt: localRtcString(1440),
        severity: 'WARN',
        details: {
          orderId: '7f3d1234-ab56-4890-8def-123456789004',
          resetReason: 'BROWNOUT',
        },
        receivedAt: minutesAgoIso(1438),
      },
    ]);

    this.events.set(SECONDARY_DEVICE_ID, [
      {
        eventId: 'd4444444-4444-4444-8444-444444444444',
        deviceId: SECONDARY_DEVICE_ID,
        eventType: 'RESET',
        occurredAt: localRtcString(52),
        severity: 'WARN',
        details: { resetReason: 'WATCHDOG' },
        receivedAt: minutesAgoIso(50),
      },
    ]);
  }

  private async delay(): Promise<void> {
    if (this.latencyMs <= 0) return;
    await new Promise((resolve) => setTimeout(resolve, this.latencyMs));
  }

  private requireAuth(): void {
    if (!this.accessToken) {
      throw new ApiError(
        401,
        'UNAUTHORIZED',
        'Tu sesión expiró o las credenciales no son válidas.'
      );
    }
  }

  private requireDevice(deviceId: string): Device {
    const device = this.devices.get(deviceId);
    if (!device) {
      throw new ApiError(404, 'NOT_FOUND', 'No se encontró el dispensador.');
    }
    return device;
  }

  private getSimStateInternal(deviceId: string): MockSimulationState {
    return (
      this.simState.get(deviceId) ?? {
        deviceOffline: false,
        foodLevel: 'AVAILABLE',
        sensorValid: true,
        nextOrderOutcome: 'completed',
      }
    );
  }

  private updateSimStateInternal(
    deviceId: string,
    patch: Partial<MockSimulationState>
  ): MockSimulationState {
    const current = this.getSimStateInternal(deviceId);
    const next: MockSimulationState = { ...current, ...patch };
    this.simState.set(deviceId, next);

    const device = this.devices.get(deviceId);
    if (device) {
      device.connectionStatus = next.deviceOffline ? 'offline' : 'online';
      device.operationalState = next.deviceOffline ? 'UNKNOWN' : 'IDLE';
      if (!next.deviceOffline) {
        device.lastSeenAt = new Date().toISOString();
      } else {
        device.lastSeenAt = minutesAgoIso(18);
      }
    }

    const list = this.measurements.get(deviceId) ?? [];
    const latestMeasurement: Measurement = {
      measurementId: generateUuidV4(),
      deviceId,
      recordedAt: localRtcString(next.deviceOffline ? 18 : 0),
      distanceCm: next.sensorValid ? distanceForFoodLevel(next.foodLevel) : null,
      foodLevel: next.sensorValid ? next.foodLevel : 'UNKNOWN',
      valid: next.sensorValid,
      sensorError: next.sensorValid ? null : 'TIMEOUT',
    };
    this.measurements.set(deviceId, [latestMeasurement, ...list.slice(0, 29)]);

    return next;
  }

  // Auth
  public async login(payload: LoginRequest): Promise<LoginResponse> {
    await this.delay();
    const parsed = loginRequestSchema.safeParse(payload);
    if (!parsed.success) {
      throw new ApiError(422, 'VALIDATION_ERROR', 'Datos de inicio de sesión inválidos.');
    }
    if (payload.password === 'wrongpassword') {
      throw new ApiError(401, 'UNAUTHORIZED', 'Credenciales inválidas.');
    }
    this.accessToken = `mock-jwt-${generateUuidV4()}`;
    this.hasRefreshCookie = true;
    this.user = { ...this.user, email: parsed.data.email };
    return { accessToken: this.accessToken, expiresIn: 900 };
  }

  public async refreshSession(): Promise<LoginResponse> {
    await this.delay();
    if (!this.hasRefreshCookie) {
      throw new ApiError(401, 'UNAUTHORIZED', 'No hay sesión activa.');
    }
    this.accessToken = `mock-jwt-${generateUuidV4()}`;
    return { accessToken: this.accessToken, expiresIn: 900 };
  }

  public async logout(): Promise<void> {
    await this.delay();
    this.accessToken = null;
    this.hasRefreshCookie = false;
  }

  // Users
  public async getCurrentUser(): Promise<User> {
    await this.delay();
    this.requireAuth();
    return { ...this.user };
  }

  public async updateCurrentUser(payload: UserPatch): Promise<User> {
    await this.delay();
    this.requireAuth();
    const parsed = userPatchSchema.safeParse(payload);
    if (!parsed.success) {
      throw new ApiError(422, 'VALIDATION_ERROR', 'Nombre de usuario inválido.');
    }
    this.user = { ...this.user, displayName: parsed.data.displayName };
    return { ...this.user };
  }

  // Devices
  public async listDevices(): Promise<Device[]> {
    await this.delay();
    this.requireAuth();
    return Array.from(this.devices.values()).map((d) => ({ ...d }));
  }

  public async registerDevice(
    payload: DeviceRegistrationRequest
  ): Promise<DeviceRegistrationResponse> {
    await this.delay();
    this.requireAuth();
    const parsed = deviceRegistrationRequestSchema.safeParse(payload);
    if (!parsed.success) {
      throw new ApiError(422, 'VALIDATION_ERROR', 'Nombre del dispositivo inválido.');
    }

    const deviceId = generateUuidV4();
    const now = new Date().toISOString();
    const newDevice: Device = {
      deviceId,
      ownerId: this.user.userId,
      label: parsed.data.label,
      firmwareVersion: null,
      registeredAt: now,
      lastSeenAt: null,
      connectionStatus: 'offline',
      operationalState: 'UNKNOWN',
      configVersion: 0,
      scheduleVersion: 0,
    };

    this.devices.set(deviceId, newDevice);
    this.configs.set(deviceId, {
      version: 1,
      updatedAt: now,
      servo: {
        closedAngle: 0,
        openAngle: 90,
        openDuration: 2.5,
        minAngle: 0,
        maxAngle: 180,
      },
      sensor: {
        fullDistance: 3.0,
        lowDistance: 10.0,
        emptyDistance: 18.0,
        minValidDist: 2.0,
        maxValidDist: 25.0,
        numSamples: 5,
        minValidSamples: 3,
        sampleInterval: 50,
        measureTimeout: 2000,
      },
      rtc: { timezoneOffset: -300 },
      connectivity: {
        reconnectInterval: 15000,
        statusReportInterval: 30000,
        configPollInterval: 60000,
        orderPollInterval: 10000,
      schedulePollInterval: 300000,
      },
    });
    this.schedules.set(deviceId, []);
    this.orders.set(deviceId, []);
    this.measurements.set(deviceId, []);
    this.events.set(deviceId, []);
    this.simState.set(deviceId, {
      deviceOffline: true,
      foodLevel: 'UNKNOWN',
      sensorValid: false,
      nextOrderOutcome: 'expired',
    });

    const apiKey = `esp32_mock_${generateUuidV4().replace(/-/g, '')}`;
    return {
      deviceId,
      label: newDevice.label,
      deviceApiKey: apiKey,
    };
  }

  public async getDevice(deviceId: string): Promise<Device> {
    await this.delay();
    this.requireAuth();
    return { ...this.requireDevice(deviceId) };
  }

  public async deleteDevice(deviceId: string): Promise<void> {
    await this.delay();
    this.requireAuth();
    this.requireDevice(deviceId);
    this.devices.delete(deviceId);
    this.configs.delete(deviceId);
    this.schedules.delete(deviceId);
    this.orders.delete(deviceId);
    this.measurements.delete(deviceId);
    this.events.delete(deviceId);
    this.simState.delete(deviceId);
  }

  // Configuration
  public async getDeviceConfig(deviceId: string): Promise<DeviceConfig> {
    await this.delay();
    this.requireAuth();
    this.requireDevice(deviceId);
    const config = this.configs.get(deviceId);
    if (!config) {
      throw new ApiError(404, 'NOT_FOUND', 'Configuración no encontrada.');
    }
    return structuredClone(config);
  }

  public async updateDeviceConfig(
    deviceId: string,
    payload: DeviceConfigUpdate
  ): Promise<DeviceConfig> {
    await this.delay();
    this.requireAuth();
    const device = this.requireDevice(deviceId);
    const parsed = deviceConfigUpdateSchema.safeParse(payload);
    if (!parsed.success) {
      throw new ApiError(
        422,
        'VALIDATION_ERROR',
        'Los parámetros de configuración no cumplen el contrato.'
      );
    }

    const current = this.configs.get(deviceId);
    const nextVersion = (current?.version ?? 0) + 1;
    const updated: DeviceConfig = {
      ...parsed.data,
      version: nextVersion,
      updatedAt: new Date().toISOString(),
    };
    this.configs.set(deviceId, updated);

    if (device.connectionStatus === 'online') {
      // Simulate ESP32 config sync shortly after if online
      setTimeout(() => {
        const d = this.devices.get(deviceId);
        if (d && d.connectionStatus === 'online') {
          d.configVersion = nextVersion;
          d.lastSeenAt = new Date().toISOString();
        }
      }, 2500);
    }

    return structuredClone(updated);
  }

  // Orders
  public async createOrder(
    deviceId: string,
    payload: CreateOrderRequest,
    idempotencyKey: string
  ): Promise<FeedingOrder> {
    await this.delay();
    this.requireAuth();
    this.requireDevice(deviceId);

    const parsed = createOrderRequestSchema.safeParse(payload);
    if (!parsed.success) {
      throw new ApiError(
        422,
        'VALIDATION_ERROR',
        'La duración debe estar entre 0.1 y 30.0 segundos.'
      );
    }

    if (!idempotencyKey.trim()) {
      throw new ApiError(
        400,
        'VALIDATION_ERROR',
        'Falta el encabezado Idempotency-Key.'
      );
    }

    const cacheKey = `${deviceId}:${idempotencyKey}`;
    const existing = this.idempotencyIndex.get(cacheKey);
    if (existing) {
      return { ...existing };
    }

    const now = Date.now();
    const order: FeedingOrder = {
      orderId: generateUuidV4(),
      deviceId,
      createdBy: this.user.userId,
      source: 'manual',
      openDuration: parsed.data.openDuration,
      status: 'pending',
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + 5 * 60_000).toISOString(),
      acceptedAt: null,
      executedAt: null,
      completedAt: null,
      result: null,
      rejectionReason: null,
    };

    const list = this.orders.get(deviceId) ?? [];
    list.unshift(order);
    this.orders.set(deviceId, list);
    this.idempotencyIndex.set(cacheKey, order);

    if (this.autoAdvanceOrders) {
      this.scheduleMockOrderLifecycle(deviceId, order.orderId);
    }

    return { ...order };
  }

  private scheduleMockOrderLifecycle(deviceId: string, orderId: string): void {
    const sim = this.getSimStateInternal(deviceId);
    const outcome: MockOrderOutcome = sim.deviceOffline
      ? 'expired'
      : !sim.sensorValid
        ? 'rejected_sensor'
        : sim.foodLevel === 'EMPTY'
          ? 'rejected_empty'
          : sim.nextOrderOutcome;

    if (outcome === 'expired') {
      setTimeout(() => {
        const order = this.findOrder(deviceId, orderId);
        if (!order || order.status !== 'pending') return;
        order.status = 'expired';
        order.result = 'expired';
        order.completedAt = new Date().toISOString();
      }, this.orderStepDelayMs * 2.5);
      return;
    }

    // Step 1: pending -> accepted
    setTimeout(() => {
      const order = this.findOrder(deviceId, orderId);
      const device = this.devices.get(deviceId);
      if (!order || order.status !== 'pending' || !device) return;
      if (device.connectionStatus === 'offline') return;

      order.status = 'accepted';
      order.acceptedAt = new Date().toISOString();
      device.operationalState = 'MEASURING';
      device.lastSeenAt = new Date().toISOString();

      // Step 2: accepted -> executing or rejected
      setTimeout(() => {
        const current = this.findOrder(deviceId, orderId);
        const dev = this.devices.get(deviceId);
        if (!current || current.status !== 'accepted' || !dev) return;

        if (outcome === 'rejected_empty' || outcome === 'rejected_sensor') {
          current.status = 'rejected';
          current.result = 'rejected';
          current.rejectionReason =
            outcome === 'rejected_empty' ? 'FOOD_EMPTY' : 'SENSOR_INVALID';
          current.completedAt = new Date().toISOString();
          dev.operationalState = 'IDLE';
          dev.lastSeenAt = new Date().toISOString();
          return;
        }

        current.status = 'executing';
        current.executedAt = new Date().toISOString();
        dev.operationalState = 'OPENING';
        dev.lastSeenAt = new Date().toISOString();

        // Step 3: executing -> completed or interrupted
        setTimeout(() => {
          const finalOrder = this.findOrder(deviceId, orderId);
          const finalDev = this.devices.get(deviceId);
          if (!finalOrder || finalOrder.status !== 'executing' || !finalDev) return;

          if (outcome === 'interrupted') {
            finalOrder.status = 'interrupted';
            finalOrder.result = 'interrupted';
            finalOrder.completedAt = new Date().toISOString();
            finalDev.operationalState = 'IDLE';
            finalDev.lastSeenAt = new Date().toISOString();
            const evList = this.events.get(deviceId) ?? [];
            evList.unshift({
              eventId: generateUuidV4(),
              deviceId,
              eventType: 'INTERRUPTED_OPERATION',
              occurredAt: localRtcString(0),
              severity: 'WARN',
              details: { orderId, resetReason: 'BROWNOUT' },
              receivedAt: new Date().toISOString(),
            });
            this.events.set(deviceId, evList);
            return;
          }

          finalOrder.status = 'completed';
          finalOrder.result = 'completed';
          finalOrder.completedAt = new Date().toISOString();
          finalDev.operationalState = 'IDLE';
          finalDev.lastSeenAt = new Date().toISOString();
        }, this.orderStepDelayMs);
      }, this.orderStepDelayMs);
    }, this.orderStepDelayMs);
  }

  private findOrder(deviceId: string, orderId: string): FeedingOrder | undefined {
    return (this.orders.get(deviceId) ?? []).find((o) => o.orderId === orderId);
  }

  public async listOrders(
    deviceId: string,
    params?: ListOrdersParams
  ): Promise<OrderList> {
    await this.delay();
    this.requireAuth();
    this.requireDevice(deviceId);

    const all = this.orders.get(deviceId) ?? [];
    const filtered = params?.status
      ? all.filter((o) => o.status === params.status)
      : all;
    const offset = params?.offset ?? 0;
    const limit = params?.limit ?? 20;
    return {
      total: filtered.length,
      items: filtered.slice(offset, offset + limit).map((o) => ({ ...o })),
    };
  }

  public async getOrder(
    deviceId: string,
    orderId: string
  ): Promise<FeedingOrder> {
    await this.delay();
    this.requireAuth();
    this.requireDevice(deviceId);

    const found = this.findOrder(deviceId, orderId);
    if (!found) {
      throw new ApiError(404, 'NOT_FOUND', 'Orden no encontrada.');
    }
    return { ...found };
  }

  public async cancelOrder(
    deviceId: string,
    orderId: string
  ): Promise<FeedingOrder> {
    await this.delay();
    this.requireAuth();
    this.requireDevice(deviceId);

    const found = this.findOrder(deviceId, orderId);
    if (!found) {
      throw new ApiError(404, 'NOT_FOUND', 'Orden no encontrada.');
    }
    if (found.status !== 'pending') {
      throw new ApiError(
        409,
        'CONFLICT',
        'La orden ya fue aceptada o finalizada y no puede cancelarse.'
      );
    }

    found.status = 'cancelled';
    found.result = 'cancelled';
    found.completedAt = new Date().toISOString();
    return { ...found };
  }

  // Schedules
  public async listSchedules(deviceId: string): Promise<Schedule[]> {
    await this.delay();
    this.requireAuth();
    this.requireDevice(deviceId);
    return (this.schedules.get(deviceId) ?? []).map((s) => ({
      ...s,
      daysOfWeek: [...s.daysOfWeek],
    }));
  }

  public async createSchedule(
    deviceId: string,
    payload: CreateScheduleRequest
  ): Promise<Schedule> {
    await this.delay();
    this.requireAuth();
    const device = this.requireDevice(deviceId);
    const parsed = createScheduleRequestSchema.safeParse(payload);
    if (!parsed.success) {
      throw new ApiError(422, 'VALIDATION_ERROR', 'Datos del horario inválidos.');
    }

    const now = new Date().toISOString();
    const created: Schedule = {
      ...parsed.data,
      scheduleId: generateUuidV4(),
      deviceId,
      createdAt: now,
      updatedAt: now,
    };
    const list = this.schedules.get(deviceId) ?? [];
    list.push(created);
    this.schedules.set(deviceId, list);
    if (device.connectionStatus === 'online') {
      device.scheduleVersion += 1;
    }
    return { ...created, daysOfWeek: [...created.daysOfWeek] };
  }

  public async getSchedule(
    deviceId: string,
    scheduleId: string
  ): Promise<Schedule> {
    await this.delay();
    this.requireAuth();
    this.requireDevice(deviceId);
    const found = (this.schedules.get(deviceId) ?? []).find(
      (s) => s.scheduleId === scheduleId
    );
    if (!found) {
      throw new ApiError(404, 'NOT_FOUND', 'Horario no encontrado.');
    }
    return { ...found, daysOfWeek: [...found.daysOfWeek] };
  }

  public async updateSchedule(
    deviceId: string,
    scheduleId: string,
    payload: CreateScheduleRequest
  ): Promise<Schedule> {
    await this.delay();
    this.requireAuth();
    const device = this.requireDevice(deviceId);
    const parsed = createScheduleRequestSchema.safeParse(payload);
    if (!parsed.success) {
      throw new ApiError(422, 'VALIDATION_ERROR', 'Datos del horario inválidos.');
    }

    const list = this.schedules.get(deviceId) ?? [];
    const index = list.findIndex((s) => s.scheduleId === scheduleId);
    if (index === -1) {
      throw new ApiError(404, 'NOT_FOUND', 'Horario no encontrado.');
    }

    const existing = list[index];
    if (!existing) {
      throw new ApiError(404, 'NOT_FOUND', 'Horario no encontrado.');
    }

    const updated: Schedule = {
      ...existing,
      ...parsed.data,
      updatedAt: new Date().toISOString(),
    };
    list[index] = updated;
    if (device.connectionStatus === 'online') {
      device.scheduleVersion += 1;
    }
    return { ...updated, daysOfWeek: [...updated.daysOfWeek] };
  }

  public async deleteSchedule(
    deviceId: string,
    scheduleId: string
  ): Promise<void> {
    await this.delay();
    this.requireAuth();
    const device = this.requireDevice(deviceId);
    const list = this.schedules.get(deviceId) ?? [];
    const next = list.filter((s) => s.scheduleId !== scheduleId);
    if (next.length === list.length) {
      throw new ApiError(404, 'NOT_FOUND', 'Horario no encontrado.');
    }
    this.schedules.set(deviceId, next);
    if (device.connectionStatus === 'online') {
      device.scheduleVersion += 1;
    }
  }

  // Measurements, Events & History
  public async listMeasurements(
    deviceId: string,
    params?: ListMeasurementsParams
  ): Promise<Measurement[]> {
    await this.delay();
    this.requireAuth();
    this.requireDevice(deviceId);
    const limit = params?.limit ?? 100;
    return (this.measurements.get(deviceId) ?? [])
      .slice(0, limit)
      .map((m) => ({ ...m }));
  }

  public async listEvents(
    deviceId: string,
    params?: ListEventsParams
  ): Promise<SystemEvent[]> {
    await this.delay();
    this.requireAuth();
    this.requireDevice(deviceId);
    const offset = params?.offset ?? 0;
    const limit = params?.limit ?? 50;
    return (this.events.get(deviceId) ?? [])
      .slice(offset, offset + limit)
      .map((e) => ({ ...e }));
  }

  public async listHistory(
    deviceId: string,
    params?: ListHistoryParams
  ): Promise<HistoryResponse> {
    await this.delay();
    this.requireAuth();
    this.requireDevice(deviceId);
    const all = this.orders.get(deviceId) ?? [];
    const offset = params?.offset ?? 0;
    const limit = params?.limit ?? 50;
    return {
      total: all.length,
      items: all.slice(offset, offset + limit).map((o) => ({ ...o })),
    };
  }
}
