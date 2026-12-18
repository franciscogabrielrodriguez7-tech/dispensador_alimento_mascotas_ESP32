# Firmware Development Rules

1. Never invent hardware. Only use pins and components in tech.md and the spec.
2. Never change pin assignments without updating the physical circuit and the spec.
3. Respect voltage levels. ECHO is conditioned via voltage divider. Never connect 5 V to ESP32 GPIO inputs directly.
4. Do not assert physical servo position. The servo has no feedback sensor.
5. Never hardcode configurable parameters. All tuneable values come from SystemConfig.
6. Always validate before applying. No config is used or persisted without ConfigValidator.
7. Mark provisional defaults with: // PROVISIONAL - requires physical calibration
8. No blocking delay() in the main loop. Use millis()-based state machines.
9. No FreeRTOS tasks in Stage 1.
10. Never repeat an interrupted dispense automatically.
11. Block dispensing on EMPTY or INVALID sensor readings. Log the reason.
12. Maintain local operation on Wi-Fi loss.
13. A communication failure must not cause a second dispense.
14. Keep main.cpp free of business logic.
15. Only StorageManager includes Preferences.h.
16. Write unit tests for pure logic (config validation, sensor classification, median, state guards).
17. Never report a physical test as passing unless run on actual hardware.
18. Do not implement features outside the approved spec scope.
19. Changes to requirements.md or design.md require user approval.
