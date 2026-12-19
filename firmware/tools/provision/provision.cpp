/*
 * Provisioning sketch — run ONCE to store Wi-Fi credentials and device API key
 * in NVS. After provisioning, reflash the main firmware.
 *
 * Usage:
 *   1. Set WIFI_SSID, WIFI_PASSWORD, DEVICE_ID and DEVICE_API_KEY below.
 *   2. pio run -e provision -t upload
 *   3. Open serial monitor (115200). Wait for "Provisioning complete."
 *   4. Reflash main firmware: pio run -e esp32dev -t upload
 *
 * This file is a one-time tool. Never store real credentials in source code
 * for production use. These values are written to NVS and the sketch exits.
 */

#include <Arduino.h>
#include <Preferences.h>

// ============================================================
// FILL IN YOUR VALUES BEFORE FLASHING
// ============================================================
static const char* WIFI_SSID       = "YOUR_WIFI_SSID";
static const char* WIFI_PASSWORD   = "YOUR_WIFI_PASSWORD";
static const char* BACKEND_URL     = "http://192.168.X.X:8000/api/v1";  // your PC's local IP
static const char* DEVICE_ID       = "PASTE_DEVICE_ID_FROM_REGISTRATION";
static const char* DEVICE_API_KEY  = "PASTE_DEVICE_API_KEY_FROM_REGISTRATION";
// ============================================================

void setup() {
  Serial.begin(115200);
  delay(1000);
  Serial.println("=== Provisioning tool starting ===");

  Preferences prefs;

  // Store Wi-Fi credentials
  prefs.begin("wifi_prov", false);
  prefs.putString("ssid",     WIFI_SSID);
  prefs.putString("password", WIFI_PASSWORD);
  prefs.end();
  Serial.println("[OK] Wi-Fi credentials stored (namespace: wifi_prov)");

  // Store backend URL
  prefs.begin("backend", false);
  prefs.putString("url", BACKEND_URL);
  prefs.end();
  Serial.println("[OK] Backend URL stored (namespace: backend)");

  // Store device credentials
  prefs.begin("device_cred", false);
  prefs.putString("device_id",  DEVICE_ID);
  prefs.putString("api_key",    DEVICE_API_KEY);
  prefs.end();
  Serial.println("[OK] Device credentials stored (namespace: device_cred)");

  Serial.println("");
  Serial.println("=== Provisioning complete. Reflash the main firmware now. ===");
}

void loop() {}
