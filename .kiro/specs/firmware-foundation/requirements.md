# Requirements Document

## Introduction

This document defines the requirements for the first development stage of the firmware for an automatic pet food dispenser built on an ESP32 DevKit V1. The scope covers the firmware foundation: modular architecture, centralised configuration, hardware abstraction, servo control, ultrasonic sensor reading, persistent storage strategy, startup diagnostics, and safe recovery after resets or power interruptions.

Wi-Fi connectivity beyond basic initialisation, HTTP communication with the REST API, the complete scheduling feature, and all frontend and backend concerns are explicitly out of scope for this stage.

## Glossary

| Term | Definition |
|---|---|
| **System** | The ESP32 firmware running on the pet food dispenser hardware |
| **Servo** | The SG90 servo motor connected to GPIO25, controlled via the ESP32Servo library |
| **Sensor** | The HC-SR04 ultrasonic distance sensor; TRIG on GPIO26, ECHO on GPIO27 |
| **RTC** | The DS1302 real-time clock module with CR2032 battery backup, connected to the ESP32 via its 3-wire serial interface: CLK on GPIO18, DAT on GPIO19, RST on GPIO5 |
| **NVS** | Non-Volatile Storage accessed through the Arduino `Preferences` library on the ESP32 |
| **Configuration** | The centralised, validated set of parameters that governs the behaviour of all modules |
| **Dispensing cycle** | A single end-to-end sequence: open servo → hold for the configured duration → close servo |
| **Food level** | The state derived from the sensor reading: AVAILABLE, LOW, or EMPTY |
| **AVAILABLE** | Sensor distance is below the LOW threshold; food is present and dispensing is permitted |
| **LOW** | Sensor distance is at or above the LOW threshold and below the EMPTY threshold; food is present but scarce; dispensing is permitted |
| **EMPTY** | Sensor distance is at or above the EMPTY threshold; dispensing is blocked |
| **Invalid reading** | A sensor measurement that falls outside the configured valid range, or whose acquisition timed out |
| **Closed angle** | The configured servo angle that keeps the dispenser door closed |
| **Open angle** | The configured servo angle that opens the dispenser door |
| **Diagnostic summary** | A data structure produced at startup that records the status of each hardware component |
| **Component status** | One of four states: INITIALIZED, RESPONDING, FAILED, or NOT_VERIFIED |
| **Interrupted operation** | A dispensing cycle that was recorded as started but whose completion was not recorded before a reset |
| **Operation record** | A persistent entry written before a dispensing cycle begins and updated when the cycle ends |
| **Cooperative scheduling** | A single-threaded execution model that uses `millis()` and state machines to avoid blocking `delay()` calls |

---

## Requirements

### Requirement 1: Modular Firmware Architecture

**User Story:** As a firmware developer, I want the firmware to be organised into independent modules with clear responsibilities, so that each module can be developed, tested, and replaced without affecting unrelated parts of the system.

#### Acceptance Criteria

1.1 THE System SHALL organise its source code into the following modules: Core, Hardware, Configuration, Storage, Diagnostics, and Connectivity, each in its own directory under `src/`.

1.2 THE System SHALL keep `main.cpp` free of business logic, limiting it to initialisation calls and the main loop delegation.

1.3 THE System SHALL define explicit C++ interfaces (abstract base classes or clearly bounded public APIs) between modules so that no module directly accesses the internals of another.

1.4 THE System SHALL avoid blocking `delay()` calls in the normal execution path, using `millis()`-based state machines for time-dependent behaviour instead.

1.5 THE System SHALL be buildable with PlatformIO targeting the ESP32 DevKit V1 using the Arduino framework.

---

### Requirement 2: Centralised, Validated Configuration

**User Story:** As a firmware developer, I want all tuneable parameters to be declared in a single configuration structure, so that calibration values can be adjusted without searching across multiple files.

#### Acceptance Criteria

2.1 THE System SHALL declare a single `SystemConfig` structure that aggregates the configuration sub-structures for the Servo, Sensor, RTC, and Connectivity modules.

2.2 THE System SHALL provide compile-time default values for every configuration parameter that is known before physical calibration, clearly marked as provisional.

2.3 THE System SHALL validate every configuration value against its defined constraints before applying it, and SHALL reject any configuration that violates those constraints.

2.4 IF a loaded configuration fails validation, THEN THE System SHALL fall back to the compiled default values and SHALL log the validation failure.

2.5 THE System SHALL expose the following servo configuration parameters: closed angle (degrees), open angle (degrees), open duration (decimal seconds), minimum allowed angle (degrees), maximum allowed angle (degrees).

2.6 THE System SHALL expose the following sensor configuration parameters: minimum valid distance (cm), maximum valid distance (cm), full-tank reference distance (cm), low-level reference distance (cm), empty-level reference distance (cm), number of samples, inter-sample interval (ms), minimum valid samples required, measurement timeout (ms).

2.7 THE System SHALL expose the following RTC configuration parameters: availability flag, timezone offset (minutes from UTC), and a halted-oscillator flag read at startup.

