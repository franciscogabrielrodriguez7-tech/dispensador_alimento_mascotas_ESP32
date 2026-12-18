# Firmware Architecture and Module Structure

## Directory Layout

```
src/
  main.cpp          — setup() and loop() only; no business logic
  core/             — DispenserController (state machine)
  hardware/         — ServoDriver, SensorDriver, RTCDriver
  config/           — SystemConfig, ConfigDefaults, ConfigValidator, ConfigManager
  storage/          — OperationRecord, StorageManager
  diagnostics/      — Logger, DiagnosticReport, StartupDiagnostics
  connectivity/     — WiFiManager
test/
  test_config/
  test_storage/
  test_hardware/
  test_core/
```

## Module Responsibilities

| Module | Owns | Must NOT |
|---|---|---|
| Core | Dispensing state machine | Access NVS directly; contain hardware code |
| Hardware | Physical drivers with typed APIs | Contain business logic; know dispensing rules |
| Configuration | SystemConfig struct; validation | Write to NVS; allow unvalidated config |
| Storage | Sole NVS owner | Contain validation logic |
| Diagnostics | Logging; startup self-check | Drive hardware; write to NVS |
| Connectivity | Wi-Fi connection and reconnect | Implement HTTP/API in Stage 1 |

## Key Constraints

- main.cpp contains no business logic.
- delay() is forbidden in the main loop.
- Only StorageManager imports Preferences.h.
- No module asserts physical servo position.
- Configuration always validated before applied or persisted.
