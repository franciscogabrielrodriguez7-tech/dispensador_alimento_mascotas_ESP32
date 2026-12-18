# Implementation Plan: Firmware Foundation and Hardware Diagnostics

## Overview

Thirteen tasks build the firmware foundation from the ground up, ordered so each layer depends only on what is already built and compiled. Tasks 1-2 establish the scaffold and logging. Tasks 3-5 add configuration and storage. Tasks 6-8 implement the three hardware drivers. Task 9 assembles the startup diagnostic sequence. Task 10 adds reset recovery. Task 11 builds the dispensing controller. Task 12 adds Wi-Fi. Task 13 integrates and validates everything on hardware.

Host-side unit tests (Tasks 3, 4, 6, 7, 8, 11) run with `pio test -e native` and require no physical board. Physical validation is explicitly marked in each task and requires the mounted ESP32 circuit.

## Tasks

- [x] 1. PlatformIO project scaffold and build verification
  - [x] 1.1 Create `platformio.ini` targeting `esp32dev` with Arduino framework, 115200 monitor speed, and lib_deps: `madhephaestus/ESP32Servo`, `Ds1302` (Treboada).
  - [~] 1.2 Create `src/main.cpp` with an empty `setup()` and `loop()` that compiles cleanly.
  - [~] 1.3 Create the directory tree: `src/core/`, `src/hardware/`, `src/config/`, `src/storage/`, `src/diagnostics/`, `src/connectivity/`.
  - [~] 1.4 Add a `.gitignore` excluding `.pio/` and build artefacts.
  - [~] 1.5 Verify the project compiles with `pio run` without errors or warnings.
  - Verifies: Requirements 1.1, 1.2, 1.5

- [ ] 2. Logger — Diagnostics module
  - [~] 2.1 Create `src/diagnostics/Logger.h` declaring `enum class LogLevel { DEBUG, INFO, WARN, ERROR }` and the `Logger` class with static `log()` and `logf()` methods.
  - [~] 2.2 Create `src/diagnostics/Logger.cpp` implementing `log()` to print `[LEVEL][Module] message` to `Serial`, and `logf()` using `vsnprintf` into a fixed 256-byte buffer.
  - [~] 2.3 Add `Serial.begin(115200)` and a boot message via `Logger` to `main.cpp` `setup()`.
  - [~] 2.4 Compile and confirm logger output appears on serial monitor with correct format.
  - Verifies: Requirements 10.1, 10.2
  - Depends on: Task 1

- [x] 3. SystemConfig struct and ConfigManager — Configuration module
  - [~] 3.1 Create `src/config/SystemConfig.h` declaring `ServoConfig`, `SensorConfig`, `RTCConfig`, `ConnectivityConfig`, and the aggregate `SystemConfig` struct with all fields documented and provisional defaults marked PROVISIONAL.
  - [~] 3.2 Create `src/config/ConfigValidator.h/.cpp` implementing `bool validate(const SystemConfig&)` that checks every field against its constraints and logs failures with parameter name and rejected value.
  - [~] 3.3 Create `src/config/ConfigDefaults.h` declaring `constexpr SystemConfig DEFAULT_CONFIG` with safe provisional values for all fields.
  - [~] 3.4 Create `src/config/ConfigManager.h/.cpp` implementing `init()`, `getConfig()`, `applyConfig()`, `resetToDefaults()`, and `getSource()`. `applyConfig()` must call the validator before accepting any config.
  - [~] 3.5 Write host-side unit tests in `test/test_config/test_config_validation.cpp`: (a) valid default config passes, (b) each field set to an out-of-bounds value fails validation.
  - [~] 3.6 Run `pio test -e native` and confirm all config validation tests pass.
  - Verifies: Requirements 2.1-2.9, 10.4
  - Depends on: Task 2

