# Device Communication Guide — ESP32 Firmware

**Version:** 1.0.0-draft

This document is the definitive reference for how the ESP32 firmware communicates with the backend. Backend and firmware developers use it as the source of truth for the device-side API contract.

---

## 1. Communication Model

- The ESP32 always initiates HTTP requests. The backend never opens connections to the device.
- All communication uses HTTPS with JSON bodies.
- The base URL is configured in the firmware as part of `ConnectivityConfig`. It is not hardcoded.
- The device operates fully offline if the network is unavailable. Network operations resume automatically when connectivity is restored.

---

## 2. Device Authentication

### Provisioning

Each device receives a unique `deviceApiKey` (high-entropy string, minimum 32 bytes) when it is registered through the frontend. This key is stored in the firmware's NVS under a dedicated namespace and is never logged or transmitted in URLs.

### Token exchange

Before making any authenticated API call, the firmware obtains a short-lived device access token:

```
POST /api/v1/auth/device/token
Content-Type: application/json

{
  "deviceId": "<deviceId>",
  "apiKey": "<deviceApiKey>"
}

Response 200:
{
  "accessToken": "<JWT>",
  "expiresIn": 3600
}
```

The firmware stores the token in RAM (not NVS) and re-exchanges approximately 5 minutes before expiry.

### Using the token

All subsequent requests include:

```
Authorization: Bearer <accessToken>
```

A `401` response means the token has expired. The firmware re-exchanges immediately and retries the original request once.

---

## 3. Polling Loops

The firmware runs four independent non-blocking polling loops driven by `millis()`:

| Loop | Default interval | Endpoint |
|---|---|---|
| Order poll | 10 s | `GET /api/v1/devices/{deviceId}/orders/pending` |
| Config version check | 60 s | `GET /api/v1/devices/{deviceId}/config/version` |
| Status report | 30 s | `PUT /api/v1/devices/{deviceId}/status` |
| Schedule sync | 300 s | `GET /api/v1/devices/{deviceId}/schedules/sync` |

All intervals are stored in `ConnectivityConfig` in NVS and may be updated via the config endpoint.

**None of these loops block the main loop.** The firmware uses non-blocking HTTP (or queues the request to be sent on the next loop iteration) so that dispensing cycles are not interrupted by network activity.

---

## 4. Order Pickup Flow

```
1. GET /api/v1/devices/{deviceId}/orders/pending
   Headers: Authorization: Bearer <token>

   Response 200:
   { "order": null }              -- no pending order; do nothing
   { "order": { orderId, openDuration, expiresAt, source } }

2. If order received:
   a. Check expiresAt against current time (RTC or approximate millis-based estimate).
   b. If expired: skip. Do NOT POST /accept. Backend will mark it expired.
   c. If valid: check if a dispensing cycle is already active.
      - If active: skip (do not accept). Backend TTL will handle expiry.
      - If idle: proceed.

3. POST /api/v1/devices/{deviceId}/orders/{orderId}/accept
   Headers: Authorization: Bearer <token>
   Body: {} (empty)

   Response 200: order accepted
   Response 410: order expired; discard and do not execute
   Response 409: conflict (already accepted by another instance); discard

4. Store orderId in NVS (for idempotent result reporting).
5. Begin dispensing cycle (servo open → hold → close).
6. POST result (see Section 5).
```

---

## 5. Result Reporting Flow

After every dispensing cycle (manual or scheduled), the firmware reports the result:

```
POST /api/v1/devices/{deviceId}/orders/{orderId}/result
Authorization: Bearer <token>
Content-Type: application/json

{
  "orderId": "<uuid>",
  "resultId": "<uuid>",
  "result": "completed",
  "executedAt": "2026-12-17T14:30:05",
  "completedAt": "2026-12-17T14:30:08",
  "openDurationActual": 2.5,
  "rejectionReason": null,
  "foodLevelAtExecution": "AVAILABLE",
  "distanceCmAtExecution": 5.2
}
```

### Retry on network failure

- If the POST fails (network error or 5xx), the firmware retries up to 3 times with exponential backoff (5 s, 10 s, 20 s).
- Each retry uses the same `orderId` and `resultId`.
- If all retries fail, the result is queued in NVS and retried on the next successful network connection.
- The backend deduplicates by `orderId`; a second result for the same order returns the existing record without side effects.

