#include <unity.h>
#include <storage/OperationRecord.h>

using S = OperationState;

void setUp()    {}
void tearDown() {}

static void completed_is_terminal(void)     { TEST_ASSERT_TRUE(OperationRecordLogic::isTerminal(S::COMPLETED)); }
static void interrupted_is_terminal(void)  { TEST_ASSERT_TRUE(OperationRecordLogic::isTerminal(S::INTERRUPTED)); }
static void failed_is_terminal(void)       { TEST_ASSERT_TRUE(OperationRecordLogic::isTerminal(S::FAILED)); }
static void pending_not_terminal(void)     { TEST_ASSERT_FALSE(OperationRecordLogic::isTerminal(S::PENDING)); }

static void pending_to_completed(void)     { TEST_ASSERT_TRUE(OperationRecordLogic::canTransition(S::PENDING, S::COMPLETED)); }
static void pending_to_failed(void)        { TEST_ASSERT_TRUE(OperationRecordLogic::canTransition(S::PENDING, S::FAILED)); }
static void pending_to_interrupted(void)   { TEST_ASSERT_TRUE(OperationRecordLogic::canTransition(S::PENDING, S::INTERRUPTED)); }

static void completed_to_pending_forbidden(void)  { TEST_ASSERT_FALSE(OperationRecordLogic::canTransition(S::COMPLETED, S::PENDING)); }
static void interrupted_to_pending_forbidden(void){ TEST_ASSERT_FALSE(OperationRecordLogic::canTransition(S::INTERRUPTED, S::PENDING)); }
static void failed_to_pending_forbidden(void)     { TEST_ASSERT_FALSE(OperationRecordLogic::canTransition(S::FAILED, S::PENDING)); }
static void terminal_to_terminal_forbidden(void)  { TEST_ASSERT_FALSE(OperationRecordLogic::canTransition(S::COMPLETED, S::INTERRUPTED)); }

int main() {
    UNITY_BEGIN();
    RUN_TEST(completed_is_terminal);
    RUN_TEST(interrupted_is_terminal);
    RUN_TEST(failed_is_terminal);
    RUN_TEST(pending_not_terminal);
    RUN_TEST(pending_to_completed);
    RUN_TEST(pending_to_failed);
    RUN_TEST(pending_to_interrupted);
    RUN_TEST(completed_to_pending_forbidden);
    RUN_TEST(interrupted_to_pending_forbidden);
    RUN_TEST(failed_to_pending_forbidden);
    RUN_TEST(terminal_to_terminal_forbidden);
    return UNITY_END();
}
