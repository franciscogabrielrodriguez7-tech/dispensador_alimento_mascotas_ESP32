#pragma once
#include "config/SystemConfig.h"
#include "core/DispenserInterfaces.h"
#include "hardware/SensorLogic.h"

// HC-SR04 driver on TRIG=GPIO26 / ECHO=GPIO27 (spec Req 5). Burst acquisition
// and classification are delegated to SensorLogic so both remain testable on
// the host.
class SensorDriver : public ISensorReader {
public:
    bool init(const SensorConfig& cfg);
    SensorResult measure() override;

private:
    SensorConfig m_cfg{};
    bool m_active = false;
};
