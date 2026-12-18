#pragma once
#include "config/SystemConfig.h"
#include "core/DispenserInterfaces.h"

// Arduino core macro collision guard (DEFAULT is #define'd as 1 there).
#undef DEFAULT

class StorageManager;

enum class ConfigSource { NVS, DEFAULT };

// Loads, validates, and publishes the active SystemConfig (spec Req 2).
class ConfigManager : public IConfigProvider {
public:
    bool init(StorageManager& storage);            // NVS-first, validated, else defaults
    const SystemConfig& config() const override { return m_cfg; } // IConfigProvider seam
    const SystemConfig& getConfig() const { return m_cfg; }        // convenience accessor
    bool applyConfig(const SystemConfig& cfg);     // validate -> persist -> activate
    bool resetToDefaults();                        // validate defaults, persist, activate
    ConfigSource getSource() const;

private:
    SystemConfig m_cfg{};
    ConfigSource m_source = ConfigSource::DEFAULT;
};
