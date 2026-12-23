from datetime import datetime
from pydantic import BaseModel, Field


class CreateScheduleRequest(BaseModel):
    label: str = Field(min_length=1, max_length=100)
    enabled: bool = True
    hour: int = Field(ge=0, le=23)
    minute: int = Field(ge=0, le=59)
    days_of_week: list[int] = Field(min_length=1, max_length=7)
    open_duration: float = Field(ge=0.1, le=30.0)

    @property
    def days_of_week_json(self) -> str:
        import json
        return json.dumps(sorted(set(self.days_of_week)))


class ScheduleResponse(BaseModel):
    model_config = {"from_attributes": True}

    schedule_id: str
    device_id: str
    label: str
    enabled: bool
    hour: int
    minute: int
    days_of_week: list[int]
    open_duration: float
    created_at: datetime
    updated_at: datetime


class ScheduleSyncResponse(BaseModel):
    schedule_version: int
    schedules: list[ScheduleResponse]
