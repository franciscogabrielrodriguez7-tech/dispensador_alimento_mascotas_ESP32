import json
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies import (
    get_current_device,
    get_device_owned_by_user,
)
from app.models.device import Device
from app.models.schedule import Schedule
from app.schemas.schedule import (
    CreateScheduleRequest,
    ScheduleResponse,
    ScheduleSyncResponse,
)

router = APIRouter(tags=["Schedules"])


def _orm_to_schema(s: Schedule) -> ScheduleResponse:
    return ScheduleResponse(
        schedule_id=s.schedule_id,
        device_id=s.device_id,
        label=s.label,
        enabled=s.enabled,
        hour=s.hour,
        minute=s.minute,
        days_of_week=json.loads(s.days_of_week),
        open_duration=s.open_duration,
        created_at=s.created_at,
        updated_at=s.updated_at,
    )


async def _get_schedule_version(device_id: str, db: AsyncSession) -> int:
    result = await db.execute(
        select(func.count()).where(Schedule.device_id == device_id)
    )
    # Version = count of all schedule mutations; we track it on the Device model
    # but here return a simple count-based proxy for the initial implementation.
    return result.scalar_one()


@router.post(
    "/devices/{device_id}/schedules", response_model=ScheduleResponse, status_code=201
)
async def create_schedule(
    device_id: str,
    body: CreateScheduleRequest,
    device: Device = Depends(get_device_owned_by_user),
    db: AsyncSession = Depends(get_db),
):
    _validate_days(body.days_of_week)
    now = datetime.now(UTC)
    sched = Schedule(
        device_id=device_id,
        label=body.label,
        enabled=body.enabled,
        hour=body.hour,
        minute=body.minute,
        days_of_week=json.dumps(sorted(set(body.days_of_week))),
        open_duration=body.open_duration,
        created_at=now,
        updated_at=now,
    )
    db.add(sched)
    await db.flush()
    await _bump_schedule_version(device, db)
    return _orm_to_schema(sched)


@router.get("/devices/{device_id}/schedules", response_model=list[ScheduleResponse])
async def list_schedules(
    device_id: str,
    device: Device = Depends(get_device_owned_by_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Schedule)
        .where(Schedule.device_id == device_id)
        .order_by(Schedule.hour, Schedule.minute)
    )
    return [_orm_to_schema(s) for s in result.scalars().all()]


@router.get("/devices/{device_id}/schedules/sync", response_model=ScheduleSyncResponse)
async def sync_schedules(
    device_id: str,
    current_device: Device = Depends(get_current_device),
    db: AsyncSession = Depends(get_db),
):
    if current_device.device_id != device_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Device mismatch"
        )
    result = await db.execute(
        select(Schedule)
        .where(Schedule.device_id == device_id)
        .order_by(Schedule.hour, Schedule.minute)
    )
    schedules = [_orm_to_schema(s) for s in result.scalars().all()]
    # Materialise a non-zero baseline version the first time schedules exist:
    # the ESP32 diffs schedule_version to decide whether to replace its list.
    if schedules and (current_device.schedule_version or 0) < 1:
        current_device.schedule_version = 1
        await db.flush()
    return ScheduleSyncResponse(
        schedule_version=current_device.schedule_version, schedules=schedules
    )


@router.get(
    "/devices/{device_id}/schedules/{schedule_id}", response_model=ScheduleResponse
)
async def get_schedule(
    device_id: str,
    schedule_id: str,
    device: Device = Depends(get_device_owned_by_user),
    db: AsyncSession = Depends(get_db),
):
    return _orm_to_schema(await _get_or_404(schedule_id, device_id, db))


@router.put(
    "/devices/{device_id}/schedules/{schedule_id}", response_model=ScheduleResponse
)
async def update_schedule(
    device_id: str,
    schedule_id: str,
    body: CreateScheduleRequest,
    device: Device = Depends(get_device_owned_by_user),
    db: AsyncSession = Depends(get_db),
):
    _validate_days(body.days_of_week)
    sched = await _get_or_404(schedule_id, device_id, db)
    sched.label = body.label
    sched.enabled = body.enabled
    sched.hour = body.hour
    sched.minute = body.minute
    sched.days_of_week = json.dumps(sorted(set(body.days_of_week)))
    sched.open_duration = body.open_duration
    sched.updated_at = datetime.now(UTC)
    await _bump_schedule_version(device, db)
    return _orm_to_schema(sched)


@router.delete("/devices/{device_id}/schedules/{schedule_id}", status_code=204)
async def delete_schedule(
    device_id: str,
    schedule_id: str,
    device: Device = Depends(get_device_owned_by_user),
    db: AsyncSession = Depends(get_db),
):
    sched = await _get_or_404(schedule_id, device_id, db)
    await db.delete(sched)
    await _bump_schedule_version(device, db)


# ---------------------------------------------------------------------------
async def _get_or_404(schedule_id: str, device_id: str, db: AsyncSession) -> Schedule:
    result = await db.execute(
        select(Schedule).where(
            Schedule.schedule_id == schedule_id, Schedule.device_id == device_id
        )
    )
    s = result.scalar_one_or_none()
    if not s:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Schedule not found"
        )
    return s


def _validate_days(days: list[int]) -> None:
    if not all(0 <= d <= 6 for d in days):
        raise HTTPException(status_code=422, detail="daysOfWeek values must be 0–6")


async def _bump_schedule_version(device: Device, db: AsyncSession) -> None:
    device.schedule_version = (device.schedule_version or 0) + 1
