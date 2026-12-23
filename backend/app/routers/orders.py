from fastapi import APIRouter, Depends, Header, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.database import get_db
from app.dependencies import get_current_user, get_current_device, get_device_owned_by_user
from app.models.user import User
from app.models.device import Device
from app.models.feeding_order import FeedingOrder
from app.schemas.order import (
    CreateOrderRequest, FeedingOrderResponse, OrderListResponse,
    PendingOrderResponse, PendingOrderItem, OrderResultRequest,
)
from app.services import order_service

router = APIRouter(tags=["Orders"])


@router.post("/devices/{device_id}/orders", response_model=FeedingOrderResponse, status_code=201)
async def create_order(
    device_id: str,
    body: CreateOrderRequest,
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
    device: Device = Depends(get_device_owned_by_user),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    order = await order_service.create_order(
        device_id=device_id,
        created_by=current_user.user_id,
        open_duration=body.open_duration,
        idempotency_key=idempotency_key,
        db=db,
    )
    return order


@router.get("/devices/{device_id}/orders", response_model=OrderListResponse)
async def list_orders(
    device_id: str,
    status_filter: str | None = Query(default=None, alias="status"),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    device: Device = Depends(get_device_owned_by_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(FeedingOrder).where(FeedingOrder.device_id == device_id)
    if status_filter:
        q = q.where(FeedingOrder.status == status_filter)
    total_result = await db.execute(select(func.count()).select_from(q.subquery()))
    total = total_result.scalar_one()
    items_result = await db.execute(q.order_by(FeedingOrder.created_at.desc()).offset(offset).limit(limit))
    return OrderListResponse(total=total, items=items_result.scalars().all())


@router.get("/devices/{device_id}/orders/pending", response_model=PendingOrderResponse)
async def get_pending_order(
    device_id: str,
    current_device: Device = Depends(get_current_device),
    db: AsyncSession = Depends(get_db),
):
    if current_device.device_id != device_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Device mismatch")
    order = await order_service.get_pending_for_device(device_id, db)
    if not order:
        return PendingOrderResponse(order=None)
    return PendingOrderResponse(order=PendingOrderItem(
        order_id=order.order_id,
        open_duration=order.open_duration,
        expires_at=order.expires_at,
        source=order.source,
    ))


@router.get("/devices/{device_id}/orders/{order_id}", response_model=FeedingOrderResponse)
async def get_order(
    device_id: str,
    order_id: str,
    device: Device = Depends(get_device_owned_by_user),
    db: AsyncSession = Depends(get_db),
):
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


@router.delete("/devices/{device_id}/orders/{order_id}", response_model=FeedingOrderResponse)
async def cancel_order(
    device_id: str,
    order_id: str,
    current_user: User = Depends(get_current_user),
    device: Device = Depends(get_device_owned_by_user),
    db: AsyncSession = Depends(get_db),
):
    return await order_service.cancel_order(order_id, device_id, current_user.user_id, db)


@router.post("/devices/{device_id}/orders/{order_id}/accept", response_model=FeedingOrderResponse)
async def accept_order(
    device_id: str,
    order_id: str,
    current_device: Device = Depends(get_current_device),
    db: AsyncSession = Depends(get_db),
):
    if current_device.device_id != device_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Device mismatch")
    return await order_service.accept_order(order_id, device_id, db)


@router.post("/devices/{device_id}/orders/{order_id}/result", response_model=FeedingOrderResponse)
async def record_result(
    device_id: str,
    order_id: str,
    body: OrderResultRequest,
    current_device: Device = Depends(get_current_device),
    db: AsyncSession = Depends(get_db),
):
    if current_device.device_id != device_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Device mismatch")
    return await order_service.record_result(
        order_id=order_id, device_id=device_id,
        result_id=body.result_id, result=body.result,
        executed_at=body.executed_at, completed_at=body.completed_at,
        open_duration_actual=body.open_duration_actual,
        rejection_reason=body.rejection_reason,
        food_level=body.food_level_at_execution,
        distance_cm=body.distance_cm_at_execution,
        db=db,
    )
