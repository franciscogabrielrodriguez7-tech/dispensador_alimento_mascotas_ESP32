#pragma once
#include "core/DispenserInterfaces.h"
#include "diagnostics/Logger.h"
#include <string.h>

// Dispensing state machine (spec Req 4/5/8). Header-only implementation so the
// native unit tests link the exact production logic with injected fakes.
enum class DispenserState {
    IDLE,
    MEASURING,
    OPENING,
    HOLDING,
    CLOSING,
    COMPLETED,
    FAILED,
    BLOCKED_EMPTY,
    BLOCKED_INVALID
};

class DispenserController {
public:
    using ClockFn = uint32_t (*)();

    // Consumed once per completed cycle by the API client for result reporting.
    struct CycleOutcome {
        DispenserState terminalState;
        float durationSeconds;      // commanded open duration for this cycle
        FoodLevel level;           // level measured before execution
        float distanceCm;          // distance measured before execution
        char apiOrderId[37];       // backend order ('' when cycle was local)
    };

    void init(IServoActuator& servo, ISensorReader& sensor, ITimeSource& rtc,
              IConfigProvider& cfgProvider, IRecordStore& records,
              ClockFn clock = nullptr) {
        m_servo = &servo;
        m_sensor = &sensor;
        m_rtc = &rtc;
        m_cfgProvider = &cfgProvider;
        m_records = &records;
        m_clock = clock;
        m_state = DispenserState::IDLE;
        Logger::log(LogLevel::INFO, "Core", "DispenserController ready");
    }

    // False immediately when a cycle is active (spec Req 4.7).
    // apiOrderId marks the cycle as backend-originated so its outcome is
    // reported to the API; nullptr marks a purely local cycle.
    bool requestDispense(float durationSeconds = 0.0f, const char* apiOrderId = nullptr) {
        if (m_state != DispenserState::IDLE) {
            Logger::logf(LogLevel::WARN, "Core", "duplicate dispense rejected while state=%d", (int)m_state);
            return false;
        }
        m_activeDuration = durationSeconds > 0.0f
            ? durationSeconds
            : m_cfgProvider->config().servo.openDuration;
        strncpy(m_pendingApiOrderId, apiOrderId ? apiOrderId : "", sizeof(m_pendingApiOrderId) - 1);
        m_pendingApiOrderId[sizeof(m_pendingApiOrderId) - 1] = '\0';
        m_state = DispenserState::MEASURING;
        Logger::logf(LogLevel::INFO, "Core", "cycle requested -> state=%d", (int)m_state);
        return true;
    }

    // Returns true exactly once per cycle that reached a reportable terminal
    // state (COMPLETED / FAILED / BLOCKED_EMPTY / BLOCKED_INVALID).
    bool consumeOutcome(CycleOutcome& out) {
        if (!m_outcomeReady) return false;
        m_outcomeReady = false;
        out = m_outcome;
        return true;
    }