- [x] 4. StorageManager — Storage module
  - [~] 4.1 Create `src/storage/OperationRecord.h` declaring `enum class OperationState { PENDING, COMPLETED, FAILED, INTERRUPTED }` and the `OperationRecord` struct.
  - [~] 4.2 Create `src/storage/StorageManager.h/.cpp` implementing `init()`, `saveConfig()`, `loadConfig()`, `saveOperationRecord()`, `loadOperationRecord()`, and `clearOperationRecord()` using `Preferences`. Namespace `"dispenser"` for config, `"op_rec"` for operation records.
  - [~] 4.3 Ensure no other module includes `<Preferences.h>` directly — only `StorageManager`.
  - [~] 4.4 Write host-side unit tests in `test/test_storage/test_operation_record.cpp` verifying that COMPLETED and INTERRUPTED records cannot transition back to PENDING via any public API.
  - [~] 4.5 Compile the main firmware target (`pio run`) with `StorageManager` integrated into `main.cpp` `setup()`.
  - Verifies: Requirements 3.1-3.7, 8.7, 10.6
  - Depends on: Task 2

- [ ] 5. ConfigManager and StorageManager integration
  - [~] 5.1 Wire `ConfigManager::init(storage)` in `main.cpp` `setup()` so it loads config from NVS on boot, falls back to defaults if validation fails, and logs the config source (NVS or DEFAULT).
  - [~] 5.2 Document a manual serial-monitor test verifying that a corrupted NVS namespace causes fallback to defaults.
  - [~] 5.3 Compile and confirm the integration builds cleanly.
  - Verifies: Requirements 2.3, 2.4, 3.1-3.3
  - Depends on: Tasks 3, 4

- [x] 6. ServoDriver — Hardware module
  - [~] 6.1 Create `src/hardware/ServoDriver.h/.cpp` wrapping `ESP32Servo` for GPIO25. Implement `init(const ServoConfig&)`, `setAngle(int)`, `goToOpen()`, `goToClosed()`, and `isActive()`.
  - [~] 6.2 `setAngle()` must enforce `[minAngle, maxAngle]`, log a warning and return false for out-of-range values without emitting any PWM command.
  - [~] 6.3 `init()` must call `goToClosed()` as the first operation.
  - [~] 6.4 Write host-side unit tests in `test/test_hardware/test_servo_limits.cpp` using a stub: (a) in-range angle returns true, (b) below minAngle returns false, (c) above maxAngle returns false.
  - [~] 6.5 Add `ServoDriver` initialisation to `main.cpp` `setup()` and compile cleanly.
  - Physical test (on-device): confirm servo moves to closed angle on boot and responds correctly to open/close commands.
  - Verifies: Requirements 4.1-4.8, 10.3
  - Depends on: Tasks 3, 2

- [x] 7. SensorDriver — Hardware module
  - [~] 7.1 Create `src/hardware/SensorDriver.h/.cpp` for HC-SR04 on TRIG=GPIO26, ECHO=GPIO27. Implement `init(const SensorConfig&)` and `measure() -> SensorResult`.
  - [~] 7.2 `measure()` pulses TRIG 10 us, reads ECHO with `pulseIn()` up to the configured timeout, converts to cm, collects `numSamples`, discards values outside `[minValidDist, maxValidDist]`, computes median, returns INVALID if fewer than `minValidSamples` valid readings.
  - [~] 7.3 Classify median: below `lowDist` -> AVAILABLE; at or above `lowDist` and below `emptyDist` -> LOW; at or above `emptyDist` -> EMPTY.
  - [~] 7.4 Write host-side unit tests for all three level classifications, boundary values at thresholds, out-of-range -> INVALID, and insufficient samples -> INVALID.
  - [~] 7.5 Write host-side unit tests for the median algorithm: odd and even sample counts, partial valid samples, minimum valid samples enforcement.
  - [~] 7.6 Run `pio test -e native` for sensor tests and confirm all pass.
  - [~] 7.7 Add `SensorDriver` initialisation to `main.cpp` `setup()` and compile cleanly.
  - Physical test (on-device): place objects at calibrated distances and confirm classifications match configured thresholds on Serial.
  - Verifies: Requirements 5.1-5.8
  - Depends on: Tasks 3, 2

