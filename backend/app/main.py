from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException as StarletteHTTPException
from contextlib import asynccontextmanager

from app.config import settings
from app.core.errors import http_exception_handler, validation_exception_handler
from app.routers import auth, users, devices, config, orders, schedules, measurements, events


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
app.include_router(auth.router,         prefix=PREFIX)
app.include_router(users.router,        prefix=PREFIX)
app.include_router(devices.router,      prefix=PREFIX)
app.include_router(config.router,       prefix=PREFIX)
app.include_router(orders.router,       prefix=PREFIX)
app.include_router(schedules.router,    prefix=PREFIX)
app.include_router(measurements.router, prefix=PREFIX)
app.include_router(events.router,       prefix=PREFIX)


# ---------------------------------------------------------------------------
# Health check (unauthenticated — load balancer / uptime probe)
# ---------------------------------------------------------------------------
@app.get("/api/v1/health", tags=["Health"])
async def health():
    return {"status": "ok", "version": "1.0.0"}
