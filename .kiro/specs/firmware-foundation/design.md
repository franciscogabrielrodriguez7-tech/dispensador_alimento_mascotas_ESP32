# Design Document

## Overview

This document describes the technical architecture for the first stage of the ESP32 pet-food-dispenser firmware. The goal is to establish a clean, testable foundation that covers hardware abstraction, centralised configuration, persistent storage, startup diagnostics, and safe recovery from power interruptions — without implementing Wi-Fi API communication or the full scheduling system.

The design is intentionally conservative: no FreeRTOS tasks, no dynamic allocation in hot paths, and no blocking `delay()` in the main loop. All time-dependent sequencing uses `millis()` and finite-state machines.

---

## Key Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Build system | PlatformIO + Arduino framework | Already established; broad ESP32 library support |
| Servo library | ESP32Servo | Hardware-PWM on any GPIO; tested with SG90 on GPIO25 |
| Persistent storage | `Preferences` (NVS) | Built-in to ESP32 Arduino; namespace isolation; no extra dependency |
| Concurrency model | Cooperative / `millis()` state machines | Sufficient for single-device; avoids FreeRTOS overhead in this stage |
| Open duration type | `float` seconds | Allows sub-second precision; maps directly to `delay`-free timing |
| RTC integration | DS1302 via `Treboada/Ds1302` library | Model confirmed; 3-wire interface on GPIO18 (CLK), GPIO19 (DAT), GPIO5 (RST); no I²C bus conflict |
| Sensor processing | Median of N samples | Robust against single outlier pulses |
| Operation journaling | NVS key written before cycle, updated after | Detects interrupted cycles on next boot without a filesystem |

---

## Architecture

```mermaid
graph TD
    main["main.cpp\n(setup / loop)"] --> Core

    subgraph Core ["Core Module"]
        Dispatcher["DispenserController\n(state machine)"]
    end

    subgraph Hardware ["Hardware Module"]
        ServoDriver["ServoDriver"]
        SensorDriver["SensorDriver"]
        RTCDriver["RTCDriver\n(DS1302 · GPIO18/19/5)"]
    end

    subgraph Configuration ["Configuration Module"]
        ConfigManager["ConfigManager\n(load · validate · apply)"]
        SystemConfig["SystemConfig\n(aggregated struct)"]
    end

    subgraph Storage ["Storage Module"]
        StorageManager["StorageManager\n(NVS façade)"]
    end

    subgraph Diagnostics ["Diagnostics Module"]
        Logger["Logger\n(severity levels)"]
        DiagReport["DiagnosticReport\n(component status map)"]
    end

    subgraph Connectivity ["Connectivity Module"]
        WiFiManager["WiFiManager\n(connect · reconnect stub)"]
    end

    Dispatcher --> ServoDriver
    Dispatcher --> SensorDriver
    Dispatcher --> RTCDriver
    Dispatcher --> ConfigManager
    Dispatcher --> StorageManager
    Dispatcher --> Logger

    ConfigManager --> StorageManager
    ConfigManager --> Logger

    ServoDriver --> Logger
    SensorDriver --> Logger
    RTCDriver --> Logger
    WiFiManager --> Logger

    main --> Diagnostics
    main --> ConfigManager
    main --> WiFiManager
```

### Module Responsibilities

#### Core — `src/core/`
`DispenserController` owns the dispensing state machine. It is the only entity that may command a dispensing cycle. It guards against duplicate commands, reads food level before every cycle, persists the operation record, and transitions through states: IDLE → MEASURING → OPENING → HOLDING → CLOSING → COMPLETED / FAILED.

#### Hardware — `src/hardware/`
Three driver classes with clean public APIs. Each driver knows only its GPIO assignments and configuration sub-struct. No driver contains business logic.

- **ServoDriver**: wraps ESP32Servo. Exposes `init()`, `setAngle(int degrees)`, `goToOpen()`, `goToClosed()`. Enforces mechanical limits on every call. Does not assert physical position.
- **SensorDriver**: drives TRIG/ECHO. Exposes `measure() → SensorResult`. Collects N samples, computes median, classifies level, handles timeout.
- **RTCDriver**: wraps `Treboada/Ds1302`. Pin assignment: CLK → GPIO18, DAT → GPIO19, RST → GPIO5. Exposes `init()`, `isAvailable() → bool`, `getDateTime() → DateTime`, `setDateTime(DateTime)`. On `init()`, checks `isHalted()`; if halted, logs a warning and returns `FAILED` status. If running, validates the year is in [2024, 2099] before returning `RESPONDING`.

