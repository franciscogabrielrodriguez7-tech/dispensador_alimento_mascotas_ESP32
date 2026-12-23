import { z } from 'zod';

export const loginRequestSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Ingresa tu correo electrónico.')
    .email('Ingresa un correo electrónico válido.'),
  password: z
    .string()
    .min(8, 'La contraseña debe tener al menos 8 caracteres.'),
});

export const loginResponseSchema = z.object({
  accessToken: z.string().min(1),
  expiresIn: z.number().int().positive(),
});

export const userSchema = z.object({
  userId: z.string().uuid(),
  email: z.string().email(),
  displayName: z.string().min(1).max(100),
  createdAt: z.string(),
});

export const userPatchSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, 'El nombre no puede estar vacío.')
    .max(100, 'Máximo 100 caracteres.'),
});

export const deviceSchema = z.object({
  deviceId: z.string().uuid(),
  ownerId: z.string().uuid(),
  label: z.string().min(1).max(100),
  firmwareVersion: z.string().nullable().optional(),
  registeredAt: z.string(),
  lastSeenAt: z.string().nullable().optional(),
  connectionStatus: z.enum(['online', 'offline']),
  operationalState: z.enum([
    'IDLE',
    'MEASURING',
    'OPENING',
    'HOLDING',
    'CLOSING',
    'FAILED',
    'UNKNOWN',
  ]),
  configVersion: z.number().int().min(0),
  scheduleVersion: z.number().int().min(0),
  lastFoodLevel: z.enum(['AVAILABLE','LOW','EMPTY','UNKNOWN']).nullable().optional(),
  lastDistanceCm: z.number().nullable().optional(),
});

export const deviceListSchema = z.array(deviceSchema);

export const deviceRegistrationRequestSchema = z.object({
  label: z
    .string()
    .trim()
    .min(1, 'Ingresa un nombre para el dispensador.')
    .max(100, 'Máximo 100 caracteres.'),
});

export const deviceRegistrationResponseSchema = z.object({
  deviceId: z.string().uuid(),
  label: z.string().min(1).max(100),
  deviceApiKey: z.string().min(1),
});

export const servoConfigSchema = z
  .object({
    closedAngle: z.number().int().min(0).max(180),
    openAngle: z.number().int().min(0).max(180),
    openDuration: z.number().min(0.1).max(30.0),
    minAngle: z.number().int().min(0).max(180),
    maxAngle: z.number().int().min(0).max(180),
  })
  .refine((v) => v.minAngle <= v.maxAngle, {
    message: 'El ángulo mínimo no puede superar el ángulo máximo.',
    path: ['minAngle'],
  })
  .refine((v) => v.closedAngle >= v.minAngle && v.closedAngle <= v.maxAngle, {
    message: 'El ángulo cerrado debe estar dentro de los límites del servo.',
    path: ['closedAngle'],
  })
  .refine((v) => v.openAngle >= v.minAngle && v.openAngle <= v.maxAngle, {
    message: 'El ángulo abierto debe estar dentro de los límites del servo.',
    path: ['openAngle'],
  });

export const sensorConfigSchema = z
  .object({
    fullDistance: z.number().min(0),
    lowDistance: z.number().min(0),
    emptyDistance: z.number().min(0),
    minValidDist: z.number().min(0),
    maxValidDist: z.number().min(0),
    numSamples: z.number().int().min(1).max(20),
    minValidSamples: z.number().int().min(1),
    sampleInterval: z.number().int().min(10).max(500),
    measureTimeout: z.number().int().min(100).max(5000),
  })
  .refine((v) => v.minValidSamples <= v.numSamples, {
    message: 'Las muestras mínimas válidas no pueden superar el total de muestras.',
    path: ['minValidSamples'],
  })
  .refine((v) => v.minValidDist < v.maxValidDist, {
    message: 'La distancia mínima válida debe ser menor que la máxima.',
    path: ['minValidDist'],
  })
  .refine((v) => v.fullDistance < v.lowDistance && v.lowDistance < v.emptyDistance, {
    message: 'Debe cumplirse: lleno < bajo < vacío (en cm).',
    path: ['lowDistance'],
  });

export const rtcConfigSchema = z.object({
  timezoneOffset: z.number().int().min(-840).max(840),
});

export const connectivityConfigSchema = z.object({
  reconnectInterval: z.number().int().min(5000).max(300000),
  statusReportInterval: z.number().int().min(10000).max(3600000),
  configPollInterval: z.number().int().min(10000).max(3600000),
  orderPollInterval: z.number().int().min(1000).max(60000),
  schedulePollInterval: z.number().int().min(30000).max(3600000),
});

export const deviceConfigUpdateSchema = z.object({
  servo: servoConfigSchema,
  sensor: sensorConfigSchema,
  rtc: rtcConfigSchema,
  connectivity: connectivityConfigSchema,
});

