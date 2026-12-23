from datetime import datetime

from pydantic import BaseModel, Field


class ServoConfig(BaseModel):
    closed_angle: int = Field(ge=0, le=180)
    open_angle: int = Field(ge=0, le=180)
    open_duration: float = Field(ge=0.1, le=30.0)
    min_angle: int = Field(ge=0, le=180)
    max_angle: int = Field(ge=0, le=180)


class SensorConfig(BaseModel):
    full_distance: float = Field(gt=0)
    low_distance: float = Field(gt=0)
    empty_distance: float = Field(gt=0)
    min_valid_dist: float = Field(gt=0)
    max_valid_dist: float = Field(gt=0)
    num_samples: int = Field(ge=1, le=20)
    min_valid_samples: int = Field(ge=1, le=20)
    sample_interval: int = Field(ge=10, le=500)
    measure_timeout: int = Field(ge=100, le=5000)


class RTCConfig(BaseModel):
    timezone_offset: int = Field(ge=-840, le=840)


class ConnectivityConfig(BaseModel):
    reconnect_interval: int = Field(ge=5000, le=300000)
    status_report_interval: int = Field(ge=10000, le=3600000)
    config_poll_interval: int = Field(ge=10000, le=3600000)
    order_poll_interval: int = Field(ge=1000, le=60000)
    schedule_poll_interval: int = Field(default=300000, ge=30000, le=3600000)


class DeviceConfigBody(BaseModel):
    servo: ServoConfig
    sensor: SensorConfig
    rtc: RTCConfig
    connectivity: ConnectivityConfig


class DeviceConfigResponse(BaseModel):
    version: int
    updated_at: datetime
    servo: ServoConfig
    sensor: SensorConfig
    rtc: RTCConfig
    connectivity: ConnectivityConfig


class ConfigVersionResponse(BaseModel):
    version: int
    updated_at: datetime
