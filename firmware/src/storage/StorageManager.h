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

    // Provisioned values written once by the `provision` tool build.
    // Credentials never appear in firmware source or logs.
    bool loadProvisionedWifi(char ssid[33], char password[65]);
    bool loadBackendUrl(char url[129]);
    bool loadDeviceCredentials(char deviceId[37], char apiKey[65]);

    // Synchronisation state (config version + schedule list mirrored from backend)
    bool saveConfigVersion(uint32_t version);
    bool loadConfigVersion(uint32_t& version);
    bool saveScheduleSync(uint32_t version, const char* json);
    bool loadScheduleSync(uint32_t& version, char json[1025]);
    bool markOperationReported(const char* apiOrderId);
    bool updateBackendUrl(const char* url);  // used by serial 'u' command only
};
