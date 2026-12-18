# Quality Plan

This document defines the quality criteria, verification approach, and testing strategy for the pet food dispenser project.

---

## Quality Objectives

Derived from the ISO/IEC 25010 quality model:

| Characteristic | Objective | Verification method |
|---|---|---|
| Functional suitability | Each requirement has verifiable acceptance criteria | Unit tests + physical validation |
| Reliability | System recovers safely from power interruptions and sensor failures | Physical reset-recovery test |
| Security | No secrets in code; HTTPS enforced; tokens scoped correctly | Code review + API contract audit |
| Maintainability | Each module has a single responsibility; no business logic in main.cpp | Code review against design.md |
| Performance | No blocking delay() in main loop; polling non-blocking | Code review + timing tests |

---

## Testing Levels

### Level 1 — Host-side unit tests (no hardware required)

Run with `pio test -e native` from the `firmware/` directory.

| Test | Validates |
|---|---|
| Config validation | Requirements 2.3, 2.4 — invalid configs rejected |
| Sensor classification logic | Requirements 5.4, 5.5 — AVAILABLE/LOW/EMPTY/INVALID |
| Median algorithm | Requirements 5.2, 5.3 — correct median under various sample counts |
| Operation record state transitions | Requirements 3.4–3.6, 8.7 — no illegal state regressions |
| Servo angle limits | Requirement 4.4 — out-of-range angles rejected silently |
| Dispense guard | Requirement 4.7 — duplicate commands blocked while cycle active |
| RTC datetime validation | Requirements 6.5, 6.6 — year range [2024, 2099] |

### Level 2 — On-device integration tests (requires hardware)

| Test | Validates |
|---|---|
| Servo homing on boot | Requirement 4.8 |
| Servo open/close cycle | Requirements 4.1–4.3 |
| HC-SR04 food level classification | Requirements 5.1–5.8 |
| DS1302 time retention across power cycle | Requirements 6.3–6.7 |
| NVS config persistence | Requirements 3.1–3.3 |
| Startup diagnostic summary | Requirements 7.1–7.9 |
| Interrupted cycle detection on reset | Requirements 8.1–8.7 |
| Wi-Fi loss — local operation continues | Requirements 9.3, 9.4 |

### Level 3 — API integration tests (requires backend)

| Test | Validates |
|---|---|
| Order lifecycle (pending → accepted → completed) | API Contract Section 4 |
| Order expiry (TTL) | AD-011 |
| Idempotent result posting | API Contract Section 9 |
| Config sync (version check + fetch) | AD-009 |
| Schedule sync and offline execution | API Contract Section 6 |

---

## Definition of Done

A task from `tasks.md` is complete when:

1. All host-side unit tests for that task pass (`pio test -e native`).
2. The firmware target compiles without errors or warnings (`pio run`).
3. Any physical validation steps are either completed on real hardware or explicitly marked **PENDING PHYSICAL VALIDATION** with a documented test procedure.
4. Code has been reviewed against the firmware rules in `.kiro/steering/firmware-rules.md`.
5. No new `// PROVISIONAL` defaults have been left without a note explaining what physical calibration is needed.

---

## Known Limitations

- The servo has no position feedback. The system cannot confirm the door physically closed.
- The system cannot measure the exact quantity of food dispensed.
- Scheduled execution requires the DS1302 RTC to have been set at least once after a fresh module or dead battery.
- Physical validation has not been performed yet. All results are based on design and code review only.
