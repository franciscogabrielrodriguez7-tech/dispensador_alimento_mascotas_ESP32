import json
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import (
    get_device_owned_by_user,
    get_user_or_owning_device,
)
from app.models.device import Device
from app.models.device_config import DeviceConfig
from app.schemas.config import (
    ConfigVersionResponse,
    DeviceConfigBody,
    DeviceConfigResponse,
)

router = APIRouter(tags=["Configuration"])


async def _get_config(device_id: str, db: AsyncSession) -> DeviceConfig:
    result = await db.execute(
        select(DeviceConfig).where(DeviceConfig.device_id == device_id)
    )
    cfg = result.scalar_one_or_none()
    if not cfg:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Config not found"
        )
    return cfg


def _to_response(cfg: DeviceConfig) -> DeviceConfigResponse:
    data = json.loads(cfg.config_json)
    return DeviceConfigResponse(version=cfg.version, updated_at=cfg.updated_at, **data)


@router.get("/devices/{device_id}/config", response_model=DeviceConfigResponse)
async def get_config(
    device_id: str,
    device: Device = Depends(get_user_or_owning_device),
    db: AsyncSession = Depends(get_db),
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
    cfg.updated_at = datetime.now(UTC)
    return _to_response(cfg)
