from datetime import datetime, timezone, timedelta
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from fastapi import HTTPException, status

from app.models.user import User
from app.models.device import Device
from app.models.refresh_token import RefreshToken
from app.core.security import (
    verify_password, create_access_token, create_device_token,
    create_refresh_token, hash_refresh_token, verify_api_key, hash_password
)
from app.config import settings


async def login(email: str, password: str, db: AsyncSession) -> dict:
    result = await db.execute(select(User).where(User.email == email))
    user = result.scalar_one_or_none()
    if not user or not verify_password(password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")

    access_token, expires_in = create_access_token(user.user_id)
    raw_refresh = create_refresh_token()
    db.add(RefreshToken(
        user_id=user.user_id,
        token_hash=hash_refresh_token(raw_refresh),
        expires_at=datetime.now(timezone.utc) + timedelta(days=settings.refresh_token_expire_days),
        created_at=datetime.now(timezone.utc),
    ))
    return {
        "access_token": access_token,
        "expires_in": expires_in,
        "refresh_token": raw_refresh,
        "user": user,
    }


async def refresh(raw_refresh: str, db: AsyncSession) -> dict:
    hashed = hash_refresh_token(raw_refresh)
    result = await db.execute(
        select(RefreshToken).where(
            RefreshToken.token_hash == hashed,
            RefreshToken.revoked == False,  # noqa: E712
        )
    )
    token = result.scalar_one_or_none()
    now = datetime.now(timezone.utc)
    if not token or token.expires_at.replace(tzinfo=timezone.utc) < now:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired refresh token")

    token.revoked = True
    new_raw = create_refresh_token()
    db.add(RefreshToken(
        user_id=token.user_id,
        token_hash=hash_refresh_token(new_raw),
        expires_at=now + timedelta(days=settings.refresh_token_expire_days),
        created_at=now,
    ))
    access_token, expires_in = create_access_token(token.user_id)
    return {"access_token": access_token, "expires_in": expires_in, "refresh_token": new_raw}


async def logout(raw_refresh: str, db: AsyncSession) -> None:
    hashed = hash_refresh_token(raw_refresh)
    result = await db.execute(select(RefreshToken).where(RefreshToken.token_hash == hashed))
    token = result.scalar_one_or_none()
    if token:
        token.revoked = True


async def device_token_exchange(device_id: str, api_key: str, db: AsyncSession) -> dict:
    result = await db.execute(select(Device).where(Device.device_id == device_id))
    device = result.scalar_one_or_none()
    if not device or not verify_api_key(api_key, device.device_api_key_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid device credentials")
    access_token, expires_in = create_device_token(device_id)
    return {"access_token": access_token, "expires_in": expires_in}
