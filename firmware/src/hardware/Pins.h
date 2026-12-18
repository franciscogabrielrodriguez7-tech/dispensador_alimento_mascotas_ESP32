#pragma once

// Physical pin assignments of the mounted circuit. DO NOT change in software.
// Source: .kiro/steering/tech.md and docs/api spec hardware tables.
namespace pins {
constexpr int SERVO        = 25;  // SG90 PWM signal
constexpr int SENSOR_TRIG  = 26;  // HC-SR04 TRIG
constexpr int SENSOR_ECHO  = 27;  // HC-SR04 ECHO (through 5V->3.3V divider)
constexpr int RTC_RST       = 5;  // DS1302 RST
constexpr int RTC_CLK      = 18;  // DS1302 CLK
constexpr int RTC_DAT      = 19;  // DS1302 DAT
}
