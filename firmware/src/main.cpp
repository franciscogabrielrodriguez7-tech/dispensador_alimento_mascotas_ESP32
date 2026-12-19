#include <Arduino.h>

#ifndef NATIVE_ENV // --------------------------------------------- ESP32 target build

#include "diagnostics/Logger.h"
#include "diagnostics/StartupDiagnostics.h"
#include "storage/StorageManager.h"
#include "config/ConfigManager.h"
#include "hardware/ServoDriver.h"
#include "hardware/SensorDriver.h"
#include "hardware/RTCDriver.h"
#include "connectivity/WiFiManager.h"
#include "core/DispenserController.h"

#include <esp_system.h>

namespace {

StorageManager     storage;
ConfigManager      configMgr;
ServoDriver        servo;
SensorDriver       sensor;
RTCDriver          rtc;
WiFiManager        wifi;
DispenserController controller;
DiagnosticReport   g_report{};
unsigned long      g_lastHeartbeatMs = 0;

void printHelp() {
    Serial.println(F(
        "\n[dispenser] serial tools:"
        "\n  d : request a manual dispensing cycle"
        "\n  l : read food level once (sensor)"
        "\n  r : reprint the startup diagnostic summary"
        "\n  t : set the DS1302 RTC to the firmware build date/time"
        "\n  p : write a PENDING operation record (power-cut recovery test)"
        "\n  x : clear the stored operation record"
        "\n  h : this help"));
}

// Minimal parser for __DATE__ ("Mmm dd yyyy") and __TIME__ ("hh:mm:ss").
bool setRtcFromBuildTime() {
    const char* months[] = {"Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"};
    const char* d = __DATE__; const char* t = __TIME__;
    int mon = 0;
    for (int i = 0; i < 12; ++i) if (strncmp(d, months[i], 3) == 0) mon = i + 1;
    int day  = atoi(d + 4);
    int year = atoi(d + 7);
    int hour = atoi(t);
    int min  = atoi(t + 3);
    int sec  = atoi(t + 6);
    return rtc.setDateTime(year, mon, day, hour, min, sec);
}

void heartbeat() {
    if (millis() - g_lastHeartbeatMs < 15000UL) return;
    g_lastHeartbeatMs = millis();
    Logger::logf(LogLevel::INFO, "Main", "alive state=%d wifi=%s",
                 (int)controller.getState(), wifi.isConnected() ? "up" : "down");
}

void handleSerial() {
    while (Serial.available() > 0) {
        char c = (char)Serial.read();
        switch (c) {
        case 'd': {
            bool accepted = controller.requestDispense();
            Logger::logf(LogLevel::INFO, "Main", "manual dispense %s", accepted ? "accepted" : "rejected");
            break;
        }
        case 'l': {
            SensorResult r = sensor.measure();
            Logger::logf(LogLevel::INFO, "Main", "level probe: dist=%.2f valid=%d level=%d",
                         r.distanceCm, r.valid ? 1 : 0, (int)r.level);
            break;
        }
        case 'r':
            Logger::logf(LogLevel::INFO, "Main",
                        "summary: servo=%s sensor=%s rtc=%s storage=%s config=%s interruptedOp=%d resetReason=%u",
                        DiagnosticReportText::name(g_report.servo),
                        DiagnosticReportText::name(g_report.sensor),
                        DiagnosticReportText::name(g_report.rtc),
                        DiagnosticReportText::name(g_report.storage),
                        DiagnosticReportText::name(g_report.configSource),
                        g_report.interruptedOp ? 1 : 0, g_report.resetReason);
            break;
        case 't':
            Logger::logf(LogLevel::INFO, "Main", "RTC set from build time: %s",
                         setRtcFromBuildTime() ? "ok (RESPONDING)" : "failed");
            break;
        case 'p': {
            OperationRecord rec{};
            rec.state = OperationState::PENDING;
            rec.requestedDuration = configMgr.getConfig().servo.openDuration;
            rec.startEpoch = rtc.timeValid() ? rtc.epoch() : 0;
            rec.resetReason = 0;
            storage.saveOperationRecord(rec);
            Logger::log(LogLevel::WARN, "Main",
                        "PENDING record stored: cut power NOW, then reboot and expect 'interrupted dispensing cycle detected'");
            break;
        }
        case 'x':
            storage.clearOperationRecord();
            Logger::log(LogLevel::INFO, "Main", "operation record cleared");
            break;
        case 'h':
        case '?':
            printHelp();
            break;
        default:
            break;
        }
    }
}

uint32_t clockMillis() { return millis(); }

} // namespace

void setup() {
    Serial.begin(115200);
    delay(200); // brief settle so early log lines are not lost

    // Reset reason is captured before ANY other initialization (spec Req 8.6).
    const uint8_t resetReason = (uint8_t)esp_reset_reason();

    Logger::log(LogLevel::INFO, "Main", "booting dispenser firmware");

    // Startup diagnostics owns the approved boot sequence and returns the summary.
    g_report = StartupDiagnostics::run(storage, configMgr, servo, sensor, rtc, resetReason);

    // Connectivity starts after the local system is fully operational, so a
    // network failure can never block local behaviour (spec Req 9.3).
    // Provisioned credentials (written once by the `provision` tool) override
    // the empty defaults so the device actually joins the local network.
    {
        ConnectivityConfig conn = configMgr.getConfig().connectivity;
        char ssid[33] = {0};
        char password[65] = {0};
        if (storage.loadProvisionedWifi(ssid, password)) {
            strncpy(conn.ssid, ssid, sizeof(conn.ssid) - 1);
            strncpy(conn.password, password, sizeof(conn.password) - 1);
            conn.ssid[sizeof(conn.ssid) - 1] = '\0';
            conn.password[sizeof(conn.password) - 1] = '\0';
            Logger::logf(LogLevel::INFO, "Main",
                         "Wi-Fi credentials loaded from provisioning (SSID '%s'); connecting", ssid);
        } else {
            Logger::log(LogLevel::INFO, "Main", "no provisioned Wi-Fi credentials found; staying offline");
        }
        wifi.init(conn);
    }

    controller.init(servo, sensor, rtc, configMgr, storage, &clockMillis);

    printHelp();
    g_lastHeartbeatMs = millis();
}

void loop() {
    controller.update();
    wifi.update();
    handleSerial();
    heartbeat();
}

#endif // NATIVE_ENV