    // Cooperative advance; never blocks (spec Req 1.4).
    void update() {
        switch (m_state) {

        case DispenserState::IDLE:
            return;

        case DispenserState::MEASURING: {
            SensorResult r = m_sensor->measure();
            if (!r.valid) {
                m_state = DispenserState::BLOCKED_INVALID;
                Logger::log(LogLevel::WARN, "Core", "dispense blocked: invalid sensor reading");
                publishOutcome(DispenserState::BLOCKED_INVALID);
                return;
            }
            if (r.level == FoodLevel::EMPTY) {
                m_state = DispenserState::BLOCKED_EMPTY;
                Logger::log(LogLevel::WARN, "Core", "dispense blocked: food level EMPTY");
                publishOutcome(DispenserState::BLOCKED_EMPTY);
                return;
            }
            // Journal the operation BEFORE the servo moves (spec Req 3.4/8.4):
            // a reset here leaves a PENDING record that the boot sequence marks
            // INTERRUPTED; the portion is never automatically repeated.
            m_pendingRecord = OperationRecord{};
            m_pendingRecord.state = OperationState::PENDING;
            m_pendingRecord.requestedDuration = m_activeDuration;
            m_pendingRecord.startEpoch = m_rtc->timeValid() ? m_rtc->epoch() : 0;
            strncpy(m_pendingRecord.apiOrderId, m_pendingApiOrderId, sizeof(m_pendingRecord.apiOrderId) - 1);
            m_pendingRecord.apiOrderId[sizeof(m_pendingRecord.apiOrderId) - 1] = '\0';
            m_pendingRecord.reported = false;
            m_lastLevel = r.level;
            m_lastDistanceCm = r.distanceCm;
            m_records->saveOperationRecord(m_pendingRecord);
            m_state = DispenserState::OPENING;
            Logger::log(LogLevel::INFO, "Core", "level permits dispense; journaling PENDING and opening");
            return;
        }

        case DispenserState::OPENING: {
            if (!m_servo->goToOpen()) {
                m_state = DispenserState::FAILED;
                m_records->updateOperationState(OperationState::FAILED);
                Logger::log(LogLevel::ERROR, "Core", "cycle failed: open command rejected");
                publishOutcome(DispenserState::FAILED);
                return;
            }
            m_holdStart = m_clock ? m_clock() : 0;
            m_state = DispenserState::HOLDING;
            Logger::log(LogLevel::INFO, "Core", "servo open commanded; holding");
            return;
        }

        case DispenserState::HOLDING: {
            uint32_t durationMs = (uint32_t)(m_activeDuration * 1000.0f);
            uint32_t now = m_clock ? m_clock() : 0;
            if ((uint32_t)(now - m_holdStart) >= durationMs) {
                m_state = DispenserState::CLOSING;
                Logger::log(LogLevel::INFO, "Core", "hold elapsed; closing");
            }
            return;
        }

        case DispenserState::CLOSING: {
            m_servo->goToClosed();
            m_records->updateOperationState(OperationState::COMPLETED);
            m_state = DispenserState::COMPLETED;
            // No position sensor exists: we report the close command was issued,
            // never that the gate is physically closed (spec Req 4.6/8.5).
            Logger::log(LogLevel::INFO, "Core", "cycle completed: close command issued");
            publishOutcome(DispenserState::COMPLETED);
            return;
        }

        case DispenserState::COMPLETED:
        case DispenserState::FAILED:
        case DispenserState::BLOCKED_EMPTY:
        case DispenserState::BLOCKED_INVALID:
            m_state = DispenserState::IDLE; // terminal states release the guard
            return;
        }
    }

    DispenserState getState() const { return m_state; }

private:
    void publishOutcome(DispenserState terminalState) {
        m_outcome.terminalState = terminalState;
        m_outcome.durationSeconds = m_activeDuration;
        m_outcome.level = m_lastLevel;
        m_outcome.distanceCm = m_lastDistanceCm;
        strncpy(m_outcome.apiOrderId, m_pendingApiOrderId, sizeof(m_outcome.apiOrderId) - 1);
        m_outcome.apiOrderId[sizeof(m_outcome.apiOrderId) - 1] = '\0';
        m_outcomeReady = true;
    }

    IServoActuator*  m_servo = nullptr;
    ISensorReader*   m_sensor = nullptr;
    ITimeSource*     m_rtc = nullptr;
    IConfigProvider* m_cfgProvider = nullptr;
    IRecordStore*    m_records = nullptr;
    ClockFn          m_clock = nullptr;

    DispenserState m_state = DispenserState::IDLE;
    uint32_t m_holdStart = 0;
    OperationRecord m_pendingRecord{};

    float m_activeDuration = 0.0f;
    char m_pendingApiOrderId[37] = {0};
    FoodLevel m_lastLevel = FoodLevel::INVALID;
    float m_lastDistanceCm = 0.0f;
    CycleOutcome m_outcome{};
    bool m_outcomeReady = false;
};
