# Product: Automatic Pet Food Dispenser

## Objective

An autonomous device built on ESP32 DevKit V1 that dispenses a configurable
portion of pet food on demand or on a local schedule, without depending on
network connectivity for core operation.

## Primary Functions

- Dispense food on manual command from the frontend.
- Dispense food automatically according to locally-stored schedules.
- Read the food level using the HC-SR04 ultrasonic sensor.
- Keep accurate local time using the DS1302 RTC module.
- Persist configuration and operation records across power cycles.
- Run startup diagnostics on boot.
- Reconnect to Wi-Fi and synchronise with the REST API when available.

## Feeding Rules

| Food Level | Dispensing Allowed |
|---|---|
| AVAILABLE | Yes |
| LOW | Yes |
| EMPTY | No |
| Invalid reading | No |

- The servo has no position sensor. The firmware commands it but cannot confirm closure.
- An interrupted cycle is never repeated automatically.
- A communication failure does not trigger a second dispense.
- The system cannot report an exact dispensed quantity.
