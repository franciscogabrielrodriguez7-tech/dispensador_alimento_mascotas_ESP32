#include "hardware/ServoDriver.h"
#include "hardware/Pins.h"
#include "diagnostics/Logger.h"

#ifndef NATIVE_ENV // ------------------------------------------------ ESP32 build only

#include <ESP32Servo.h>

namespace { Servo servo; }

bool ServoDriver::init(const ServoConfig& cfg) {
    m_cfg = cfg;
    if (!ServoLimits::angleWithinLimits(cfg.closedAngle, cfg) ||
        !ServoLimits::angleWithinLimits(cfg.openAngle, cfg)) {
        Logger::log(LogLevel::ERROR, "Servo", "init rejected: configured angles violate mechanical limits");
        return false;
    }
    servo.attach(pins::SERVO);
    m_active = true;
    Logger::logf(LogLevel::INFO, "Servo", "attached on GPIO%d; commanding closed position", pins::SERVO);
    goToClosed(); // spec Req 4.8: first servo operation is the closed angle
    return true;
}

bool ServoDriver::setAngle(int degrees) {
    if (!m_active) {
        Logger::log(LogLevel::ERROR, "Servo", "setAngle rejected: driver not initialized");
        return false;
    }
    if (!ServoLimits::angleWithinLimits(degrees, m_cfg)) {
        Logger::logf(LogLevel::WARN, "Servo", "rejected angle %d outside [%d,%d]; PWM unchanged",
                     degrees, m_cfg.minAngle, m_cfg.maxAngle);
        return false; // no PWM emitted for out-of-range commands (property 3)
    }
    servo.write(degrees);
    return true;
}

bool ServoDriver::goToOpen() {
    if (!setAngle(m_cfg.openAngle)) return false;
    Logger::logf(LogLevel::INFO, "Servo", "open angle commanded (%d deg) - physical position not confirmed", m_cfg.openAngle);
    return true;
}

bool ServoDriver::goToClosed() {
    if (!setAngle(m_cfg.closedAngle)) return false;
    Logger::logf(LogLevel::INFO, "Servo", "closed angle commanded (%d deg) - physical position not confirmed", m_cfg.closedAngle);
    return true;
}

#endif
