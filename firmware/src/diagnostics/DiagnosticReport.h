#pragma once
#include <stdint.h>

// Arduino core macro collision guard (DEFAULT is #define'd as 1 there).
#undef DEFAULT

// Startup self-check summary (spec Req 7). The servo is only ever
// INITIALIZED (no position feedback); components are RESPONDING/FAILED
// according to their self-test; NOT_VERIFIED is reserved for components
// intentionally not checked in this stage.
enum class ComponentStatus { INITIALIZED, RESPONDING, FAILED, NOT_VERIFIED };
enum class ConfigSourceReport { NVS, DEFAULT };

struct DiagnosticReport {
    ComponentStatus servo    = ComponentStatus::NOT_VERIFIED;
    ComponentStatus sensor   = ComponentStatus::NOT_VERIFIED;
    ComponentStatus rtc      = ComponentStatus::NOT_VERIFIED;
    ComponentStatus storage  = ComponentStatus::NOT_VERIFIED;
    ConfigSourceReport configSource = ConfigSourceReport::DEFAULT;
    bool  interruptedOp = false;
    uint8_t resetReason = 0; // esp_reset_reason() as captured at boot
};

namespace DiagnosticReportText {
inline const char* name(ComponentStatus s) {
    switch (s) {
        case ComponentStatus::INITIALIZED:  return "INITIALIZED";
        case ComponentStatus::RESPONDING:  return "RESPONDING";
        case ComponentStatus::FAILED:       return "FAILED";
        case ComponentStatus::NOT_VERIFIED: return "NOT_VERIFIED";
    }
    return "?";
}
inline const char* name(ConfigSourceReport c) {
    return c == ConfigSourceReport::NVS ? "NVS" : "DEFAULT";
}
}
