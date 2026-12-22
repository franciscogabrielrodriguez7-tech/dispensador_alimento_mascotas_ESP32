"""
Alembic env.py — dual-mode: async (asyncpg) or sync (psycopg2 / Supabase pooler).

The active mode is chosen from the DATABASE_URL scheme, same logic as
app/database.py.  Run migrations against Supabase with:

    set DATABASE_URL=postgresql+psycopg2://...@pooler.supabase.com:6543/postgres
    alembic upgrade head
"""

from logging.config import fileConfig

from alembic import context
from app.config import settings
from app.database import Base
from app.models import *
from sqlalchemy import engine_from_config, pool

# ---------------------------------------------------------------------------
# Alembic Config object (gives access to alembic.ini)
# ---------------------------------------------------------------------------
config = context.config

# Normalise URL: replace plain postgresql:// with psycopg2 driver so Supabase
# pooler URLs work without manual editing.
_raw = settings.database_url
# Normalise plain postgresql:// to psycopg2 driver
for _prefix in ("postgresql://", "postgres://"):
    if _raw.startswith(_prefix):
        _raw = _raw.replace(_prefix, "postgresql+psycopg2://", 1)
        break
# Supabase pooler requires SSL
if "supabase" in _raw and "sslmode" not in _raw:
    _sep = "&" if "?" in _raw else "?"
    _raw = _raw + _sep + "sslmode=require"

config.set_main_option("sqlalchemy.url", _raw)

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata

_use_async = "asyncpg" in _raw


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
# Sync path  (psycopg2 — Supabase pooler, any sync driver)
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
# Async path  (asyncpg — local uvicorn)
# ---------------------------------------------------------------------------
def run_migrations_async() -> None:
    import asyncio

    from sqlalchemy.ext.asyncio import async_engine_from_config

    async def _run():
        connectable = async_engine_from_config(
            config.get_section(config.config_ini_section, {}),
            prefix="sqlalchemy.",
            poolclass=pool.NullPool,
        )
        async with connectable.connect() as connection:
            await connection.run_sync(
                lambda conn: context.configure(
                    connection=conn, target_metadata=target_metadata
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
