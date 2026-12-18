#pragma once
#include "config/SystemConfig.h"
#include "core/DispenserInterfaces.h"

// SG90 driver on GPIO25 (spec Req 4). The servo has no position feedback:
// this driver only reports that a command was issued and accepted within
// the mechanical limits; it never asserts physical position.
namespace ServoLimits {
inline bool angleWithinLimits(int angle, const ServoConfig& cfg) {
    return angle >= cfg.minAngle && angle <= cfg.maxAngle;
}
}

class ServoDriver : public IServoActuator {
public:
    bool init(const ServoConfig& cfg);      // first command is goToClosed()
    bool setAngle(int degrees);             // false + WARN when out of limits
    bool goToOpen() override;
    bool goToClosed() override;
    bool isActive() const { return m_active; }

private:
    ServoConfig m_cfg{};
    bool m_active = false;
};
