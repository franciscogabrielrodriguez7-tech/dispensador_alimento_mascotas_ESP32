#pragma once
#include "config/SystemConfig.h"
#include "hardware/SensorLogic.h"
#include "storage/OperationRecord.h"

// Explicit seams between the Core module and its collaborators (spec Req 1.3).
// Concrete drivers implement these interfaces, which also lets host-side unit
// tests drive the controller with fakes (no hardware required).

class IServoActuator {
public:
    virtual ~IServoActuator() = default;
    virtual bool goToOpen() = 0;
    virtual bool goToClosed() = 0;
};

class ISensorReader {
public:
    virtual ~ISensorReader() = default;
    virtual SensorResult measure() = 0;
};

class ITimeSource {
public:
    virtual ~ITimeSource() = default;
    virtual bool timeValid() const = 0;
    virtual uint32_t epoch() const = 0;    // 0 when the RTC is unavailable
};

class IConfigProvider {
public:
    virtual ~IConfigProvider() = default;
    virtual const SystemConfig& config() const = 0;
};

class IRecordStore {
public:
    virtual ~IRecordStore() = default;
    virtual bool saveOperationRecord(const OperationRecord& rec) = 0;
    virtual bool updateOperationState(OperationState state) = 0;
};
