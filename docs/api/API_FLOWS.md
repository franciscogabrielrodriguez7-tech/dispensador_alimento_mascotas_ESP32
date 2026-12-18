# API Flow Diagrams

**Version:** 1.0.0-draft

---

## 1. User Login

```mermaid
sequenceDiagram
    participant FE as Frontend
    participant BE as Backend

    FE->>BE: POST /api/v1/auth/login {email, password}
    BE-->>FE: 200 { accessToken, refreshToken }
    FE->>FE: Store accessToken in memory, refreshToken as HttpOnly cookie
```

---

## 2. Device Authentication (ESP32)

```mermaid
sequenceDiagram
    participant FW as ESP32 Firmware
    participant BE as Backend

    FW->>BE: POST /api/v1/auth/device/token {deviceId, apiKey}
    BE-->>FW: 200 { accessToken, expiresIn }
    FW->>FW: Store accessToken in RAM (not NVS)
    Note over FW: Re-exchange 5 min before expiry
```

---

## 3. Manual Feeding — Happy Path

```mermaid
sequenceDiagram
    participant FE as Frontend
    participant BE as Backend
    participant FW as ESP32 Firmware

    FE->>BE: POST /api/v1/devices/{id}/orders {openDuration: 2.5}<br/>Idempotency-Key: uuid
    BE->>BE: Create order: status=pending, expiresAt=now+5min
    BE-->>FE: 201 { orderId, status: "pending" }

    FE->>BE: GET /api/v1/devices/{id}/orders/{orderId}  (polling)
    BE-->>FE: 200 { status: "pending" }

    FW->>BE: GET /api/v1/devices/{id}/orders/pending
    BE-->>FW: 200 { order: { orderId, openDuration, expiresAt } }

    FW->>BE: POST /api/v1/devices/{id}/orders/{orderId}/accept
    BE->>BE: order status = accepted
    BE-->>FW: 200 OK

    FW->>FW: Measure food level → AVAILABLE
    FW->>FW: Write PENDING to NVS
    FW->>FW: Servo open (openDuration seconds)
    FW->>FW: Servo close
    FW->>FW: Update NVS → COMPLETED

    FW->>BE: POST /api/v1/devices/{id}/orders/{orderId}/result {result: "completed"}
    BE->>BE: order status = completed
    BE-->>FW: 200 OK

    FE->>BE: GET /api/v1/devices/{id}/orders/{orderId}
    BE-->>FE: 200 { status: "completed" }
```

---

## 4. Manual Feeding — Order Expired

```mermaid
sequenceDiagram
    participant FE as Frontend
    participant BE as Backend
    participant FW as ESP32 Firmware

    FE->>BE: POST /api/v1/devices/{id}/orders {openDuration: 2.5}
    BE-->>FE: 201 { orderId, status: "pending", expiresAt: T+5min }

    Note over FW: Device is offline for 6 minutes

    BE->>BE: Expiry timer fires → status = expired

    FW->>BE: GET /api/v1/devices/{id}/orders/pending  (reconnected)
    BE-->>FW: 200 { order: { orderId, expiresAt: past } }

    FW->>FW: Check expiresAt — already expired
    FW->>FW: Discard order (do not accept)

    FE->>BE: GET /api/v1/devices/{id}/orders/{orderId}
    BE-->>FE: 200 { status: "expired" }
```

---

## 5. Manual Feeding — Food Tank Empty

```mermaid
sequenceDiagram
    participant FE as Frontend
    participant BE as Backend
    participant FW as ESP32 Firmware

    FE->>BE: POST /api/v1/devices/{id}/orders {openDuration: 2.5}
    BE-->>FE: 201 { orderId, status: "pending" }

    FW->>BE: GET /api/v1/devices/{id}/orders/pending
    BE-->>FW: 200 { order: { orderId, ... } }

    FW->>BE: POST .../orders/{orderId}/accept
    BE-->>FW: 200 OK

    FW->>FW: Measure food level → EMPTY
    FW->>FW: Dispensing BLOCKED

    FW->>BE: POST .../orders/{orderId}/result {result: "rejected", rejectionReason: "FOOD_EMPTY"}
    BE->>BE: order status = rejected
    BE-->>FW: 200 OK

    FE->>BE: GET .../orders/{orderId}
    BE-->>FE: 200 { status: "rejected", rejectionReason: "FOOD_EMPTY" }
```

