# Architecture Documentation

This directory contains system-level architecture documents for the pet food dispenser project.

## Contents

| Document | Description |
|---|---|
| (see `docs/api/`) | REST API contract and communication architecture |
| (see firmware spec) | Firmware module architecture and state machines |

## System Architecture Summary

Three independent components collaborate through a REST API:

```
Frontend (browser) ──HTTPS──▶ Backend API ◀──HTTPS polling── ESP32 Firmware
                                   │
                              Database
```

### Component boundaries

- **Frontend**: never controls hardware directly. All actions go through the backend.
- **Backend**: never pushes to the device. It is a passive recipient of device-initiated requests.
- **ESP32**: always initiates communication. Operates fully offline when Wi-Fi is unavailable.

### Key architectural decisions

All 16 approved architectural decisions are documented in `docs/api/API_DECISIONS.md`.

The architecture follows the viewpoints defined in ISO/IEC/IEEE 42010:
- **Context view**: three-component system communicating over HTTPS.
- **Functional view**: hardware control (ESP32), data management (backend), user interaction (frontend).
- **Concurrency view**: single-threaded cooperative firmware; independently scalable backend.
- **Deployment view**: ESP32 on local network; backend on a server or cloud; frontend in browser.

## References

- `docs/api/API_CONTRACT.md` — full communication architecture
- `docs/api/API_FLOWS.md` — sequence and state diagrams
- Firmware spec: `.kiro/specs/firmware-foundation/design.md`
