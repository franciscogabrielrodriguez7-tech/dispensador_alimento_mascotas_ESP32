#include <unity.h>
#include <core/DispenserController.h>
#include <config/ConfigDefaults.h>

// ------------------------------------------------------------------ fakes
struct FakeServo : IServoActuator {
    bool failOpen = false;
    int openCalls = 0, closeCalls = 0;
    bool goToOpen() override   { if (failOpen) return false; ++openCalls;  return true; }
    bool goToClosed() override { ++closeCalls; return true; }
};
struct FakeSensor : ISensorReader {
    SensorResult result{};
    SensorResult measure() override { return result; }
    void setValid(float d, FoodLevel lv) {
        result.distanceCm = d; result.level = lv; result.valid = true; result.errorCode = SensorError::NONE;
    }
    void setInvalid() { result.valid = false; result.level = FoodLevel::INVALID; result.errorCode = SensorError::TIMEOUT; result.distanceCm = 0; }
};
struct FakeClock : ITimeSource {
    bool timeValid() const override { return true; }
    uint32_t epoch() const override { return 1734000000u; }
};
struct FakeConfig : IConfigProvider {
    SystemConfig cfg = DEFAULT_CONFIG;
    const SystemConfig& config() const override { return cfg; }
};
struct FakeRecords : IRecordStore {
    int saves = 0;
    OperationRecord last{};
    OperationState updated = OperationState::PENDING; bool updatedCalled = false;
    bool saveOperationRecord(const OperationRecord& rec) override { last = rec; ++saves; return true; }
    bool updateOperationState(OperationState s) override { updated = s; updatedCalled = true; return true; }
};

static FakeServo servo; static FakeSensor sensor; static FakeClock clock; static FakeConfig cfg; static FakeRecords records;
static DispenserController c;
static uint32_t g_now = 0;
static uint32_t fakeClock() { return g_now; }
static uint32_t holdMs;

void setUp() {
    servo = FakeServo{}; sensor = FakeSensor{}; records = FakeRecords{};
    g_now = 0; holdMs = (uint32_t)(cfg.cfg.servo.openDuration * 1000.0f);
    c.init(servo, sensor, clock, cfg, records, &fakeClock);
}

void tearDown() {}

static void duplicate_request_rejected(void) {
    sensor.setValid(5.0f, FoodLevel::AVAILABLE);
    TEST_ASSERT_TRUE(c.requestDispense());
    c.update(); // MEASURING -> OPENING
    TEST_ASSERT_EQUAL((int)DispenserState::OPENING, (int)c.getState());
    TEST_ASSERT_FALSE(c.requestDispense()); // spec Req 4.7
}
static void record_saved_as_pending_before_motion(void) {
    sensor.setValid(5.0f, FoodLevel::AVAILABLE);
    c.requestDispense(); c.update();
    TEST_ASSERT_EQUAL_INT(1, records.saves);
    TEST_ASSERT_EQUAL((int)OperationState::PENDING, (int)records.last.state);
    TEST_ASSERT_EQUAL_UINT32(clock.epoch(), records.last.startEpoch);
}
static void empty_level_blocks_cycle(void) {
    sensor.setValid(20.0f, FoodLevel::EMPTY);
    TEST_ASSERT_TRUE(c.requestDispense());
    c.update();
    TEST_ASSERT_EQUAL((int)DispenserState::BLOCKED_EMPTY, (int)c.getState());
    TEST_ASSERT_EQUAL_INT(0, records.saves); // blocked cycles never journal a record
    c.update();
    TEST_ASSERT_EQUAL((int)DispenserState::IDLE, (int)c.getState());
}
static void invalid_reading_blocks_cycle(void) {
    sensor.setInvalid();
    TEST_ASSERT_TRUE(c.requestDispense());
    c.update();
    TEST_ASSERT_EQUAL((int)DispenserState::BLOCKED_INVALID, (int)c.getState());
    TEST_ASSERT_EQUAL_INT(0, records.saves);
    c.update();
    TEST_ASSERT_EQUAL((int)DispenserState::IDLE, (int)c.getState());
}
static void low_level_permits_cycle(void) {
    sensor.setValid(15.0f, FoodLevel::LOW);
    TEST_ASSERT_TRUE(c.requestDispense());
    c.update();
    TEST_ASSERT_EQUAL((int)DispenserState::OPENING, (int)c.getState());
}
static void successful_cycle_completes(void) {
    sensor.setValid(5.0f, FoodLevel::AVAILABLE);
    c.requestDispense();
    c.update();                     // -> OPENING
    c.update();                     // -> HOLDING
    TEST_ASSERT_EQUAL((int)DispenserState::HOLDING, (int)c.getState());
    g_now += holdMs + 1;
    c.update();                     // HOLDING -> CLOSING
    c.update();                     // CLOSING -> COMPLETED
    TEST_ASSERT_EQUAL((int)DispenserState::COMPLETED, (int)c.getState());
    TEST_ASSERT_TRUE(records.updatedCalled);
    TEST_ASSERT_EQUAL((int)OperationState::COMPLETED, (int)records.updated);
    TEST_ASSERT_EQUAL_INT(1, servo.openCalls);
    TEST_ASSERT_EQUAL_INT(1, servo.closeCalls);
    c.update();
    TEST_ASSERT_EQUAL((int)DispenserState::IDLE, (int)c.getState());
}
static void servo_rejection_fails_cycle(void) {
    servo.failOpen = true;
    sensor.setValid(5.0f, FoodLevel::AVAILABLE);
    c.requestDispense();
    c.update(); c.update();        // MEASURING -> OPENING(rejected) -> FAILED
    TEST_ASSERT_EQUAL((int)DispenserState::FAILED, (int)c.getState());
    TEST_ASSERT_TRUE(records.updatedCalled);
    TEST_ASSERT_EQUAL((int)OperationState::FAILED, (int)records.updated);
}

int main() {
    UNITY_BEGIN();
    RUN_TEST(duplicate_request_rejected);
    RUN_TEST(record_saved_as_pending_before_motion);
    RUN_TEST(empty_level_blocks_cycle);
    RUN_TEST(invalid_reading_blocks_cycle);
    RUN_TEST(low_level_permits_cycle);
    RUN_TEST(successful_cycle_completes);
    RUN_TEST(servo_rejection_fails_cycle);
    return UNITY_END();
}
