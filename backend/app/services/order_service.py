"""
Order lifecycle service — implements the state machine from API_CONTRACT.md §4.
No HTTP concerns here; all state transitions happen through this module.
"""
from datetime import datetime, timezone, timedelta
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from fastapi import HTTPException, status

from app.models.feeding_order import FeedingOrder
from app.config import settings

# Terminal states that may never regress
TERMINAL = {"completed", "failed", "interrupted", "expired", "cancelled", "rejected"}

# States that allow an order to be served to the device
PICKABLE = {"pending"}


def _now() -> datetime:
    return datetime.now(timezone.utc)


async def create_order(
    device_id: str,
    created_by: str | None,
    open_duration: float,
    idempotency_key: str | None,
    db: AsyncSession,
) -> FeedingOrder:
    # Idempotency: return existing order for the same key
    if idempotency_key:
        result = await db.execute(
            select(FeedingOrder).where(FeedingOrder.idempotency_key == idempotency_key)
        )
        existing = result.scalar_one_or_none()
        if existing:
            return existing

    now = _now()
    order = FeedingOrder(
        device_id=device_id,
        created_by=created_by,
        idempotency_key=idempotency_key,
        source="manual",
        open_duration=open_duration,
        status="pending",
        created_at=now,
        expires_at=now + timedelta(minutes=settings.order_ttl_minutes),
    )
    db.add(order)
    await db.flush()
    return order


async def cancel_order(order_id: str, device_id: str, user_id: str, db: AsyncSession) -> FeedingOrder:
    order = await _get_order(order_id, device_id, db)
    if order.status != "pending":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT,
                            detail="Only pending orders can be cancelled")
    order.status = "cancelled"
    order.completed_at = _now()
    return order


async def get_pending_for_device(device_id: str, db: AsyncSession) -> FeedingOrder | None:
    """Return the oldest non-expired pending order for a device, or None."""
    now = _now()
    result = await db.execute(
        select(FeedingOrder)
        .where(
            FeedingOrder.device_id == device_id,
            FeedingOrder.status == "pending",
            FeedingOrder.expires_at > now,
        )
        .order_by(FeedingOrder.created_at)
        .limit(1)
    )
    return result.scalar_one_or_none()


async def accept_order(order_id: str, device_id: str, db: AsyncSession) -> FeedingOrder:
    order = await _get_order(order_id, device_id, db)
    now = _now()
    if order.expires_at.replace(tzinfo=timezone.utc) < now:
        order.status = "expired"
        raise HTTPException(status_code=status.HTTP_410_GONE, detail="Order has expired")
    if order.status != "pending":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT,
                            detail=f"Order cannot be accepted in state '{order.status}'")
    order.status = "accepted"
    order.accepted_at = now
    return order


async def record_result(
    order_id: str,
    device_id: str,
    result_id: str,
    result: str,
    executed_at: str | None,
    completed_at: str | None,
    open_duration_actual: float | None,
    rejection_reason: str | None,
    food_level: str | None,
    distance_cm: float | None,
    db: AsyncSession,
) -> FeedingOrder:
    order = await _get_order(order_id, device_id, db)

    # Idempotency: same resultId → return existing record unchanged
    if order.result_id == result_id:
        return order

    if order.status in TERMINAL:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT,
                            detail="Order already in a terminal state")

    now = _now()
    order.result_id = result_id
    order.status = result
    order.result = result
    order.executed_at = _parse_dt(executed_at)
    order.completed_at = now
    order.open_duration_actual = open_duration_actual
    order.rejection_reason = rejection_reason
    order.food_level_at_execution = food_level
    order.distance_cm_at_execution = distance_cm
    return order


async def expire_pending_orders(db: AsyncSession) -> int:
    """Background task: expire all pending orders past their TTL."""
    now = _now()
    result = await db.execute(
        select(FeedingOrder).where(
            FeedingOrder.status == "pending",
            FeedingOrder.expires_at <= now,
        )
    )
    orders = result.scalars().all()
    for o in orders:
        o.status = "expired"
        o.completed_at = now
    return len(orders)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

async def _get_order(order_id: str, device_id: str, db: AsyncSession) -> FeedingOrder:
    result = await db.execute(
        select(FeedingOrder).where(
            FeedingOrder.order_id == order_id,
            FeedingOrder.device_id == device_id,
        )
    )
    order = result.scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    return order


def _parse_dt(s: str | None) -> datetime | None:
    if not s:
        return None
    try:
        return datetime.fromisoformat(s).replace(tzinfo=timezone.utc)
    except ValueError:
        return None
