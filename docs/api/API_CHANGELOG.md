# API Changelog

---

## [1.0.0] — 2026-12-17

### Decisions approved

Six proposed decisions approved by the project owner (PD-001 → AD-011 through PD-006 → AD-016):

| Decision | What it establishes |
|---|---|
| **AD-011** (ex PD-001) | Manual orders expire after **5 minutes** if not accepted by the device. Prevents stale orders from executing after a long offline period. Configurable per backend instance between 1 and 60 minutes. |
| **AD-012** (ex PD-002) | Device access tokens last **1 hour**. The firmware re-exchanges automatically ~5 minutes before expiry, balancing security exposure against re-exchange overhead. |
| **AD-013** (ex PD-003) | Up to **20 events** are queued in NVS while the device is offline. When the queue is full, the oldest entry is overwritten. Keeps NVS usage within the namespace budget without adding a filesystem dependency. |
| **AD-014** (ex PD-004) | **Scheduled feedings create backend order records retroactively**: the backend creates the order record when the device posts the result, using the device-generated `orderId` and `source: "scheduled"`. Avoids the need for a future-event queue on the backend. |
| **AD-015** (ex PD-005) | Device tokens are **rate-limited at 120 req/min**. Normal operation uses ~6 req/min; 120 provides 20× headroom for reconnection bursts. |
| **AD-016** (ex PD-006) | **Wi-Fi credentials live only in device NVS** and are never transmitted through the API. Provisioned once via serial command during device setup. Eliminates interception risk and avoids storing network passwords on the backend. |

### Status change

Contract status promoted from `1.0.0-draft` to `1.0.0`. No pending decisions remain. No breaking changes.

---

## [1.0.0-draft] — 2026-12-17

### Initial draft

- First version of the API contract.
- Covers authentication (user and device), devices, configuration, feeding orders, schedules, measurements, events, and history.
- Derived from the approved firmware spec (`firmware-foundation-and-hardware-diagnostics`) and confirmed hardware (DS1302 RTC, HC-SR04, SG90 servo, ESP32 DevKit V1).
- Order state machine defined: pending → accepted → executing → completed / failed / interrupted / expired / cancelled / rejected.
- Idempotency via `Idempotency-Key` header (frontend) and `resultId` field (device).
- Six proposed decisions pending user approval (PD-001 through PD-006).

---

## Versioning Policy

- **MAJOR** version increment: breaking change to any existing endpoint, schema, or state.
- **MINOR** version increment: new endpoint, new optional field, new non-breaking state.
- **PATCH** version increment: documentation corrections, clarifications, no behaviour change.
- All changes logged here with the date, change type, and affected resources.
- API version is surfaced in the URL prefix: `/api/v1/`.
