# Changelog

All notable changes to this project are documented here.
This file covers the project as a whole. Component-specific changes are in `docs/api/API_CHANGELOG.md`.

Format follows [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).
Versioning follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

### Firmware
- Scaffold created: PlatformIO project, module directory structure, empty main.cpp.
- Firmware implementation pending (see `firmware` branch).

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
