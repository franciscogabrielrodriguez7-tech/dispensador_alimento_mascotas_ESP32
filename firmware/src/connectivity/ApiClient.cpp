#include "connectivity/ApiClient.h"
#include "connectivity/WiFiManager.h"
#include "connectivity/ApiResultMapping.h"
#include "storage/StorageManager.h"
#include "storage/OperationRecord.h"
#include "config/ConfigManager.h"
#include "config/ConfigValidator.h"
#include "config/ConfigDefaults.h"
#include "hardware/ServoDriver.h"
#include "hardware/SensorDriver.h"
#include "hardware/RTCDriver.h"
#include "core/DispenserController.h"
#include "diagnostics/Logger.h"
#include "diagnostics/DiagnosticReport.h"

#ifndef NATIVE_ENV

#include <Arduino.h>
#include <WiFi.h>
#include <WiFiClient.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include <esp_system.h>
#include <string.h>
#include <stdio.h>

static bool parseUrl(const char* u, char host[64], uint16_t& port, char basePath[64]) {
    const char* a = strstr(u, "://"); if (!a) return false; a += 3;
    const char* pc = strchr(a, ':'), *ps = strchr(a, '/');
    if (pc && ps && pc < ps) {
        size_t n = pc - a; if (n >= 64) return false;
        strncpy(host, a, n); host[n] = '\0';
        port = (uint16_t)atoi(pc + 1);
        strncpy(basePath, ps, 63); basePath[63] = '\0';
    } else if (ps) {
        size_t n = ps - a; if (n >= 64) return false;
        strncpy(host, a, n); host[n] = '\0';
        port = 80;
        strncpy(basePath, ps, 63); basePath[63] = '\0';
    } else {
        strncpy(host, a, 63); host[63] = '\0';
        port = 80; basePath[0] = '\0';
    }
    return true;
}

bool ApiClient::init(StorageManager& storage, ConfigManager& cfgMgr, WiFiManager& wifi,
                     ServoDriver& servo, SensorDriver& sensor, RTCDriver& rtc,
                     DispenserController& controller, const DiagnosticReport& report) {
    m_storage=&storage; m_cfgMgr=&cfgMgr; m_wifi=&wifi;
    m_servo=&servo; m_sensor=&sensor; m_rtc=&rtc;
    m_controller=&controller; m_report=&report;
    bool urlOk=storage.loadBackendUrl(m_baseUrl);
    bool credOk=storage.loadDeviceCredentials(m_deviceId, m_apiKey);
    uint32_t cv=0; storage.loadConfigVersion(cv); m_cfgVersion=cv;
    char sj[1025]; uint32_t sv=0;
    if (storage.loadScheduleSync(sv,sj)) m_schedVersion=sv;
    if (!urlOk||!credOk) {
        Logger::log(LogLevel::WARN,"Api","provisioning incomplete; API sync disabled");
        return false;
    }
    if (!parseUrl(m_baseUrl,m_host,m_port,m_basePath)) {
        Logger::logf(LogLevel::ERROR,"Api","cannot parse URL: %s",m_baseUrl);
        return false;
    }
    Logger::logf(LogLevel::INFO,"Api","client ready: %s host=%s port=%u devId=%.8s...",
                 m_baseUrl,m_host,m_port,m_deviceId);
    return true;
}

bool ApiClient::ensureToken() {
    if (m_tokenValid&&(millis()-m_tokenAt)<55u*60u*1000u) return true;
    if (!m_wifi->isConnected()) return false;
    char body[256], resp[512]={0};
    snprintf(body,sizeof(body),
             "{\"device_id\":\"%s\",\"api_key\":\"%s\"}",m_deviceId,m_apiKey);
    int code=httpJson("POST","/auth/device/token",body,resp,sizeof(resp));
    if (code!=200) {
        Logger::logf(LogLevel::WARN,"Api","device token exchange failed (HTTP %d)",code);
        m_tokenValid=false; return false;
    }
    JsonDocument doc;
    if (deserializeJson(doc,resp)!=DeserializationError::Ok||doc["access_token"].isNull()) {
        Logger::log(LogLevel::WARN,"Api","token response malformed"); return false;
    }
    strncpy(m_token,doc["access_token"].as<const char*>(),sizeof(m_token)-1);
    m_token[sizeof(m_token)-1]='\0';
    m_tokenValid=true; m_tokenAt=millis();
    Logger::log(LogLevel::INFO,"Api","device token acquired");
    return true;
}