2.8 THE System SHALL expose the following connectivity configuration parameters: Wi-Fi SSID, Wi-Fi password, and reconnection interval (ms).

2.9 WHERE the RTC oscillator is halted or the datetime is out of range, THE System SHALL treat the RTC as unavailable for timestamp purposes and SHALL continue normal operation.

---

### Requirement 3: Persistent Storage

**User Story:** As a device operator, I want the dispenser to remember its last valid configuration after a power cycle, so that it resumes correct operation without manual reconfiguration.

#### Acceptance Criteria

3.1 THE System SHALL persist the active `SystemConfig` to NVS using the `Preferences` library whenever the configuration is successfully updated.

3.2 WHEN the System starts, THE System SHALL attempt to load the configuration from NVS before applying default values.

3.3 IF the configuration loaded from NVS fails validation, THEN THE System SHALL discard it, apply the compiled defaults, and log the event.

3.4 THE System SHALL persist an operation record to NVS before beginning each dispensing cycle, recording at minimum: start timestamp (if the RTC is available), cycle state (PENDING), and the requested open duration.

3.5 WHEN a dispensing cycle completes normally, THE System SHALL update the operation record in NVS to state COMPLETED before the cycle result is used for any downstream reporting.

3.6 IF the System detects at startup that an operation record in NVS has state PENDING, THEN THE System SHALL mark that record as INTERRUPTED and SHALL NOT repeat the dispensing cycle automatically.

3.7 THE System SHALL provide a Storage module with a public API that abstracts all NVS read and write operations, so that no other module accesses `Preferences` directly.

---

### Requirement 4: Servo Control

**User Story:** As a device operator, I want the servo to open the dispenser for a configurable duration and then reliably return to the closed position, so that a consistent portion of food is dispensed each time.

#### Acceptance Criteria

4.1 WHEN a dispensing cycle is commanded, THE System SHALL move the Servo to the configured open angle.

4.2 WHEN a dispensing cycle is commanded, THE System SHALL hold the Servo at the open angle for the configured open duration in decimal seconds.

4.3 WHEN the open duration elapses, THE System SHALL command the Servo to return to the configured closed angle.

4.4 THE System SHALL enforce that any commanded servo angle is within the configured mechanical limits, and SHALL reject commands that would exceed those limits.

4.5 THE System SHALL use the ESP32Servo library to generate the PWM signal for the SG90 on GPIO25.

4.6 THE System SHALL NOT assert that the Servo has physically reached its target position, because no position feedback sensor exists on the current hardware.

4.7 WHILE a dispensing cycle is active, THE System SHALL block any new dispensing command to prevent duplicate portions.

4.8 WHEN the System initialises, THE System SHALL command the Servo to the configured closed angle as the first servo operation.

---

### Requirement 5: Ultrasonic Sensor Reading

**User Story:** As a firmware developer, I want the system to reliably read the food level from the HC-SR04 and classify it, so that dispensing decisions are based on verified sensor data.

#### Acceptance Criteria

5.1 THE System SHALL drive the TRIG signal on GPIO26 and read the ECHO signal on GPIO27, with the ECHO signal conditioned through a voltage divider to 3.3 V before reaching the ESP32.

5.2 WHEN a measurement is requested, THE System SHALL collect the configured number of samples with the configured inter-sample interval and SHALL compute the median of the valid samples.

5.3 IF fewer than the configured minimum number of valid samples are obtained within the configured timeout, THEN THE System SHALL classify the measurement as an Invalid reading.

5.4 THE System SHALL classify a measured distance as AVAILABLE, LOW, or EMPTY according to the configured reference thresholds.

5.5 IF the computed distance falls outside the configured valid range, THEN THE System SHALL classify the measurement as an Invalid reading.

5.6 IF the food level is EMPTY, THEN THE System SHALL block the dispensing cycle and SHALL log the reason.

5.7 IF the measurement is an Invalid reading, THEN THE System SHALL block the dispensing cycle and SHALL log the reason.

5.8 IF the food level is AVAILABLE or LOW, THEN THE System SHALL permit the dispensing cycle to proceed.

---

### Requirement 6: RTC Integration

**User Story:** As a firmware developer, I want the firmware to integrate the confirmed DS1302 RTC module so that the system can read a reliable local time for operation records and future scheduling, independent of network connectivity.

#### Acceptance Criteria

6.1 THE System SHALL include an RTC hardware abstraction with a public API that exposes: initialise, isAvailable, getDateTime, and setDateTime operations.

6.2 THE System SHALL use the `Treboada/Ds1302` library (PlatformIO registry) to communicate with the DS1302 on CLK → GPIO18, DAT → GPIO19, RST → GPIO5.

6.3 WHEN the RTCDriver is initialised, THE System SHALL check whether the DS1302 oscillator is halted and SHALL log the result.

6.4 IF the DS1302 oscillator is halted at startup, THEN THE System SHALL report the RTC as FAILED in the diagnostic summary and SHALL log a warning that the time must be set before scheduling can be used.

