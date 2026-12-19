/*
 * One-time NVS provisioning tool (built only by the `provision` PlatformIO env).
 *
 * Purpose: store Wi-Fi credentials, the backend base URL and the device API
 * key into NVS so the main firmware can join the network and authenticate.
 *
 * Usage:
 *   1. Fill the credential block below with real values (locally; never commit).
 *   2. pio run -e provision -t upload
 *   3. Open serial monitor (115200) and wait for "Provisioning complete."
 *   4. Reflash the main firmware: pio run -e esp32dev -t upload
 *
 * Rule-15 exception (documented): this tool includes <Preferences.h> directly
 * because it runs as a standalone build outside the modular firmware; the main
 * firmware keeps StorageManager as the sole Preferences user.
 *
 * NVS layout written here (consumed by the main firmware):
 *   wifi_prov:   ssid, password
 *   backend:     url
 *   device_cred: device_id, api_key
 */

#ifdef PROVISION_BUILD

#include <Arduino.h>
#include <Preferences.h>

// ============================================================================
// EDIT THESE VALUES LOCALLY BEFORE FLASHING — REVERT BEFORE COMMITTING.
// ============================================================================
static const char* WIFI_SSID      = "YOUR_WIFI_SSID";
static const char* WIFI_PASSWORD  = "YOUR_WIFI_PASSWORD";
static const char* BACKEND_URL    = "http://192.168.X.X:8000/api/v1";
static const char* DEVICE_ID      = "PASTE_DEVICE_ID";
static const char* DEVICE_API_KEY = "PASTE_DEVICE_API_KEY";
// ============================================================================

void setup() {
    Serial.begin(115200);
    delay(1500);
    Serial.println("=== Provisioning tool starting ===");

    Preferences prefs;

    prefs.begin("wifi_prov", false);
    prefs.putString("ssid", WIFI_SSID);
    prefs.putString("password", WIFI_PASSWORD);
    prefs.end();
    Serial.println("[OK] Wi-Fi credentials stored (namespace: wifi_prov)");

    prefs.begin("backend", false);
    prefs.putString("url", BACKEND_URL);
    prefs.end();
    Serial.println("[OK] Backend URL stored (namespace: backend)");

    prefs.begin("device_cred", false);
    prefs.putString("device_id", DEVICE_ID);
    prefs.putString("api_key", DEVICE_API_KEY);
    prefs.end();
    Serial.println("[OK] Device credentials stored (namespace: device_cred)");

    Serial.println();
    Serial.println("=== Provisioning complete. Reflash the main firmware now. ===");
}

void loop() {}

#endif // PROVISION_BUILD
