# API Contract — Automatic Pet Food Dispenser

**Version:** 1.0.0  
**Status:** Approved  
**Date:** 2026-12-17

---

## 1. Architecture Overview

Three independent components communicate through a single REST API over HTTPS:

```
Frontend (browser)
      |  HTTPS / JSON
      v
  Backend API  <------- HTTPS / JSON -------  ESP32 Firmware
      |
  Database
```

### Communication model

| Direction | Protocol | Initiator | Notes |
|---|---|---|---|
| Frontend → Backend | HTTPS REST | Frontend | Standard web client |
| Backend → Frontend | HTTPS REST (request/response) | Frontend | No server-push in v1 |
| ESP32 → Backend | HTTPS REST | ESP32 | Polling + POST for state/results |
| Backend → ESP32 | — | — | The backend never opens connections to the ESP32 |

The ESP32 always initiates communication. The backend never pushes data to the device. All ESP32 endpoints are therefore "pull" from the device's perspective.

---

## 2. Actors and Responsibilities

### Frontend
- Presents UI to the user.
- Authenticates users via the backend.
- Creates manual feeding orders.
- Manages schedules.
- Reads device status, food level, and history.
- Displays diagnostic information.
- **Does not control hardware directly.**

### Backend
- Authenticates and authorises users and devices.
- Accepts and validates feeding orders and schedule changes.
- Manages order lifecycle (state machine).
- Provides device configuration as an authoritative source.
- Receives and persists state reports, measurement readings, and operation records from the ESP32.
- Exposes history and diagnostic data to the frontend.
- **Does not control hardware directly.**

### ESP32 Firmware
- Polls the backend for pending orders and configuration updates.
- Executes valid feeding orders by controlling the servo.
- Reads food level from the HC-SR04 sensor.
- Reads local time from the DS1302 RTC.
- Executes local schedules independently of network availability.
- Reports results, diagnostics, and measurements to the backend.
- Maintains a local copy of configuration in NVS.
- **Never exposes an HTTP server endpoint in v1.**

---

## 3. API Resources

### 3.1 Authentication

| Resource | Purpose |
|---|---|
| `POST /auth/login` | User login; returns access token + refresh token |
| `POST /auth/refresh` | Refresh an access token |
| `POST /auth/logout` | Revoke the current session |
| `POST /auth/device/token` | Device credential exchange; returns device access token |

User tokens and device tokens are issued separately. The ESP32 uses a device-specific API key (provisioned at registration) to obtain a short-lived device token. It never uses user credentials.

### 3.2 Users

| Resource | Purpose |
|---|---|
| `GET /users/me` | Get the authenticated user's profile |
| `PATCH /users/me` | Update profile fields |

User management (admin operations) is out of scope for v1.

### 3.3 Devices

| Resource | Purpose |
|---|---|
| `POST /devices` | Register a new device (user-initiated) |
| `GET /devices` | List devices belonging to the authenticated user |
| `GET /devices/{deviceId}` | Get device details and current status |
| `DELETE /devices/{deviceId}` | Remove device association |

### 3.4 Device Status (reported by ESP32)

| Resource | Purpose |
|---|---|
| `PUT /devices/{deviceId}/status` | ESP32 reports its current state, sensor reading, RTC status, Wi-Fi, firmware version |

This is a full-replace of the latest status record. The backend timestamps its receipt.

### 3.5 Configuration

| Resource | Purpose |
|---|---|
| `GET /devices/{deviceId}/config` | Retrieve the current configuration for a device |
| `PUT /devices/{deviceId}/config` | Replace the device configuration (user or admin) |
| `GET /devices/{deviceId}/config/version` | Lightweight check: returns only the config version number and updated_at |

The ESP32 polls the version endpoint to decide whether to fetch the full config, reducing bandwidth.

### 3.6 Feeding Orders