6.5 WHEN the RTCDriver is initialised and the oscillator is running, THE System SHALL validate that the date and time fall within a plausible range (year 2024–2099) before trusting the value.

6.6 IF the date and time fall outside the plausible range, THEN THE System SHALL report the RTC as FAILED and SHALL log the out-of-range value.

6.7 WHERE the RTC is available and responding, THE System SHALL record the current epoch in the operation record before each dispensing cycle.

---

### Requirement 7: Startup Diagnostics

**User Story:** As a firmware developer, I want the system to run a self-check at boot and produce a diagnostic summary, so that hardware faults or misconfigurations are detected before the device enters normal operation.

#### Acceptance Criteria

7.1 WHEN the System starts, THE System SHALL execute a startup diagnostic sequence before entering the main loop.

7.2 THE System SHALL assign each hardware component one of the following status values in the diagnostic summary: INITIALIZED, RESPONDING, FAILED, or NOT_VERIFIED.

7.3 THE System SHALL report the Servo as INITIALIZED after sending the first closed-angle command, and SHALL NOT report it as RESPONDING because no position feedback sensor exists.

7.4 THE System SHALL report the Sensor as RESPONDING if it produces at least one valid reading during the diagnostic sequence, or as FAILED if it cannot.

7.5 THE System SHALL report the RTC as RESPONDING if the DS1302 oscillator is running and the datetime is within the plausible range, or as FAILED if the oscillator is halted or the datetime is out of range.

7.6 THE System SHALL report the Storage as RESPONDING if NVS can be opened and read successfully, or as FAILED if it cannot.

7.7 THE System SHALL load and validate the configuration from NVS during the diagnostic sequence and SHALL record the outcome in the diagnostic summary.

7.8 WHEN the diagnostic sequence is complete, THE System SHALL log the full diagnostic summary over the serial interface.

7.9 IF the Sensor reports FAILED during diagnostics, THEN THE System SHALL block dispensing until a successful reading is obtained, but SHALL continue normal operation of all other modules.

---

### Requirement 8: Reset and Power-Interruption Recovery

**User Story:** As a device operator, I want the dispenser to handle unexpected resets safely, so that the servo always returns to the closed position on startup and partial dispenses are never silently repeated.

#### Acceptance Criteria

8.1 WHEN the System starts after any reset, THE System SHALL check NVS for an operation record in PENDING state before entering the main loop.

8.2 IF an INTERRUPTED operation is detected, THEN THE System SHALL command the Servo to the closed angle during initialisation before any other servo operation.

8.3 IF an INTERRUPTED operation is detected, THEN THE System SHALL mark that operation record as INTERRUPTED and SHALL retain it for future synchronisation with the backend.

8.4 THE System SHALL NOT automatically repeat a dispensing cycle that was interrupted by a reset.

8.5 THE System SHALL NOT assert that a specific quantity of food was dispensed when the cycle was interrupted, because no measurement mechanism exists for the dispensed quantity.

8.6 THE System SHALL record the ESP32 reset reason (available via `esp_reset_reason()`) in the diagnostic summary and retain it for reporting.

8.7 THE System SHALL distinguish between operation states COMPLETED, FAILED, and INTERRUPTED in every operation record.

---

### Requirement 9: Wi-Fi Connectivity Initialisation

**User Story:** As a firmware developer, I want a Connectivity module stub that initialises Wi-Fi and handles reconnection, so that the network layer is isolated and can be extended with API communication in a later stage.

#### Acceptance Criteria

9.1 THE System SHALL include a Connectivity module with a public API that exposes: initialise, connect, isConnected, and reconnect operations.

9.2 WHEN the System starts, THE System SHALL attempt a Wi-Fi connection using the configured SSID and password.

9.3 IF the Wi-Fi connection fails at startup, THEN THE System SHALL continue normal local operation and SHALL NOT block dispensing or diagnostics.

9.4 WHILE the System is running and Wi-Fi is disconnected, THE System SHALL attempt reconnection at the configured reconnection interval using a non-blocking approach.

9.5 THE System SHALL NOT implement any HTTP communication or API endpoint calls in this stage.

---

### Requirement 10: Logging and Error Reporting

**User Story:** As a firmware developer, I want a uniform logging mechanism so that all modules report events, errors, and state transitions in a consistent, readable format over the serial interface.

#### Acceptance Criteria

10.1 THE System SHALL provide a Diagnostics module with a logging API that all other modules use for serial output.

10.2 THE System SHALL prefix every log message with a severity level (DEBUG, INFO, WARN, ERROR) and the name of the originating module.

10.3 THE System SHALL log every state transition of the dispensing cycle (started, open commanded, hold elapsed, close commanded, completed, failed, interrupted).

10.4 THE System SHALL log every configuration validation failure with the name of the failing parameter and the rejected value.

10.5 THE System SHALL log every blocked dispensing attempt with the reason (EMPTY level, Invalid reading, or cycle already active).

10.6 IF a Storage read or write operation fails, THEN THE System SHALL log the failure with the NVS key name and the error code.
