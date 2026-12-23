from datetime import datetime
from pydantic import BaseModel, Field


class DeviceRegistrationRequest(BaseModel):
    label: str = Field(min_length=1, max_length=100)


class DeviceRegistrationResponse(BaseModel):
    device_id: str
    label: str
    device_api_key: str  # returned ONCE; never stored in plaintext after this


class DeviceResponse(BaseModel):
    model_config = {"from_attributes": True}

    device_id: str
    owner_id: str
    label: str
    firmware_version: str | None = None
    registered_at: datetime
    last_seen_at: datetime | None = None
    connection_status: str
    operational_state: str
    config_version: int
    schedule_version: int
    # Convenience fields extracted from the latest status report JSON so the
    # frontend can show the food level even before measurements are posted.
    last_food_level: str | None = None
    last_distance_cm: float | None = None


class DeviceStatusReport(BaseModel):
    """Body of PUT /devices/{id}/status — sent by the ESP32."""
    firmware_version: str
    uptime: int = Field(ge=0)
    wifi_rssi: int | None = None
    food_level: str | None = None
    distance_cm: float | None = None
    sensor_status: str | None = None
    servo_status: str | None = None
    rtc_status: str | None = None
    rtc_datetime: str | None = None
    storage_status: str | None = None
    last_reset_reason: str | None = None
    operational_state: str
    config_version: int = Field(ge=0)
    schedule_version: int = Field(ge=0)
