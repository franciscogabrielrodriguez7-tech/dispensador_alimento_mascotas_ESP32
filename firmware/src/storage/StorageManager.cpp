#include "storage/StorageManager.h"
#include "diagnostics/Logger.h"

#ifndef NATIVE_ENV // ------------------------------------------------ Arduino/ESP32 build only

#include <Preferences.h>
#include <string.h>

namespace {
constexpr const char* NS_CONFIG  = "dispenser";
constexpr const char* NS_OP      = "op_rec";
constexpr const char* K_MAGIC    = "magic";
constexpr const char* K_VERSION  = "ver";
constexpr const char* K_RECORD   = "rec";
constexpr uint32_t    MAGIC      = 0xD151E110u;
constexpr uint32_t    FORMAT_VER = 1u;
}

bool StorageManager::init() {
    Preferences p;
    if (!p.begin(NS_CONFIG, true)) {
        // Virgin NVS: the 'dispenser' namespace does not exist yet. A read-only
        // open cannot create it, but an absent namespace is not a storage fault
        // (spec Req 7.6). Re-open read-write once: this provisions the
        // namespace; if that also fails the partition itself is unhealthy.
        if (!p.begin(NS_CONFIG, false)) {
            Logger::log(LogLevel::ERROR, "Storage", "NVS namespace 'dispenser' could not be opened read-write");
            return false;
        }
        Logger::log(LogLevel::INFO, "Storage", "NVS namespace 'dispenser' provisioned on virgin partition");
    }
    p.end();
    Logger::log(LogLevel::INFO, "Storage", "NVS opened and readable: RESPONDING");
    return true;
}

bool StorageManager::saveConfig(const SystemConfig& cfg) {
    Preferences p;
    if (!p.begin(NS_CONFIG, false)) {
        Logger::logf(LogLevel::ERROR, "Storage", "begin failed for key namespace=%s", NS_CONFIG);
        return false;
    }
    size_t n = 0;
    n += p.putUInt(K_MAGIC, MAGIC);
    n += p.putUInt(K_VERSION, FORMAT_VER);

    n += p.putInt("sv_cA", cfg.servo.closedAngle);
    n += p.putInt("sv_oA", cfg.servo.openAngle);
    n += p.putFloat("sv_od", cfg.servo.openDuration);
    n += p.putInt("sv_mi", cfg.servo.minAngle);
    n += p.putInt("sv_ma", cfg.servo.maxAngle);

    n += p.putFloat("sn_mn", cfg.sensor.minValidDist);
    n += p.putFloat("sn_mx", cfg.sensor.maxValidDist);
    n += p.putFloat("sn_fu", cfg.sensor.fullDist);
    n += p.putFloat("sn_lo", cfg.sensor.lowDist);
    n += p.putFloat("sn_em", cfg.sensor.emptyDist);
    n += p.putInt("sn_ns", cfg.sensor.numSamples);
    n += p.putInt("sn_iv", cfg.sensor.sampleIntervalMs);
    n += p.putInt("sn_mv", cfg.sensor.minValidSamples);
    n += p.putInt("sn_to", cfg.sensor.measureTimeoutMs);

    n += p.putInt("rt_tz", cfg.rtc.timezoneOffset);

    n += p.putBytes("cn_ss", cfg.connectivity.ssid, sizeof(cfg.connectivity.ssid));
    n += p.putBytes("cn_pw", cfg.connectivity.password, sizeof(cfg.connectivity.password));
    n += p.putUInt("cn_ri", cfg.connectivity.reconnectIntervalMs);
    n += p.putUInt("cn_sr", cfg.connectivity.statusReportIntervalMs);
    n += p.putUInt("cn_cp", cfg.connectivity.configPollIntervalMs);
    n += p.putUInt("cn_op", cfg.connectivity.orderPollIntervalMs);
    n += p.putUInt("cn_sp", cfg.connectivity.schedulePollIntervalMs);
    p.end();

    if (n == 0) { Logger::logf(LogLevel::ERROR, "Storage", "config write failed namespace=%s", NS_CONFIG); return false; }
    Logger::log(LogLevel::INFO, "Storage", "config persisted to NVS");
    return true;
}

