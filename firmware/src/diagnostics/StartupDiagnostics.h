#pragma once
#include "diagnostics/DiagnosticReport.h"

class StorageManager;
class ConfigManager;
class ServoDriver;
class SensorDriver;
class RTCDriver;

// Executes the approved startup sequence and returns the diagnostic summary.
class StartupDiagnostics {
public:
    static DiagnosticReport run(StorageManager& storage,
                                ConfigManager& cfg,
                                ServoDriver& servo,
                                SensorDriver& sensor,
                                RTCDriver& rtc,
                                uint8_t resetReason);
};
