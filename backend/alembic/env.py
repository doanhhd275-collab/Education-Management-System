"""
alembic/env.py — Cấu hình môi trường chạy migration cho SQLAlchemy 2.0.

- Đọc DATABASE_URL động từ biến môi trường (hoặc file .env cục bộ).
- Import đầy đủ toàn bộ models trong `app.models` để hỗ trợ `--autogenerate` và `alembic check`.
"""
import os
import sys
from logging.config import fileConfig

from alembic import context
from dotenv import load_dotenv
from sqlalchemy import create_engine, pool

# Đảm bảo thư mục backend/ nằm trên sys.path
BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

# Nạp .env nếu có (biến môi trường thực tế trên OS vẫn được ưu tiên hơn)
load_dotenv(os.path.join(BACKEND_DIR, ".env"), override=False)

import app.models  # noqa: F401, E402 — Đăng ký toàn bộ 19 bảng vào Base.metadata
from app.models.base import Base  # noqa: E402

config = context.config

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata


def get_database_url() -> str:
    """Lấy DATABASE_URL từ biến môi trường hoặc fallback sang Settings (ở dev)."""
    env_url = os.getenv("DATABASE_URL", "").strip()
    if env_url:
        return env_url

    from app.core.config import get_settings

    return get_settings().DATABASE_URL


def run_migrations_offline() -> None:
    """Chạy migration ở chế độ offline (xuất SQL script không cần kết nối thực)."""
    url = get_database_url()
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        compare_type=True,
        compare_server_default=True,
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    """Chạy migration ở chế độ online (kết nối trực tiếp tới Database)."""
    url = get_database_url()
    connectable = create_engine(url, poolclass=pool.NullPool)

    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            compare_type=True,
            compare_server_default=True,
        )

        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
