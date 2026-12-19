import type { ApiWireCase } from '@/config/env';
import {
  deviceConfigSchema,
  deviceListSchema,
  deviceRegistrationResponseSchema,
  deviceSchema,
  feedingOrderSchema,
  historyResponseSchema,
  loginResponseSchema,
  measurementListSchema,
  orderListSchema,
  scheduleListSchema,
  scheduleSchema,
  systemEventListSchema,
  userSchema,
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
import type {
  DispenserApiClient,
  ListEventsParams,
  ListHistoryParams,
  ListMeasurementsParams,
  ListOrdersParams,
} from './client';
import { HttpClient } from './httpClient';
import { normalizeHistoryResponse, normalizeOrderRecord } from './wireCodec';

function buildQuery(params?: Record<string, string | number | undefined>): string {
  if (!params) return '';
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      search.set(key, String(value));
    }
  }
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

export class HttpDispenserApi implements DispenserApiClient {
  public readonly mode = 'http' as const;
  private readonly http: HttpClient;

  constructor(baseUrl: string, wireCase: ApiWireCase = 'camel') {
    this.http = new HttpClient(baseUrl, wireCase);
  }

  public setAccessToken(token: string | null): void {
    this.http.setAccessToken(token);
  }

  public getAccessToken(): string | null {
    return this.http.getAccessToken();
  }

  public async login(payload: LoginRequest): Promise<LoginResponse> {
    const res = await this.http.request('/auth/login', loginResponseSchema, {
      method: 'POST',
      body: payload,
      skipAuth: true,
      allowRefreshRetry: false,
    });
    this.http.setAccessToken(res.accessToken);
    return res;
  }

  public async refreshSession(): Promise<LoginResponse> {
    const res = await this.http.request('/auth/refresh', loginResponseSchema, {
      method: 'POST',
      skipAuth: true,
      allowRefreshRetry: false,
    });
    this.http.setAccessToken(res.accessToken);
    return res;
  }

  public async logout(): Promise<void> {
    try {
      await this.http.requestVoid('/auth/logout', {
        method: 'POST',
        allowRefreshRetry: false,
      });
    } finally {
      this.http.setAccessToken(null);
    }
  }

  public getCurrentUser(): Promise<User> {
    return this.http.request('/users/me', userSchema);
  }

  public updateCurrentUser(payload: UserPatch): Promise<User> {
    return this.http.request('/users/me', userSchema, {
      method: 'PATCH',
      body: payload,
    });
  }

  public listDevices(): Promise<Device[]> {
    return this.http.request('/devices', deviceListSchema);
  }

  public registerDevice(
    payload: DeviceRegistrationRequest
  ): Promise<DeviceRegistrationResponse> {
    return this.http.request('/devices', deviceRegistrationResponseSchema, {
      method: 'POST',
      body: payload,
    });
  }

  public getDevice(deviceId: string): Promise<Device> {
    return this.http.request(`/devices/${encodeURIComponent(deviceId)}`, deviceSchema);
  }

  public deleteDevice(deviceId: string): Promise<void> {
    return this.http.requestVoid(`/devices/${encodeURIComponent(deviceId)}`, {
      method: 'DELETE',
    });
  }

  public getDeviceConfig(deviceId: string): Promise<DeviceConfig> {
    return this.http.request(
      `/devices/${encodeURIComponent(deviceId)}/config`,
      deviceConfigSchema
    );
  }

  public updateDeviceConfig(
    deviceId: string,
    payload: DeviceConfigUpdate
  ): Promise<DeviceConfig> {
    return this.http.request(
      `/devices/${encodeURIComponent(deviceId)}/config`,
      deviceConfigSchema,
      {
        method: 'PUT',
        body: payload,
      }
    );
  }

  public createOrder(
    deviceId: string,
    payload: CreateOrderRequest,
    idempotencyKey: string
  ): Promise<FeedingOrder> {
    return this.http.request(
      `/devices/${encodeURIComponent(deviceId)}/orders`,
      feedingOrderSchema,
      {
        method: 'POST',
        body: payload,
        headers: {
          'Idempotency-Key': idempotencyKey,
        },
        allowRefreshRetry: false,
        transformResponse: (json) => normalizeOrderRecord(json, deviceId),
      }
    );
  }

