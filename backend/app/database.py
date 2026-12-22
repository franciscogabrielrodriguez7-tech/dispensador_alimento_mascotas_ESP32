"""
Database engine — async (local uvicorn + Railway) using asyncpg.

Railway allows outbound TCP so we keep the full async SQLAlchemy + asyncpg
stack everywhere.  The sync/psycopg2 path that was needed for Vercel is no
longer required.

Environment variable DATABASE_URL must be set:
  Local:   postgresql+asyncpg://user:pass@localhost:5432/dbname
  Railway / Supabase direct:
           postgresql+asyncpg://postgres.[ref]:pass@db.xxx.supabase.co:5432/postgres
  Supabase pooler (transaction mode, port 6543):
           postgresql+asyncpg://postgres.[ref]:pass@aws-x.pooler.supabase.com:6543/postgres
"""

from __future__ import annotations

import os

from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import DeclarativeBase

_raw: str = os.environ.get("DATABASE_URL", "")


# Normalise plain postgresql:// / postgres:// to asyncpg driver so Railway's
# auto-generated DATABASE_URL and Supabase URLs work without manual editing.
def _normalise(url: str) -> str:
    for src, dst in (
        ("postgresql+psycopg2://", "postgresql+asyncpg://"),
        ("postgresql://", "postgresql+asyncpg://"),
        ("postgres://", "postgresql+asyncpg://"),
    ):
        if url.startswith(src):
            return dst + url[len(src) :]
    return url


_db_url = _normalise(_raw)


class Base(DeclarativeBase):
    pass


engine = create_async_engine(
    _db_url,
    echo=os.environ.get("ENVIRONMENT") == "development",
    pool_pre_ping=True,
    # Keep pool small so the process works both locally and on Railway's
    # single-instance free tier without exhausting Supabase connection limits.
    pool_size=5,
    max_overflow=10,
)

AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
)


async def get_db() -> AsyncSession:
    async with AsyncSessionLocal() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
