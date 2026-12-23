import uuid
import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User
from app.models.device import Device
from app.core.security import hash_password, generate_api_key, hash_api_key
from datetime import datetime, timezone


async def _auth_headers(client: AsyncClient, email: str, password: str) -> dict:
    r = await client.post("/api/v1/auth/login", json={"email": email, "password": password})
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture
async def user_with_device(db: AsyncSession):
    user = User(email="owner@example.com", display_name="Owner",
                hashed_password=hash_password("pass1234"))
    db.add(user)
    await db.flush()
    raw_key = generate_api_key()
    device = Device(
        owner_id=user.user_id, label="Test dispenser",
        device_api_key_hash=hash_api_key(raw_key),
        registered_at=datetime.now(timezone.utc),
    )
    db.add(device)
    await db.commit()
    return user, device, raw_key


@pytest.mark.asyncio
async def test_create_and_get_order(client: AsyncClient, user_with_device):
    user, device, _ = user_with_device
    headers = await _auth_headers(client, "owner@example.com", "pass1234")
    idem_key = str(uuid.uuid4())

    r = await client.post(
        f"/api/v1/devices/{device.device_id}/orders",
        json={"open_duration": 2.5},
        headers={**headers, "Idempotency-Key": idem_key},
    )
    assert r.status_code == 201
    order_id = r.json()["order_id"]
    assert r.json()["status"] == "pending"

    # Idempotency: same key returns same order
    r2 = await client.post(
        f"/api/v1/devices/{device.device_id}/orders",
        json={"open_duration": 2.5},
        headers={**headers, "Idempotency-Key": idem_key},
    )
    assert r2.json()["order_id"] == order_id

    # GET the order
    r3 = await client.get(
        f"/api/v1/devices/{device.device_id}/orders/{order_id}", headers=headers
    )
    assert r3.status_code == 200


@pytest.mark.asyncio
async def test_cancel_pending_order(client: AsyncClient, user_with_device):
    user, device, _ = user_with_device
    headers = await _auth_headers(client, "owner@example.com", "pass1234")
    r = await client.post(
        f"/api/v1/devices/{device.device_id}/orders",
        json={"open_duration": 1.0},
        headers={**headers, "Idempotency-Key": str(uuid.uuid4())},
    )
    order_id = r.json()["order_id"]
    r_del = await client.delete(
        f"/api/v1/devices/{device.device_id}/orders/{order_id}", headers=headers
    )
    assert r_del.status_code == 200
    assert r_del.json()["status"] == "cancelled"