  public listOrders(
    deviceId: string,
    params?: ListOrdersParams
  ): Promise<OrderList> {
    const qs = buildQuery({
      status: params?.status,
      limit: params?.limit,
      offset: params?.offset,
    });
    return this.http.request(
      `/devices/${encodeURIComponent(deviceId)}/orders${qs}`,
      orderListSchema,
      {
        transformResponse: (json) => normalizeHistoryResponse(json, deviceId),
      }
    );
  }

  public getOrder(deviceId: string, orderId: string): Promise<FeedingOrder> {
    return this.http.request(
      `/devices/${encodeURIComponent(deviceId)}/orders/${encodeURIComponent(orderId)}`,
      feedingOrderSchema,
      {
        transformResponse: (json) => normalizeOrderRecord(json, deviceId),
      }
    );
  }

  public cancelOrder(deviceId: string, orderId: string): Promise<FeedingOrder> {
    return this.http.request(
      `/devices/${encodeURIComponent(deviceId)}/orders/${encodeURIComponent(orderId)}`,
      feedingOrderSchema,
      {
        method: 'DELETE',
        allowRefreshRetry: false,
        transformResponse: (json) => normalizeOrderRecord(json, deviceId),
      }
    );
  }

  public listSchedules(deviceId: string): Promise<Schedule[]> {
    return this.http.request(
      `/devices/${encodeURIComponent(deviceId)}/schedules`,
      scheduleListSchema
    );
  }

  public createSchedule(
    deviceId: string,
    payload: CreateScheduleRequest
  ): Promise<Schedule> {
    return this.http.request(
      `/devices/${encodeURIComponent(deviceId)}/schedules`,
      scheduleSchema,
      {
        method: 'POST',
        body: payload,
      }
    );
  }

  public getSchedule(deviceId: string, scheduleId: string): Promise<Schedule> {
    return this.http.request(
      `/devices/${encodeURIComponent(deviceId)}/schedules/${encodeURIComponent(scheduleId)}`,
      scheduleSchema
    );
  }

  public updateSchedule(
    deviceId: string,
    scheduleId: string,
    payload: CreateScheduleRequest
  ): Promise<Schedule> {
    return this.http.request(
      `/devices/${encodeURIComponent(deviceId)}/schedules/${encodeURIComponent(scheduleId)}`,
      scheduleSchema,
      {
        method: 'PUT',
        body: payload,
      }
    );
  }

  public deleteSchedule(deviceId: string, scheduleId: string): Promise<void> {
    return this.http.requestVoid(
      `/devices/${encodeURIComponent(deviceId)}/schedules/${encodeURIComponent(scheduleId)}`,
      {
        method: 'DELETE',
      }
    );
  }

  public listMeasurements(
    deviceId: string,
    params?: ListMeasurementsParams
  ): Promise<Measurement[]> {
    const qs = buildQuery({
      from: params?.from,
      to: params?.to,
      limit: params?.limit,
    });
    return this.http.request(
      `/devices/${encodeURIComponent(deviceId)}/measurements${qs}`,
      measurementListSchema
    );
  }

  public listEvents(
    deviceId: string,
    params?: ListEventsParams
  ): Promise<SystemEvent[]> {
    const qs = buildQuery({
      limit: params?.limit,
      offset: params?.offset,
    });
    return this.http.request(
      `/devices/${encodeURIComponent(deviceId)}/events${qs}`,
      systemEventListSchema
    );
  }

  public listHistory(
    deviceId: string,
    params?: ListHistoryParams
  ): Promise<HistoryResponse> {
    const qs = buildQuery({
      limit: params?.limit,
      offset: params?.offset,
      from: params?.from,
      to: params?.to,
    });
    return this.http.request(
      `/devices/${encodeURIComponent(deviceId)}/history${qs}`,
      historyResponseSchema,
      {
        transformResponse: (json) => normalizeHistoryResponse(json, deviceId),
      }
    );
  }
}
