"""
Alembic env.py — uses asyncpg for Railway/production, falls back to sync
psycopg2 when DATABASE_URL contains 'psycopg2' (e.g. local quick migrations).

Run against Supabase from your machine:
    set DATABASE_URL=postgresql+asyncpg://postgres:[pw]@db.[ref].supabase.co:5432/postgres
    alembic upgrade head
"""

import asyncio
import os
from logging.config import fileConfig

from alembic import context
from app.database import Base
from app.models import *
from sqlalchemy import engine_from_config, pool
from sqlalchemy.ext.asyncio import async_engine_from_config

# ---------------------------------------------------------------------------
# Normalise DATABASE_URL
# ---------------------------------------------------------------------------
_raw: str = os.environ.get("DATABASE_URL", "")

for _src, _dst in (
    ("postgresql+psycopg2://", "postgresql+asyncpg://"),
    ("postgresql://", "postgresql+asyncpg://"),
    ("postgres://", "postgresql+asyncpg://"),
):
    if _raw.startswith(_src):
        _raw = _dst + _raw[len(_src) :]
        break

_use_async = "asyncpg" in _raw

# ---------------------------------------------------------------------------
# Alembic config
# ---------------------------------------------------------------------------
config = context.config
config.set_main_option("sqlalchemy.url", _raw)

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata


# ---------------------------------------------------------------------------
# Offline
# ---------------------------------------------------------------------------
def run_migrations_offline() -> None:
    context.configure(
        url=_raw,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )
    with context.begin_transaction():
        context.run_migrations()


# ---------------------------------------------------------------------------
# Sync (psycopg2 — only used if someone passes a psycopg2 URL explicitly)
# ---------------------------------------------------------------------------
def run_migrations_sync() -> None:
    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )
    with connectable.connect() as connection:
        context.configure(connection=connection, target_metadata=target_metadata)
        with context.begin_transaction():
            context.run_migrations()


# ---------------------------------------------------------------------------
# Async (asyncpg — default for Railway and direct Supabase)
# ---------------------------------------------------------------------------
def run_migrations_async() -> None:
    async def _run() -> None:
        connectable = async_engine_from_config(
            config.get_section(config.config_ini_section, {}),
            prefix="sqlalchemy.",
            poolclass=pool.NullPool,
        )
        async with connectable.connect() as connection:
            await connection.run_sync(
                lambda conn: context.configure(
                    connection=conn,
                    target_metadata=target_metadata,
                )
            )
            async with connection.begin():
                await connection.run_sync(lambda _: context.run_migrations())
        await connectable.dispose()

    asyncio.run(_run())


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------
if context.is_offline_mode():
    run_migrations_offline()
elif _use_async:
    run_migrations_async()
else:
    run_migrations_sync()
