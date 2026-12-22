#pragma once
#include <stdint.h>

// Persistent journal of a dispensing cycle (spec Req 3.4-3.6, 8.7).
enum class OperationState : uint8_t {
    PENDING = 0,
    COMPLETED = 1,
    FAILED = 2,
    INTERRUPTED = 3
};

struct OperationRecord {
    OperationState state;
    float    requestedDuration; // seconds the servo was commanded open
    uint32_t startEpoch;         // RTC epoch, 0 when RTC unavailable
    uint8_t  resetReason;        // esp_reset_reason() captured at boot
    char     apiOrderId[37];     // backend orderId when the cycle came from the API ('' for local)
    bool     reported;           // true once the result was acknowledged by the backend
};

// Pure, host-testable transition rules. Terminal states never regress to
// PENDING through the public API (correctness property 4).
namespace OperationRecordLogic {
inline bool isTerminal(OperationState s) {
    return s == OperationState::COMPLETED ||
           s == OperationState::FAILED ||
           s == OperationState::INTERRUPTED;
}
inline bool canTransition(OperationState from, OperationState to) {
    if (from == to) return false;
    if (isTerminal(to)) return from == OperationState::PENDING;   // PENDING -> COMPLETED/FAILED/INTERRUPTED
    return false; // no legal non-terminal target (records start as PENDING on creation)
}
}
