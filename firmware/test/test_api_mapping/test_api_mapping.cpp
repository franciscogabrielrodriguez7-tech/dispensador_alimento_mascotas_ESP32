#include <unity.h>
#include <connectivity/ApiResultMapping.h>

namespace M = ApiResultMapping;
using S = DispenserState;
using Spec = M::ApiOutcomeSpec;

void setUp()    {}
void tearDown() {}

static void completed_maps(void) { Spec s; TEST_ASSERT_TRUE(M::outcomeFromTerminal(S::COMPLETED, s)); TEST_ASSERT_EQUAL_STRING("completed", s.result); TEST_ASSERT_NULL(s.rejectionReason); }
static void failed_maps(void)    { Spec s; TEST_ASSERT_TRUE(M::outcomeFromTerminal(S::FAILED, s));    TEST_ASSERT_EQUAL_STRING("failed", s.result);    TEST_ASSERT_NULL(s.rejectionReason); }
static void empty_rejected(void) { Spec s; TEST_ASSERT_TRUE(M::outcomeFromTerminal(S::BLOCKED_EMPTY, s)); TEST_ASSERT_EQUAL_STRING("rejected", s.result); TEST_ASSERT_EQUAL_STRING("FOOD_EMPTY", s.rejectionReason); }
static void invalid_rejected(void){ Spec s; TEST_ASSERT_TRUE(M::outcomeFromTerminal(S::BLOCKED_INVALID, s)); TEST_ASSERT_EQUAL_STRING("rejected", s.result); TEST_ASSERT_EQUAL_STRING("SENSOR_INVALID", s.rejectionReason); }
static void nonterminal_no_outcome(void) {
    Spec s;
    TEST_ASSERT_FALSE(M::outcomeFromTerminal(S::IDLE, s));
    TEST_ASSERT_FALSE(M::outcomeFromTerminal(S::MEASURING, s));
    TEST_ASSERT_FALSE(M::outcomeFromTerminal(S::OPENING, s));
    TEST_ASSERT_FALSE(M::outcomeFromTerminal(S::HOLDING, s));
    TEST_ASSERT_FALSE(M::outcomeFromTerminal(S::CLOSING, s));
}
static void state_names(void) {
    TEST_ASSERT_EQUAL_STRING("IDLE", M::operationalStateName(S::IDLE));
    TEST_ASSERT_EQUAL_STRING("HOLDING", M::operationalStateName(S::HOLDING));
    TEST_ASSERT_EQUAL_STRING("FAILED", M::operationalStateName(S::FAILED));
}
static void reset_reason_names(void) {
    TEST_ASSERT_EQUAL_STRING("POWERON", M::resetReasonName(0x01));
    TEST_ASSERT_EQUAL_STRING("SW_RESET", M::resetReasonName(0x03));
    TEST_ASSERT_EQUAL_STRING("BROWNOUT", M::resetReasonName(0x09));
    TEST_ASSERT_EQUAL_STRING("UNKNOWN", M::resetReasonName(0xFF));
}
static void food_level_names(void) {
    TEST_ASSERT_EQUAL_STRING("AVAILABLE", M::foodLevelName(FoodLevel::AVAILABLE));
    TEST_ASSERT_EQUAL_STRING("LOW", M::foodLevelName(FoodLevel::LOW));
    TEST_ASSERT_EQUAL_STRING("EMPTY", M::foodLevelName(FoodLevel::EMPTY));
    TEST_ASSERT_NULL(M::foodLevelName(FoodLevel::INVALID));
}

int main() {
    UNITY_BEGIN();
    RUN_TEST(completed_maps);
    RUN_TEST(failed_maps);
    RUN_TEST(empty_rejected);
    RUN_TEST(invalid_rejected);
    RUN_TEST(nonterminal_no_outcome);
    RUN_TEST(state_names);
    RUN_TEST(reset_reason_names);
    RUN_TEST(food_level_names);
    return UNITY_END();
}
