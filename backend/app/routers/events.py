import json
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.dependencies import get_current_user, get_current_device, get_device_owned_by_user
from app.models.device import Device
from app.models.feeding_order import FeedingOrder
from app.models.event import Event
from app.schemas.event import EventReport, EventResponse

router = APIRouter(tags=["Events"])


@router.post("/devices/{device_id}/events", status_code=201)
async def post_event(
    device_id: str,
    body: EventReport,
    current_device: Device = Depends(get_current_device),
    db: AsyncSession = Depends(get_db),
):
    if current_device.device_id != device_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Device mismatch")
    now = datetime.now(timezone.utc)
    db.add(Event(
        device_id=device_id,
        event_type=body.event_type,
        occurred_at=body.occurred_at,
        received_at=now,
        severity=body.severity,
        details_json=json.dumps(body.details) if body.details else None,
    ))
    return {"ok": True}


@router.get("/devices/{device_id}/events", response_model=list[EventResponse])
async def get_events(
    device_id: str,
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    device: Device = Depends(get_device_owned_by_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Event).where(Event.device_id == device_id)
        .order_by(Event.received_at.desc())
        .offset(offset).limit(limit)
    )
    rows = result.scalars().all()
    return [
        EventResponse(
            event_id=e.event_id, device_id=e.device_id,
            event_type=e.event_type, occurred_at=e.occurred_at,
            received_at=e.received_at, severity=e.severity,
            details=json.loads(e.details_json) if e.details_json else None,
        )
        for e in rows
    ]


@router.get("/devices/{device_id}/history", response_model=list[dict])
async def get_history(
    device_id: str,
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    device: Device = Depends(get_device_owned_by_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(FeedingOrder)
        .where(FeedingOrder.device_id == device_id)
        .order_by(FeedingOrder.created_at.desc())
        .offset(offset).limit(limit)
    )
    orders = result.scalars().all()
    return [
        {
            "order_id": o.order_id, "source": o.source,
            "open_duration": o.open_duration, "status": o.status,
            "created_at": o.created_at.isoformat() if o.created_at else None,
            "completed_at": o.completed_at.isoformat() if o.completed_at else None,
            "result": o.result,
        }
        for o in orders
    ]
