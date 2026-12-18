# Firmware — ESP32 Pet Food Dispenser

All source code, configuration, and documentation for the ESP32 firmware lives here. The formal requirements are the Kiro spec in `../.kiro/specs/firmware-foundation/`; the coding rules are the steering files in `../.kiro/steering/`.

## Hardware

| Component | Model | Pins |
|---|---|---|
| Microcontroller | ESP32 DevKit V1 | — |
| Servo | SG90 | GPIO25 (5 V rail with 100 uF decoupling) |
| Ultrasonic sensor | HC-SR04 | TRIG=GPIO26, ECHO=GPIO27 via 5V->3.3V divider |
| RTC | DS1302 | CLK=GPIO18, DAT=GPIO19, RST=GPIO5 (CR2032 backup) |

The physical circuit is mounted and tested at wiring level. Pin assignments are fixed by the circuit; software must never change them.

The SG90 has no position feedback sensor: the firmware commands angles and reports `INITIALIZED`, never physical confirmation of closure.

## Build and test

```bash
cd firmware

pio run                      # compile ESP32 target
pio run -t upload            # flash the board
pio device monitor           # serial monitor at 115200
pio test -e native           # host-side unit tests (no hardware needed)
```

On this machine PlatformIO Core runs via `python -m platformio ...`; a host g++ is required for the native tests (a portable WinLibs MinGW in PATH is sufficient).

### Verified results (host machine, no hardware)

- Native unit tests: 6 suites, 59/59 cases PASSED (config validation, sensor logic, servo limits, RTC year range, operation-record transitions, dispenser controller state machine).
- ESP32 target compile: see `../CHANGELOG.md` for the recorded result of the latest build.

Physical validation was executed on the mounted circuit (2026-12-18) with results recorded below. Procedure P1-P8 below remains the reference for re-runs.

### Physical validation results (mounted circuit)

| Test | Result | Evidence (serial log, captured) |
|---|---|---|
| P1 boot diagnostics | PASSED | full summary line; servo=INITIALIZED (+user-confirmed homing motion), sensor/storage RESPONDING, config=DEFAULT, interruptedOp=0, resetReason=1 |
| P2 servo cycle | PASSED | one open (90 deg) -> ~2 s hold -> one close; user confirmed single physical portion |
| P3 sensor bands | PASSED | 5.12 cm->AVAILABLE, 11.84 cm->LOW, 18.81 cm->EMPTY; invalid path observed with open air |
| P4 RTC set + retention | ⚠️ OPEN — hardware (F4) | Set confirmed RESPONDING in-session (`t` → `2026-12-18 15:15:52 ok`). Retention across total power outage intermittent (year=2000/2013 on subsequent cold boots). Probable cause: ZS-042 module has metallic SMD component (R6 ≈ 200 Ω load resistor) adjacent to CR2032 holder; with VCC present this feeds VBAT from VCC preventing battery from holding the oscillator on power loss. Resolution path: (a) measure VBAT vs GND with VCC off — should be ≥ 2.8 V; (b) if VBAT < 2.5 V with fresh battery seated, R6 is draining it; remove R6 or add 1N4148 in series from VCC to VBAT. Cannot close until measured. |
| P5 NVS persistence | PASSED | two consecutive boots storage=RESPONDING, config=DEFAULT, no [ERROR][Storage]; magic/version fallback path exercised |
| P6 interrupted-cycle recovery | PASSED | real power cut during HOLDING (no closing/completed logs, single pre-cut cycle, single post-cut boot, servo homed, no auto re-dispense) + in-session controlled reset captured: WARN interrupted-cycle line and summary interruptedOp=1 |
| P7 offline operation | PASSED | >200 s continuous run with Wi-Fi absent; dispense/level/RTC serial commands kept working; heartbeat/keep-alive present |
| P8 duplicate guard | PASSED | second 'd' during active cycle rejected (state logged); single physical motion confirmed by user |

