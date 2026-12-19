import uuid
from datetime import datetime
from sqlalchemy import String, DateTime, ForeignKey, Float, Boolean
from sqlalchemy.orm import Mapped, mapped_column
from app.database import Base


class FeedingOrder(Base):
    __tablename__ = "feeding_orders"

    order_id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    device_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("devices.device_id", ondelete="CASCADE"), nullable=False, index=True
    )
    created_by: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.user_id", ondelete="SET NULL"), nullable=True
    )
    # Idempotency key supplied by the frontend on creation
    idempotency_key: Mapped[str | None] = mapped_column(String(36), nullable=True, unique=True)
    source: Mapped[str] = mapped_column(String(10), nullable=False)  # manual | scheduled
    open_duration: Mapped[float] = mapped_column(Float, nullable=False)
    status: Mapped[str] = mapped_column(String(15), default="pending", nullable=False, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    accepted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    executed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    result: Mapped[str | None] = mapped_column(String(15), nullable=True)
    rejection_reason: Mapped[str | None] = mapped_column(String(30), nullable=True)
    # Fields reported back by the device
    result_id: Mapped[str | None] = mapped_column(String(36), nullable=True, unique=True)
    open_duration_actual: Mapped[float | None] = mapped_column(Float, nullable=True)
    food_level_at_execution: Mapped[str | None] = mapped_column(String(10), nullable=True)
    distance_cm_at_execution: Mapped[float | None] = mapped_column(Float, nullable=True)
