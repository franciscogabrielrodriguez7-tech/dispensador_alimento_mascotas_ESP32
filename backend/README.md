# Backend — Pet Food Dispenser API Server

This directory will contain the server-side implementation of the REST API.

## Status

Not started. Technology stack not yet selected.

## Responsibilities

- User authentication and session management.
- Device registration and authentication.
- Order lifecycle management (pending → accepted → completed / failed / interrupted / expired).
- Device configuration storage and versioning.
- Schedule management and versioning.
- Receiving and persisting device status reports, measurements, and events.
- Serving feeding history to the frontend.

## API Contract

The backend implements the contract defined in `../docs/api/`.

Before writing any code, read:
- `../docs/api/API_CONTRACT.md` — full functional specification
- `../docs/api/openapi.yaml` — formal OpenAPI 3.1 schema
- `../docs/api/DATA_MODELS.md` — request/response structures
- `../docs/api/API_DECISIONS.md` — approved architectural decisions

## Conventions

- All endpoints versioned under `/api/v1/`.
- JSON request and response bodies.
- HTTPS required in production.
- JWT for user tokens; device API key exchange for device tokens.
- Rate limiting: 60 req/min per user token; 120 req/min per device token.

## Technology

Technology stack to be selected. The contract is technology-independent.
No framework, database, or ORM is mandated by this repository.

## Contributing

See `../CONTRIBUTING.md` for commit conventions and branch workflow.
