import uuid
from datetime import datetime
from sqlalchemy import String, DateTime, ForeignKey, Integer
from sqlalchemy.orm import Mapped, mapped_column
from app.database import Base


class Device(Base):
    __tablename__ = "devices"

    device_id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    owner_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.user_id", ondelete="CASCADE"), nullable=False, index=True
    )
    label: Mapped[str] = mapped_column(String(100), nullable=False)
    device_api_key_hash: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    firmware_version: Mapped[str | None] = mapped_column(String(50), nullable=True)
    registered_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    last_seen_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    # Latest status snapshot (updated by PUT /devices/{id}/status)
    connection_status: Mapped[str] = mapped_column(String(10), default="offline", nullable=False)
    operational_state: Mapped[str] = mapped_column(String(20), default="UNKNOWN", nullable=False)
    config_version: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    schedule_version: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    # Latest raw status JSON stored as text for the frontend
    last_status_json: Mapped[str | None] = mapped_column(String(2048), nullable=True)