Findings from physical validation:
- F1 (fixed, 5c6efb4): absent NVS namespace no longer reports storage FAILED; provisioning on virgin partition verified on hardware.
- F4 (open, hardware — probable cause identified): DS1302 ZS-042 module likely has R6 load resistor adjacent to CR2032 holder. With VCC present, R6 feeds VBAT from VCC; on total power loss VBAT collapses before CR2032 can sustain the oscillator. Resolution: measure VBAT with VCC off (expect ≥ 2.8 V); if below threshold, remove R6 or add 1N4148 series diode from VCC to VBAT. Firmware behaviour confirmed correct (detects implausible year, reports FAILED, no blocking). Cannot close F4 without voltage measurement.
- F5 (observation, next-stage backlog): Wi-Fi retry log lines appeared far more often than the configured 15 s interval during the long offline capture; functionality stayed non-blocking, but logging cadence deserves review when connectivity work resumes.
- Serial-port note: opening/closing the COM port can auto-reset the board (CH340 DTR/RTS). In-session controlled resets were used for deterministic captures.

## Sensor calibration (pending)

The sensor thresholds in `ConfigDefaults.h` are PROVISIONAL. Physical calibration must be performed with the dispenser in its real operating position and the deposit filled, half-filled, and empty.

**Procedure (when ready):**

| Step | Action | Measure with `l` | Updates |
|---|---|---|---|
| 1 | Fill deposit completely | Record distance → `fullDist` | `ConfigDefaults.h` |
| 2 | Reduce to low level (≈ 20–25 % remaining) | Record distance → `lowDist` | `ConfigDefaults.h` |
| 3 | Empty deposit completely | Record distance → `emptyDist` | `ConfigDefaults.h` |
| 4 | Note minimum possible distance (sensor face to full deposit surface) | Confirm `minValidDist` ≤ value | `ConfigDefaults.h` |
| 5 | Note maximum useful distance (empty deposit + margin) | Confirm `maxValidDist` ≥ value | `ConfigDefaults.h` |

Take 3–5 `l` readings per state and use the median as the reference value. After updating `ConfigDefaults.h`, recompile, reflash and verify that dispensing is blocked when empty and permitted when filled.

**Current PROVISIONAL values** (from `ConfigDefaults.h`):

| Parameter | Provisional | Status |
|---|---|---|
| `fullDist` | 3.0 cm | PROVISIONAL |
| `lowDist` | 10.0 cm | PROVISIONAL |
| `emptyDist` | 18.0 cm | PROVISIONAL |
| `minValidDist` | 2.0 cm | PROVISIONAL |
| `maxValidDist` | 25.0 cm | PROVISIONAL |

## Module structure

```
src/
  main.cpp                    -- wiring + serial diagnostic tools only
  core/DispenserController.h   -- header-only state machine (host-testable)
  core/DispenserInterfaces.h   -- seams the controller depends on
  hardware/Pins.h              -- physical pin map (single source of truth)
  hardware/ServoDriver.*       -- SG90 via ESP32Servo, limits enforced
  hardware/SensorDriver.*      -- HC-SR04 burst acquisition
  hardware/SensorLogic.h       -- pure median/classification logic
  hardware/RTCDriver.*         -- DS1302 (Treboada/Ds1302)
  config/SystemConfig.h        -- aggregated configuration structs
  config/ConfigDefaults.h      -- PROVISIONAL defaults
  config/ConfigValidator.h     -- header-only validation rules
  config/ConfigManager.*       -- NVS-first load/apply
  storage/OperationRecord.h    -- record model + transition rules
  storage/StorageManager.*     -- sole Preferences/NVS owner
  diagnostics/Logger.h         -- header-only serial logger
  diagnostics/DiagnosticReport.h
  diagnostics/StartupDiagnostics.* -- approved boot sequence
  connectivity/WiFiManager.*   -- non-blocking Wi-Fi connect/reconnect
test/
  test_config_validation/  test_sensor_logic/  test_servo_limits/
  test_rtc_validation/    test_operation_record/  test_dispenser_controller/
```

Design notes:
- Pure logic is header-only so the native tests link the exact production rules (PlatformIO native test programs do not link project source units).
- Hardware-dependent translation units compile empty under `NATIVE_ENV`, so one tree serves both targets.
- The controller depends only on the interfaces in `core/DispenserInterfaces.h`; concrete drivers implement them, and the tests drive the same logic with fakes.

