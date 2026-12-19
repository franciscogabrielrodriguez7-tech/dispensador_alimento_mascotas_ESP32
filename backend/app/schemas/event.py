from datetime import datetime
from typing import Any
from pydantic import BaseModel


class EventReport(BaseModel):
    event_type: str
    occurred_at: str | None = None
    severity: str
    details: dict[str, Any] | None = None


class EventResponse(BaseModel):
    model_config = {"from_attributes": True}

    event_id: str
    device_id: str
    event_type: str
    occurred_at: str | None = None
    received_at: datetime
    severity: str
    details: dict[str, Any] | None = None