#### Configuration — `src/config/`
`ConfigManager` loads, validates, and publishes the `SystemConfig` aggregate. Validation rules are co-located with the struct definitions. All other modules receive a `const SystemConfig&` reference; they never write to it. Default values are `constexpr` and labelled `// PROVISIONAL — requires physical calibration`.

#### Storage — `src/storage/`
`StorageManager` is the sole user of `Preferences`. It exposes typed save/load methods for `SystemConfig` and `OperationRecord`. No other class opens an NVS namespace.

#### Diagnostics — `src/diagnostics/`
`Logger` provides `log(Level, Module, message)`. All log output goes to `Serial`. `DiagnosticReport` holds a `ComponentStatus` for each hardware module and the configuration load result. It is built during startup and printed once.

#### Connectivity — `src/connectivity/`
`WiFiManager` exposes `init()`, `connect()`, `isConnected() → bool`, `reconnect()`. In this stage it performs the connection attempt and schedules retries via `millis()`. No HTTP client is instantiated.

---

## Data Models

### SystemConfig

```
SystemConfig
├── ServoConfig
│   ├── closedAngle     : int    // degrees, PROVISIONAL
│   ├── openAngle       : int    // degrees, PROVISIONAL
│   ├── openDuration    : float  // seconds, decimal precision
│   ├── minAngle        : int    // mechanical hard limit
│   └── maxAngle        : int    // mechanical hard limit
├── SensorConfig
│   ├── minValidDist    : float  // cm, minimum echo distance considered real
│   ├── maxValidDist    : float  // cm, maximum echo distance considered real
│   ├── fullDist        : float  // cm, reference for AVAILABLE level
│   ├── lowDist         : float  // cm, reference for LOW level
│   ├── emptyDist       : float  // cm, reference for EMPTY level
│   ├── numSamples      : int
│   ├── sampleInterval  : int    // ms between samples
│   ├── minValidSamples : int
│   └── measureTimeout  : int    // ms
├── RTCConfig
│   ├── available       : bool   // true when DS1302 oscillator is running and datetime is valid
│   ├── timezoneOffset  : int    // minutes from UTC, PROVISIONAL
│   └── oscHalted       : bool   // set during init; true means time must be re-set
└── ConnectivityConfig
    ├── ssid            : String
    ├── password        : String
    └── reconnectInterval : uint32_t // ms
```

### OperationRecord

```
OperationRecord
├── state           : OperationState  // PENDING | COMPLETED | FAILED | INTERRUPTED
├── requestedDuration : float         // seconds
├── startEpoch      : uint32_t        // 0 if RTC unavailable
└── resetReason     : uint8_t         // esp_reset_reason() cast
```

`OperationState` is an `enum class` stored as a single byte in NVS.

### SensorResult

```
SensorResult
├── distanceCm      : float
├── level           : FoodLevel       // AVAILABLE | LOW | EMPTY
├── valid           : bool
└── errorCode       : SensorError     // NONE | TIMEOUT | OUT_OF_RANGE | INSUFFICIENT_SAMPLES
```

### DiagnosticReport

```
DiagnosticReport
├── servo           : ComponentStatus // INITIALIZED
├── sensor          : ComponentStatus // RESPONDING | FAILED
├── rtc             : ComponentStatus // RESPONDING | FAILED
├── storage         : ComponentStatus // RESPONDING | FAILED
├── configSource    : ConfigSource    // NVS | DEFAULT
├── interruptedOp   : bool
└── resetReason     : esp_reset_reason_t
```

---

## Components and Interfaces

### ServoDriver public API

```cpp
class ServoDriver {
public:
    bool init(const ServoConfig& cfg);
    bool setAngle(int degrees);   // returns false if out of limits
    bool goToOpen();
    bool goToClosed();
    bool isActive() const;
};
```

### SensorDriver public API