- [x] 8. RTCDriver — Hardware module
  - [~] 8.1 Confirm `Ds1302` is in `lib_deps` in `platformio.ini`.
  - [~] 8.2 Create `src/hardware/RTCDriver.h/.cpp` wrapping `Treboada/Ds1302`. Instantiate with `Ds1302 _rtc(5, 18, 19)` (RST=GPIO5, CLK=GPIO18, DAT=GPIO19).
  - [~] 8.3 Implement `init(const RTCConfig&)`: call `_rtc.init()`, check `_rtc.isHalted()`, log result. If halted set `_available = false` and log WARN. If running, read datetime and validate year in [2024, 2099].
  - [~] 8.4 Implement `isAvailable()`, `isHalted()`, `getDateTime()`, and `setDateTime()`.
  - [~] 8.5 Write host-side unit tests for year-range check: 2023 -> FAILED, 2024 -> RESPONDING, 2099 -> RESPONDING, 2100 -> FAILED.
  - [~] 8.6 Add `RTCDriver` initialisation to `main.cpp` `setup()` and compile cleanly.
  - Physical test (on-device): verify `isHalted()` is false after setting the time and that `getDateTime()` returns a plausible value across a power cycle with the CR2032 cell.
  - Verifies: Requirements 6.1-6.7
  - Depends on: Tasks 3, 2

- [x] 9. DiagnosticReport and startup sequence — Diagnostics module
  - [~] 9.1 Create `src/diagnostics/DiagnosticReport.h` declaring `enum class ComponentStatus { INITIALIZED, RESPONDING, FAILED, NOT_VERIFIED }`, `enum class ConfigSource { NVS, DEFAULT }`, and the `DiagnosticReport` struct.
  - [~] 9.2 Create `src/diagnostics/StartupDiagnostics.h/.cpp` implementing `DiagnosticReport run(StorageManager&, ConfigManager&, ServoDriver&, SensorDriver&, RTCDriver&)` following the startup sequence in design.md.
  - [~] 9.3 Servo MUST be reported as `INITIALIZED` only — not `RESPONDING`. Do not assert physical position.
  - [~] 9.4 RTC MUST be reported as `RESPONDING` only if `isAvailable()` is true; otherwise `FAILED`.
  - [~] 9.5 Replace ad-hoc `setup()` calls in `main.cpp` with a single `StartupDiagnostics::run()` call and confirm the full diagnostic summary prints on Serial.
  - [~] 9.6 Compile and test via Serial monitor: confirm every component status appears in the log.
  - Verifies: Requirements 7.1-7.9, 8.6
  - Depends on: Tasks 5, 6, 7, 8

- [x] 10. Reset and power-interruption recovery
  - [~] 10.1 Capture `esp_reset_reason()` at the very start of `setup()` before any other initialisation.
  - [~] 10.2 In `StartupDiagnostics::run()`: after NVS load, check for a PENDING `OperationRecord`. If found, mark INTERRUPTED, log WARN with reset reason, set `report.interruptedOp = true`.
  - [~] 10.3 Confirm `ServoDriver::init()` (and therefore `goToClosed()`) is called on every boot regardless of interrupted-operation state.
  - [~] 10.4 Manual serial test: write a PENDING record in a test sketch, power-cycle, confirm serial shows INTERRUPTED and servo was commanded closed.
  - Verifies: Requirements 8.1-8.7
  - Depends on: Task 9

- [x] 11. DispenserController — Core module
  - [~] 11.1 Create `src/core/DispenserController.h/.cpp` with the state machine: IDLE -> MEASURING -> OPENING -> HOLDING -> CLOSING -> COMPLETED / FAILED / BLOCKED_EMPTY / BLOCKED_INVALID.
  - [~] 11.2 `requestDispense()` returns false immediately if state is not IDLE; otherwise transitions to MEASURING.
  - [~] 11.3 `update()` advances the state machine using `millis()` for the HOLDING duration. No `delay()` calls anywhere.
  - [~] 11.4 Write operation record to NVS in MEASURING -> OPENING transition (before servo moves). Update to COMPLETED or FAILED in terminal transitions.
  - [~] 11.5 MEASURING: call `SensorDriver::measure()`. EMPTY -> BLOCKED_EMPTY + log. INVALID -> BLOCKED_INVALID + log. AVAILABLE or LOW -> write PENDING record, transition to OPENING.
  - [~] 11.6 OPENING: call `ServoDriver::goToOpen()`. Returns false -> transition to FAILED.
  - [~] 11.7 HOLDING: wait for `millis() - _holdStart >= cfg.openDuration * 1000`.
  - [~] 11.8 CLOSING: call `ServoDriver::goToClosed()`.
  - [~] 11.9 Write host-side unit tests: (a) `requestDispense()` returns false when not IDLE, (b) EMPTY blocks cycle, (c) INVALID blocks cycle, (d) successful cycle reaches COMPLETED.
  - [~] 11.10 Add `DispenserController` to `main.cpp` and compile cleanly.
  - Physical test (on-device): command a dispense and confirm servo opens, holds, closes, and each state transition appears in Serial log.
  - Verifies: Requirements 4.1-4.8, 5.6-5.8, 8.4, 10.3, 10.5
  - Depends on: Tasks 9, 10

