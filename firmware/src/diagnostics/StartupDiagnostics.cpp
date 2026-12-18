#include "diagnostics/StartupDiagnostics.h"
#include "diagnostics/Logger.h"
#include "storage/StorageManager.h"
#include "storage/OperationRecord.h"
#include "config/ConfigManager.h"
#include "hardware/ServoDriver.h"
#include "hardware/SensorDriver.h"
#include "hardware/RTCDriver.h"

// Arduino core (pulled in transitively via the driver headers above and
// Logger.h) defines DEFAULT as a macro; drop it after all includes resolved.
#undef DEFAULT

#ifndef NATIVE_ENV // ------------------------------------------------ ESP32 build only

DiagnosticReport StartupDiagnostics::run(StorageManager& storage,
                                         ConfigManager& cfgMgr,
                                         ServoDriver& servo,
                                         SensorDriver& sensor,
                                         RTCDriver& rtc,
                                         uint8_t resetReason) {
    DiagnosticReport report;
    report.resetReason = resetReason;
    Logger::logf(LogLevel::INFO, "Diag", "boot self-check starting (resetReason=%u)", resetReason);

    // 1. Storage
    report.storage = storage.init() ? ComponentStatus::RESPONDING : ComponentStatus::FAILED;

    // 2. Configuration (NVS-first, validated, else defaults)
    cfgMgr.init(storage);
    report.configSource = (cfgMgr.getSource() == ConfigSource::NVS)
                          ? ConfigSourceReport::NVS : ConfigSourceReport::DEFAULT;

    // 3. Interrupted-operation recovery (spec Req 8): detect a PENDING record
    //    left by a cycle that never reached a terminal state before the reset.
    OperationRecord rec{};
    if (storage.loadOperationRecord(rec) && rec.state == OperationState::PENDING) {
        rec.resetReason = resetReason;
        rec.state = OperationState::INTERRUPTED;
        storage.saveOperationRecord(rec);
        report.interruptedOp = true;
        Logger::log(LogLevel::WARN, "Diag",
                    "interrupted dispensing cycle detected: marked INTERRUPTED; cycle will NOT repeat automatically");
    }

    // 4. Servo — always homes to the closed angle (mechanical safety),
    //    reported INITIALIZED only (no position feedback sensor).
    report.servo = servo.init(cfgMgr.getConfig().servo)
                   ? ComponentStatus::INITIALIZED : ComponentStatus::FAILED;

    // 5. Sensor — self-test with one real measurement.
    if (sensor.init(cfgMgr.getConfig().sensor)) {
        SensorResult probe = sensor.measure();
        report.sensor = probe.valid ? ComponentStatus::RESPONDING : ComponentStatus::FAILED;
    } else {
        report.sensor = ComponentStatus::FAILED;
    }

    // 6. RTC — DS1302 halt check plus plausible-datetime validation.
    report.rtc = rtc.init(cfgMgr.getConfig().rtc)
                 ? ComponentStatus::RESPONDING : ComponentStatus::FAILED;

    // 7. Full summary on Serial (spec Req 7.8).
    Logger::logf(LogLevel::INFO, "Diag",
                 "summary: servo=%s sensor=%s rtc=%s storage=%s config=%s interruptedOp=%d resetReason=%u",
                 DiagnosticReportText::name(report.servo),
                 DiagnosticReportText::name(report.sensor),
                 DiagnosticReportText::name(report.rtc),
                 DiagnosticReportText::name(report.storage),
                 DiagnosticReportText::name(report.configSource),
                 report.interruptedOp ? 1 : 0, report.resetReason);
    return report;
}

#endif
