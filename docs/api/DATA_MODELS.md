# Data Models

**Version:** 1.0.0

This document defines the data structures exchanged through the API. It describes transport models (what travels over the wire) separately from persistence concerns. The contract does not impose a database engine, ORM, or schema.

---

## Conventions

- All timestamps are ISO 8601 UTC strings: `"2026-12-17T14:30:00Z"`.
- All identifiers are UUID v4 strings.
- Distances are in centimetres (float).
- Durations are in seconds (float) unless noted otherwise.
- Angles are in degrees (integer).
- `null` is not used for missing optional fields; absent fields are simply omitted.

---

## 1. User

```json
{
  "userId": "550e8400-e29b-41d4-a716-446655440000",
  "email": "user@example.com",
  "displayName": "Gabriel",
  "createdAt": "2026-01-01T00:00:00Z"
}
```

| Field | Type | Required | Notes |
|---|---|---|---|
| userId | string (UUID) | Yes | Assigned by backend |
| email | string | Yes | Unique; used for login |
| displayName | string | Yes | 1–100 chars |
| createdAt | string (ISO 8601) | Yes | Read-only |

---

## 2. Device

```json
{
  "deviceId": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "ownerId": "550e8400-e29b-41d4-a716-446655440000",
  "label": "Living room dispenser",
  "firmwareVersion": "1.0.0",
  "registeredAt": "2026-12-01T10:00:00Z",
  "lastSeenAt": "2026-12-17T14:30:00Z",
  "connectionStatus": "online",
  "operationalState": "IDLE",
  "configVersion": 5,
  "scheduleVersion": 2
}
```

| Field | Type | Required | Notes |
|---|---|---|---|
| deviceId | string (UUID) | Yes | Assigned by backend at registration |
| ownerId | string (UUID) | Yes | References User.userId |
| label | string | Yes | 1–100 chars; user-defined name |
| firmwareVersion | string | No | Reported by device; null if never connected |
| registeredAt | string (ISO 8601) | Yes | Read-only |
| lastSeenAt | string (ISO 8601) | No | Updated on every status report |
| connectionStatus | string enum | Yes | `online`, `offline` |
| operationalState | string enum | Yes | `IDLE`, `MEASURING`, `OPENING`, `HOLDING`, `CLOSING`, `FAILED` |
| configVersion | integer | Yes | Last config version applied by device |
| scheduleVersion | integer | Yes | Last schedule version applied by device |

---

## 3. Device Status (reported by ESP32)

```json
{
  "firmwareVersion": "1.0.0",
  "uptime": 3600,
  "wifiRssi": -65,
  "foodLevel": "LOW",
  "distanceCm": 12.4,
  "sensorStatus": "RESPONDING",
  "servoStatus": "INITIALIZED",
  "rtcStatus": "RESPONDING",
  "rtcDatetime": "2026-12-17T14:30:00",
  "storageStatus": "RESPONDING",
  "lastResetReason": "POWERON",
  "operationalState": "IDLE",
  "configVersion": 5,
  "scheduleVersion": 2
}
```

| Field | Type | Enum values / Notes |
|---|---|---|
| firmwareVersion | string | Semantic version string |
| uptime | integer | Seconds since last boot |
| wifiRssi | integer | dBm; negative integer |
| foodLevel | string | `AVAILABLE`, `LOW`, `EMPTY`, `UNKNOWN` |
| distanceCm | float | Last measured distance; null if sensor failed |
| sensorStatus | string | `RESPONDING`, `FAILED` |
| servoStatus | string | `INITIALIZED` only — no position confirmation |
| rtcStatus | string | `RESPONDING`, `FAILED` |
| rtcDatetime | string | Local datetime string from RTC (no timezone suffix); null if RTC failed |
| storageStatus | string | `RESPONDING`, `FAILED` |
| lastResetReason | string | `POWERON`, `SW_RESET`, `WATCHDOG`, `PANIC`, `BROWNOUT`, `UNKNOWN` |
| operationalState | string | Current DispenserController state |
| configVersion | integer | Version of config currently active on device |
| scheduleVersion | integer | Version of schedule list currently active on device |

---

## 4. Device Configuration

### Request/response body

```json
{
  "version": 5,
  "updatedAt": "2026-12-17T10:00:00Z",
  "servo": {
    "closedAngle": 0,
    "openAngle": 90,
    "openDuration": 2.5,
    "minAngle": 0,
    "maxAngle": 180
  },
  "sensor": {
    "fullDistance": 3.0,
    "lowDistance": 10.0,
    "emptyDistance": 18.0,
    "minValidDist": 2.0,
    "maxValidDist": 25.0,
    "numSamples": 5,
    "minValidSamples": 3,
    "sampleInterval": 50,
    "measureTimeout": 2000
  },
  "rtc": {
    "timezoneOffset": -300
  },
  "connectivity": {
    "reconnectInterval": 15000,
    "statusReportInterval": 30000,
    "configPollInterval": 60000,
    "orderPollInterval": 10000
  }
}
```

**Important:** All angle values and distance thresholds are marked PROVISIONAL in the firmware. The API contract does not assign calibrated values — those are determined by physical testing and stored in the backend by the user.

### Config version endpoint (lightweight)

```json
{
  "version": 5,
  "updatedAt": "2026-12-17T10:00:00Z"
}
```

---

## 5. Feeding Order

### Create request (frontend → backend)

```json
{
  "openDuration": 2.5
}
```

The `Idempotency-Key` header (UUID) must be included by the frontend to prevent double-submission.

### Full order object (backend response)

