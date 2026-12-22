#pragma once
#include <stdint.h>

// Aggregated, validated configuration of the whole system (spec Req 2).
// Kept as plain data so it can be persisted field-by-field in NVS and
// compiled in host-side unit tests without Arduino.

struct ServoConfig {
    int   closedAngle;     // degrees
    int   openAngle;       // degrees
    float openDuration;    // seconds, decimal precision
    int   minAngle;        // mechanical hard limit
    int   maxAngle;        // mechanical hard limit
};

struct SensorConfig {
    float minValidDist;     // cm, minimum echo distance considered real
    float maxValidDist;     // cm, maximum echo distance considered real
    float fullDist;         // cm, reference for AVAILABLE level
    float lowDist;          // cm, reference for LOW level
    float emptyDist;        // cm, reference for EMPTY level
    int   numSamples;
    int   sampleIntervalMs;
    int   minValidSamples;
    int   measureTimeoutMs;
};

struct RTCConfig {
    bool available;         // true when DS1302 oscillator runs and datetime is valid
    int  timezoneOffset;    // minutes from UTC
    bool oscHalted;         // set during init; true means time must be re-set
};

struct ConnectivityConfig {
    char ssid[33];
    char password[65];
    uint32_t reconnectIntervalMs;
    uint32_t statusReportIntervalMs;
    uint32_t configPollIntervalMs;
    uint32_t orderPollIntervalMs;
    uint32_t schedulePollIntervalMs;
};

struct SystemConfig {
    ServoConfig        servo;
    SensorConfig       sensor;
    RTCConfig          rtc;
    ConnectivityConfig connectivity;
};
