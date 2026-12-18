# Frontend — Pet Food Dispenser Web Client

This directory will contain the web client for managing and controlling the dispenser.

## Status

Not started. Technology stack not yet selected.

## Responsibilities

- User login and session management.
- Sending manual feeding commands.
- Creating, editing, and deleting feeding schedules.
- Viewing device status, food level, and connection state.
- Viewing feeding history and system events.
- Updating device configuration (servo angles, sensor thresholds, intervals).

## API Contract

The frontend consumes the contract defined in `../docs/api/`.

Before writing any code, read:
- `../docs/api/API_CONTRACT.md` — full functional specification
- `../docs/api/openapi.yaml` — formal OpenAPI 3.1 schema (use for client generation or validation)
- `../docs/api/DATA_MODELS.md` — JSON field definitions

## Important Constraints

- The frontend never controls hardware directly. All actions go through the backend.
- Servo status must be displayed as "command sent" only — not as physical confirmation.
- The system cannot report an exact dispensed quantity. Do not display precision the hardware cannot provide.
- Feeding history shows order states: completed, failed, interrupted, expired, cancelled.

## UX / UI Guidelines

- Mobile-first responsive design (device operated from a phone).
- Accessible: WCAG 2.1 Level AA as target.
- Clear distinction between pending orders, active orders, and history.
- Offline indicator: show when the device has not reported in recently.

## Security

- Access tokens stored in memory only (not localStorage).
- Refresh tokens handled as HttpOnly cookies.
- No secrets, tokens, or API keys in client-side code.

## Technology

Technology stack to be selected. The contract is technology-independent.

## Contributing

See `../CONTRIBUTING.md` for commit conventions and branch workflow.