| Resource | Purpose |
|---|---|
| `POST /devices/{deviceId}/orders` | Create a manual feeding order |
| `GET /devices/{deviceId}/orders` | List orders (with status filter, pagination) |
| `GET /devices/{deviceId}/orders/{orderId}` | Get a specific order and its current state |
| `DELETE /devices/{deviceId}/orders/{orderId}` | Cancel a pending order (before it is accepted by the device) |

### 3.7 Order Acknowledgement (called by ESP32)

| Resource | Purpose |
|---|---|
| `GET /devices/{deviceId}/orders/pending` | ESP32 polls for the next pending order |
| `POST /devices/{deviceId}/orders/{orderId}/accept` | ESP32 declares it will execute the order |
| `POST /devices/{deviceId}/orders/{orderId}/result` | ESP32 reports the execution result |

### 3.8 Schedules

| Resource | Purpose |
|---|---|
| `POST /devices/{deviceId}/schedules` | Create a recurring schedule |
| `GET /devices/{deviceId}/schedules` | List all schedules |
| `GET /devices/{deviceId}/schedules/{scheduleId}` | Get a specific schedule |
| `PUT /devices/{deviceId}/schedules/{scheduleId}` | Replace a schedule |
| `DELETE /devices/{deviceId}/schedules/{scheduleId}` | Delete a schedule |
| `GET /devices/{deviceId}/schedules/sync` | ESP32 fetches the full schedule list (versioned) |

### 3.9 Measurements

| Resource | Purpose |
|---|---|
| `POST /devices/{deviceId}/measurements` | ESP32 posts a sensor measurement batch |
| `GET /devices/{deviceId}/measurements` | Frontend queries measurement history |

### 3.10 Events and History

| Resource | Purpose |
|---|---|
| `GET /devices/{deviceId}/history` | Paginated list of feeding events (manual + scheduled) |
| `GET /devices/{deviceId}/events` | Paginated list of system events (resets, diagnostics, errors) |
| `POST /devices/{deviceId}/events` | ESP32 posts a system event (reset, interrupted operation, diagnostic) |

---

## 4. Order Lifecycle (State Machine)

### States

| State | Description | Terminal |
|---|---|---|
| `pending` | Order created by frontend; awaiting device pickup | No |
| `accepted` | ESP32 has acknowledged the order; will execute | No |
| `executing` | ESP32 has opened the servo | No |
| `completed` | Servo closed; cycle finished normally | Yes |
| `failed` | Cycle started but servo command was rejected or sensor blocked it | Yes |
| `interrupted` | Power loss or reset occurred during execution | Yes |
| `expired` | Order was not picked up by the device within the expiry window | Yes |
| `cancelled` | Explicitly cancelled by the user before acceptance | Yes |
| `rejected` | ESP32 refused the order (e.g., cycle already active, tank empty) | Yes |

### Transitions

```
[frontend] POST /orders          → pending
[device]   GET /orders/pending   → (read only; state unchanged)
[device]   POST /accept          → pending → accepted
[device]   POST /result (ok)     → accepted or executing → completed
[device]   POST /result (failed) → accepted or executing → failed
[device]   POST /result (interrupted) → accepted or executing → interrupted
[device]   POST /result (rejected)    → accepted → rejected
[backend]  expiry timer          → pending → expired   (if not accepted within TTL)
[frontend] DELETE /orders/{id}   → pending → cancelled (only while pending)
```

### Idempotency

- Each order has a unique `orderId` (UUID v4) assigned by the backend at creation.
- The ESP32 includes `orderId` in every result POST.
- If the backend receives a duplicate result for the same `orderId`, it returns `200 OK` with the existing record and does not update state.
- The frontend uses the `Idempotency-Key` header when creating orders to prevent double-submission from retries.

### Order expiry

- Manual orders expire if not accepted by the device within a configurable TTL (default: 5 minutes, minimum: 1 minute, maximum: 60 minutes).
- An expired order is never executed. If the device picks up an expired order, the backend returns `410 Gone` on the accept call, and the device discards it.
- The expiry TTL is a backend-side configuration, not sent to the device.

### Critical rule: no automatic re-execution after interruption

