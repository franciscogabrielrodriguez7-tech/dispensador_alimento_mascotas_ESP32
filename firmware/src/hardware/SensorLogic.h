#pragma once
#include "config/SystemConfig.h"
#include <stddef.h>

// Arduino core defines LOW/EMPTY/DEFAULT as C macros; our enumerator names are
// part of the tested API, so the macros are dropped in every translation unit
// that reaches this header (before any enumerator is declared or qualified).
#undef LOW
#undef EMPTY
#undef DEFAULT

// Pure, host-testable sensor result model and level classification
// (spec Req 5.2-5.5). Header-only; hardware acquisition lives in SensorDriver.

enum class FoodLevel  { AVAILABLE, LOW, EMPTY, INVALID };
enum class SensorError{ NONE, TIMEOUT, OUT_OF_RANGE, INSUFFICIENT_SAMPLES };

struct SensorResult {
    float distanceCm;
    FoodLevel level;
    bool valid;
    SensorError errorCode;
};

namespace SensorLogic {

// Median of the samples (odd and even counts supported; count <= 20).
inline float median(const float* samples, size_t count) {
    float buf[20];
    size_t n = count < 20 ? count : 20;
    for (size_t i = 0; i < n; ++i) buf[i] = samples[i];
    for (size_t i = 1; i < n; ++i) {
        float key = buf[i];
        size_t j = i;
        while (j > 0 && buf[j - 1] > key) { buf[j] = buf[j - 1]; --j; }
        buf[j] = key;
    }
    if (n == 0) return 0.0f;
    if (n % 2 == 1) return buf[n / 2];
    return (buf[n / 2 - 1] + buf[n / 2]) / 2.0f;
}

inline FoodLevel levelFromDistance(float d, const SensorConfig& cfg) {
    if (d < cfg.lowDist)   return FoodLevel::AVAILABLE;
    if (d < cfg.emptyDist) return FoodLevel::LOW;
    return FoodLevel::EMPTY;
}

inline SensorResult classify(float d, const SensorConfig& cfg) {
    SensorResult r{};
    r.distanceCm = d;
    if (d < cfg.minValidDist || d > cfg.maxValidDist) {
        r.valid = false; r.level = FoodLevel::INVALID;
        r.errorCode = SensorError::OUT_OF_RANGE;
        return r;
    }
    r.valid = true; r.level = levelFromDistance(d, cfg);
    r.errorCode = SensorError::NONE;
    return r;
}

inline SensorResult buildResult(const float* validSamples, size_t validCount,
                                const SensorConfig& cfg, bool sawTimeout) {
    if (validCount < (size_t)cfg.minValidSamples) {
        SensorResult r{};
        r.valid = false; r.level = FoodLevel::INVALID;
        r.errorCode = sawTimeout ? SensorError::TIMEOUT : SensorError::INSUFFICIENT_SAMPLES;
        return r;
    }
    return classify(median(validSamples, validCount), cfg);
}

} // namespace SensorLogic
