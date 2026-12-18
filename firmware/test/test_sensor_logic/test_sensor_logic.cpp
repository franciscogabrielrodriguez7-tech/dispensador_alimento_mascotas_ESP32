#include <unity.h>
#include <hardware/SensorLogic.h>
#include <config/ConfigDefaults.h>

static SensorConfig cfg;

void setUp()    { cfg = DEFAULT_CONFIG.sensor; }
void tearDown() {}

static void median_single(void)   { const float s[1] = {7.0f}; TEST_ASSERT_EQUAL_FLOAT(7.0f, SensorLogic::median(s, 1)); }
static void median_odd(void)      { const float s[3] = {3.0f, 1.0f, 2.0f}; TEST_ASSERT_EQUAL_FLOAT(2.0f, SensorLogic::median(s, 3)); }
static void median_even(void)     { const float s[4] = {4.0f, 1.0f, 3.0f, 2.0f}; TEST_ASSERT_EQUAL_FLOAT(2.5f, SensorLogic::median(s, 4)); }

static void below_low_available(void)   { TEST_ASSERT_EQUAL((int)FoodLevel::AVAILABLE, (int)SensorLogic::classify(5.0f, cfg).level); }
static void just_below_low(void)        { TEST_ASSERT_EQUAL((int)FoodLevel::AVAILABLE, (int)SensorLogic::classify(9.99f, cfg).level); }
static void at_low_is_low(void)         { TEST_ASSERT_EQUAL((int)FoodLevel::LOW, (int)SensorLogic::classify(10.0f, cfg).level); }
static void just_below_empty_is_low(void){ TEST_ASSERT_EQUAL((int)FoodLevel::LOW, (int)SensorLogic::classify(17.99f, cfg).level); }
static void at_empty_is_empty(void)     { TEST_ASSERT_EQUAL((int)FoodLevel::EMPTY, (int)SensorLogic::classify(18.0f, cfg).level); }

static void below_window_invalid(void) {
    SensorResult r = SensorLogic::classify(1.0f, cfg);
    TEST_ASSERT_FALSE(r.valid);
    TEST_ASSERT_EQUAL((int)SensorError::OUT_OF_RANGE, (int)r.errorCode);
}
static void above_window_invalid(void) {
    SensorResult r = SensorLogic::classify(30.0f, cfg);
    TEST_ASSERT_FALSE(r.valid);
    TEST_ASSERT_EQUAL((int)SensorError::OUT_OF_RANGE, (int)r.errorCode);
}
static void insufficient_samples(void) {
    const float s[2] = {5.0f, 5.0f};
    SensorResult r = SensorLogic::buildResult(s, 2, cfg, false);
    TEST_ASSERT_FALSE(r.valid);
    TEST_ASSERT_EQUAL((int)SensorError::INSUFFICIENT_SAMPLES, (int)r.errorCode);
}
static void timeout_error_surfaced(void) {
    const float s[2] = {5.0f, 5.0f};
    SensorResult r = SensorLogic::buildResult(s, 2, cfg, true);
    TEST_ASSERT_FALSE(r.valid);
    TEST_ASSERT_EQUAL((int)SensorError::TIMEOUT, (int)r.errorCode);
}
static void valid_burst_available(void) {
    const float s[3] = {5.0f, 5.0f, 5.0f};
    SensorResult r = SensorLogic::buildResult(s, 3, cfg, false);
    TEST_ASSERT_TRUE(r.valid);
    TEST_ASSERT_EQUAL((int)FoodLevel::AVAILABLE, (int)r.level);
    TEST_ASSERT_EQUAL_FLOAT(5.0f, r.distanceCm);
}

int main() {
    UNITY_BEGIN();
    RUN_TEST(median_single);
    RUN_TEST(median_odd);
    RUN_TEST(median_even);
    RUN_TEST(below_low_available);
    RUN_TEST(just_below_low);
    RUN_TEST(at_low_is_low);
    RUN_TEST(just_below_empty_is_low);
    RUN_TEST(at_empty_is_empty);
    RUN_TEST(below_window_invalid);
    RUN_TEST(above_window_invalid);
    RUN_TEST(insufficient_samples);
    RUN_TEST(timeout_error_surfaced);
    RUN_TEST(valid_burst_available);
    return UNITY_END();
}
