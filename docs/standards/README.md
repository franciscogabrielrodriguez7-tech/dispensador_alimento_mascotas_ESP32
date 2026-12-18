# Applied Standards Reference

This document explains which international standards are used as guidance in this project, how they are applied, and what has not yet been evaluated.

**Important:** No formal certification is claimed. These standards inform organisation, quality criteria, and technical decisions proportional to the project's scope. Content from the standards is not reproduced here; only their application is described.

---

## ISO/IEC/IEEE 12207 — Software Lifecycle Processes

**Edition considered:** ISO/IEC/IEEE 12207:2017

**Applied to:**
- Organisation of development activities into defined phases: specification → design → implementation → testing → integration.
- The Kiro spec workflow mirrors the technical processes defined in 12207: requirements analysis, architectural design, implementation, verification, and validation.
- The branch model (main / firmware / backend / frontend) reflects configuration management and integration processes.

**Not yet evaluated:** maintenance processes, retirement processes, supplier management (relevant if external libraries or cloud services are added).

---

## ISO/IEC/IEEE 29148 — Requirements Engineering

**Edition considered:** ISO/IEC/IEEE 29148:2018

**Applied to:**
- Firmware requirements are expressed as verifiable statements with explicit acceptance criteria (see `.kiro/specs/firmware-foundation/requirements.md`).
- Each requirement is uniquely identified (Req 1–10) and traceable to implementation tasks.
- Acceptance criteria use SHALL language for mandatory requirements.
- Ambiguous requirements are flagged before implementation begins.

**Not yet evaluated:** full traceability matrix between requirements and test results (pending firmware implementation).

---

## ISO/IEC 25010 — Software Quality Model

**Edition considered:** ISO/IEC 25010:2023

**Applied to the following quality characteristics:**

| Characteristic | Application |
|---|---|
| Functional suitability | Requirements and acceptance criteria define expected behaviour precisely |
| Performance efficiency | Firmware uses non-blocking millis()-based state machines; API rate limits defined |
| Reliability | Reset recovery, interrupted-operation detection, NVS persistence |
| Security | JWT authentication, device token separation, HTTPS enforcement, no secrets in code |
| Maintainability | Modular firmware architecture, single-responsibility modules, documented interfaces |
| Portability | PlatformIO supports multiple boards; REST API is technology-independent |

**Not yet evaluated:** usability testing (frontend not started); performance benchmarks under load (backend not started); compatibility testing across browsers.

---

## ISO/IEC 27001 / ISO/IEC 27002 — Information Security

**Editions considered:** ISO/IEC 27001:2022 / ISO/IEC 27002:2022

**Applied controls:**

| Control area | Implementation |
|---|---|
| Access control | Separate user and device tokens; device tokens scoped to one device |
| Cryptography | HTTPS/TLS required; JWT signing |
| Credential management | Device API key stored only in NVS; never in source code or API responses |
| Secure communications | HTTPS enforced; HTTP refused in production |
| Logging | All operations logged; no secrets in log output |
| Vulnerability management | .gitignore prevents committing secrets; .env files excluded |

**Not yet evaluated:** formal risk assessment, incident response plan, penetration testing (appropriate when backend reaches production).

---

## ISO/IEC/IEEE 42010 — Architecture Description

**Edition considered:** ISO/IEC/IEEE 42010:2022

**Applied to:**
- Architecture documented from multiple viewpoints: context, functional, concurrency, and deployment.
- Stakeholders and their concerns are identified (device operator, firmware developer, backend developer, frontend developer).
- Architecture decisions are recorded with rationale and alternatives (see `docs/decisions/` and `docs/api/API_DECISIONS.md`).
- Component interfaces are explicitly defined in the firmware design and OpenAPI contract.

**Not yet evaluated:** formal architecture conformance review (appropriate before production release).

---

## References

- ISO/IEC/IEEE 12207:2017 — https://www.iso.org/standard/63712.html
- ISO/IEC/IEEE 29148:2018 — https://www.iso.org/standard/72089.html
- ISO/IEC 25010:2023 — https://www.iso.org/standard/35733.html
- ISO/IEC 27001:2022 — https://www.iso.org/standard/27001
- ISO/IEC 27002:2022 — https://www.iso.org/standard/75652.html
- ISO/IEC/IEEE 42010:2022 — https://www.iso.org/standard/74393.html
