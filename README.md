# Dispensador Automático de Alimento para Mascotas

An autonomous IoT device built on ESP32 DevKit V1 that dispenses a configurable portion of pet food on demand or on a local schedule, managed through a web interface and a REST API — with full local operation independent of network connectivity.

> **Status:** Foundation stage — firmware spec approved, API contract v1.0.0 approved, firmware implementation in progress. No physical validation completed yet.

---

## Table of Contents

- [Problem and Purpose](#problem-and-purpose)
- [Architecture](#architecture)
- [Hardware](#hardware)
- [Technology Stack](#technology-stack)
- [Repository Structure](#repository-structure)
- [Branch Model](#branch-model)
- [Development Status](#development-status)
- [Getting Started](#getting-started)
- [API Contract](#api-contract)
- [Security and Offline Operation](#security-and-offline-operation)
- [Standards and Quality](#standards-and-quality)
- [License](#license)
- [Contributing](#contributing)

---

## Problem and Purpose

Pet owners who travel or have irregular schedules cannot guarantee consistent feeding times. This device:

- Dispenses food at scheduled times using a local RTC clock, without requiring an Internet connection.
- Accepts manual feeding commands from a web interface.
- Monitors the food level in the deposit using an ultrasonic sensor.
- Logs every operation and reports diagnostics, feeding history, and status to a backend.
- Recovers safely from power interruptions without repeating a dispensing cycle.

---

## Architecture

Three independent components communicate through a single REST API over HTTPS:

```mermaid
graph LR
    FE["Frontend\n(Web Browser)"]
    BE["Backend\n(REST API + Database)"]
    FW["ESP32 Firmware\n(Hardware Control)"]

    FE -- "HTTPS / JSON" --> BE
    FW -- "HTTPS / JSON (polling)" --> BE

    style FW fill:#f4a261,color:#000
    style BE fill:#457b9d,color:#fff
    style FE fill:#2a9d8f,color:#fff
```

| Component | Responsibility |
|---|---|
| **Frontend** | User interface — manual feeding, schedules, status, history |
| **Backend** | Authentication, order lifecycle, configuration, persistence, history |
| **ESP32 Firmware** | Hardware control, local scheduling, sensor readings, offline operation |

The ESP32 always initiates HTTP connections. The backend never pushes data to the device. All coordination happens through REST polling.

---

## Hardware

| Component | Model | Connection | Notes |
|---|---|---|---|
| Microcontroller | ESP32 DevKit V1 | — | Main processor |
| Servo motor | SG90 | GPIO25 | Controls the dispenser door |
| Ultrasonic sensor | HC-SR04 | TRIG=GPIO26, ECHO=GPIO27 | Measures food level |
| Real-time clock | DS1302 | CLK=GPIO18, DAT=GPIO19, RST=GPIO5 | Local time for schedules |
| Power supply | 5 V / 3 A external | Servo + ESP32 | 100 µF decoupling capacitor on servo rail |
| Voltage divider | — | ECHO line | Adapts HC-SR04 5 V signal to 3.3 V for ESP32 |

> All GPIO assignments are fixed by the physical circuit. Do not change them in software.

The servo has no position feedback sensor. The firmware commands a target angle but cannot physically confirm the door closed.

---

## Technology Stack

| Layer | Technology | Status |
|---|---|---|
| Firmware | C++14, Arduino framework, PlatformIO | Scaffold ready |
| Firmware library | ESP32Servo (madhephaestus) | Configured |
| Firmware library | Ds1302 (Treboada) | Configured |
| Firmware storage | Preferences (NVS) built-in | Configured |
| Backend | To be selected | Not started |
| Frontend | To be selected | Not started |
| API | REST / HTTPS / JSON | Contract approved v1.0.0 |

Backend and frontend technology stacks have not been selected yet. The API contract is technology-independent.

---

## Repository Structure

```
dispensador_alimento_mascotas_ESP32/
│
├── README.md               ← This file
├── LICENSE                 ← MIT License
├── CHANGELOG.md            ← Project-level change history
├── CONTRIBUTING.md         ← Commit conventions and workflow
├── .gitignore
├── .editorconfig
│
├── docs/
│   ├── api/                ← REST API contract (source of truth)
│   │   ├── openapi.yaml
│   │   ├── API_CONTRACT.md
│   │   ├── DATA_MODELS.md
│   │   ├── DEVICE_COMMUNICATION.md
│   │   ├── API_FLOWS.md
│   │   ├── API_DECISIONS.md
│   │   └── API_CHANGELOG.md
│   ├── architecture/       ← System architecture documents
│   ├── requirements/       ← Firmware spec documents
│   ├── decisions/          ← Architecture decision records
│   ├── standards/          ← Applied standards reference
│   └── quality/            ← Quality plan
│
└── firmware/               ← ESP32 firmware (see firmware branch)
    ├── README.md
    ├── platformio.ini
    └── src/
```

The `backend/` and `frontend/` directories will be created on their respective branches when implementation begins.

---

## Branch Model

| Branch | Contains | Based on |
|---|---|---|
| `main` | Documentation, API contract, architecture | — |
| `firmware` | ESP32 C++ source, PlatformIO, hardware docs | `main` |
| `backend` | Server implementation (not started) | `main` |
| `frontend` | Web client (not started) | `main` |

The API contract in `main/docs/api/` is the single source of truth for all three development teams.

---

## Development Status

| Component | Stage | Physical Validation |
|---|---|---|
| Firmware spec | ✅ Approved | — |
| API contract | ✅ Approved v1.0.0 | — |
| Firmware scaffold | ✅ PlatformIO configured | ⏳ Pending |
| Firmware modules | 🔲 Not implemented | ⏳ Pending |
| Backend | 🔲 Not started | — |
| Frontend | 🔲 Not started | — |
| Physical hardware test | ⏳ Pending | ⏳ Pending |

> Physical validation requires flashing the firmware to the actual ESP32 DevKit V1 circuit and testing each component in sequence. See `firmware/README.md` for the physical test procedure.

---

## Getting Started

### Firmware

Requirements: [PlatformIO](https://platformio.org/) installed (VS Code extension or CLI).

```bash
# Clone the repository
git clone https://github.com/franciscogabrielrodriguez7-tech/dispensador_alimento_mascotas_ESP32.git
cd dispensador_alimento_mascotas_ESP32

# Switch to the firmware branch
git checkout firmware

# Navigate to the firmware directory
cd firmware

# Build for ESP32
pio run

# Run host-side unit tests (no hardware required)
pio test -e native

# Flash to device
pio run -t upload

# Open serial monitor
pio device monitor
```

### API Contract

The OpenAPI 3.1 spec can be viewed with any OpenAPI-compatible tool:

```bash
# View with Swagger UI (requires Docker)
docker run -p 8080:8080 -e SWAGGER_JSON=/api/openapi.yaml \
  -v $(pwd)/docs/api:/api swaggerapi/swagger-ui

# Or open docs/api/openapi.yaml in Swagger Editor: https://editor.swagger.io
```

---

## API Contract

The REST API contract is the shared source of truth for all three components. It lives in `docs/api/` on the `main` branch.

| Document | Purpose |
|---|---|
| `openapi.yaml` | Formal OpenAPI 3.1 specification (21 endpoints, 32 schemas) |
| `API_CONTRACT.md` | Architecture, flows, security, synchronisation |
| `DATA_MODELS.md` | JSON schemas and field definitions |
| `DEVICE_COMMUNICATION.md` | ESP32 polling, authentication, offline behaviour |
| `API_FLOWS.md` | Sequence and state diagrams for all major flows |
| `API_DECISIONS.md` | 16 approved architectural decisions |
| `API_CHANGELOG.md` | Contract version history |

**Current version:** 1.0.0 — approved, no pending decisions.

---

## Security and Offline Operation

### Security highlights

- HTTPS required in production. HTTP refused.
- User authentication: JWT (15 min access + 30-day refresh).
- Device authentication: device API key → 1-hour device token. Never uses user credentials.
- Wi-Fi credentials stored only in ESP32 NVS. Never transmitted through the API.
- Secrets never committed to source code.

### Offline operation

The ESP32 operates fully without network connectivity:

- Local schedules execute using the DS1302 RTC clock.
- Configuration persists in NVS across power cycles.
- Results and events are queued locally and synced on reconnection.
- Manual orders cannot be received while offline (expected behaviour).
- An interrupted dispensing cycle is never automatically repeated.

---

## Standards and Quality

This project uses the following standards as technical guidance. See `docs/standards/` for details.

| Standard | Application |
|---|---|
| ISO/IEC/IEEE 12207 | Software lifecycle processes |
| ISO/IEC/IEEE 29148 | Requirements engineering and traceability |
| ISO/IEC 25010 | Software quality model (functional suitability, reliability, security, maintainability) |
| ISO/IEC 27001/27002 | Information security controls |
| ISO/IEC/IEEE 42010 | Architecture description |

No formal certification is claimed. These standards inform the project's organisation and quality criteria.

---

## License

This project is licensed under the **MIT License**. See [LICENSE](LICENSE) for details.

Third-party libraries (ESP32Servo, Ds1302, Arduino ESP32 core) retain their own licenses.

---

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the commit convention, branch workflow, and pull request guidelines.

This project uses [Conventional Commits](https://www.conventionalcommits.org/). Example:

```
feat(firmware): implement SensorDriver with median sampling
docs(api): add order expiry flow diagram
fix(firmware): correct servo homing on interrupted boot
```