```json
{
  "orderId": "7f3d1234-ab56-7890-cdef-123456789abc",
  "deviceId": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "createdBy": "550e8400-e29b-41d4-a716-446655440000",
  "source": "manual",
  "openDuration": 2.5,
  "status": "pending",
  "createdAt": "2026-12-17T14:30:00Z",
  "expiresAt": "2026-12-17T14:35:00Z",
  "acceptedAt": null,
  "executedAt": null,
  "completedAt": null,
  "result": null,
  "rejectionReason": null
}
```

| Field | Type | Notes |
|---|---|---|
| orderId | string (UUID) | Assigned by backend |
| deviceId | string (UUID) | Target device |
| createdBy | string (UUID) | userId who created it |
| source | string | `manual` or `scheduled` |
| openDuration | float | Seconds; 0.1–30.0 |
| status | string | See order state machine |
| createdAt | ISO 8601 | Read-only |
| expiresAt | ISO 8601 | Set by backend based on TTL config |
| acceptedAt | ISO 8601 or null | Set when device accepts |
| executedAt | ISO 8601 or null | Set when device starts opening |
| completedAt | ISO 8601 or null | Set when terminal state reached |
| result | string or null | `completed`, `failed`, `interrupted`, `rejected`, `expired`, `cancelled` |
| rejectionReason | string or null | Only set if result = `rejected` |

---

## 6. Order Result (posted by ESP32)

```json
{
  "orderId": "7f3d1234-ab56-7890-cdef-123456789abc",
  "resultId": "9a8b7c6d-5e4f-3a2b-1c0d-ef9876543210",
  "result": "completed",
  "executedAt": "2026-12-17T14:30:05",
  "completedAt": "2026-12-17T14:30:08",
  "openDurationActual": 2.5,
  "rejectionReason": null,
  "foodLevelAtExecution": "AVAILABLE",
  "distanceCmAtExecution": 5.2
}
```

| Field | Notes |
|---|---|
| orderId | Must match the order being reported |
| resultId | UUID assigned by ESP32; used for backend deduplication |
| result | `completed`, `failed`, `interrupted`, `rejected` |
| executedAt | Local RTC datetime string when servo opened (null if RTC failed) |
| completedAt | Local RTC datetime string when servo closed or failure detected |
| openDurationActual | The duration the servo was commanded open (may differ from requested if interrupted) |
| rejectionReason | `FOOD_EMPTY`, `SENSOR_INVALID`, `CYCLE_ACTIVE`, `ORDER_EXPIRED`, `SERVO_FAULT` |
| foodLevelAtExecution | Food level reading taken before execution |
| distanceCmAtExecution | Distance reading taken before execution |

---

## 7. Schedule

```json
{
  "scheduleId": "b2c3d4e5-f6a7-8901-bcde-f12345678901",
  "deviceId": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "label": "Morning feed",
  "enabled": true,
  "hour": 8,
  "minute": 0,
  "daysOfWeek": [1, 2, 3, 4, 5],
  "openDuration": 2.5,
  "createdAt": "2026-12-01T09:00:00Z",
  "updatedAt": "2026-12-15T12:00:00Z"
}
```

| Field | Type | Constraints |
|---|---|---|
| scheduleId | string (UUID) | Assigned by backend |
| label | string | 1–100 chars |
| enabled | boolean | Disabled schedules are synced but not executed |
| hour | integer | 0–23 |
| minute | integer | 0–59 |
| daysOfWeek | array of integers | 0=Sunday … 6=Saturday; 1–7 elements |
| openDuration | float | 0.1–30.0 seconds |

### Schedule sync response (for ESP32)

```json
{
  "scheduleVersion": 7,
  "schedules": [ /* array of schedule objects above */ ]
}
```

---

## 8. Measurement

```json
{
  "measurementId": "c3d4e5f6-a7b8-9012-cdef-234567890123",
  "deviceId": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "recordedAt": "2026-12-17T14:30:00",
  "distanceCm": 12.4,
  "foodLevel": "LOW",
  "valid": true,
  "sensorError": null
}
```

The ESP32 may batch multiple measurements in a single POST:

```json
{
  "measurements": [ /* array of measurement objects */ ]
}
```

---

## 9. Event / Diagnostic

```json
{
  "eventId": "d4e5f6a7-b8c9-0123-def0-345678901234",
  "deviceId": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "eventType": "INTERRUPTED_OPERATION",
  "occurredAt": "2026-12-17T14:25:00",
  "severity": "WARN",
  "details": {
    "orderId": "7f3d1234-ab56-7890-cdef-123456789abc",
    "resetReason": "BROWNOUT"
  }
}
```

| eventType | Severity | Description |
|---|---|---|
| `BOOT` | INFO | Device started |
| `RESET` | WARN | Unexpected reset |
| `INTERRUPTED_OPERATION` | WARN | Dispensing cycle was interrupted |
| `SENSOR_FAILED` | ERROR | HC-SR04 did not produce valid readings at startup |
| `RTC_HALTED` | WARN | DS1302 oscillator was halted at startup |
| `STORAGE_FAILED` | ERROR | NVS could not be opened |
| `CONFIG_FALLBACK` | WARN | Loaded config failed validation; using defaults |
| `DISPENSE_BLOCKED` | INFO | Dispensing blocked due to food level or sensor state |

---

## 10. Pending Order (returned to ESP32)

```json
{
  "orderId": "7f3d1234-ab56-7890-cdef-123456789abc",
  "openDuration": 2.5,
  "expiresAt": "2026-12-17T14:35:00Z",
  "source": "manual"
}
```

If no pending order exists, the backend returns `200 OK` with `null`:

```json
{ "order": null }
```
