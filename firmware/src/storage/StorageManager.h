#pragma once
#include "config/SystemConfig.h"
#include "core/DispenserInterfaces.h"
#include "storage/OperationRecord.h"

// Sole owner of Preferences/NVS access (spec Req 3.7). No other module may
// include <Preferences.h>.
class StorageManager : public IRecordStore {
public:
    bool init();

    bool saveConfig(const SystemConfig& cfg);
    bool loadConfig(SystemConfig& cfg);          // returns false when absent
    bool hasConfig();

    bool saveOperationRecord(const OperationRecord& rec) override;
    bool loadOperationRecord(OperationRecord& rec); // false when absent
    bool updateOperationState(OperationState state) override;
    bool clearOperationRecord();
};
