from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.core.config import settings
from app.core.logging_config import setup_logging
from app.routes import (
    alerts,
    applications,
    auth,
    chat,
    documents,
    history,
    jobs,
    notifications,
    profile,
    resume,
    ws,
)
from app.scheduler.alert_job import run_all_alerts

setup_logging()
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Manage startup and shutdown lifecycle, including the job-alert scheduler."""
    scheduler = None

    try:
        from apscheduler.schedulers.background import BackgroundScheduler

        scheduler = BackgroundScheduler()
        scheduler.add_job(
            run_all_alerts,
            trigger="interval",
            hours=settings.ALERT_CHECK_INTERVAL_HOURS,
            id="job_alert_check",
            replace_existing=True,
        )
        scheduler.start()
        logger.info(
            "Started APScheduler for run_all_alerts every %s hour(s).",
            settings.ALERT_CHECK_INTERVAL_HOURS,
        )
    except ImportError:
        logger.warning(
            "APScheduler is not installed; background job alert checks are disabled."
        )

    app.state.scheduler = scheduler
    try:
        yield
    finally:
        if scheduler is not None and scheduler.running:
            scheduler.shutdown(wait=False)
            logger.info("Stopped APScheduler.")


app = FastAPI(title="CareerPilot", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_URL],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

for _route_module in (
    auth,
    chat,
    history,
    documents,
    profile,
    resume,
    jobs,
    applications,
    alerts,
    notifications,
    ws,
):
    _router = getattr(_route_module, "router", None)
    if _router is not None:
        app.include_router(_router)


@app.get("/health")
def health_check() -> dict[str, str]:
    """Return service liveness status."""
    return {"status": "ok"}


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    """Log unexpected server errors without exposing internal stack traces."""
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "Internal server error"},
    )
