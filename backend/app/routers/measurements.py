from datetime import datetime, timezone
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.dependencies import get_current_user, get_current_device, get_device_owned_by_user
from app.models.device import Device
from app.models.measurement import Measurement
from app.schemas.measurement import MeasurementBatch, MeasurementResponse

router = APIRouter(tags=["Measurements"])


@router.post("/devices/{device_id}/measurements", status_code=201)
async def post_measurements(
    device_id: str,
    body: MeasurementBatch,
    current_device: Device = Depends(get_current_device),
    db: AsyncSession = Depends(get_db),
):
    from fastapi import HTTPException, status
    if current_device.device_id != device_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Device mismatch")
    now = datetime.now(timezone.utc)
    for item in body.measurements:
        db.add(Measurement(
            device_id=device_id,
            recorded_at=item.recorded_at,
            received_at=now,
            distance_cm=item.distance_cm,
            food_level=item.food_level,
            valid=item.valid,
            sensor_error=item.sensor_error,
        ))
    return {"stored": len(body.measurements)}


@router.get("/devices/{device_id}/measurements", response_model=list[MeasurementResponse])
async def get_measurements(
    device_id: str,
    limit: int = Query(default=100, ge=1, le=500),
    device: Device = Depends(get_device_owned_by_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Measurement)
        .where(Measurement.device_id == device_id)
        .order_by(Measurement.received_at.desc())
        .limit(limit)
    )
    return result.scalars().all()