int ApiClient::httpJson(const char* method, const char* path, const char* body,
                        char* resp, size_t respLen) {
    char uri[192];
    snprintf(uri, sizeof(uri), "%s%s", m_basePath, path);

    // Raw HTTP/1.1 over WiFiClient — bypasses HTTPClient wrapper issues with
    // persistent member clients on ESP32 Arduino core plain HTTP targets.
    WiFiClient wc;
    wc.setTimeout(8);                       // seconds
    if (!wc.connect(m_host, m_port)) {
        Logger::logf(LogLevel::WARN, "Api", "TCP connect failed: %s:%u", m_host, m_port);
        wc.stop();
        return -1;
    }

    size_t bodyLen = body ? strlen(body) : 0;
    char req[1024];
    int n = snprintf(req, sizeof(req),
        "%s %s HTTP/1.1\r\n"
        "Host: %s:%u\r\n"
        "Content-Type: application/json\r\n"
        "Content-Length: %u\r\n"
        "Connection: close\r\n"
        "%s%s%s"
        "\r\n",
        method, uri,
        m_host, m_port,
        (unsigned)bodyLen,
        m_token[0] ? "Authorization: Bearer " : "",
        m_token[0] ? m_token : "",
        m_token[0] ? "\r\n" : "");
    wc.print(req);
    if (body && bodyLen > 0) wc.print(body);

    // Read status line
    unsigned long tStart = millis();
    while (!wc.available() && millis() - tStart < 6000) delay(5);
    String statusLine = wc.readStringUntil('\n');
    int httpCode = -1;
    if (statusLine.startsWith("HTTP/")) {
        int sp1 = statusLine.indexOf(' '), sp2 = statusLine.indexOf(' ', sp1 + 1);
        if (sp1 > 0 && sp2 > sp1) httpCode = statusLine.substring(sp1 + 1, sp2).toInt();
    }

    // Skip headers
    String line;
    while ((line = wc.readStringUntil('\n')).length() > 1) {}

    // Read body
    if (resp && respLen > 0) {
        size_t pos = 0;
        tStart = millis();
        while (wc.connected() && millis() - tStart < 4000 && pos < respLen - 1) {
            if (wc.available()) { resp[pos++] = (char)wc.read(); }
            else delay(2);
        }
        resp[pos] = '\0';
    }
    wc.stop();

    Logger::logf(LogLevel::DEBUG, "Api", "%s %s -> HTTP %d", method, uri, httpCode);
    return httpCode;
}

void ApiClient::update() {
    if (m_host[0]=='\0') return;
    if (!m_wifi->isConnected()) { m_tokenValid=false; m_wifiReadyMs=0; return; }
    // Guard: give the IP stack 1 s to stabilize after Wi-Fi association before
    // attempting any TCP connection (isConnected() can return true before the
    // DHCP lease is fully usable on some AP/router combinations).
    if (m_wifiReadyMs == 0) { m_wifiReadyMs = millis(); return; }
    if (millis() - m_wifiReadyMs < 1000UL) return;
    if (!ensureToken()) return;
    const ConnectivityConfig& c=m_cfgMgr->getConfig().connectivity;
    uint32_t now=millis();
    if (now-m_lastOrder >=c.orderPollIntervalMs)    { m_lastOrder =now; pollOrders();    }
    if (now-m_lastStatus>=c.statusReportIntervalMs) { m_lastStatus=now; putStatus();     }
    if (now-m_lastConfig>=c.configPollIntervalMs)   { m_lastConfig=now; checkConfig();   }
    if (now-m_lastSched >=c.schedulePollIntervalMs)  { m_lastSched =now; syncSchedules(); }
    reportOutcome();
    if (!m_bootInterruptChecked) reportBootInterrupted();
}

