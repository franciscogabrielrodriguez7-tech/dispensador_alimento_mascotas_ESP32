import type { components } from '@/types/generated/openapi';
import type {
  Device,
  DeviceConfig,
  FeedingOrder,
  LoginRequest,
  LoginResponse,
  Measurement,
  Schedule,
  SystemEvent,
  User,
} from './api';

type AssertAssignable<T, _U extends T> = true;

// Compile-time assertions guaranteeing domain types stay aligned with openapi.yaml
export type _CheckLoginRequest = AssertAssignable<
  components['schemas']['LoginRequest'],
  LoginRequest
>;
export type _CheckLoginResponse = AssertAssignable<
  components['schemas']['LoginResponse'],
  LoginResponse
>;
export type _CheckUser = AssertAssignable<components['schemas']['User'], User>;
export type _CheckDevice = AssertAssignable<
  components['schemas']['Device'],
  Device
>;
export type _CheckDeviceConfig = AssertAssignable<
  components['schemas']['DeviceConfig'],
  DeviceConfig
>;
export type _CheckFeedingOrder = AssertAssignable<
  components['schemas']['FeedingOrder'],
  FeedingOrder
>;
export type _CheckSchedule = AssertAssignable<
  components['schemas']['Schedule'],
  Schedule
>;
export type _CheckMeasurement = AssertAssignable<
  components['schemas']['Measurement'],
  Measurement
>;
export type _CheckSystemEvent = AssertAssignable<
  components['schemas']['Event'],
  SystemEvent
>;
