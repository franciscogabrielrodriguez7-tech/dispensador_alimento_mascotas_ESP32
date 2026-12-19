import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User
from app.core.security import hash_password


@pytest.fixture
async def registered_user(db: AsyncSession) -> User:
    user = User(
        email="test@example.com",
        display_name="Test User",
        hashed_password=hash_password("password123"),
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return user


@pytest.mark.asyncio
async def test_login_success(client: AsyncClient, registered_user: User):
    r = await client.post("/api/v1/auth/login", json={
        "email": "test@example.com", "password": "password123"
    })
    assert r.status_code == 200
    body = r.json()
    assert "access_token" in body
    assert body["expires_in"] > 0


@pytest.mark.asyncio
async def test_login_wrong_password(client: AsyncClient, registered_user: User):
    r = await client.post("/api/v1/auth/login", json={
        "email": "test@example.com", "password": "wrong"
    })
    assert r.status_code == 401
    assert r.json()["error"]["code"] == "UNAUTHORIZED"


@pytest.mark.asyncio
async def test_get_me(client: AsyncClient, registered_user: User):
    login = await client.post("/api/v1/auth/login", json={
        "email": "test@example.com", "password": "password123"
    })
    token = login.json()["access_token"]
    r = await client.get("/api/v1/users/me", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 200
    assert r.json()["email"] == "test@example.com"
