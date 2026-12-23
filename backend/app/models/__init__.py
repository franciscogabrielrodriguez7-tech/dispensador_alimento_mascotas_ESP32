# Import all models here so Alembic can discover them via Base.metadata
from app.models.user import User
from app.models.refresh_token import RefreshToken
from app.models.device import Device
from app.models.device_config import DeviceConfig
from app.models.feeding_order import FeedingOrder
from app.models.schedule import Schedule
from app.models.measurement import Measurement
from app.models.event import Event

__all__ = [
    "User", "RefreshToken", "Device", "DeviceConfig",
    "FeedingOrder", "Schedule", "Measurement", "Event",
]
