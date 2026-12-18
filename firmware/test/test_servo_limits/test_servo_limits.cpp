#include <unity.h>
#include <hardware/ServoDriver.h>
#include <config/ConfigDefaults.h>

static ServoConfig cfg;

void setUp()    { cfg = DEFAULT_CONFIG.servo; }
void tearDown() {}

static void in_range_accepted(void)   { TEST_ASSERT_TRUE(ServoLimits::angleWithinLimits(90, cfg)); }
static void at_min_accepted(void)     { TEST_ASSERT_TRUE(ServoLimits::angleWithinLimits(cfg.minAngle, cfg)); }
static void at_max_accepted(void)     { TEST_ASSERT_TRUE(ServoLimits::angleWithinLimits(cfg.maxAngle, cfg)); }
static void below_min_rejected(void)  { TEST_ASSERT_FALSE(ServoLimits::angleWithinLimits(cfg.minAngle - 1, cfg)); }
static void above_max_rejected(void)  { TEST_ASSERT_FALSE(ServoLimits::angleWithinLimits(cfg.maxAngle + 1, cfg)); }
static void negative_rejected(void)   { TEST_ASSERT_FALSE(ServoLimits::angleWithinLimits(-1, cfg)); }
static void over_180_rejected(void)   { TEST_ASSERT_FALSE(ServoLimits::angleWithinLimits(181, cfg)); }

int main() {
    UNITY_BEGIN();
    RUN_TEST(in_range_accepted);
    RUN_TEST(at_min_accepted);
    RUN_TEST(at_max_accepted);
    RUN_TEST(below_min_rejected);
    RUN_TEST(above_max_rejected);
    RUN_TEST(negative_rejected);
    RUN_TEST(over_180_rejected);
    return UNITY_END();
}