bool StorageManager::loadConfig(SystemConfig& cfg) {
    Preferences p;
    if (!p.begin(NS_CONFIG, true)) {
        Logger::log(LogLevel::INFO, "Storage", "no stored config; defaults will be used");
        return false;
    }
    if (p.getUInt(K_MAGIC, 0) != MAGIC || p.getUInt(K_VERSION, 0) != FORMAT_VER) {
        p.end();
        Logger::logf(LogLevel::WARN, "Storage", "stored config failed magic/version check key=%s", K_MAGIC);
        return false;
    }
    cfg.servo.closedAngle  = p.getInt("sv_cA", cfg.servo.closedAngle);
    cfg.servo.openAngle    = p.getInt("sv_oA", cfg.servo.openAngle);
    cfg.servo.openDuration = p.getFloat("sv_od", cfg.servo.openDuration);
    cfg.servo.minAngle     = p.getInt("sv_mi", cfg.servo.minAngle);
    cfg.servo.maxAngle     = p.getInt("sv_ma", cfg.servo.maxAngle);

    cfg.sensor.minValidDist     = p.getFloat("sn_mn", cfg.sensor.minValidDist);
    cfg.sensor.maxValidDist     = p.getFloat("sn_mx", cfg.sensor.maxValidDist);
    cfg.sensor.fullDist         = p.getFloat("sn_fu", cfg.sensor.fullDist);
    cfg.sensor.lowDist          = p.getFloat("sn_lo", cfg.sensor.lowDist);
    cfg.sensor.emptyDist        = p.getFloat("sn_em", cfg.sensor.emptyDist);
    cfg.sensor.numSamples       = p.getInt("sn_ns", cfg.sensor.numSamples);
    cfg.sensor.sampleIntervalMs = p.getInt("sn_iv", cfg.sensor.sampleIntervalMs);
    cfg.sensor.minValidSamples  = p.getInt("sn_mv", cfg.sensor.minValidSamples);
    cfg.sensor.measureTimeoutMs = p.getInt("sn_to", cfg.sensor.measureTimeoutMs);

    cfg.rtc.timezoneOffset = p.getInt("rt_tz", cfg.rtc.timezoneOffset);

    p.getBytes("cn_ss", cfg.connectivity.ssid, sizeof(cfg.connectivity.ssid));
    p.getBytes("cn_pw", cfg.connectivity.password, sizeof(cfg.connectivity.password));
    cfg.connectivity.reconnectIntervalMs    = p.getUInt("cn_ri", cfg.connectivity.reconnectIntervalMs);
    cfg.connectivity.statusReportIntervalMs = p.getUInt("cn_sr", cfg.connectivity.statusReportIntervalMs);
    cfg.connectivity.configPollIntervalMs   = p.getUInt("cn_cp", cfg.connectivity.configPollIntervalMs);
    cfg.connectivity.orderPollIntervalMs     = p.getUInt("cn_op", cfg.connectivity.orderPollIntervalMs);
    cfg.connectivity.schedulePollIntervalMs = p.getUInt("cn_sp", cfg.connectivity.schedulePollIntervalMs);
    p.end();
    return true;
}

bool StorageManager::hasConfig() {
    Preferences p;
    if (!p.begin(NS_CONFIG, true)) return false;
    bool present = p.getUInt(K_MAGIC, 0) == MAGIC;
    p.end();
    return present;
}

