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
from app.schemas.config import DeviceConfigBody, DeviceConfigResponse, ConfigVersionResponse

router = APIRouter(tags=["Configuration"])


async def _get_config(device_id: str, db: AsyncSession) -> DeviceConfig:
    result = await db.execute(
        select(DeviceConfig).where(DeviceConfig.device_id == device_id)
    )
    cfg = result.scalar_one_or_none()
    if not cfg:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Config not found")
    return cfg


def _to_response(cfg: DeviceConfig) -> DeviceConfigResponse:
    data = json.loads(cfg.config_json)
    return DeviceConfigResponse(version=cfg.version, updated_at=cfg.updated_at, **data)


@router.get("/devices/{device_id}/config", response_model=DeviceConfigResponse)
async def get_config(
    device_id: str,
    db: AsyncSession = Depends(get_db),
    # Allow both user and device tokens
    _u: User | None = Depends(get_current_user.__func__ if hasattr(get_current_user, '__func__') else get_current_user),
):
    return _to_response(await _get_config(device_id, db))


@router.get("/devices/{device_id}/config/version", response_model=ConfigVersionResponse)
async def get_config_version(device_id: str, db: AsyncSession = Depends(get_db)):
    cfg = await _get_config(device_id, db)
    return ConfigVersionResponse(version=cfg.version, updated_at=cfg.updated_at)


@router.put("/devices/{device_id}/config", response_model=DeviceConfigResponse)
async def update_config(
    device_id: str,
    body: DeviceConfigBody,
    device: Device = Depends(get_device_owned_by_user),
    db: AsyncSession = Depends(get_db),
):
    cfg = await _get_config(device_id, db)
    cfg.config_json = body.model_dump_json()
    cfg.version += 1
    cfg.updated_at = datetime.now(timezone.utc)
    return _to_response(cfg)