If the ESP32 restarts during a dispensing cycle:
1. It records the operation as INTERRUPTED in local NVS.
2. It commands the servo to the closed angle during boot.
3. It reports the interrupted operation to the backend via `POST /events`.
4. It does NOT pick up and re-execute the same order.
5. The backend marks the order as `interrupted`.

---

## 5. Configuration Resource

### Remote configuration scope

The backend stores and distributes configuration parameters that are safe to manage remotely. Some parameters are exclusively internal to the hardware and are not surfaced through the API.

**Remotely configurable (via API):**

```
servo:
  closedAngle     (int, degrees, 0–180)
  openAngle       (int, degrees, 0–180)
  openDuration    (float, seconds, 0.1–30.0)
  minAngle        (int, degrees, 0–180)
  maxAngle        (int, degrees, 0–180)

sensor:
  fullDistance    (float, cm)
  lowDistance     (float, cm)
  emptyDistance   (float, cm)
  minValidDist    (float, cm)
  maxValidDist    (float, cm)
  numSamples      (int, 1–20)
  minValidSamples (int, 1–numSamples)
  sampleInterval  (int, ms, 10–500)
  measureTimeout  (int, ms, 100–5000)

rtc:
  timezoneOffset  (int, minutes from UTC, -840 to +840)

connectivity:
  reconnectInterval (int, ms, 5000–300000)
  statusReportInterval (int, ms, 10000–3600000)
  configPollInterval   (int, ms, 10000–3600000)
  orderPollInterval    (int, ms, 1000–60000)
```

**Not in the API (hardware-internal only):**
- GPIO pin assignments.
- NVS namespace names.
- Internal firmware timing constants.

### Versioning and conflict resolution

- Every configuration resource carries a `version` (monotonically increasing integer) and `updatedAt` (ISO 8601 UTC).
- The ESP32 stores the last-applied `version` in NVS.
- On each poll, the ESP32 compares its stored version against the backend's `configVersion`. If the backend version is higher, it fetches and applies the full config.
- If the ESP32 is offline when the backend config changes, it applies the update on the next successful poll.
- The ESP32 never sends its local config to the backend as an authoritative source. The backend's config always wins on reconnection.

---

## 6. Schedule Resource

### Schedule definition

A schedule defines a recurring feeding event:

```json
{
  "scheduleId": "uuid",
  "deviceId": "uuid",
  "label": "Morning feed",
  "enabled": true,
  "hour": 8,
  "minute": 0,
  "daysOfWeek": [1, 2, 3, 4, 5],
  "openDuration": 2.5,
  "createdAt": "2026-12-17T10:00:00Z",
  "updatedAt": "2026-12-17T10:00:00Z",
  "version": 3
}
```

- `daysOfWeek`: 0 = Sunday, 1 = Monday, …, 6 = Saturday (ISO 8601 weekday numbering not used to match RTC conventions).
- `openDuration`: overrides the global default for this schedule.
- `enabled`: disabled schedules are synced to the device but not executed.

### Offline execution

- The ESP32 stores the full schedule list in NVS.
- It executes enabled schedules using the DS1302 RTC for local time, without needing network access.
- If the RTC is halted or its datetime is implausible (year outside 2024–2099), the device logs a warning and skips scheduled execution until the RTC is corrected.

### Sync mechanism

- The ESP32 polls `GET /devices/{deviceId}/schedules/sync`, which returns the full schedule list plus a `scheduleVersion`.
- If `scheduleVersion` differs from the locally stored version, the device replaces its local schedule list atomically.
- Deletions are propagated by their absence from the list (not by a tombstone).
- If a schedule is deleted while the device is offline, it disappears from the next full sync response.

---

## 7. Device Status Report

The ESP32 sends a status report on every status poll cycle. This is a PUT (replace, not partial update):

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

**Servo status note:** The firmware reports `INITIALIZED` (command sent) rather than `RESPONDING` (physically confirmed), because no position sensor exists. The API contract preserves this distinction. The backend stores what the firmware reports; the frontend must display it accurately.

---

## 8. Security Design

