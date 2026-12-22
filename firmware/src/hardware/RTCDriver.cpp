#include "hardware/RTCDriver.h"
#include "hardware/Pins.h"
#include "diagnostics/Logger.h"

#ifndef NATIVE_ENV // ------------------------------------------------ ESP32 build only

#include <Ds1302.h>

namespace {
Ds1302 rtc(pins::RTC_RST, pins::RTC_CLK, pins::RTC_DAT); // RST, CLK, DAT
}

bool RTCDriver::init(const RTCConfig& cfg) {
    (void)cfg; // timezone handled when scheduling is implemented (later stage)
    rtc.init();
    m_halted = rtc.isHalted();
    if (m_halted) {
        m_available = false;
        Logger::log(LogLevel::WARN, "RTC", "DS1302 oscillator halted; set the time before relying on it");
        return false;
    }
    Ds1302::DateTime dt{};
    rtc.getDateTime(&dt);
    int year = 2000 + dt.year;
    if (!RtcLogic::yearPlausible(year)) {
        m_available = false;
        Logger::logf(LogLevel::WARN, "RTC", "implausible datetime (year=%d); RTC reported FAILED", year);
        return false;
    }
    m_available = true;
    Logger::logf(LogLevel::INFO, "RTC", "DS1302 responding: 20%02d-%02d-%02d %02d:%02d:%02d",
                 dt.year, dt.month, dt.day, dt.hour, dt.minute, dt.second);
    return true;
}

uint32_t RTCDriver::epoch() const {
    if (!m_available) return 0;
    Ds1302::DateTime dt{};
    rtc.getDateTime(&dt);
    // Days since epoch (civil algorithm), then seconds of the day.
    int32_t y = 2000 + dt.year, m = dt.month, d = dt.day;
    y -= m <= 2;
    int32_t era = (y >= 0 ? y : y - 399) / 400;
    unsigned yoe = (unsigned)(y - era * 400);
    unsigned doy = (unsigned)((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5 + d - 1);
    unsigned doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    int32_t days = era * 146097 + (int32_t)doe - 719468;
    return (uint32_t)(days * 86400L + dt.hour * 3600L + dt.minute * 60L + dt.second);
}

bool RTCDriver::formatDateTime(char out[24]) {
    if (!m_available) return false;
    Ds1302::DateTime dt{};
    rtc.getDateTime(&dt);
    snprintf(out, 24, "20%02d-%02d-%02dT%02d:%02d:%02d",
             dt.year, dt.month, dt.day, dt.hour, dt.minute, dt.second);
    return true;
}

bool RTCDriver::setDateTime(int year, int month, int day, int hour, int minute, int second) {
    if (!RtcLogic::yearPlausible(year)) {
        Logger::logf(LogLevel::WARN, "RTC", "setDateTime rejected year=%d", year);
        return false;
    }
    Ds1302::DateTime dt{};
    dt.year = year - 2000; dt.month = month; dt.day = day;
    dt.hour = hour; dt.minute = minute; dt.second = second;
    rtc.setDateTime(&dt);
    m_halted = rtc.isHalted();
    m_available = !m_halted && RtcLogic::yearPlausible(year);
    Logger::logf(LogLevel::INFO, "RTC", "time set to %04d-%02d-%02d %02d:%02d:%02d",
                 year, month, day, hour, minute, second);
    return m_available;
}

#endif
