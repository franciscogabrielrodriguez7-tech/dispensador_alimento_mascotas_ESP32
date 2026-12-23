import uuid
from datetime import datetime
from sqlalchemy import String, DateTime, ForeignKey, Float, Boolean
from sqlalchemy.orm import Mapped, mapped_column
from app.database import Base


class Measurement(Base):
    __tablename__ = "measurements"

    measurement_id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    device_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("devices.device_id", ondelete="CASCADE"), nullable=False, index=True
    )
    recorded_at: Mapped[str] = mapped_column(String(30), nullable=False)   # local RTC string
    received_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    distance_cm: Mapped[float | None] = mapped_column(Float, nullable=True)
    food_level: Mapped[str | None] = mapped_column(String(10), nullable=True)
    valid: Mapped[bool] = mapped_column(Boolean, nullable=False)
    sensor_error: Mapped[str | None] = mapped_column(String(30), nullable=True)