bool StorageManager::saveOperationRecord(const OperationRecord& rec) {
    Preferences p;
    if (!p.begin(NS_OP, false)) {
        Logger::logf(LogLevel::ERROR, "Storage", "begin failed for key namespace=%s", NS_OP);
        return false;
    }
    size_t n = p.putBytes(K_RECORD, &rec, sizeof(rec));
    p.end();
    if (n != sizeof(rec)) { Logger::logf(LogLevel::ERROR, "Storage", "record write failed key=%s", K_RECORD); return false; }
    return true;
}

bool StorageManager::loadOperationRecord(OperationRecord& rec) {
    Preferences p;
    if (!p.begin(NS_OP, true)) return false;
    bool present = p.getBytes(K_RECORD, &rec, sizeof(rec)) == sizeof(rec);
    p.end();
    return present;
}

bool StorageManager::updateOperationState(OperationState state) {
    OperationRecord rec;
    if (!loadOperationRecord(rec)) return false;
    rec.state = state;
    return saveOperationRecord(rec);
}

bool StorageManager::clearOperationRecord() {
    Preferences p;
    if (!p.begin(NS_OP, false)) return false;
    p.remove(K_RECORD);
    p.end();
    return true;
}

namespace {
// Reads one provisioned string into a fixed buffer (NUL-terminated, truncated).
bool readProvisioned(const char* ns, const char* key, char* out, size_t outLen) {
    Preferences p;
    if (!p.begin(ns, true)) return false;
    String v = p.getString(key, String(""));
    p.end();
    if (v.length() == 0) return false;
    strncpy(out, v.c_str(), outLen - 1);
    out[outLen - 1] = '\0';
    return true;
}
}

bool StorageManager::loadProvisionedWifi(char ssid[33], char password[65]) {
    bool ssidOk = readProvisioned("wifi_prov", "ssid", ssid, 33);
    bool passOk = readProvisioned("wifi_prov", "password", password, 65);
    return ssidOk && passOk;
}

bool StorageManager::loadBackendUrl(char url[129]) {
    return readProvisioned("backend", "url", url, 129);
}

bool StorageManager::loadDeviceCredentials(char deviceId[37], char apiKey[65]) {
    bool idOk  = readProvisioned("device_cred", "device_id", deviceId, 37);
    bool keyOk = readProvisioned("device_cred", "api_key", apiKey, 65);
    return idOk && keyOk;
}

bool StorageManager::saveConfigVersion(uint32_t version) {
    Preferences p;
    if (!p.begin("sync_state", false)) return false;
    p.putUInt("cfg_ver", version);
    p.end();
    return true;
}

bool StorageManager::loadConfigVersion(uint32_t& version) {
    Preferences p;
    if (!p.begin("sync_state", true)) { version = 0; return false; }
    version = p.getUInt("cfg_ver", 0);
    p.end();
    return true;
}

bool StorageManager::saveScheduleSync(uint32_t version, const char* json) {
    Preferences p;
    if (!p.begin("sched", false)) return false;
    p.putUInt("ver", version);
    p.putString("json", json);
    p.end();
    return true;
}

bool StorageManager::loadScheduleSync(uint32_t& version, char json[1025]) {
    Preferences p;
    if (!p.begin("sched", true)) { version = 0; json[0] = '\0'; return false; }
    version = p.getUInt("ver", 0);
    String v = p.getString("json", String(""));
    p.end();
    strncpy(json, v.c_str(), 1024);
    json[1024] = '\0';
    return version > 0;
}

bool StorageManager::markOperationReported(const char* apiOrderId) {
    OperationRecord rec;
    if (!loadOperationRecord(rec)) return false;
    if (apiOrderId == nullptr || strcmp(rec.apiOrderId, apiOrderId) != 0) return false;
    rec.reported = true;
    return saveOperationRecord(rec);
}

bool StorageManager::updateBackendUrl(const char* url) {
    Preferences p;
    if (!p.begin("backend", false)) return false;
    p.putString("url", url);
    p.end();
    return true;
}

#endif // ARDUINO/ESP32 build