---

## 6. Reset / Power Loss During Dispensing

```mermaid
sequenceDiagram
    participant FW as ESP32 Firmware
    participant BE as Backend

    Note over FW: Order accepted, NVS = PENDING, servo open

    FW->>FW: POWER LOSS

    FW->>FW: Boot → capture esp_reset_reason()
    FW->>FW: Check NVS → OperationRecord = PENDING
    FW->>FW: Mark NVS → INTERRUPTED
    FW->>FW: Command servo CLOSED
    FW->>FW: Store interrupted result for sync

    FW->>BE: POST /api/v1/devices/{id}/events {eventType: "INTERRUPTED_OPERATION", ...}
    BE-->>FW: 201 OK

    FW->>BE: POST /api/v1/devices/{id}/orders/{orderId}/result {result: "interrupted"}
    BE->>BE: order status = interrupted
    BE-->>FW: 200 OK
```

---

## 7. Scheduled Feeding (Local Execution)

```mermaid
sequenceDiagram
    participant FW as ESP32 Firmware
    participant BE as Backend

    FW->>BE: GET /api/v1/devices/{id}/schedules/sync
    BE-->>FW: 200 { scheduleVersion: 3, schedules: [...] }
    FW->>FW: Persist schedule list to NVS

    Note over FW: Wi-Fi disconnects

    FW->>FW: RTC time matches schedule (08:00 Mon)
    FW->>FW: Generate local orderId (UUID)
    FW->>FW: Measure food level → LOW
    FW->>FW: Servo open → hold → close
    FW->>FW: Store COMPLETED result in NVS queue

    Note over FW: Wi-Fi reconnects

    FW->>BE: POST /api/v1/devices/{id}/orders/{orderId}/result {source: "scheduled", result: "completed"}
    BE-->>FW: 200 OK
```

---

## 8. Config Synchronisation

```mermaid
sequenceDiagram
    participant FW as ESP32 Firmware
    participant BE as Backend

    FW->>BE: GET /api/v1/devices/{id}/config/version
    BE-->>FW: 200 { version: 5, updatedAt: "..." }

    FW->>FW: Local configVersion = 4 → fetch needed

    FW->>BE: GET /api/v1/devices/{id}/config
    BE-->>FW: 200 { version: 5, servo: {...}, sensor: {...}, ... }

    FW->>FW: Validate config → PASS
    FW->>FW: Apply config; persist to NVS; update configVersion = 5
```

---

## 9. Config Update Received While Device is Offline

```mermaid
sequenceDiagram
    participant BE as Backend
    participant FE as Frontend
    participant FW as ESP32 Firmware

    FE->>BE: PUT /api/v1/devices/{id}/config { openDuration: 3.0 }
    BE->>BE: Increment config version to 6
    BE-->>FE: 200 { version: 6 }

    Note over FW: Device offline

    FW->>FW: Reconnects to Wi-Fi
    FW->>BE: GET /api/v1/devices/{id}/config/version
    BE-->>FW: 200 { version: 6 }
    FW->>FW: Local version = 5 → fetch
    FW->>BE: GET /api/v1/devices/{id}/config
    BE-->>FW: 200 { version: 6, ... }
    FW->>FW: Apply and persist
```

---

## 10. Wi-Fi Loss and Recovery

```mermaid
stateDiagram-v2
    [*] --> CONNECTED : boot + connect()
    CONNECTED --> DISCONNECTED : WiFi lost
    DISCONNECTED --> RECONNECTING : reconnectInterval elapsed
    RECONNECTING --> CONNECTED : WiFi.status() == WL_CONNECTED
    RECONNECTING --> DISCONNECTED : still not connected

    CONNECTED --> POLLING : order/config/schedule/status loops
    DISCONNECTED --> LOCAL_ONLY : schedules run from NVS + RTC

    note right of LOCAL_ONLY
        Results and events are queued in NVS.
        Dispensing continues from local schedules.
        Manual orders cannot be received while offline.
    end note
```
