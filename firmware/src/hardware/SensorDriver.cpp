#include "hardware/SensorDriver.h"
#include "hardware/Pins.h"
#include "diagnostics/Logger.h"

#ifndef NATIVE_ENV // ------------------------------------------------ ESP32 build only

#include <Arduino.h>

bool SensorDriver::init(const SensorConfig& cfg) {
    m_cfg = cfg;
    pinMode(pins::SENSOR_TRIG, OUTPUT);
    pinMode(pins::SENSOR_ECHO, INPUT);
    digitalWrite(pins::SENSOR_TRIG, LOW);
    m_active = true;
    Logger::logf(LogLevel::INFO, "Sensor", "HC-SR04 ready TRIG=GPIO%d ECHO=GPIO%d (divider-protected)",
                 pins::SENSOR_TRIG, pins::SENSOR_ECHO);
    return true;
}

SensorResult SensorDriver::measure() {
    if (!m_active) {
        Logger::log(LogLevel::ERROR, "Sensor", "measure rejected: driver not initialized");
        SensorResult r{};
        r.valid = false; r.level = FoodLevel::INVALID; r.errorCode = SensorError::TIMEOUT;
        return r;
    }
    float validSamples[20];
    size_t validCount = 0;
    bool sawTimeout = false;

    for (int i = 0; i < m_cfg.numSamples && i < 20; ++i) {
        digitalWrite(pins::SENSOR_TRIG, LOW);
        delayMicroseconds(4);
        digitalWrite(pins::SENSOR_TRIG, HIGH);
        delayMicroseconds(10);
        digitalWrite(pins::SENSOR_TRIG, LOW);

        unsigned long duration = pulseIn(pins::SENSOR_ECHO, HIGH, (unsigned long)m_cfg.measureTimeoutMs * 1000UL);
        if (duration == 0) { sawTimeout = true; }
        else {
            float cm = duration / 58.0f; // round-trip / 58 us per cm
            if (cm >= m_cfg.minValidDist && cm <= m_cfg.maxValidDist && validCount < 20) {
                validSamples[validCount++] = cm;
            }
        }
        if (i + 1 < m_cfg.numSamples) delay((unsigned long)m_cfg.sampleIntervalMs);
    }

    SensorResult r = SensorLogic::buildResult(validSamples, validCount, m_cfg, sawTimeout);
    if (!r.valid) {
        Logger::logf(LogLevel::WARN, "Sensor", "invalid measurement (err=%d valid=%u/%d)",
                     (int)r.errorCode, (unsigned)validCount, m_cfg.numSamples);
    } else {
        Logger::logf(LogLevel::INFO, "Sensor", "median distance %.2f cm -> level %d",
                     r.distanceCm, (int)r.level);
    }
    return r;
}

#endif
