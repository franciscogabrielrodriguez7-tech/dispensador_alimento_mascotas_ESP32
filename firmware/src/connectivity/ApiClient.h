#pragma once
#include "config/SystemConfig.h"
#include <stddef.h>

#ifndef NATIVE_ENV
#include <WiFiClient.h>
#include <HTTPClient.h>
#endif

class StorageManager;
class ConfigManager;
class WiFiManager;
class ServoDriver;
class SensorDriver;
class RTCDriver;
class DispenserController;
struct DiagnosticReport;

// Device-side REST client (docs/api/DEVICE_COMMUNICATION.md). Runs entirely
// inside loop(): short HTTP requests on millis()-based timers — never blocks
// with delay() and never preempts an active dispensing cycle for reporting.
class ApiClient {
public:
    bool init(StorageManager& storage,
              ConfigManager& cfgMgr,
              WiFiManager& wifi,
              ServoDriver& servo,
              SensorDriver& sensor,
              RTCDriver& rtc,
              DispenserController& controller,
              const DiagnosticReport& report);
    void update();          // call every loop() iteration after wifi.update()
    bool isOnline() const { return m_tokenValid; }

private:
    bool ensureToken();
    int  httpJson(const char* method, const char* path, const char* body,
                  char* resp, size_t respLen);  // returns HTTP status code or -1
    void pollOrders();
    void reportOutcome();
    void reportBootInterrupted();
    void putStatus();
    void checkConfig();
    void syncSchedules();

    StorageManager*       m_storage = nullptr;
    ConfigManager*        m_cfgMgr = nullptr;
    WiFiManager*          m_wifi = nullptr;
    ServoDriver*          m_servo = nullptr;
    SensorDriver*         m_sensor = nullptr;
    RTCDriver*            m_rtc = nullptr;
    DispenserController*  m_controller = nullptr;
    const DiagnosticReport* m_report = nullptr;

    char m_baseUrl[129] = {0};
    char m_host[64]     = {0};  // parsed from m_baseUrl
    char m_basePath[64] = {0};  // parsed from m_baseUrl
    uint16_t m_port     = 80;   // parsed from m_baseUrl
    char m_deviceId[37] = {0};
    char m_apiKey[65] = {0};
    char m_token[512] = {0};
    bool m_tokenValid = false;
    uint32_t m_tokenAt = 0;
    uint32_t m_wifiReadyMs = 0;    // non-zero once Wi-Fi first reports connected

    uint32_t m_lastOrder = 0;
    uint32_t m_lastStatus = 0;
    uint32_t m_lastConfig = 0;
    uint32_t m_lastSched = 0;

    uint32_t m_cfgVersion = 0;
    uint32_t m_schedVersion = 0;

    // One retry budget per result; keeps reconnect storms bounded.
    int m_resultAttempts = 0;
    char m_pendingResultOrder[37] = {0};

    bool m_bootInterruptChecked = false;

#ifndef NATIVE_ENV
    WiFiClient m_wc;   // kept for TCP probe in main.cpp; not used by httpJson
    HTTPClient m_http; // kept for future HTTPS upgrade; not used by httpJson raw impl
#endif
};