void ApiClient::pollOrders() {
    char path[128],resp[512];
    snprintf(path,sizeof(path),"/devices/%s/orders/pending",m_deviceId);
    int code=httpJson("GET",path,nullptr,resp,sizeof(resp));
    if (code!=200) return;
    JsonDocument doc;
    if (deserializeJson(doc,resp)!=DeserializationError::Ok) return;
    if (doc["order"].isNull()) { Logger::log(LogLevel::DEBUG,"Api","no pending order"); return; }
    const char* orderId=doc["order"]["order_id"];
    double dur=doc["order"]["open_duration"]|0.0;
    if (!orderId||dur<=0.0) return;
    char ap[160],ar[128];
    snprintf(ap,sizeof(ap),"/devices/%s/orders/%s/accept",m_deviceId,orderId);
    int ac=httpJson("POST",ap,"{}",ar,sizeof(ar));
    if (ac==410) { Logger::log(LogLevel::WARN,"Api","order expired; discarded"); return; }
    if (ac==409) { Logger::log(LogLevel::WARN,"Api","order already accepted"); return; }
    if (ac!=200) { Logger::logf(LogLevel::WARN,"Api","accept failed (HTTP %d)",ac); return; }
    if (!m_controller->requestDispense((float)dur,orderId)) {
        Logger::log(LogLevel::WARN,"Api","cycle guard blocked order start"); return;
    }
    Logger::logf(LogLevel::INFO,"Api","order %.8s... accepted; cycle %.2f s",orderId,(float)dur);
}

void ApiClient::reportOutcome() {
    DispenserController::CycleOutcome out;
    if (!m_controller->consumeOutcome(out)) return;
    ApiResultMapping::ApiOutcomeSpec spec;
    if (!ApiResultMapping::outcomeFromTerminal(out.terminalState,spec)) return;
    if (out.apiOrderId[0]=='\0') return;
    const char* lv=ApiResultMapping::foodLevelName(out.level);
    char body[640];
    snprintf(body,sizeof(body),
        "{\"order_id\":\"%s\",\"result_id\":\"%08lx-0000-4000-8000-%08lx\","
        "\"result\":\"%s\",\"open_duration_actual\":%.2f,"
        "\"rejection_reason\":%s%s%s,"
        "\"food_level_at_execution\":%s%s%s,"
        "\"distance_cm_at_execution\":%.2f}",
        out.apiOrderId,
        (unsigned long)esp_random(),(unsigned long)(esp_random()>>1),
        spec.result,out.durationSeconds,
        spec.rejectionReason?"\"":"",spec.rejectionReason?spec.rejectionReason:"null",spec.rejectionReason?"\"":"",
        lv?"\"":"",lv?lv:"null",lv?"\"":"",
        out.distanceCm);
    char path[160];
    snprintf(path,sizeof(path),"/devices/%s/orders/%s/result",m_deviceId,out.apiOrderId);
    int code=httpJson("POST",path,body,nullptr,0);
    if (code==200) {
        m_storage->markOperationReported(out.apiOrderId);
        Logger::logf(LogLevel::INFO,"Api","result '%s' reported for %.8s...",spec.result,out.apiOrderId);
    } else Logger::logf(LogLevel::WARN,"Api","result report failed (HTTP %d)",code);
}

