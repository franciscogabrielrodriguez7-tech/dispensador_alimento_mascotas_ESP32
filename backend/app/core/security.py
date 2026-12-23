import secrets
import hashlib
from datetime import datetime, timedelta, timezone
from jose import JWTError, jwt
from passlib.context import CryptContext
from app.config import settings

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

ALGORITHM = "HS256"


# ---------------------------------------------------------------------------
# Passwords
# ---------------------------------------------------------------------------

def hash_password(plain: str) -> str:
    return pwd_context.hash(plain)


def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)


# ---------------------------------------------------------------------------
# API keys (device provisioning)
# ---------------------------------------------------------------------------

def generate_api_key() -> str:
    """Return a 40-byte URL-safe random key (plain)."""
    return secrets.token_urlsafe(40)


def hash_api_key(plain: str) -> str:
    return hashlib.sha256(plain.encode()).hexdigest()


def verify_api_key(plain: str, stored_hash: str) -> bool:
    return hashlib.sha256(plain.encode()).hexdigest() == stored_hash


# ---------------------------------------------------------------------------
# JWT
# ---------------------------------------------------------------------------

def _now() -> datetime:
    return datetime.now(timezone.utc)


def create_access_token(subject: str, extra: dict | None = None) -> tuple[str, int]:
    """Return (encoded JWT, expires_in_seconds)."""
    expire = _now() + timedelta(minutes=settings.access_token_expire_minutes)
    payload = {"sub": subject, "exp": expire, "type": "user", **(extra or {})}
    return jwt.encode(payload, settings.jwt_secret_key, algorithm=ALGORITHM), \
           settings.access_token_expire_minutes * 60


def create_device_token(device_id: str) -> tuple[str, int]:
    expire = _now() + timedelta(hours=settings.device_token_expire_hours)
    payload = {"sub": device_id, "exp": expire, "type": "device"}
    return jwt.encode(payload, settings.jwt_secret_key, algorithm=ALGORITHM), \
           settings.device_token_expire_hours * 3600


def create_refresh_token() -> str:
    return secrets.token_urlsafe(48)


def hash_refresh_token(plain: str) -> str:
    return hashlib.sha256(plain.encode()).hexdigest()


def decode_token(token: str) -> dict:
    """Raise JWTError if invalid or expired."""
    return jwt.decode(token, settings.jwt_secret_key, algorithms=[ALGORITHM])
