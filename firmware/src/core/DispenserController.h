#pragma once
#include "core/DispenserInterfaces.h"
#include "diagnostics/Logger.h"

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
    bool requestDispense() {
        if (m_state != DispenserState::IDLE) {
            Logger::logf(LogLevel::WARN, "Core", "duplicate dispense rejected while state=%d", (int)m_state);
            return false;
        }
        m_state = DispenserState::MEASURING;
        Logger::logf(LogLevel::INFO, "Core", "cycle requested -> state=%d", (int)m_state);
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
                return;
            }
            if (r.level == FoodLevel::EMPTY) {
                m_state = DispenserState::BLOCKED_EMPTY;
                Logger::log(LogLevel::WARN, "Core", "dispense blocked: food level EMPTY");
                return;
            }
            // Journal the operation BEFORE the servo moves (spec Req 3.4/8.4):
            // a reset here leaves a PENDING record that the boot sequence marks
            // INTERRUPTED; the portion is never automatically repeated.
            m_pendingRecord = OperationRecord{};
            m_pendingRecord.state = OperationState::PENDING;
            m_pendingRecord.requestedDuration = m_cfgProvider->config().servo.openDuration;
            m_pendingRecord.startEpoch = m_rtc->timeValid() ? m_rtc->epoch() : 0;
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
                return;
            }
            m_holdStart = m_clock ? m_clock() : 0;
            m_state = DispenserState::HOLDING;
            Logger::log(LogLevel::INFO, "Core", "servo open commanded; holding");
            return;
        }

        case DispenserState::HOLDING: {
            uint32_t durationMs =
                (uint32_t)(m_cfgProvider->config().servo.openDuration * 1000.0f);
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
    IServoActuator*  m_servo = nullptr;
    ISensorReader*   m_sensor = nullptr;
    ITimeSource*     m_rtc = nullptr;
    IConfigProvider* m_cfgProvider = nullptr;
    IRecordStore*    m_records = nullptr;
    ClockFn          m_clock = nullptr;

    DispenserState m_state = DispenserState::IDLE;
    uint32_t m_holdStart = 0;
    OperationRecord m_pendingRecord{};
};