```cpp
class SensorDriver {
public:
    bool init(const SensorConfig& cfg);
    SensorResult measure();
};
```

### RTCDriver public API

The DS1302 uses a 3-wire serial interface. The `Treboada/Ds1302` library is instantiated with `Ds1302 rtc(RST, CLK, DAT)` — constructor order is RST, CLK, DAT.

```cpp
class RTCDriver {
public:
    // Pins: CLK=GPIO18, DAT=GPIO19, RST=GPIO5
    bool init(const RTCConfig& cfg);
    bool isAvailable() const;    // true only if oscillator was running and datetime valid
    bool isHalted() const;       // true if DS1302 oscillator was halted at init
    DateTime getDateTime() const;
    bool setDateTime(const DateTime& dt);
};
```

### StorageManager public API

```cpp
class StorageManager {
public:
    bool init();
    bool saveConfig(const SystemConfig& cfg);
    bool loadConfig(SystemConfig& cfg);
    bool saveOperationRecord(const OperationRecord& rec);
    bool loadOperationRecord(OperationRecord& rec);
    bool clearOperationRecord();
};
```

### Logger public API

```cpp
enum class LogLevel { DEBUG, INFO, WARN, ERROR };

class Logger {
public:
    static void log(LogLevel level, const char* module, const char* message);
    static void logf(LogLevel level, const char* module, const char* fmt, ...);
};
```

### ConfigManager public API

```cpp
class ConfigManager {
public:
    bool init(StorageManager& storage);
    const SystemConfig& getConfig() const;
    bool applyConfig(const SystemConfig& cfg);  // validates then persists
    bool resetToDefaults();
    ConfigSource getSource() const;
};
```

### DispenserController public API

```cpp
class DispenserController {
public:
    void init(ServoDriver&, SensorDriver&, RTCDriver&,
              ConfigManager&, StorageManager&);
    bool requestDispense();   // returns false immediately if blocked
    void update();            // called every loop() iteration
    DispenserState getState() const;
};
```

### WiFiManager public API

```cpp
class WiFiManager {
public:
    bool init(const ConnectivityConfig& cfg);
    bool connect();
    bool isConnected() const;
    void update();   // handles non-blocking reconnect via millis()
};
```

---

## Dispensing State Machine

```mermaid
stateDiagram-v2
    [*] --> IDLE
    IDLE --> MEASURING : requestDispense()
    MEASURING --> BLOCKED_EMPTY : level == EMPTY
    MEASURING --> BLOCKED_INVALID : level invalid
    MEASURING --> OPENING : level == AVAILABLE or LOW
    OPENING --> HOLDING : goToOpen() sent
    HOLDING --> CLOSING : openDuration elapsed
    CLOSING --> COMPLETED : goToClosed() sent
    COMPLETED --> IDLE : record updated
    BLOCKED_EMPTY --> IDLE : after log
    BLOCKED_INVALID --> IDLE : after log
    OPENING --> FAILED : setAngle rejected
    CLOSING --> FAILED : setAngle rejected
    FAILED --> IDLE : after log and record update
```

Operation record is written to NVS in the `MEASURING → OPENING` transition (before the servo moves) and updated in the `COMPLETED` or `FAILED` terminal transitions.

---

## Startup Sequence

```
1. Serial.begin()
2. Logger::log(INFO, "Main", "Booting...")
3. StorageManager::init()
4. ConfigManager::init(storage)        → loads NVS or defaults; records ConfigSource
5. check OperationRecord in NVS
   └── if PENDING → mark INTERRUPTED, log, record resetReason
6. ServoDriver::init(cfg.servo)        → goToClosed(); status = INITIALIZED
7. SensorDriver::init(cfg.sensor)      → test measurement; status = RESPONDING / FAILED
8. RTCDriver::init(cfg.rtc)            → check isHalted(); if running, validate year; status = RESPONDING / FAILED
9. WiFiManager::init(cfg.connectivity) → begin non-blocking connect attempt
10. DiagnosticReport assembled and logged
11. DispenserController::init(...)
12. Enter main loop
```

---

## Error Handling

