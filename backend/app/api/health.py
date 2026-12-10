"""
api/health.py — Liveness & Readiness Probes

- GET /healthz : Liveness check — xác nhận tiến trình backend còn sống (không chạm DB).
- GET /readyz  : Readiness check — xác nhận kết nối thực tế tới DB (SELECT 1).
- GET /health  : Giữ lại để tương thích ngược với các công cụ cũ.
"""
import logging

from fastapi import APIRouter, Depends, status
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.dependencies import get_db

logger = logging.getLogger(__name__)

router = APIRouter(tags=["Health"])


def probe_database(db: Session) -> None:
    """Thực thi truy vấn nhẹ kiểm tra kết nối DB với statement_timeout ngắn trên PostgreSQL."""
    bind = db.get_bind()
    if bind is not None and bind.dialect.name == "postgresql":
        db.execute(text("SET LOCAL statement_timeout = '2000'"))
    result = db.execute(text("SELECT 1")).scalar()
    if result != 1:
        raise RuntimeError("Unexpected database probe result")


@router.get("/healthz", status_code=status.HTTP_200_OK)
def liveness_check():
    """Liveness probe: trả về 200 OK tức thì, không truy vấn DB hay dịch vụ ngoài."""
    return {"status": "ok"}


@router.get("/readyz", status_code=status.HTTP_200_OK)
def readiness_check(db: Session = Depends(get_db)):
    """
    Readiness probe: kiểm tra kết nối thực tế tới DB.
    Trả về 200 khi DB sẵn sàng, 503 khi mất kết nối (không làm lộ connection string).
    """
    try:
        probe_database(db)
        return {"status": "ready", "database": "ok"}
    except Exception as exc:
        logger.error("Readiness database check failed (%s)", exc.__class__.__name__)
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={"status": "not_ready", "database": "unavailable"},
        )


@router.get("/health", status_code=status.HTTP_200_OK)
def legacy_health_check():
    """Endpoint tương thích ngược."""
    return {"status": "ok", "message": "EMS Backend đang chạy bình thường!"}
