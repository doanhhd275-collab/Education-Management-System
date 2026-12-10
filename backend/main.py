"""
Entry point của FastAPI application.
Đăng ký tất cả routers, health probes và cấu hình middleware.

Lưu ý kiến trúc:
- KHÔNG chạy Base.metadata.create_all, auto-migrate hay auto-seed trong lifespan.
- Schema migration được thực thi qua bước riêng: `alembic upgrade head`.
- Dữ liệu mẫu (nếu cần) được khởi tạo qua CLI độc lập: `python -m app.cli.seed`.
"""
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.logging import setup_logging

setup_logging()
logger = logging.getLogger(__name__)

from app.core.config import get_settings

settings = get_settings()

# Import models để SQLAlchemy mapper khởi tạo đầy đủ relationships
import app.models  # noqa: F401
from app.core.database import engine
from app.api import health
from app.api.v1 import (
    assignments,
    attendance,
    auth,
    classes,
    courses,
    curriculum,
    documents,
    enrollments,
    logs,
    students,
    teachers,
    users,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Lifecycle tối giản, an toàn khi scale nhiều worker/container."""
    cfg = get_settings()
    logger.info("Khởi động %s v%s (APP_ENV=%s)", cfg.APP_TITLE, cfg.APP_VERSION, cfg.APP_ENV)
    yield
    engine.dispose()
    logger.info("Đã đóng kết nối database pool và tắt ứng dụng.")


app = FastAPI(
    title=settings.APP_TITLE,
    description="""
    API cho hệ thống quản lý đào tạo với các module:
    - Quản lý người dùng (Admin, Giáo viên, Sinh viên)
    - Quản lý chương trình đào tạo & môn học
    - Quản lý lớp học & thời khóa biểu
    - Đăng ký học tập & chấm điểm
    - Quản lý tài nguyên (tài liệu, bài tập)
    - Quản lý hệ thống (logs & health probes)
    """,
    version=settings.APP_VERSION,
    docs_url="/docs",
    redoc_url="/redoc",
    redirect_slashes=False,
    lifespan=lifespan,
)

# ── CORS Middleware ───────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Health & Readiness Probes (/healthz, /readyz, /health) ────
app.include_router(health.router)

# ── Đăng ký tất cả routers nghiệp vụ với prefix /api/v1 ───────
API_PREFIX = "/api/v1"

app.include_router(auth.router, prefix=API_PREFIX)
app.include_router(users.router, prefix=API_PREFIX)
app.include_router(students.router, prefix=API_PREFIX)
app.include_router(teachers.router, prefix=API_PREFIX)
app.include_router(curriculum.router, prefix=API_PREFIX)
app.include_router(courses.router, prefix=API_PREFIX)
app.include_router(classes.router, prefix=API_PREFIX)
app.include_router(enrollments.router, prefix=API_PREFIX)
app.include_router(documents.router, prefix=API_PREFIX)
app.include_router(assignments.router, prefix=API_PREFIX)
app.include_router(attendance.router, prefix=API_PREFIX)
app.include_router(logs.router, prefix=API_PREFIX)


@app.get("/", tags=["Health"])
def root():
    """Root endpoint."""
    return {
        "message": "Hệ Thống Quản Lý Đào Tạo API",
        "docs": "/docs",
        "redoc": "/redoc",
        "healthz": "/healthz",
        "readyz": "/readyz",
    }
