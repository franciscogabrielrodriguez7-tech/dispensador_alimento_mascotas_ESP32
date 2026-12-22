#pragma once
#include "config/SystemConfig.h"

// Compile-time fallback configuration. Every calibration-sensitive value is
// PROVISIONAL until physically validated on the mounted circuit.
constexpr SystemConfig DEFAULT_CONFIG = {
    /* servo */
    {
        /* closedAngle  */ 0,      // PROVISIONAL - requires physical calibration
        /* openAngle    */ 90,     // PROVISIONAL - requires physical calibration
        /* openDuration */ 2.0f,   // PROVISIONAL - requires physical calibration
        /* minAngle     */ 0,
        /* maxAngle     */ 180
    },
    /* sensor */
    {
        /* minValidDist    */ 2.0f,    // PROVISIONAL
        /* maxValidDist    */ 25.0f,   // PROVISIONAL
        /* fullDist       */ 3.0f,    // PROVISIONAL
        /* lowDist        */ 10.0f,   // PROVISIONAL
        /* emptyDist      */ 18.0f,   // PROVISIONAL
        /* numSamples     */ 5,
        /* sampleIntervalMs*/ 50,
        /* minValidSamples*/ 3,
        /* measureTimeoutMs*/ 2000
    },
    /* rtc */
    {
        /* available      */ false,   // resolved at runtime by RTCDriver::init
        /* timezoneOffset */ 0,       // PROVISIONAL
        /* oscHalted      */ false
    },
    /* connectivity */
    {
        /* ssid   */ "",              // provisioned into NVS, never in code
        /* passwd */ "",              // provisioned into NVS, never in code
        /* reconnectIntervalMs */ 15000u,
        /* statusReportIntervalMs*/ 30000u,
        /* configPollIntervalMs  */ 60000u,
        /* orderPollIntervalMs   */ 10000u,
        /* schedulePollIntervalMs*/ 300000u
    }
};