### For scheduled feeds

The `orderId` for a scheduled execution is generated locally by the firmware (UUID v4) and is prefixed with the convention `"scheduled:"` in the `source` field of the event. The backend assigns a matching order record when it receives the result.

---

## 6. Status Reporting

```
PUT /api/v1/devices/{deviceId}/status
Authorization: Bearer <token>
Content-Type: application/json

{ /* full DeviceStatus object — see DATA_MODELS.md Section 3 */ }
```

This is a full replace of the device's latest status. The backend updates `lastSeenAt` and `connectionStatus` on receipt.

If the status PUT fails, the firmware does not retry it immediately (the next polling cycle will send fresh data). Status reports are not queued in NVS.

---

## 7. Config Sync Flow

```
1. GET /api/v1/devices/{deviceId}/config/version
   Response: { "version": 5, "updatedAt": "..." }

2. Compare to locally stored configVersion in NVS.
   If backend version == local version: do nothing.
   If backend version > local version: fetch full config.

3. GET /api/v1/devices/{deviceId}/config
   Response: full DeviceConfig object

4. Validate the received config (ConfigValidator).
   If valid: apply and persist to NVS; update stored configVersion.
   If invalid: reject, retain current config, log a WARN, POST event CONFIG_FALLBACK.
```

The firmware never pushes its local config to the backend. The backend's config is always authoritative.

---

## 8. Schedule Sync Flow

```
1. GET /api/v1/devices/{deviceId}/schedules/sync
   Response: { "scheduleVersion": 7, "schedules": [...] }

2. Compare scheduleVersion to locally stored value.
   If equal: do nothing.
   If different: atomically replace local schedule list in NVS; update version.

3. Deleted schedules are absent from the response. The firmware discards schedules
   not present in the new list.
```

---

## 9. Event Posting

The firmware posts events for notable conditions:

```
POST /api/v1/devices/{deviceId}/events
Authorization: Bearer <token>
Content-Type: application/json

{
  "eventType": "INTERRUPTED_OPERATION",
  "occurredAt": "2026-12-17T14:25:00",
  "severity": "WARN",
  "details": { "orderId": "...", "resetReason": "BROWNOUT" }
}
```

Events are posted:
- Immediately after boot (BOOT event).
- When an interrupted operation is detected on startup.
- On sensor failure, RTC failure, storage failure.
- When config fallback occurs.

If the POST fails, the event is queued in NVS (up to 20 events) and retried on the next connection.

---

## 10. Offline Behaviour

When Wi-Fi is unavailable:

| Function | Behaviour |
|---|---|
| Manual feeding | Only possible if an order was already accepted (accepted orders are stored locally) |
| Scheduled feeding | Executes normally using local schedule + RTC time |
| Config | Uses last-valid config from NVS |
| Results | Queued in NVS; posted on reconnection |
| Events | Queued in NVS; posted on reconnection |
| Status reports | Not sent; not queued |
| Order poll | Suspended |

**A manual order created by the frontend while the device is offline is never automatically executed when the device reconnects.** Either the TTL will have expired, or the device will check `expiresAt` and discard it.

---

## 11. Reset and Interruption Recovery

On every boot:

1. `esp_reset_reason()` is captured before any other initialisation.
2. NVS is checked for a PENDING `OperationRecord`.
3. If found: mark it INTERRUPTED, home the servo, POST an `INTERRUPTED_OPERATION` event (queued if offline).
4. The interrupted order is NOT re-executed.
5. If the result was not yet posted, queue it for the next network connection.

The backend receives the interrupted result and transitions the order to `interrupted` state. The frontend displays this to the user.

---

## 12. HTTP Client Implementation Notes

These are constraints for the firmware developer implementing the HTTP client:

- Use a non-blocking HTTP client (or run requests in a state-machine pattern).
- Do not block the main loop for more than a few milliseconds during a network call.
- If a request takes longer than 10 s, abort it and log a timeout.
- Always close the connection after each request to avoid socket leaks on the ESP32.
- Validate the Content-Type of responses before parsing JSON.
- Reject responses larger than 32 KB.
- Do not follow redirects automatically; log and treat as an error.