## Serial diagnostic tools (115200 baud)

| Key | Action |
|---|---|
| `h` | print help |
| `d` | request a manual dispensing cycle |
| `l` | read the food level once |
| `r` | reprint the startup diagnostic summary |
| `t` | set the DS1302 to the firmware build date/time |
| `p` | write a PENDING operation record (power-cut recovery rehearsal) |
| `x` | clear the stored operation record |

Wi-Fi credentials are intentionally NOT settable over serial in this stage; they belong to NVS provisioning (API decision AD-016).

## Physical validation procedure

Execute in order on the mounted circuit. Required: firmware flashed, serial monitor open at 115200, device powered from the 5 V / 3 A supply.

### P1 — Boot diagnostics
1. Press EN/RESET.
2. Expect, within ~2 s, lines beginning `[INFO][Main] booting`, then per-component lines, then:
   `[INFO][Diag] summary: servo=INITIALIZED sensor=RESPONDING rtc=RESPONDING storage=RESPONDING config=DEFAULT interruptedOp=0 resetReason=N`.
3. Acceptance: servo INITIALIZED (never RESPONDING); sensor RESPONDING; storage RESPONDING; rtc RESPONDING after P4 has set time once (FAILED with `oscillator halted` is expected on a brand-new DS1302 until P4).

### P2 — Servo cycle
1. Send `d`.
2. Expect: `manual dispense accepted`, then Core state lines `MEASURING -> OPENING -> HOLDING -> CLOSING -> COMPLETED`, and Servo open/close command logs.
3. Observe the gate physically opening, holding ~2 s, returning closed.
4. Acceptance: exactly one open and one close motion per `d`; a second `d` during the hold logs `duplicate dispense rejected`.

### P3 — Sensor levels
1. With the deposit empty-ish/known targets, send `l` repeatedly while placing a flat obstacle at roughly 5 cm, 15 cm, and 25 cm from the sensor face.
2. Expect `[INFO][Sensor] median distance X cm -> level N` with levels AVAILABLE (~5 cm), LOW (~15 cm), EMPTY (>=18 cm), and invalid handling beyond 25 cm.
3. Acceptance: boundaries match the configured thresholds (PROVISIONAL until you calibrate real distances into NVS later).

### P4 — RTC set and retention
1. Send `t` once; expect `RTC set from build time: ok (RESPONDING)`.
2. Send `r`; expect rtc=RESPONDING.
3. Remove main power for >=1 minute (CR2032 installed), repower, send `r`.
4. Acceptance: rtc stays RESPONDING and epoch advances across the outage (heartbeats `[INFO][RTC]`/time plausible).

### P5 — Configuration persistence
1. Reboot twice; both summaries must show config=DEFAULT on a fresh NVS, or config=NVS once a future config write path exists.
2. Acceptance: no `[ERROR][Storage]` lines; NVS opens RESPONDING every boot.

### P6 — Interrupted-cycle recovery
1. Send `p` (writes a PENDING record), then cut power within a few seconds.
2. Repower and watch the boot summary.
3. Acceptance: a `[WARN][Diag] interrupted dispensing cycle detected` line; summary shows interruptedOp=1; servo still commanded closed at boot; NO portion is dispensed automatically. Send `x` afterwards to clear the record.
4. Real-cycle variant (optional): send `d` and cut power exactly during the HOLD phase; same acceptance plus the record path exercised by the real cycle.

### P7 — Wi-Fi absence / local operation
1. Leave credentials unset (they are not provisioned in this stage).
2. Expect `[WARN][WiFi] no credentials provisioned; staying offline (local operation continues)` and heartbeats continuing every 15 s.
3. Acceptance: dispensing (`d`), level reads (`l`), and RTC (`t`) all keep working with Wi-Fi down; no blocking or watchdog resets.

### P8 — Duplicate-order guard (manual)
1. Send `d` and, during the hold, send `d` again.
2. Acceptance: second request logs rejection; only one portion is dispensed.

Record every result (pass/fail, observed distances, angles) before marking the spec tasks physically validated.
