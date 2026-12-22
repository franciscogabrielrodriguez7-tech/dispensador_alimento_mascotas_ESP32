"""
Database engine — dual-mode: async (local uvicorn) or sync (Vercel serverless).

Rule: set DATABASE_URL in environment.
  - Local dev:  postgresql+asyncpg://...   (fast async, long-running process)
  - Vercel:     postgresql+psycopg2://...  (sync, one connection per invocation)
  - Supabase:   use the POOLER URL (port 6543, Transaction mode), not the
                direct URL (port 5432) — serverless opens many short connections.

Never commit credentials. Use .env locally; Vercel project env vars in prod.
"""

from __future__ import annotations

import os

from sqlalchemy.orm import DeclarativeBase

_raw_url: str = os.environ.get("DATABASE_URL", "")


# Normalise bare postgresql:// / postgres:// to explicit psycopg2 driver so
# Supabase / Neon connection strings work without editing.
def _normalise(url: str) -> str:
    for prefix in ("postgresql://", "postgres://"):
        if url.startswith(prefix):
            return url.replace(prefix, "postgresql+psycopg2://", 1)
    # Add sslmode=require for Supabase pooler if not already present
    if "psycopg2" in url and "sslmode" not in url and "supabase" in url:
        sep = "&" if "?" in url else "?"
        url = url + sep + "sslmode=require"
    return url


_db_url = _normalise(_raw_url)
_use_async = "asyncpg" in _db_url


class Base(DeclarativeBase):
    pass


if _use_async:
    # ------------------------------------------------------------------ async
    from sqlalchemy.ext.asyncio import (
        AsyncSession,
        async_sessionmaker,
        create_async_engine,
    )

    engine = create_async_engine(
        _db_url,
        echo=os.environ.get("ENVIRONMENT") == "development",
        pool_pre_ping=True,
    )
    AsyncSessionLocal = async_sessionmaker(
        bind=engine,
        class_=AsyncSession,
        expire_on_commit=False,
    )

    async def get_db():
        async with AsyncSessionLocal() as session:
            try:
                yield session
                await session.commit()
            except Exception:
                await session.rollback()
                raise

else:
    # ---------------------------------------------------------- sync (Vercel)
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker

    engine = create_engine(
        _db_url,
        echo=os.environ.get("ENVIRONMENT") == "development",
        pool_pre_ping=True,
        # Minimal pool for serverless: one connection per function invocation.
        pool_size=1,
        max_overflow=0,
    )
    SessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False)

    def get_db():
        db = SessionLocal()
        try:
            yield db
            db.commit()
        except Exception:
            db.rollback()
            raise
        finally:
            db.close()
