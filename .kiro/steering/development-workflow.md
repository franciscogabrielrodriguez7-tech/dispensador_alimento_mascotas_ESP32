# Development Workflow

## Working with the Spec

- All implementation work is driven by tasks in tasks.md.
- Each task maps to specific requirements in requirements.md.
- Complete tasks in dependency order per the Task Dependency Graph.
- Do not start a task whose dependencies are not yet passing.

## Incremental Development

- Implement one task at a time.
- Each task must compile cleanly before the next begins.

## Compilation and Testing

- Run `pio run` after every change to confirm the firmware target compiles.
- Run `pio test -e native` for all host-side unit tests.
- Host-side tests do not require the ESP32 to be connected.
- Record the result of every test run (pass/fail count, any failures).

## Physical Validation

- Physical tests require the actual ESP32 DevKit V1 with the mounted circuit.
- Never report a physical test as passing based on code review or simulation.
- Mark untested physical items as: PENDING PHYSICAL VALIDATION.

## Error Reporting

- If compilation fails, report the full error message and the resolution.
- Do not suppress compiler warnings about implicit conversions or uninitialized variables.
- If a physical test reveals a discrepancy with the spec, report it before changing any code.

## Scope Discipline

- Do not implement features, refactors, or optimisations outside the current task.
- If a task reveals a spec ambiguity, stop and report it.
- Changes to requirements.md or design.md require user approval.