export const deviceConfigSchema = deviceConfigUpdateSchema.extend({
  version: z.number().int().min(1),
  updatedAt: z.string(),
});

export const createOrderRequestSchema = z.object({
  openDuration: z
    .number({ invalid_type_error: 'Ingresa una duración válida.' })
    .min(0.1, 'La duración mínima es 0.1 segundos.')
    .max(30.0, 'La duración máxima es 30.0 segundos.'),
});

export const feedingOrderSchema = z.object({
  orderId: z.string().uuid(),
  deviceId: z.string().uuid(),
  createdBy: z.string().uuid(),
  source: z.enum(['manual', 'scheduled']),
  openDuration: z.number(),
  status: z.enum([
    'pending',
    'accepted',
    'executing',
    'completed',
    'failed',
    'interrupted',
    'expired',
    'cancelled',
    'rejected',
  ]),
  createdAt: z.string(),
  expiresAt: z.string(),
  acceptedAt: z.string().nullable().optional(),
  executedAt: z.string().nullable().optional(),
  completedAt: z.string().nullable().optional(),
  result: z
    .enum(['completed', 'failed', 'interrupted', 'rejected', 'expired', 'cancelled'])
    .nullable()
    .optional(),
  rejectionReason: z
    .enum(['FOOD_EMPTY', 'SENSOR_INVALID', 'CYCLE_ACTIVE', 'ORDER_EXPIRED', 'SERVO_FAULT'])
    .nullable()
    .optional(),
});

export const orderListSchema = z.object({
  total: z.number().int().min(0),
  items: z.array(feedingOrderSchema),
});

export const createScheduleRequestSchema = z.object({
  label: z
    .string()
    .trim()
    .min(1, 'Ingresa un nombre para el horario.')
    .max(100, 'Máximo 100 caracteres.'),
  enabled: z.boolean(),
  hour: z.number().int().min(0).max(23),
  minute: z.number().int().min(0).max(59),
  daysOfWeek: z
    .array(z.number().int().min(0).max(6))
    .min(1, 'Selecciona al menos un día de la semana.')
    .max(7)
    .refine((days) => new Set(days).size === days.length, {
      message: 'No repitas días de la semana.',
    }),
  openDuration: z
    .number()
    .min(0.1, 'La duración mínima es 0.1 s.')
    .max(30.0, 'La duración máxima es 30.0 s.'),
});

export const scheduleSchema = createScheduleRequestSchema.extend({
  scheduleId: z.string().uuid(),
  deviceId: z.string().uuid(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const scheduleListSchema = z.array(scheduleSchema);

export const measurementSchema = z.object({
  measurementId: z.string().uuid(),
  deviceId: z.string().uuid(),
  recordedAt: z.string(),
  distanceCm: z.number().nullable().optional(),
  foodLevel: z.enum(['AVAILABLE', 'LOW', 'EMPTY', 'UNKNOWN']).nullable().optional(),
  valid: z.boolean(),
  sensorError: z
    .enum(['TIMEOUT', 'OUT_OF_RANGE', 'INSUFFICIENT_SAMPLES'])
    .nullable()
    .optional(),
});

export const measurementListSchema = z.array(measurementSchema);

export const systemEventSchema = z.object({
  eventId: z.string().uuid(),
  deviceId: z.string().uuid(),
  eventType: z.enum([
    'BOOT',
    'RESET',
    'INTERRUPTED_OPERATION',
    'SENSOR_FAILED',
    'RTC_HALTED',
    'STORAGE_FAILED',
    'CONFIG_FALLBACK',
    'DISPENSE_BLOCKED',
  ]),
  occurredAt: z.string().nullable().optional(),
  severity: z.enum(['INFO', 'WARN', 'ERROR']),
  details: z.record(z.unknown()).nullable().optional(),
  receivedAt: z.string(),
});

export const systemEventListSchema = z.array(systemEventSchema);

export const historyResponseSchema = z.object({
  total: z.number().int().min(0),
  items: z.array(feedingOrderSchema),
});

export const apiErrorBodySchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.record(z.unknown()).nullable().optional(),
  }),
});

export const themePreferencesSchema = z.object({
  animal: z.enum(['cat', 'dog']),
  coatTheme: z.enum([
    'cat-calico',
    'cat-gray-tabby',
    'cat-gray-white',
    'cat-bicolor',
    'dog-golden',
    'dog-yellow-lab',
    'dog-chocolate-lab',
    'dog-black-lab',
  ]),
  mode: z.enum(['auto', 'manual']),
  manual: z.object({
    spotIntensity: z.enum(['minimal', 'balanced', 'expressive']),
    surfaceTone: z.enum(['default', 'ivory', 'neutral', 'warm-sand']),
    actionTone: z.enum([
      'default',
      'charcoal',
      'terracotta',
      'honey-brown',
      'cocoa',
      'slate',
    ]),
  }),
});
