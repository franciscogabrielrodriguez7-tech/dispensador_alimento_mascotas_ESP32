#pragma once
#include "config/SystemConfig.h"
#include "core/DispenserInterfaces.h"

// DS1302 RTC driver, 3-wire interface RST=GPIO5 CLK=GPIO18 DAT=GPIO19
// (spec Req 6, library Treboada/Ds1302, constructor order RST, CLK, DAT).
namespace RtcLogic {
inline bool yearPlausible(int year) { return year >= 2024 && year <= 2099; }
}

class RTCDriver : public ITimeSource {
public:
    bool init(const RTCConfig& cfg);
    bool isAvailable() const { return m_available; }
    bool timeValid() const override { return m_available; }
    uint32_t epoch() const override;              // 0 when unavailable
    bool isHalted() const { return m_halted; }
    bool setDateTime(int year, int month, int day, int hour, int minute, int second);
    bool formatDateTime(char out[24]);   // "YYYY-MM-DDThh:mm:ss", false if RTC invalid

private:
    bool m_available = false;
    bool m_halted = true;
};