void ApiClient::reportBootInterrupted() {
    OperationRecord rec; m_bootInterruptChecked=true;
    if (!m_storage->loadOperationRecord(rec)) return;
    if (rec.state!=OperationState::INTERRUPTED||rec.reported||rec.apiOrderId[0]=='\0') return;
    char body[320],path[160];
    snprintf(body,sizeof(body),
        "{\"order_id\":\"%s\",\"result_id\":\"%08lx-0000-4000-8000-%08lx\","
        "\"result\":\"interrupted\",\"open_duration_actual\":%.2f}",
        rec.apiOrderId,(unsigned long)esp_random(),(unsigned long)(esp_random()>>1),
        rec.requestedDuration);
    snprintf(path,sizeof(path),"/devices/%s/orders/%s/result",m_deviceId,rec.apiOrderId);
    int code=httpJson("POST",path,body,nullptr,0);
    if (code==200) { m_storage->markOperationReported(rec.apiOrderId);
                    Logger::log(LogLevel::INFO,"Api","interrupted result reported"); }
    else Logger::logf(LogLevel::WARN,"Api","interrupted report failed (HTTP %d)",code);
}

void ApiClient::putStatus() {
    SensorResult r=m_sensor->measure();
    const char* lv=r.valid?ApiResultMapping::foodLevelName(r.level):nullptr;
    char rtc[32]="null";
    char dt[24]; if (m_rtc->formatDateTime(dt)) snprintf(rtc,sizeof(rtc),"\"%s\"",dt);
    char body[768];
    snprintf(body,sizeof(body),
        "{\"firmware_version\":\"1.1.0\",\"uptime\":%lu,\"wifi_rssi\":%d,"
        "\"food_level\":%s%s%s,\"distance_cm\":%.2f,"
        "\"sensor_status\":\"%s\",\"servo_status\":\"INITIALIZED\","
        "\"rtc_status\":\"%s\",\"rtc_datetime\":%s,"
        "\"storage_status\":\"%s\",\"last_reset_reason\":\"%s\","
        "\"operational_state\":\"%s\",\"config_version\":%lu,\"schedule_version\":%lu}",
        (unsigned long)(millis()/1000),WiFi.RSSI(),
        lv?"\"":"",lv?lv:"null",lv?"\"":"",r.valid?r.distanceCm:0.0f,
        (m_report->sensor==ComponentStatus::RESPONDING)?"RESPONDING":"FAILED",
        (m_report->rtc==ComponentStatus::RESPONDING)?"RESPONDING":"FAILED",rtc,
        (m_report->storage==ComponentStatus::RESPONDING)?"RESPONDING":"FAILED",
        ApiResultMapping::resetReasonName(m_report->resetReason),
        ApiResultMapping::operationalStateName(m_controller->getState()),
        (unsigned long)m_cfgVersion,(unsigned long)m_schedVersion);
    char path[128];
    snprintf(path,sizeof(path),"/devices/%s/status",m_deviceId);
    int code=httpJson("PUT",path,body,nullptr,0);
    if (code!=200) Logger::logf(LogLevel::WARN,"Api","status report failed (HTTP %d)",code);
    else           Logger::log(LogLevel::INFO,"Api","status report delivered");
}

