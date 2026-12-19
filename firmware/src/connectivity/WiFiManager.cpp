#include "connectivity/WiFiManager.h"
#include "diagnostics/Logger.h"

#ifndef NATIVE_ENV // ------------------------------------------------ ESP32 build only

#include <WiFi.h>

bool WiFiManager::init(const ConnectivityConfig& cfg) {
    m_cfg = cfg;
    WiFi.mode(WIFI_STA);
    Logger::log(LogLevel::INFO, "WiFi", "station mode configured; starting non-blocking connect");
    connect();
    m_started = true;
    return true;
}

bool WiFiManager::connect() {
    if (m_cfg.ssid[0] == '\0') {
        Logger::log(LogLevel::WARN, "WiFi", "no credentials provisioned; staying offline (local operation continues)");
        return false;
    }
    WiFi.begin(m_cfg.ssid, m_cfg.password);
    m_lastAttemptMs = millis();
    Logger::logf(LogLevel::INFO, "WiFi", "connect attempt to SSID '%s'", m_cfg.ssid);
    return true; // acceptance of the request, NOT connection success
}

bool WiFiManager::isConnected() const {
    return WiFi.status() == WL_CONNECTED;
}

void WiFiManager::update() {
    if (!m_started) return;
    bool nowConnected = isConnected();
    if (nowConnected && !m_wasConnected) {
        Logger::logf(LogLevel::INFO, "WiFi", "connected; IP=%s", WiFi.localIP().toString().c_str());
        m_wasConnected = true;
    } else if (!nowConnected) {
        m_wasConnected = false;
    }
    if (nowConnected) return;
    if ((unsigned long)(millis() - m_lastAttemptMs) < m_cfg.reconnectIntervalMs) return;
    Logger::log(LogLevel::INFO, "WiFi", "disconnected; retrying connection");
    connect();
}

#endif