- [x] 12. WiFiManager — Connectivity module
  - [~] 12.1 Create `src/connectivity/WiFiManager.h/.cpp` implementing `init(const ConnectivityConfig&)`, `connect()`, `isConnected()`, and `update()`.
  - [~] 12.2 `connect()` calls `WiFi.begin(ssid, password)` and returns immediately without blocking.
  - [~] 12.3 `update()` checks `WiFi.status()`; if disconnected and the reconnect interval has elapsed via `millis()`, calls `connect()`.
  - [~] 12.4 No HTTP client, no API calls, no endpoints are implemented in this stage.
  - [~] 12.5 Add `WiFiManager` to `main.cpp` `setup()` and `loop()` and compile cleanly.
  - [~] 12.6 Manual serial test: wrong credentials -> firmware continues local operation without blocking.
  - Verifies: Requirements 9.1-9.5
  - Depends on: Tasks 3, 2

- [ ] 13. Full integration, final compile, and physical validation
  - [~] 13.1 Wire all modules in `main.cpp`: StorageManager -> ConfigManager -> StartupDiagnostics -> DispenserController -> WiFiManager. `loop()` calls only `controller.update()` and `wifi.update()`.
  - [~] 13.2 Run `pio test -e native` and confirm all host-side unit tests pass (Tasks 3, 4, 6, 7, 8, 11).
  - [~] 13.3 Run `pio run` and confirm the full firmware compiles without errors.
  - [~] 13.4 Flash to ESP32 DevKit V1 and verify via Serial: (a) all component statuses printed, (b) no unexpected FAILED on a healthy circuit, (c) Logger format matches spec.
  - [~] 13.5 Physical servo test: command a dispense and confirm servo opens, holds, closes; Serial log shows every state transition.
  - [~] 13.6 Physical sensor test: objects at different distances confirm food level classifications match configured thresholds.
  - [~] 13.7 Physical RTC test: power-cycle board; DS1302 retains time on CR2032; firmware reports RESPONDING.
  - [~] 13.8 Physical reset-recovery test: cut power during a dispense; restore power; Serial shows INTERRUPTED and servo commanded to closed angle.
  - [~] 13.9 Record flash and RAM usage from `pio run -v` output.
  - Verifies: All requirements 1-10
  - Depends on: Tasks 11, 12

## Task Dependency Graph

