# API Architecture Decisions

**Version:** 1.0.0  
**Date:** 2026-12-17  
**Last updated:** 2026-12-17 (PD-001–PD-006 approved by project owner)

---

## Approved Decisions

These are derived directly from the approved firmware spec and confirmed hardware. They are not proposals.

### AD-001: ESP32 never exposes an HTTP server
The ESP32 always initiates HTTP connections. The backend never opens connections to the device. This eliminates the need for dynamic DNS, port forwarding, or static IPs on the device, and is robust to NAT and firewall environments typical of home Wi-Fi.

### AD-002: REST over HTTPS with JSON — no MQTT or WebSocket in v1
The firmware spec requires connectivity via Wi-Fi with API communication. REST polling is the simplest architecture that satisfies the requirements without introducing a broker (MQTT) or persistent connection management (WebSocket). Both alternatives are documented below.

### AD-003: Polling intervals configurable via device config
Polling intervals (order poll, config check, status report, schedule sync) are stored in `ConnectivityConfig` in NVS and updated via the config endpoint. This avoids hardcoded firmware values and allows the backend to tune device communication load.

### AD-004: Device and user authentication are strictly separate
The ESP32 authenticates with a device API key, not user credentials. User login tokens never reside on the device. This follows the principle of least privilege and allows device-level credential revocation without affecting user sessions.

### AD-005: Order TTL enforced by the backend
Manual orders expire server-side after a configurable TTL (default 5 min). This prevents stale orders from being executed when a device reconnects after a long offline period. The device also validates `expiresAt` before accepting an order.

### AD-006: Servo status reported as INITIALIZED, not RESPONDING
The firmware spec explicitly prohibits asserting physical servo position because no position sensor exists. The API contract preserves this: `servoStatus` can only be `INITIALIZED`. The frontend must display this accurately and not imply physical confirmation.

### AD-007: Interrupted operations are never automatically re-executed
If the device restarts during a dispensing cycle, the operation is marked INTERRUPTED. The device does not re-execute it. This is a hard safety rule from the firmware spec.

### AD-008: The system cannot report exact dispensed quantity
No measurement mechanism exists on the current hardware to verify how much food was actually dispensed. The API contract does not expose a "quantity dispensed" field. The frontend should not imply precision the hardware cannot provide.

### AD-009: Config version comparison on polling (not full config fetch every time)
The ESP32 polls a lightweight `/config/version` endpoint before deciding whether to fetch the full config. This minimises bandwidth and processing for the common case where config has not changed.

### AD-010: Schedule deletions propagated by absence (not tombstones)
When the device fetches the full schedule list, missing schedules are deleted locally. This is simpler than maintaining a tombstone list and is correct because the full list is the authoritative state.

### AD-011: Order expiry TTL default of 5 minutes
Manual orders created by the frontend expire after 5 minutes if not accepted by the device. The TTL is configurable per backend instance between 1 and 60 minutes. This prevents stale orders from executing when the device reconnects after a long offline period. The device also validates `expiresAt` before accepting any order.

### AD-012: Device token lifetime of 1 hour
Device access tokens (JWTs) expire after 1 hour. The firmware re-exchanges the token approximately 5 minutes before expiry. This limits exposure if a token is captured in transit while keeping re-exchange overhead negligible compared to the polling intervals.

### AD-013: Maximum 20 events queued in NVS while offline
When the device has no network, it stores up to 20 system events (resets, interrupted operations, diagnostics) in NVS. If the queue is full, new events overwrite the oldest. This keeps NVS usage within the available namespace budget (~4 KB) without adding a filesystem dependency.

### AD-014: Scheduled feeding creates backend order records retroactively
When the ESP32 reports the result of a locally-generated scheduled feeding, the backend creates the matching order record using the `orderId` from the result payload (marked `source: "scheduled"`). This provides a complete feeding history without requiring the backend to pre-generate order IDs for every future scheduled event.

### AD-015: Rate limit of 120 requests per minute per device token
Device tokens are limited to 120 requests per minute. With 4 polling loops at their default intervals the normal rate is approximately 6 req/min; 120 provides 20× headroom for reconnection bursts and queued event flushing without blocking normal operation.

### AD-016: Wi-Fi credentials stored in NVS only; never transmitted through the API
The ESP32's Wi-Fi SSID and password are provisioned directly into the device's NVS (for example, via a one-time serial command during setup). They are never sent over the API. This avoids storing credentials on the backend and eliminates the interception risk of transmitting them over HTTP.

---

## Discarded Alternatives

### MQTT (Message Queue Telemetry Transport)
**Considered for:** real-time bidirectional communication (backend push to device).  
**Discarded because:** requires a broker (additional infrastructure); adds complexity to both firmware and backend; not necessary when polling latency of 10 s is acceptable for manual feeding; can be added in a future stage if real-time response becomes a requirement.

### WebSockets
**Considered for:** persistent connection for lower-latency order delivery.  
**Discarded because:** ESP32 WebSocket clients are more complex to implement reliably than HTTP; persistent connections are harder to manage in a cooperative single-threaded firmware; polling at 10 s provides acceptable responsiveness for the current use case.

### Device-side HTTP server (backend pushes to device)
**Considered for:** instant order delivery without polling.  
**Discarded because:** requires a static IP or dynamic DNS; NAT traversal is unreliable in home networks; exposes the device directly to the network; significantly increases firmware complexity.

### SPIFFS/LittleFS for event queue
**Considered for:** larger offline event buffer.  
**Discarded for v1:** adds a filesystem dependency; NVS with 20-event cap is sufficient for normal disruptions; can be revisited if longer offline periods are required.

---

## Known Risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| ESP32 NVS corruption after repeated writes | Low | Medium | NVS wears flash but is designed for thousands of write cycles; monitor write frequency |
| Token replay if HTTPS is not enforced | Medium | High | Enforce HTTPS strictly; reject HTTP in production |
| Clock drift between RTC and server time | Medium | Low for v1 | Use server timestamp in backend records; RTC used only for local scheduling |
| Order accepted but result never posted (network lost) | Medium | Medium | Result queue in NVS; retry on reconnect; backend has interrupted state |
| Duplicate scheduled feeding if RTC time jumps | Low | Medium | Record last-executed schedule timestamp in NVS to prevent double-fire |

---

## Open Questions

1. **Who provisions the `deviceApiKey` into the ESP32?** Options: serial command during manufacturing, a Bluetooth or Wi-Fi provisioning app, a physical button mode. This is out of scope for v1 firmware but must be decided before hardware production.

2. **Multi-user access to the same device?** The current model assumes one owner per device. If shared access (e.g., multiple family members) is needed, the authorisation model must be extended.

3. **Firmware OTA (over-the-air updates)?** Not in scope for v1. If added, it requires a signed update mechanism to prevent firmware tampering.

4. **What happens to pending schedules if the device's RTC is replaced or resets?** The backend should provide an endpoint to push the current time to the device for RTC synchronisation. Currently not in the contract.