### User authentication
- JSON Web Tokens (JWT): short-lived access token (15 min) + long-lived refresh token (30 days, stored as HttpOnly cookie).
- Refresh tokens are stored server-side (revocable).
- All endpoints require a valid Bearer token except `/auth/login` and `/auth/device/token`.

### Device authentication
- Each device is provisioned with a unique `deviceApiKey` (high-entropy random string, 32+ bytes) at registration time.
- The device exchanges this key for a short-lived device access token via `POST /auth/device/token`.
- Device tokens expire every 1 hour; the firmware re-exchanges automatically.
- The `deviceApiKey` is stored in ESP32 NVS. It is never transmitted in URLs or log output.
- Device tokens are scoped: they can only access endpoints for their own `deviceId`.

### Authorization rules
- A user can only access devices associated with their account.
- A device token can only read/write resources for its own `deviceId`.
- Cross-device access is never permitted.

### Input validation
- All fields are validated against schema constraints (types, ranges, lengths) before processing.
- Unknown fields are rejected (strict schema mode).
- Request body size limit: 64 KB for all endpoints.
- Rate limiting: 60 requests/minute per user token; 120 requests/minute per device token.

### Transport security
- HTTPS required in production. HTTP is only permitted on localhost for local development.
- TLS 1.2 minimum. TLS 1.3 preferred.

### Secret handling
- API keys, device keys, and JWT secrets are never stored in source code.
- They are injected via environment variables or a secrets manager.
- Logs must never contain tokens, passwords, or keys.

---

## 9. Synchronisation and Offline Behaviour

### ESP32 polling intervals (from config, with defaults)

| Poll target | Default interval | Purpose |
|---|---|---|
| Order poll | 10 s | Pick up pending manual orders |
| Config version check | 60 s | Detect config changes |
| Status report | 30 s | Send current state to backend |
| Schedule sync | 300 s | Refresh schedule list |

All intervals are configurable via the device config and stored in NVS.

### Reconnection behaviour

1. After Wi-Fi is restored, the ESP32 completes in-flight local operations (active dispensing cycle) before resuming communication.
2. It first reports any pending events (INTERRUPTED operations, diagnostics).
3. Then it fetches config version and schedules.
4. Then it resumes order polling.

### Stale order prevention

- Manual orders have an expiry TTL enforced by the backend.
- When the ESP32 reconnects and polls `/orders/pending`, any returned order is checked against `expiresAt` before acceptance.
- If `expiresAt` is in the past, the device skips the order and the backend returns `410 Gone` on the accept call.

### Duplicate prevention on reconnect

- The ESP32 stores the last-submitted `orderId` in NVS before executing it.
- If a result POST fails (network error), the firmware retries with the same `orderId` and `resultId`.
- The backend deduplicates by `orderId`; a second result for the same order returns the existing record.

---

## 10. Error Responses

All error responses use a consistent envelope:

```json
{
  "error": {
    "code": "ORDER_ALREADY_ACCEPTED",
    "message": "The order has already been accepted by the device.",
    "details": {}
  }
}
```

### Standard error codes

| HTTP Status | Error Code | Meaning |
|---|---|---|
| 400 | VALIDATION_ERROR | Schema or range validation failed |
| 401 | UNAUTHORIZED | Missing or invalid token |
| 403 | FORBIDDEN | Token valid but insufficient permission |
| 404 | NOT_FOUND | Resource does not exist |
| 409 | CONFLICT | State conflict (e.g., order already accepted) |
| 410 | ORDER_EXPIRED | Order TTL elapsed; device must discard |
| 422 | UNPROCESSABLE | Valid JSON but business logic violation |
| 429 | RATE_LIMITED | Too many requests |
| 500 | INTERNAL_ERROR | Backend fault |

---

## 11. Versioning

- API version is communicated via URL prefix: `/api/v1/`.
- Breaking changes require a new major version.
- Additive changes (new optional fields, new endpoints) are non-breaking and do not change the major version.
- The `API_CHANGELOG.md` tracks all changes.
