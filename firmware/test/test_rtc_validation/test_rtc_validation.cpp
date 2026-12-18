#include <unity.h>
#include <hardware/RTCDriver.h>

void setUp()    {}
void tearDown() {}

static void year_2023_fails(void)   { TEST_ASSERT_FALSE(RtcLogic::yearPlausible(2023)); }
static void year_2024_passes(void) { TEST_ASSERT_TRUE(RtcLogic::yearPlausible(2024)); }
static void year_2099_passes(void) { TEST_ASSERT_TRUE(RtcLogic::yearPlausible(2099)); }
static void year_2100_fails(void)  { TEST_ASSERT_FALSE(RtcLogic::yearPlausible(2100)); }

int main() {
    UNITY_BEGIN();
    RUN_TEST(year_2023_fails);
    RUN_TEST(year_2024_passes);
    RUN_TEST(year_2099_passes);
    RUN_TEST(year_2100_fails);
    return UNITY_END();
}
