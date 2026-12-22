from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.config import settings
from app.core.errors import http_exception_handler, validation_exception_handler
from app.routers import (
    auth,
    config,
    devices,
    events,
    measurements,
    orders,
    schedules,
    users,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: nothing needed; Alembic manages schema
    yield
    # Shutdown: nothing needed for now


app = FastAPI(
    title="Pet Food Dispenser API",
    version="1.0.0",
    description="REST API for the automatic pet food dispenser — ESP32 + React frontend.",
    lifespan=lifespan,
    # Disable default /docs redirect so we can version-prefix everything
    docs_url="/api/v1/docs",
    redoc_url="/api/v1/redoc",
    openapi_url="/api/v1/openapi.json",
)

# ---------------------------------------------------------------------------
# CORS
# ---------------------------------------------------------------------------
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Error handlers (uniform envelope from API_CONTRACT.md §10)
# ---------------------------------------------------------------------------
app.add_exception_handler(StarletteHTTPException, http_exception_handler)
app.add_exception_handler(RequestValidationError, validation_exception_handler)

# ---------------------------------------------------------------------------
# Routers — all versioned under /api/v1
# ---------------------------------------------------------------------------
PREFIX = "/api/v1"
app.include_router(auth.router, prefix=PREFIX)
app.include_router(users.router, prefix=PREFIX)
app.include_router(devices.router, prefix=PREFIX)
app.include_router(config.router, prefix=PREFIX)
app.include_router(orders.router, prefix=PREFIX)
app.include_router(schedules.router, prefix=PREFIX)
app.include_router(measurements.router, prefix=PREFIX)
app.include_router(events.router, prefix=PREFIX)


# ---------------------------------------------------------------------------
# Health check (unauthenticated — load balancer / uptime probe)
# ---------------------------------------------------------------------------
@app.get("/api/v1/health", tags=["Health"])
async def health():
    return {"status": "ok", "version": "1.0.0"}


@app.get("/api/v1/healthdb", tags=["Health"])
async def healthdb():
    """Temporary DB connectivity check — remove before going public."""
    import os

    from sqlalchemy import text

    try:
        db_url = os.environ.get("DATABASE_URL", "NOT SET")
        url_safe = db_url[:30] + "..." if len(db_url) > 30 else db_url
        # Try a minimal query
        from app.database import _use_async, engine

        if _use_async:
            async with engine.connect() as conn:
                result = await conn.execute(text("SELECT 1"))
                row = result.fetchone()
        else:
            with engine.connect() as conn:
                result = conn.execute(text("SELECT 1"))
                row = result.fetchone()
        return {"db": "ok", "url_prefix": url_safe, "result": str(row)}
    except Exception as e:
        return {"db": "error", "detail": str(e)[:200]}
