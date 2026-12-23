from datetime import datetime
from pydantic import BaseModel, Field


class CreateOrderRequest(BaseModel):
    open_duration: float = Field(ge=0.1, le=30.0)


class FeedingOrderResponse(BaseModel):
    model_config = {"from_attributes": True}

    order_id: str
    device_id: str
    created_by: str | None = None
    source: str
    open_duration: float
    status: str
    created_at: datetime
    expires_at: datetime
    accepted_at: datetime | None = None
    executed_at: datetime | None = None
    completed_at: datetime | None = None
    result: str | None = None
    rejection_reason: str | None = None


class OrderListResponse(BaseModel):
    total: int
    items: list[FeedingOrderResponse]


class PendingOrderItem(BaseModel):
    order_id: str
    open_duration: float
    expires_at: datetime
    source: str


class PendingOrderResponse(BaseModel):
    order: PendingOrderItem | None = None


class OrderResultRequest(BaseModel):
    """Body of POST /devices/{id}/orders/{orderId}/result — sent by the ESP32."""
    order_id: str
    result_id: str
    result: str = Field(pattern=r"^(completed|failed|interrupted|rejected)$")
    executed_at: str | None = None
    completed_at: str | None = None
    open_duration_actual: float | None = None
    rejection_reason: str | None = None
    food_level_at_execution: str | None = None
    distance_cm_at_execution: float | None = None
