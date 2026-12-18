#include <unity.h>
#include <config/ConfigDefaults.h>
#include <config/ConfigValidator.h>
#include <string.h>

static SystemConfig cfg;
static SystemConfig bad;

void setUp()    { cfg = DEFAULT_CONFIG; bad = cfg; }
void tearDown() {}

static void default_config_passes(void)  { TEST_ASSERT_TRUE(ConfigValidator::validate(cfg)); }
static void closed_angle_high(void)      { bad.servo.closedAngle = 181;      TEST_ASSERT_FALSE(ConfigValidator::validate(bad)); }
static void open_angle_negative(void)     { bad.servo.openAngle = -1;         TEST_ASSERT_FALSE(ConfigValidator::validate(bad)); }
static void duration_too_short(void)      { bad.servo.openDuration = 0.05f;    TEST_ASSERT_FALSE(ConfigValidator::validate(bad)); }
static void duration_too_long(void)       { bad.servo.openDuration = 31.0f;    TEST_ASSERT_FALSE(ConfigValidator::validate(bad)); }
static void inverted_limits(void)         { bad.servo.minAngle = 90; bad.servo.maxAngle = 45; TEST_ASSERT_FALSE(ConfigValidator::validate(bad)); }
static void angle_outside_limits(void)    { bad.servo.minAngle = 30; bad.servo.maxAngle = 60; TEST_ASSERT_FALSE(ConfigValidator::validate(bad)); }
static void sensor_window_inverted(void)  { bad.sensor.minValidDist = 30.0f; bad.sensor.maxValidDist = 10.0f; TEST_ASSERT_FALSE(ConfigValidator::validate(bad)); }
static void threshold_ordering(void)     { bad.sensor.fullDist = 12.0f; TEST_ASSERT_FALSE(ConfigValidator::validate(bad)); }
static void threshold_outside_window(void){ bad.sensor.lowDist = 1.0f; TEST_ASSERT_FALSE(ConfigValidator::validate(bad)); }
static void zero_samples(void)            { bad.sensor.numSamples = 0; TEST_ASSERT_FALSE(ConfigValidator::validate(bad)); }
static void min_samples_above_samples(void){ bad.sensor.minValidSamples = bad.sensor.numSamples + 1; TEST_ASSERT_FALSE(ConfigValidator::validate(bad)); }
static void interval_too_small(void)     { bad.sensor.sampleIntervalMs = 5; TEST_ASSERT_FALSE(ConfigValidator::validate(bad)); }
static void timeout_too_small(void)      { bad.sensor.measureTimeoutMs = 10; TEST_ASSERT_FALSE(ConfigValidator::validate(bad)); }
static void timezone_out_of_range(void)  { bad.rtc.timezoneOffset = 900; TEST_ASSERT_FALSE(ConfigValidator::validate(bad)); }
static void ssid_overlength(void) {
    memset(bad.connectivity.ssid, 'A', sizeof(bad.connectivity.ssid));
    TEST_ASSERT_FALSE(ConfigValidator::validate(bad));
}
static void empty_wifi_still_valid(void) { bad.connectivity.ssid[0] = '\0'; bad.connectivity.password[0] = '\0'; TEST_ASSERT_TRUE(ConfigValidator::validate(bad)); }

int main() {
    UNITY_BEGIN();
    RUN_TEST(default_config_passes);
    RUN_TEST(closed_angle_high);
    RUN_TEST(open_angle_negative);
    RUN_TEST(duration_too_short);
    RUN_TEST(duration_too_long);
    RUN_TEST(inverted_limits);
    RUN_TEST(angle_outside_limits);
    RUN_TEST(sensor_window_inverted);
    RUN_TEST(threshold_ordering);
    RUN_TEST(threshold_outside_window);
    RUN_TEST(zero_samples);
    RUN_TEST(min_samples_above_samples);
    RUN_TEST(interval_too_small);
    RUN_TEST(timeout_too_small);
    RUN_TEST(timezone_out_of_range);
    RUN_TEST(ssid_overlength);
    RUN_TEST(empty_wifi_still_valid);
    return UNITY_END();
}
