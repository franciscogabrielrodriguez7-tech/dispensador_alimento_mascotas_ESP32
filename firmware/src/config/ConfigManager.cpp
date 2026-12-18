#include "config/ConfigManager.h"
#include "config/ConfigDefaults.h"
#include "config/ConfigValidator.h"
#include "storage/StorageManager.h"
#include "diagnostics/Logger.h"

// Arduino core (pulled in transitively by Logger.h) defines DEFAULT as a
// macro; drop it only after every include has been processed.
#undef DEFAULT

#ifndef NATIVE_ENV // ESP32 build only (depends on NVS-backed StorageManager)

bool ConfigManager::init(StorageManager& storage) {
    SystemConfig loaded = DEFAULT_CONFIG;
    if (storage.loadConfig(loaded) && ConfigValidator::validate(loaded)) {
        m_cfg = loaded;
        m_source = ConfigSource::NVS;
        Logger::log(LogLevel::INFO, "Config", "configuration loaded from NVS and validated");
    } else {
        m_cfg = DEFAULT_CONFIG;
        m_source = ConfigSource::DEFAULT;
        Logger::log(LogLevel::WARN, "Config", "invalid or absent NVS config; compiled defaults applied");
    }
    return true;
}

ConfigSource ConfigManager::getSource() const { return m_source; }

bool ConfigManager::applyConfig(const SystemConfig& cfg) {
    if (!ConfigValidator::validate(cfg)) {
        Logger::log(LogLevel::WARN, "Config", "applyConfig rejected: active configuration unchanged");
        return false; // active config remains unchanged (property 1)
    }
    m_cfg = cfg;
    m_source = ConfigSource::NVS;
    return true;
}

bool ConfigManager::resetToDefaults() {
    m_cfg = DEFAULT_CONFIG;
    m_source = ConfigSource::DEFAULT;
    Logger::log(LogLevel::INFO, "Config", "configuration reset to compiled defaults");
    return true;
}

#endif
