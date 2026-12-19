from datetime import datetime
from pydantic import BaseModel


class MeasurementItem(BaseModel):
    recorded_at: str
    distance_cm: float | None = None
    food_level: str | None = None
    valid: bool
    sensor_error: str | None = None


class MeasurementBatch(BaseModel):
    measurements: list[MeasurementItem]


class MeasurementResponse(BaseModel):
    model_config = {"from_attributes": True}

    measurement_id: str
    device_id: str
    recorded_at: str
    received_at: datetime
    distance_cm: float | None = None
    food_level: str | None = None
    valid: bool
    sensor_error: str | None = None
