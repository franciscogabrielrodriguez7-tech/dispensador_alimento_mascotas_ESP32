# Technology Stack and Hardware

## Microcontroller

- Board: ESP32 DevKit V1
- Framework: Arduino (via PlatformIO)
- Build system: PlatformIO
- Language: C++14

## Confirmed Hardware and Pin Assignments

| Component | Interface | Pins | Notes |
|---|---|---|---|
| Servo SG90 | PWM | GPIO25 | 5 V / 3 A external supply; 100 uF decoupling cap |
| HC-SR04 | GPIO | TRIG=GPIO26, ECHO=GPIO27 | ECHO conditioned via voltage divider to 3.3 V |
| DS1302 RTC | 3-wire serial | CLK=GPIO18, DAT=GPIO19, RST=GPIO5 | CR2032 backup; Treboada/Ds1302 library |
| All GND | — | Common GND | |

Do not change these pin assignments.

## Libraries

| Library | PlatformIO ID | Purpose |
|---|---|---|
| ESP32Servo | madhephaestus/ESP32Servo | Servo PWM |
| Ds1302 | Ds1302 (Treboada) | RTC driver |
| Preferences | Built-in | NVS storage |
| WiFi | Built-in | Wi-Fi |

## Storage

- Preferences (NVS): namespace "dispenser" for config, "op_rec" for OperationRecord.
- Only StorageManager may include Preferences.h.

## Concurrency

- Single-threaded cooperative execution using millis() and state machines.
- No FreeRTOS tasks or blocking delay() in the main loop.
