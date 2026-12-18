# Architecture Decision Records

This directory is the index for Architecture Decision Records (ADRs) for the pet food dispenser project.

## Existing Decision Records

Decisions approved to date are consolidated in two locations:

| Location | Decisions covered |
|---|---|
| `docs/api/API_DECISIONS.md` | 16 API and communication architecture decisions (AD-001–AD-016) |
| `.kiro/specs/firmware-foundation/design.md` → Key Decisions table | Firmware-specific design choices |

## Summary of Approved Decisions

| ID | Decision |
|---|---|
| AD-001 | ESP32 never exposes an HTTP server |
| AD-002 | REST over HTTPS with JSON — no MQTT or WebSocket in v1 |
| AD-003 | Polling intervals configurable via device config |
| AD-004 | Device and user authentication are strictly separate |
| AD-005 | Order TTL enforced by the backend |
| AD-006 | Servo status reported as INITIALIZED only (no position confirmation) |
| AD-007 | Interrupted operations are never automatically re-executed |
| AD-008 | System cannot report exact dispensed quantity |
| AD-009 | Config version comparison on polling (not full fetch every time) |
| AD-010 | Schedule deletions propagated by absence, not tombstones |
| AD-011 | Manual order expiry TTL default: 5 minutes |
| AD-012 | Device token lifetime: 1 hour |
| AD-013 | Maximum 20 events queued in NVS while offline |
| AD-014 | Scheduled feeding creates backend order records retroactively |
| AD-015 | Device rate limit: 120 req/min |
| AD-016 | Wi-Fi credentials stored only in NVS; never transmitted via API |

## ADR Template

For new decisions, create `ADR-NNN-short-title.md` using this structure:

```markdown
# ADR-NNN: Short Title

**Date:** YYYY-MM-DD
**Status:** Proposed | Approved | Superseded

## Context
What situation requires a decision?

## Decision
What was decided?

## Rationale
Why was this chosen over alternatives?

## Alternatives considered
What else was evaluated and why was it rejected?

## Consequences
What does this decision enable or constrain?
```
