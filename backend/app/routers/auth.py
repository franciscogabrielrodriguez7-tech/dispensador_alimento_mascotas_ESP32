from fastapi import APIRouter, Cookie, Depends, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.database import get_db
from app.schemas.auth import (
    DeviceTokenRequest,
    DeviceTokenResponse,
    LoginRequest,
    LoginResponse,
    RefreshResponse,
)
from app.services import auth_service

router = APIRouter(prefix="/auth", tags=["Authentication"])

_COOKIE = "refresh_token"
_COOKIE_MAX_AGE = 60 * 60 * 24 * 30  # 30 days in seconds


@router.post("/login", response_model=LoginResponse)
async def login(
    body: LoginRequest, response: Response, db: AsyncSession = Depends(get_db)
):
    result = await auth_service.login(body.email, body.password, db)
    response.set_cookie(
        key=_COOKIE,
        value=result["refresh_token"],
        httponly=True,
        secure=settings.is_production,
        samesite="lax",
        max_age=_COOKIE_MAX_AGE,
        path="/api/v1/auth",
    )
    return LoginResponse(
        access_token=result["access_token"], expires_in=result["expires_in"]
    )


@router.post("/refresh", response_model=RefreshResponse)
async def refresh(
    response: Response,
    refresh_token: str | None = Cookie(default=None, alias=_COOKIE),
    db: AsyncSession = Depends(get_db),
):
    if not refresh_token:
        from fastapi import HTTPException, status

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="No refresh token"
        )
    result = await auth_service.refresh(refresh_token, db)
    response.set_cookie(
        key=_COOKIE,
        value=result["refresh_token"],
        httponly=True,
        secure=settings.is_production,
        samesite="lax",
        max_age=_COOKIE_MAX_AGE,
        path="/api/v1/auth",
    )
    return RefreshResponse(
        access_token=result["access_token"], expires_in=result["expires_in"]
    )


@router.post("/logout", status_code=204)
async def logout(
    response: Response,
    refresh_token: str | None = Cookie(default=None, alias=_COOKIE),
    db: AsyncSession = Depends(get_db),
):
    if refresh_token:
        await auth_service.logout(refresh_token, db)
    response.delete_cookie(key=_COOKIE, path="/api/v1/auth")


@router.post("/device/token", response_model=DeviceTokenResponse)
async def device_token(body: DeviceTokenRequest, db: AsyncSession = Depends(get_db)):
    result = await auth_service.device_token_exchange(body.device_id, body.api_key, db)
    return DeviceTokenResponse(**result)