void ApiClient::checkConfig() {
    char path[128],resp[128];
    snprintf(path,sizeof(path),"/devices/%s/config/version",m_deviceId);
    int code=httpJson("GET",path,nullptr,resp,sizeof(resp));
    if (code!=200) return;
    JsonDocument doc; if (deserializeJson(doc,resp)!=DeserializationError::Ok) return;
    uint32_t ver=doc["version"]|0u;
    if (ver<=m_cfgVersion) return;
    char cp[128],cr[2048];
    snprintf(cp,sizeof(cp),"/devices/%s/config",m_deviceId);
    if (httpJson("GET",cp,nullptr,cr,sizeof(cr))!=200) return;
    JsonDocument cd; if (deserializeJson(cd,cr)!=DeserializationError::Ok) return;
    SystemConfig cfg=DEFAULT_CONFIG;
    JsonObject sv=cd["servo"];
    cfg.servo.closedAngle=sv["closed_angle"]|cfg.servo.closedAngle;
    cfg.servo.openAngle=sv["open_angle"]|cfg.servo.openAngle;
    cfg.servo.openDuration=sv["open_duration"]|cfg.servo.openDuration;
    cfg.servo.minAngle=sv["min_angle"]|cfg.servo.minAngle;
    cfg.servo.maxAngle=sv["max_angle"]|cfg.servo.maxAngle;
    JsonObject sn=cd["sensor"];
    cfg.sensor.fullDist=sn["full_distance"]|cfg.sensor.fullDist;
    cfg.sensor.lowDist=sn["low_distance"]|cfg.sensor.lowDist;
    cfg.sensor.emptyDist=sn["empty_distance"]|cfg.sensor.emptyDist;
    cfg.sensor.minValidDist=sn["min_valid_dist"]|cfg.sensor.minValidDist;
    cfg.sensor.maxValidDist=sn["max_valid_dist"]|cfg.sensor.maxValidDist;
    cfg.sensor.numSamples=sn["num_samples"]|cfg.sensor.numSamples;
    cfg.sensor.minValidSamples=sn["min_valid_samples"]|cfg.sensor.minValidSamples;
    cfg.sensor.sampleIntervalMs=sn["sample_interval"]|cfg.sensor.sampleIntervalMs;
    cfg.sensor.measureTimeoutMs=sn["measure_timeout"]|cfg.sensor.measureTimeoutMs;
    cfg.rtc.timezoneOffset=cd["rtc"]["timezone_offset"]|cfg.rtc.timezoneOffset;
    JsonObject cn=cd["connectivity"];
    cfg.connectivity.reconnectIntervalMs=cn["reconnect_interval"]|cfg.connectivity.reconnectIntervalMs;
    cfg.connectivity.statusReportIntervalMs=cn["status_report_interval"]|cfg.connectivity.statusReportIntervalMs;
    cfg.connectivity.configPollIntervalMs=cn["config_poll_interval"]|cfg.connectivity.configPollIntervalMs;
    cfg.connectivity.orderPollIntervalMs=cn["order_poll_interval"]|cfg.connectivity.orderPollIntervalMs;
    cfg.connectivity.schedulePollIntervalMs=cn["schedule_poll_interval"]|cfg.connectivity.schedulePollIntervalMs;
    strncpy(cfg.connectivity.ssid,m_cfgMgr->getConfig().connectivity.ssid,sizeof(cfg.connectivity.ssid)-1);
    strncpy(cfg.connectivity.password,m_cfgMgr->getConfig().connectivity.password,sizeof(cfg.connectivity.password)-1);
    if (!ConfigValidator::validate(cfg)) { Logger::log(LogLevel::WARN,"Api","fetched config invalid; kept local"); return; }
    if (!m_cfgMgr->applyConfig(cfg)) return;
    m_storage->saveConfig(cfg);
    m_servo->init(cfg.servo);
    m_cfgVersion=ver; m_storage->saveConfigVersion(ver);
    Logger::logf(LogLevel::INFO,"Api","config v%lu applied",(unsigned long)ver);
}

void ApiClient::syncSchedules() {
    char path[128],resp[2048];
    snprintf(path,sizeof(path),"/devices/%s/schedules/sync",m_deviceId);
    if (httpJson("GET",path,nullptr,resp,sizeof(resp))!=200) return;
    JsonDocument doc; if (deserializeJson(doc,resp)!=DeserializationError::Ok) return;
    uint32_t ver=doc["schedule_version"]|0u;
    if (ver==m_schedVersion) return;
    m_storage->saveScheduleSync(ver,resp); m_schedVersion=ver;
    Logger::logf(LogLevel::INFO,"Api","schedules synced (v%lu)",(unsigned long)ver);
}

#endif // NATIVE_ENV
