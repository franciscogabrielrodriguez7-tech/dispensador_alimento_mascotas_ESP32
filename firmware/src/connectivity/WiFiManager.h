#pragma once
#include "config/SystemConfig.h"

// Wi-Fi connection management stub (spec Req 9). Non-blocking: connect()
// only starts WiFi.begin; update() retries at the configured interval using
// millis(). No HTTP client exists in this stage.
class WiFiManager {
public:
    bool init(const ConnectivityConfig& cfg);
    bool connect();
    bool isConnected() const;
    void update();

private:
    ConnectivityConfig m_cfg{};
    unsigned long m_lastAttemptMs = 0;
    bool m_started = false;
    bool m_wasConnected = false;
};