```json
{
  "waves": [
    {"id": 1,  "tasks": ["1.1"]},
    {"id": 2,  "tasks": ["1.2", "1.3", "1.4"]},
    {"id": 3,  "tasks": ["1.5"]},
    {"id": 4,  "tasks": ["2.1", "2.2"]},
    {"id": 5,  "tasks": ["2.3"]},
    {"id": 6,  "tasks": ["2.4"]},
    {"id": 7,  "tasks": ["3.1", "4.1"]},
    {"id": 8,  "tasks": ["3.2", "3.3", "4.2", "4.3"]},
    {"id": 9,  "tasks": ["3.4", "4.4"]},
    {"id": 10, "tasks": ["3.5", "4.5"]},
    {"id": 11, "tasks": ["3.6"]},
    {"id": 12, "tasks": ["5.1", "6.1", "7.1", "8.1", "12.1"]},
    {"id": 13, "tasks": ["5.2", "6.2", "7.2", "8.2", "12.2"]},
    {"id": 14, "tasks": ["5.3", "6.3", "7.3", "8.3", "12.3"]},
    {"id": 15, "tasks": ["6.4", "7.4", "7.5", "8.4", "8.5", "12.4"]},
    {"id": 16, "tasks": ["6.5", "7.6", "8.6", "12.5"]},
    {"id": 17, "tasks": ["7.7", "12.6"]},
    {"id": 18, "tasks": ["9.1"]},
    {"id": 19, "tasks": ["9.2"]},
    {"id": 20, "tasks": ["9.3", "9.4"]},
    {"id": 21, "tasks": ["9.5"]},
    {"id": 22, "tasks": ["9.6"]},
    {"id": 23, "tasks": ["10.1"]},
    {"id": 24, "tasks": ["10.2", "10.3"]},
    {"id": 25, "tasks": ["10.4"]},
    {"id": 26, "tasks": ["11.1"]},
    {"id": 27, "tasks": ["11.2", "11.3", "11.4", "11.5", "11.6", "11.7", "11.8"]},
    {"id": 28, "tasks": ["11.9"]},
    {"id": 29, "tasks": ["11.10"]},
    {"id": 30, "tasks": ["13.1"]},
    {"id": 31, "tasks": ["13.2", "13.3"]},
    {"id": 32, "tasks": ["13.4", "13.9"]},
    {"id": 33, "tasks": ["13.5", "13.6", "13.7", "13.8"]}
  ],
  "dependencies": {
    "1.2": ["1.1"], "1.3": ["1.1"], "1.4": ["1.1"],
    "1.5": ["1.2", "1.3", "1.4"],
    "2.1": ["1.5"], "2.2": ["1.5"],
    "2.3": ["2.1", "2.2"],
    "2.4": ["2.3"],
    "3.1": ["2.4"], "4.1": ["2.4"],
    "3.2": ["3.1"], "3.3": ["3.1"], "4.2": ["4.1"], "4.3": ["4.1"],
    "3.4": ["3.2", "3.3"], "4.4": ["4.2", "4.3"],
    "3.5": ["3.4"], "4.5": ["4.4"],
    "3.6": ["3.5"],
    "5.1": ["3.6", "4.5"],
    "5.2": ["5.1"], "6.1": ["3.6"], "7.1": ["3.6"], "8.1": ["3.6"], "12.1": ["3.6"],
    "5.3": ["5.2"], "6.2": ["6.1"], "7.2": ["7.1"], "8.2": ["8.1"], "12.2": ["12.1"],
    "6.3": ["6.2"], "7.3": ["7.2"], "8.3": ["8.2"], "12.3": ["12.2"],
    "6.4": ["6.3"], "7.4": ["7.3"], "7.5": ["7.3"], "8.4": ["8.3"], "8.5": ["8.3"], "12.4": ["12.3"],
    "6.5": ["6.4"], "7.6": ["7.4", "7.5"], "8.6": ["8.4", "8.5"], "12.5": ["12.4"],
    "7.7": ["7.6"], "12.6": ["12.5"],
    "9.1": ["5.3", "6.5", "7.7", "8.6"],
    "9.2": ["9.1"],
    "9.3": ["9.2"], "9.4": ["9.2"],
    "9.5": ["9.3", "9.4"],
    "9.6": ["9.5"],
    "10.1": ["9.6"],
    "10.2": ["10.1"], "10.3": ["10.1"],
    "10.4": ["10.2", "10.3"],
    "11.1": ["10.4"],
    "11.2": ["11.1"], "11.3": ["11.1"], "11.4": ["11.1"],
    "11.5": ["11.1"], "11.6": ["11.1"], "11.7": ["11.1"], "11.8": ["11.1"],
    "11.9": ["11.2", "11.3", "11.4", "11.5", "11.6", "11.7", "11.8"],
    "11.10": ["11.9"],
    "13.1": ["11.10", "12.6"],
    "13.2": ["13.1"], "13.3": ["13.1"],
    "13.4": ["13.2", "13.3"], "13.9": ["13.2", "13.3"],
    "13.5": ["13.4"], "13.6": ["13.4"], "13.7": ["13.4"], "13.8": ["13.4"]
  }
}
```

## Notes

- All `// PROVISIONAL` default values in `ConfigDefaults.h` require physical calibration before production use.
- Physical tests in Tasks 6, 7, 8, 10, 11, 13 require the mounted ESP32 circuit; they cannot be automated without hardware.
- The DS1302 must have its time set at least once (via a one-time `setDateTime()` call or a dedicated calibration sketch) before `RTCDriver::isAvailable()` returns true on a fresh module.
- NVS namespaces used: `"dispenser"` (SystemConfig), `"op_rec"` (OperationRecord). These must not be reused by any other module.
- Wi-Fi credentials in `ConnectivityConfig` are stored in NVS; never hardcode them in source files.
- No backend, HTTP API, or frontend tasks are included in this plan — they belong to a future stage.
