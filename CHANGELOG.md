# Changelog

All notable changes to this project are documented here.
This file covers the project as a whole. Component-specific changes are in `docs/api/API_CHANGELOG.md`.

Format follows [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).
Versioning follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

### Firmware (branch `firmware`)

- Implemented the full Stage-1 module set from the approved spec: Logger (header-only serial facade), SystemConfig/ConfigDefaults/ConfigValidator/ConfigManager (validated, NVS-first configuration), OperationRecord/StorageManager (sole NVS owner; namespaces `dispenser` and `op_rec`), ServoDriver (SG90 on GPIO25 with enforced mechanical limits and closed-angle homing), SensorDriver (HC-SR04 burst sampling delegating to pure SensorLogic median/classification), RTCDriver (DS1302 on RST=5/CLK=18/DAT=19 with halt and year-plausibility checks), DiagnosticReport/StartupDiagnostics (approved boot sequence incl. interrupted-cycle detection), DispenserController (cooperative millis()-based state machine with duplicate-request guard and PENDING-before-motion journaling), WiFiManager (non-blocking connect/reconnect), and a wiring-only main.cpp with serial diagnostic tools (`d/l/r/t/p/x/h`).
- Host-side unit tests added as six PlatformIO native suites (Unity): config validation (17 cases), sensor logic (13), servo limits (7), RTC year range (4), operation-record transitions (11), dispenser controller scenarios (7). Latest run: 59/59 PASSED.
- ESP32 target build verified on the development machine: `[SUCCESS]` for env `esp32dev` — RAM 15.1% (49,468 / 327,680 bytes), Flash 73.5% (962,747 / 1,310,720 bytes), `firmware.bin` produced. Cross-target fixes applied for Arduino-core macro collisions (`DEFAULT`/`LOW`/`EMPTY`) and the `IConfigProvider` seam on `ConfigManager`.
- Known deviations from the spec text, documented: pure logic lives in header-only implementations so native test binaries link the exact production rules; test suites use per-suite directories (`test/test_<name>/test_<name>.cpp`) as required by the PlatformIO native runner; `ConnectivityConfig` uses fixed-size char arrays instead of Arduino `String` to stay host-compilable; connectivity fields validate length bounds only (empty credentials remain valid so offline operation is never blocked).
- Physical validation executed 2026-12-18 on the mounted circuit: P1, P2, P3, P5, P6, P7 and P8 PASSED with captured serial evidence; P4 OPEN — probable cause of intermittent retention identified (ZS-042 R6 load resistor, cannot close without VBAT voltage measurement); F1 bug fixed (commit 5c6efb4). Two tasks remain before the Spec can be fully closed: task 13.6 (sensor calibration with real deposit distances) and task 13.7 (RTC retention, blocked on F4 hardware resolution). All firmware behaviour confirmed correct on hardware for the cases that could be tested.

### Backend
- Not started. API contract defined and approved.

### Frontend
- Not started. API contract defined and approved.

---

## [0.1.0] — 2026-12-17

### Added

- Initial project repository structure established.
- Firmware spec `firmware-foundation-and-hardware-diagnostics` completed and approved.
  - requirements.md: 10 requirements with acceptance criteria.
  - design.md: modular architecture, data models, state machines, testing strategy.
  - tasks.md: 13 implementation tasks with dependency graph.
- Kiro steering files created: product, tech, structure, firmware-rules, development-workflow.
- REST API contract v1.0.0 approved.
  - openapi.yaml: 21 endpoints, 32 schemas, OpenAPI 3.1 validated.
  - API_CONTRACT.md, DATA_MODELS.md, DEVICE_COMMUNICATION.md, API_FLOWS.md.
  - API_DECISIONS.md: 16 approved decisions (AD-001–AD-016), no pending items.
  - API_CHANGELOG.md: contract version history.
- PlatformIO project scaffold (esp32dev + native test environments).
- Hardware confirmed: ESP32 DevKit V1, SG90, HC-SR04, DS1302 RTC, pin assignments documented.

### Not yet implemented
- Firmware module code (Logger, ConfigManager, StorageManager, hardware drivers, etc.).
- Backend server.
- Frontend web client.
- Physical hardware validation (pending flashing to real device).