| Scenario | Handling |
|---|---|
| Config NVS load fails validation | Fall back to defaults; log parameter name and value; continue |
| Sensor FAILED at startup | Block dispensing; allow all other operations; log |
| Servo angle out of limits | Reject command; log; leave servo at last valid position |
| NVS write failure | Log key name and error code; continue (best-effort persistence) |
| Wi-Fi not available | Continue local operation; retry at configured interval |
| RTC oscillator halted or datetime invalid | Report FAILED; operation records use epoch 0; dispensing not blocked |
| PENDING record on boot | Mark INTERRUPTED; do not re-dispense; log |
| Duplicate dispense command | Return `false` immediately from `requestDispense()`; log |

---

## Resolved Decisions

The following items were previously pending and are now confirmed based on physical hardware validation.

| Item | Resolution |
|---|---|
| RTC module model | **DS1302** with CR2032 battery backup |
| Interface type | 3-wire serial (not I²C/SPI) |
| Pin assignment | CLK → GPIO18, DAT → GPIO19, RST → GPIO5 |
| Arduino library | `Treboada/Ds1302` (PlatformIO registry ID: `Ds1302`) |
| Library constructor order | `Ds1302 rtc(RST, CLK, DAT)` → `Ds1302 rtc(5, 18, 19)` |
| Timezone configuration source | NVS-persisted offset in minutes from UTC; default 0 (PROVISIONAL) |

No design decisions remain pending for this stage.

---

## Testing Strategy

Because most logic runs on bare-metal ESP32 hardware, the testing strategy combines host-side unit tests for pure logic and physical tests for hardware behaviour.

### Host-side unit tests (native PlatformIO environment)

These do not require hardware and can run on a development machine via `pio test -e native`:

- **Configuration validation**: property-based tests verifying that any `SystemConfig` with values outside defined bounds is rejected, and that valid configs are accepted. Validates Requirements 2.3, 2.4.
- **Sensor classification logic**: table-driven tests for all threshold boundary conditions (AVAILABLE / LOW / EMPTY / invalid). Validates Requirements 5.4, 5.5.
- **Median computation**: tests for even/odd sample counts, all-valid, partial-valid, and minimum-valid-samples enforcement. Validates Requirements 5.2, 5.3.
- **Operation record state transitions**: tests verifying all valid and invalid state transitions. Validates Requirements 3.4, 3.5, 3.6, 8.7.
- **RTC datetime validation**: unit tests for the plausible-range check (year < 2024 → FAILED, year > 2099 → FAILED, valid year → RESPONDING). Validates Requirements 6.5, 6.6.
- **Dispense guard**: tests verifying `requestDispense()` returns false when a cycle is active. Validates Requirement 4.7.

### Physical integration tests (on-device)

Required to validate hardware-dependent behaviour:

- Servo reaches and holds configured angles without stalling or jitter.
- HC-SR04 produces stable readings at distances matching the food-level thresholds.
- DS1302 oscillator starts, holds time across a power cycle, and the driver reports RESPONDING.
- DS1302 retains time correctly with only the CR2032 backup cell (main power disconnected).
- NVS survives power cycles with configuration and operation record intact.
- Interrupted-cycle detection triggers correctly when power is cut during a dispensing cycle.
- Serial log output matches the defined format.

## Correctness Properties

The following invariants apply uniformly across all valid inputs and are suitable for property-based testing.

### Property 1: Configuration rejection is total

For any `SystemConfig` where any single field violates its defined constraint, `ConfigManager::applyConfig()` returns `false` and the active configuration remains unchanged.
**Validates: Requirements 2.3, 2.4**

### Property 2: Sensor level classification is deterministic and exhaustive

For any distance value `d` in `[minValidDist, maxValidDist]`, the classification returns exactly one of AVAILABLE, LOW, or EMPTY, and the result for the same `d` and the same thresholds is always identical.
**Validates: Requirements 5.4, 5.5**

### Property 3: Servo angle clamping never silently passes an out-of-range command

For any integer `angle` outside `[minAngle, maxAngle]`, `ServoDriver::setAngle(angle)` returns `false` and no PWM signal change is emitted.
**Validates: Requirements 4.4**

### Property 4: Operation record state machine is acyclic

An `OperationRecord` with state COMPLETED or INTERRUPTED can never transition to PENDING again via any public `StorageManager` API call.
**Validates: Requirements 3.5, 3.6, 8.7**
