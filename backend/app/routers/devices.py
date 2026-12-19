import json
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.dependencies import get_current_user, get_current_device, get_device_owned_by_user
from app.models.user import User
from app.models.device import Device
from app.models.device_config import DeviceConfig
from app.schemas.device import (
    DeviceRegistrationRequest, DeviceRegistrationResponse,
    DeviceResponse, DeviceStatusReport,
)
from app.core.security import generate_api_key, hash_api_key
from app.config import settings

router = APIRouter(prefix="/devices", tags=["Devices"])

_DEFAULT_CONFIG = {
    "servo":        {"closed_angle": 0, "open_angle": 90, "open_duration": 2.0,
                     "min_angle": 0, "max_angle": 180},
    "sensor":       {"full_distance": 3.0, "low_distance": 10.0, "empty_distance": 18.0,
                     "min_valid_dist": 2.0, "max_valid_dist": 25.0,
                     "num_samples": 5, "min_valid_samples": 3,
                     "sample_interval": 50, "measure_timeout": 2000},
    "rtc":          {"timezone_offset": 0},
    "connectivity": {"reconnect_interval": 15000, "status_report_interval": 30000,
                     "config_poll_interval": 60000, "order_poll_interval": 10000},
}


@router.post("", response_model=DeviceRegistrationResponse, status_code=201)
async def register_device(
    body: DeviceRegistrationRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    raw_key = generate_api_key()
    now = datetime.now(timezone.utc)
    device = Device(
        owner_id=current_user.user_id,
        label=body.label,
        device_api_key_hash=hash_api_key(raw_key),
        registered_at=now,
    )
    db.add(device)
    await db.flush()   # populate device_id before creating config
    db.add(DeviceConfig(
        device_id=device.device_id,
        version=1,
        updated_at=now,
        config_json=json.dumps(_DEFAULT_CONFIG),
    ))
    return DeviceRegistrationResponse(
        device_id=device.device_id, label=device.label, device_api_key=raw_key
    )


@router.get("", response_model=list[DeviceResponse])
async def list_devices(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Device).where(Device.owner_id == current_user.user_id))
    return result.scalars().all()


@router.get("/{device_id}", response_model=DeviceResponse)
async def get_device(device: Device = Depends(get_device_owned_by_user)):
    return device


@router.delete("/{device_id}", status_code=204)
async def delete_device(
    device: Device = Depends(get_device_owned_by_user),
    db: AsyncSession = Depends(get_db),
):
    await db.delete(device)


@router.put("/{device_id}/status", status_code=200)
async def update_device_status(
    device_id: str,
    body: DeviceStatusReport,
    current_device: Device = Depends(get_current_device),
    db: AsyncSession = Depends(get_db),
):
    if current_device.device_id != device_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Device mismatch")
    now = datetime.now(timezone.utc)
    current_device.firmware_version = body.firmware_version
    current_device.last_seen_at = now
    current_device.connection_status = "online"
    current_device.operational_state = body.operational_state
    current_device.config_version = body.config_version
    current_device.schedule_version = body.schedule_version
    current_device.last_status_json = body.model_dump_json()
    return {"ok": True}
