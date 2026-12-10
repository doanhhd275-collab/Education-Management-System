"""
tests/test_config_security.py — Kiểm thử ràng buộc fail-fast JWT_SECRET_KEY & CLI Seed idempotent.
"""
import pytest
from pydantic import ValidationError

from app.cli.seed import run_seed
from app.core.config import Settings


PROD_VALID_DB = "postgresql://ems_admin:StrongProdDbPass_987654321@db:5432/hust_ems"
PROD_VALID_JWT = "a9f8e7d6c5b4a3f2e1d0c9b8a7f6e5d4c3b2a1f0e9d8c7b6"


def test_prod_env_missing_jwt_secret_fails_fast(monkeypatch):
    """Khi ENV=production và thiếu JWT_SECRET_KEY -> bắt buộc từ chối khởi động."""
    monkeypatch.setenv("ENV", "production")
    monkeypatch.delenv("APP_ENV", raising=False)
    monkeypatch.delenv("ENVIRONMENT", raising=False)
    monkeypatch.setenv("DATABASE_URL", PROD_VALID_DB)
    monkeypatch.setenv("JWT_SECRET_KEY", "")

    with pytest.raises((ValidationError, ValueError), match="JWT_SECRET_KEY"):
        Settings(_env_file=None)


@pytest.mark.parametrize("env_var_name", ["ENV", "APP_ENV", "ENVIRONMENT"])
def test_all_env_var_aliases_enforce_production_gate(monkeypatch, env_var_name):
    """Cả 3 tên biến ENV, APP_ENV, ENVIRONMENT đều kích hoạt cơ chế bảo vệ production."""
    for name in ("ENV", "APP_ENV", "ENVIRONMENT"):
        monkeypatch.delenv(name, raising=False)

    monkeypatch.setenv(env_var_name, "production")
    monkeypatch.setenv("DATABASE_URL", PROD_VALID_DB)
    monkeypatch.setenv("JWT_SECRET_KEY", "secret")

    with pytest.raises((ValidationError, ValueError), match="JWT_SECRET_KEY"):
        Settings(_env_file=None)


@pytest.mark.parametrize(
    "weak_key",
    [
        "secret",
        "changeme",
        "dev-secret",
        "your-secure-secret",
        "CHANGE_ME_USE_RANDOM_SECRET_MIN_32_CHARS",
        "1234567890123456789012345678901",  # 31 ký tự (< 32)
    ],
)
def test_prod_env_rejects_weak_or_short_jwt_secrets(monkeypatch, weak_key):
    """Chặn toàn bộ khóa mặc định yếu, placeholder hoặc ngắn dưới 32 ký tự ở production."""
    monkeypatch.setenv("ENV", "production")
    monkeypatch.setenv("DATABASE_URL", PROD_VALID_DB)
    monkeypatch.setenv("JWT_SECRET_KEY", weak_key)

    with pytest.raises((ValidationError, ValueError), match="JWT_SECRET_KEY"):
        Settings(_env_file=None)


def test_prod_env_rejects_placeholder_db_password(monkeypatch):
    """Chặn DATABASE_URL còn chứa mật khẩu mẫu CHANGE_ME ở production."""
    monkeypatch.setenv("ENV", "production")
    monkeypatch.setenv("JWT_SECRET_KEY", PROD_VALID_JWT)
    monkeypatch.setenv("DATABASE_URL", "postgresql://ems_admin:CHANGE_ME@db:5432/hust_ems")

    with pytest.raises((ValidationError, ValueError), match="DATABASE_URL"):
        Settings(_env_file=None)


def test_prod_env_accepts_strong_32plus_char_secret(monkeypatch):
    """Khởi tạo thành công khi ENV=production có JWT_SECRET_KEY >= 32 ký tự hợp lệ."""
    monkeypatch.setenv("ENV", "production")
    monkeypatch.setenv("DATABASE_URL", PROD_VALID_DB)
    monkeypatch.setenv("JWT_SECRET_KEY", PROD_VALID_JWT)

    cfg = Settings(_env_file=None)
    assert cfg.APP_ENV == "production"
    assert cfg.JWT_SECRET_KEY == PROD_VALID_JWT


@pytest.mark.parametrize("non_prod_env", ["development", "test"])
def test_dev_and_test_allow_fallback_key(monkeypatch, non_prod_env):
    """Môi trường development / test cho phép tự sinh khóa tạm thời khi chưa đặt JWT_SECRET_KEY."""
    monkeypatch.setenv("ENV", non_prod_env)
    monkeypatch.delenv("JWT_SECRET_KEY", raising=False)

    cfg = Settings(_env_file=None)
    assert cfg.APP_ENV == non_prod_env
    assert len(cfg.JWT_SECRET_KEY) >= 32


def test_cli_seed_is_strictly_idempotent(db_session):
    """Chạy hàm seed dữ liệu mẫu 2 lần liên tiếp không gây lỗi trùng khóa và lần 2 chèn 0 dòng."""
    first_run = run_seed(db_session, default_password="SeedTestPassword_2026!")
    assert sum(first_run.values()) > 0

    second_run = run_seed(db_session, default_password="SeedTestPassword_2026!")
    assert sum(second_run.values()) == 0
