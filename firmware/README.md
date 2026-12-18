# Firmware — ESP32 Pet Food Dispenser

This directory contains all source code, configuration, and documentation for the ESP32 firmware.

## Hardware

| Component | Model | Pins |
|---|---|---|
| Microcontroller | ESP32 DevKit V1 | — |
| Servo | SG90 | GPIO25 |
| Ultrasonic sensor | HC-SR04 | TRIG=GPIO26, ECHO=GPIO27 (voltage divider on ECHO) |
| RTC | DS1302 | CLK=GPIO18, DAT=GPIO19, RST=GPIO5 |

The physical circuit is mounted. Do not change pin assignments in software.

## Build

```bash
# Compile for ESP32
pio run

# Flash to device
pio run -t upload

# Serial monitor (115200 baud)
pio device monitor

# Host-side unit tests (no hardware required)
pio test -e native
```

## Module Structure

```
src/
  main.cpp          -- setup() and loop() only; no business logic
  core/             -- DispenserController (dispensing state machine)
  hardware/         -- ServoDriver, SensorDriver, RTCDriver
  config/           -- SystemConfig, ConfigDefaults, ConfigValidator, ConfigManager
  storage/          -- OperationRecord, StorageManager (sole NVS owner)
  diagnostics/      -- Logger, DiagnosticReport, StartupDiagnostics
  connectivity/     -- WiFiManager
test/               -- Host-side unit tests (pio test -e native)
```

## Implementation Status

Firmware implementation follows the tasks in the Kiro spec.
See: `../.kiro/specs/firmware-foundation/tasks.md`

No modules are implemented yet. The scaffold (platformio.ini, directory structure, empty main.cpp) is in place.

## Libraries

| Library | Version | Purpose |
|---|---|---|
| madhephaestus/ESP32Servo | latest | Hardware-PWM servo on any GPIO |
| Ds1302 (Treboada) | latest | DS1302 3-wire RTC driver |
| Preferences (built-in) | — | NVS persistent storage |
| WiFi (built-in) | — | Wi-Fi connectivity |

## Physical Test Procedure

PENDING PHYSICAL VALIDATION — no tests have been performed on hardware yet.

The physical test procedure will be documented here after firmware implementation is complete.
Key tests to perform:
1. Load firmware, observe serial boot diagnostic.
2. Verify servo homes to closed angle on boot.
3. Verify HC-SR04 produces valid readings at known distances.
4. Verify DS1302 retains time across power cycle with CR2032 cell.
5. Verify NVS config persistence across power cycle.
6. Verify interrupted-cycle detection (cut power during dispense, verify INTERRUPTED on next boot).
7. Verify Wi-Fi loss does not block local operation.

## Spec and Steering

The formal requirements, design, and task plan are in:
- `../.kiro/specs/firmware-foundation/`

Steering (coding rules, architecture constraints) is in:
- `../.kiro/steering/`

## API Communication

The firmware communicates with the backend according to `../docs/api/DEVICE_COMMUNICATION.md`.
The full contract is in `../docs/api/`.
