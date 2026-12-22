#pragma once
#include "core/DispenserController.h"
#include "hardware/SensorLogic.h"
#include <stdint.h>

// Pure, host-testable translation between firmware states and the API wire
// contract (docs/api/DATA_MODELS.md sections 5/6 and DeviceStatusReport).

namespace ApiResultMapping {

struct ApiOutcomeSpec {
    const char* result;          // completed | failed | rejected
    const char* rejectionReason; // FOOD_EMPTY | SENSOR_INVALID | SERVO_FAULT | nullptr
};

// Returns false for non-terminal / non-reportable states (IDLE, MEASURING,
// OPENING, HOLDING, CLOSING). INTERRUPTED is reported through the boot
// recovery path, never through a live cycle outcome.
inline bool outcomeFromTerminal(DispenserState st, ApiOutcomeSpec& out) {
    switch (st) {
        case DispenserState::COMPLETED:      out.result = "completed"; out.rejectionReason = nullptr;      return true;
        case DispenserState::FAILED:         out.result = "failed";    out.rejectionReason = nullptr;      return true;
        case DispenserState::BLOCKED_EMPTY:  out.result = "rejected";  out.rejectionReason = "FOOD_EMPTY"; return true;
        case DispenserState::BLOCKED_INVALID:out.result = "rejected";  out.rejectionReason = "SENSOR_INVALID"; return true;
        default: return false;
    }
}

inline const char* operationalStateName(DispenserState st) {
    switch (st) {
        case DispenserState::IDLE: return "IDLE";
        case DispenserState::MEASURING: return "MEASURING";
        case DispenserState::OPENING: return "OPENING";
        case DispenserState::HOLDING: return "HOLDING";
        case DispenserState::CLOSING: return "CLOSING";
        case DispenserState::COMPLETED: return "IDLE";
        case DispenserState::FAILED: return "FAILED";
        case DispenserState::BLOCKED_EMPTY: return "IDLE";
        case DispenserState::BLOCKED_INVALID: return "IDLE";
    }
    return "UNKNOWN";
}

inline const char* resetReasonName(uint8_t reason) {
    switch (reason) {
        case 0x01: return "POWERON";
        case 0x03: return "SW_RESET";
        case 0x04: return "PANIC";
        case 0x05:
        case 0x06:
        case 0x07: return "WATCHDOG";
        case 0x09: return "BROWNOUT";
        default:   return "UNKNOWN";
    }
}

// Food level names for status payloads; INVALID has no API representation —
// callers omit the field when this returns nullptr. Numeric cases are used
// deliberately: the Arduino core defines LOW/EMPTY as C macros, which would
// otherwise mangle FoodLevel::LOW / FoodLevel::EMPTY tokens in ESP32 TUs that
// already included <Arduino.h> (e.g. through Logger.h).
inline const char* foodLevelName(FoodLevel lv) {
    switch ((int)lv) {
        case 0: return "AVAILABLE";
        case 1: return "LOW";
        case 2: return "EMPTY";
        default: return nullptr;   // INVALID
    }
}

} // namespace ApiResultMapping
