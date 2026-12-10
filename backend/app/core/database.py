"""
core/database.py — SQLAlchemy engine & session factory

Dùng settings từ core/config.py, bật pool_pre_ping và connect_timeout ngắn
để phát hiện mất kết nối DB nhanh chóng cho readiness probe (/readyz).
"""
from typing import Any, Dict

from sqlalchemy import create_engine
from sqlalchemy.engine import Engine
from sqlalchemy.orm import sessionmaker

from app.core.config import settings
from app.models.base import Base  # noqa: F401 — re-export để giữ tương thích import


def build_engine(database_url: str) -> Engine:
    """Khởi tạo SQLAlchemy Engine phù hợp với từng loại dialect (PostgreSQL / SQLite)."""
    kwargs: Dict[str, Any] = {"pool_pre_ping": True}
    if database_url.startswith("postgresql"):
        kwargs["connect_args"] = {"connect_timeout": 3}
    elif database_url.startswith("sqlite"):
        kwargs["connect_args"] = {"check_same_thread": False}
    return create_engine(database_url, **kwargs)


engine = build_engine(settings.DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
