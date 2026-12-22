#pragma once
#include "config/SystemConfig.h"
#include "diagnostics/Logger.h"

// Pure, host-testable validation of a SystemConfig (spec Req 2.3/2.4).
// Header-only so the native unit tests link the exact production rules.
class ConfigValidator {
public:
    static bool validate(const SystemConfig& cfg) {
        bool ok = true;
        const ServoConfig& s = cfg.servo;

        ok &= rangeOk(s.closedAngle, 0, 180, "servo.closedAngle");
        ok &= rangeOk(s.openAngle,   0, 180, "servo.openAngle");
        ok &= rangeOk(s.openDuration, 0.1, 30.0, "servo.openDuration");
        ok &= rangeOk(s.minAngle,    0, 180, "servo.minAngle");
        ok &= rangeOk(s.maxAngle,    0, 180, "servo.maxAngle");
        if (s.minAngle >= s.maxAngle) { reject("servo.minAngle", s.minAngle); ok = false; }
        if (s.closedAngle < s.minAngle || s.closedAngle > s.maxAngle) { reject("servo.closedAngle", s.closedAngle); ok = false; }
        if (s.openAngle   < s.minAngle || s.openAngle   > s.maxAngle) { reject("servo.openAngle", s.openAngle);     ok = false; }

        const SensorConfig& u = cfg.sensor;
        ok &= rangeOk(u.minValidDist, 0.0, 400.0, "sensor.minValidDist");
        ok &= rangeOk(u.maxValidDist, 0.0, 400.0, "sensor.maxValidDist");
        ok &= rangeOk(u.fullDist,     0.0, 400.0, "sensor.fullDist");
        ok &= rangeOk(u.lowDist,      0.0, 400.0, "sensor.lowDist");
        ok &= rangeOk(u.emptyDist,    0.0, 400.0, "sensor.emptyDist");
        if (u.minValidDist >= u.maxValidDist) { reject("sensor.minValidDist", u.minValidDist); ok = false; }
        if (!(u.fullDist < u.lowDist && u.lowDist < u.emptyDist)) { reject("sensor.lowDist", u.lowDist); ok = false; }
        if (u.fullDist  < u.minValidDist || u.fullDist  > u.maxValidDist) { reject("sensor.fullDist", u.fullDist);   ok = false; }
        if (u.lowDist   < u.minValidDist || u.lowDist   > u.maxValidDist) { reject("sensor.lowDist", u.lowDist);     ok = false; }
        if (u.emptyDist < u.minValidDist || u.emptyDist > u.maxValidDist) { reject("sensor.emptyDist", u.emptyDist); ok = false; }
        ok &= rangeOk(u.numSamples,        1, 20,  "sensor.numSamples");
        ok &= rangeOk(u.minValidSamples,   1, 20,  "sensor.minValidSamples");
        if (u.minValidSamples > u.numSamples) { reject("sensor.minValidSamples", u.minValidSamples); ok = false; }
        ok &= rangeOk(u.sampleIntervalMs, 10, 500,   "sensor.sampleIntervalMs");
        ok &= rangeOk(u.measureTimeoutMs, 100, 5000, "sensor.measureTimeoutMs");

        ok &= rangeOk(cfg.rtc.timezoneOffset, -840, 840, "rtc.timezoneOffset");

        const ConnectivityConfig& c = cfg.connectivity;
        size_t ssidLen = 0; while (c.ssid[ssidLen] && ssidLen < sizeof(c.ssid)) ++ssidLen;
        size_t pwdLen  = 0; while (c.password[pwdLen] && pwdLen < sizeof(c.password)) ++pwdLen;
        if (ssidLen >= sizeof(c.ssid))     { rejectLen("connectivity.ssid length", ssidLen); ok = false; }
        if (pwdLen  >= sizeof(c.password)) { rejectLen("connectivity.password length", pwdLen);  ok = false; }
        ok &= rangeOk(c.reconnectIntervalMs,    5000, 300000, "connectivity.reconnectInterval");
        ok &= rangeOk(c.statusReportIntervalMs, 10000, 3600000, "connectivity.statusReportInterval");
        ok &= rangeOk(c.configPollIntervalMs,   10000, 3600000, "connectivity.configPollInterval");
        ok &= rangeOk(c.orderPollIntervalMs,     1000, 60000,   "connectivity.orderPollInterval");
        ok &= rangeOk(c.schedulePollIntervalMs, 30000, 3600000, "connectivity.schedulePollInterval");

        if (!ok) {
            Logger::log(LogLevel::WARN, "ConfigValidator", "configuration rejected; falling back to defaults");
        }
        return ok;
    }

private:
    static void reject(const char* param, double value) {
        Logger::logf(LogLevel::ERROR, "ConfigValidator", "rejected %s = %.3f", param, value);
    }
    static void rejectLen(const char* param, size_t len) {
        Logger::logf(LogLevel::ERROR, "ConfigValidator", "rejected %s = %u", param, (unsigned)len);
    }
    static bool rangeOk(double value, double lo, double hi, const char* name) {
        if (value < lo || value > hi) { reject(name, value); return false; }
        return true;
    }
};
