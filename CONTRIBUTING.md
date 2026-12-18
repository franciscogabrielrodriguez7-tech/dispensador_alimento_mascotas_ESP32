# Contributing Guide

## Branch model

| Branch | Purpose |
|---|---|
| `main` | Integration, shared documentation, API contract |
| `firmware` | ESP32 C++ source, PlatformIO config, hardware docs |
| `backend` | Server-side API implementation |
| `frontend` | Web client implementation |

Work on the appropriate development branch. Open a pull request to merge into `main` only when a feature is complete, tested, and reviewed.

## Conventional Commits

All commits in this repository follow the [Conventional Commits](https://www.conventionalcommits.org/) specification.

### Format

```
<type>(<scope>): <short description>

[optional body]

[optional footer(s)]
```

### Types

| Type | When to use |
|---|---|
| `feat` | A new feature |
| `fix` | A bug fix |
| `docs` | Documentation only |
| `style` | Formatting, no logic change |
| `refactor` | Code restructure, no behaviour change |
| `test` | Adding or updating tests |
| `build` | Build system, dependencies |
| `ci` | CI/CD configuration |
| `chore` | Maintenance tasks |
| `perf` | Performance improvement |
| `revert` | Reverting a previous commit |

### Scopes

`firmware` · `backend` · `frontend` · `api` · `docs` · `config` · `tests` · `ci`

### Examples

```
docs(api): add initial REST contract v1.0.0
feat(firmware): implement SensorDriver with median sampling
fix(firmware): correct servo closed-angle on startup
docs(architecture): describe ESP32 polling communication model
build(firmware): configure PlatformIO for esp32dev target
test(firmware): add host-side config validation unit tests
feat(backend): scaffold order lifecycle endpoints
```

### Rules

- Descriptions in **English**, lowercase type and scope.
- Keep the description under 72 characters.
- Do not use vague messages like `update`, `changes`, or `fixes`.
- Each commit represents one coherent change.
- Do not mix independent changes in one commit.
- Use `!` after the type and add `BREAKING CHANGE:` in the footer for breaking changes.
- Do not rewrite published history without explicit authorization.

## Pull requests

- Describe what changed and why.
- Reference the relevant spec requirement (e.g., `Implements Requirement 5.2`).
- Ensure the branch compiles cleanly before opening a PR.
- Do not open PRs for work in progress unless marked as Draft.

## Security

- Never commit `.env` files, API keys, Wi-Fi passwords, or tokens.
- Use `.env.example` files with placeholder values.
- If you accidentally commit a secret, report it immediately — do not just delete the file.
