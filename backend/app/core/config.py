"""
core/config.py — Centralized application settings

Dùng Pydantic Settings để tập trung toàn bộ cấu hình vào một nơi.
Ưu tiên: environment variable > .env file > default value.
"""
import json
import logging
import secrets
from functools import lru_cache
from typing import Annotated, Any, List, Literal, Optional

from pydantic import AliasChoices, Field, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

logger = logging.getLogger(__name__)

# Tập các giá trị khóa mẫu / yếu bị cấm tuyệt đối trên môi trường production/staging
WEAK_JWT_SECRETS = {
    "",
    "secret",
    "changeme",
    "change_me",
    "dev-secret",
    "dev_secret",
    "default",
    "password",
    "jwt_secret",
    "jwt-secret",
    "your-secure-secret",
    "your_secure_secret",
    "change_me_use_random_secret_min_32_chars",
}

WEAK_JWT_PREFIXES = (
    "change_me",
    "changeme",
    "<change",
    "<your",
    "replace_me",
    "placeholder",
)

WEAK_DB_PASSWORD_MARKERS = (
    ":change_me@",
    ":changeme@",
    ":<change",
    "password123@",
)

MIN_PROD_JWT_SECRET_LEN = 32


def is_weak_jwt_secret(value: str) -> bool:
    """Kiểm tra khóa JWT có nằm trong danh sách yếu / placeholder hoặc quá ngắn không."""
    cleaned = (value or "").strip()
    lowered = cleaned.lower()
    if not cleaned:
        return True
    if lowered in WEAK_JWT_SECRETS:
        return True
    if any(lowered.startswith(prefix) for prefix in WEAK_JWT_PREFIXES):
        return True
    if len(cleaned) < MIN_PROD_JWT_SECRET_LEN:
        return True
    return False


class Settings(BaseSettings):
    """Application configuration loaded from environment / .env file."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # ── Môi trường thực thi ──────────────────────────────────
    APP_ENV: Literal["development", "test", "staging", "production"] = Field(
        default="development",
        validation_alias=AliasChoices("ENV", "APP_ENV", "ENVIRONMENT"),
    )

    # ── Database ─────────────────────────────────────────────
    DATABASE_URL: str = "postgresql://ems_admin:CHANGE_ME@localhost:5432/hust_ems"

    # ── JWT ──────────────────────────────────────────────────
    JWT_SECRET_KEY: str = ""
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_HOURS: int = 24

    # ── CORS ─────────────────────────────────────────────────
    FRONTEND_URL: Optional[str] = None
    CORS_ORIGINS: Annotated[List[str], NoDecode] = Field(
        default_factory=lambda: [
            "http://localhost:5173",
            "http://localhost:3000",
            "http://localhost:8080",
        ]
    )

    # ── App ──────────────────────────────────────────────────
    APP_TITLE: str = "Hệ Thống Quản Lý Đào Tạo (EMS)"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = False

    @field_validator("APP_ENV", mode="before")
    @classmethod
    def _normalize_app_env(cls, value: Any) -> str:
        if value is None:
            return "development"
        raw = str(value).strip().lower()
        aliases = {
            "dev": "development",
            "local": "development",
            "testing": "test",
            "stage": "staging",
            "prod": "production",
        }
        return aliases.get(raw, raw)

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def _parse_cors_origins(cls, value: Any) -> List[str]:
        if isinstance(value, list):
            return [str(item).strip() for item in value if str(item).strip()]
        if isinstance(value, str):
            stripped = value.strip()
            if not stripped:
                return []
            if stripped.startswith("["):
                parsed = json.loads(stripped)
                return [str(item).strip() for item in parsed if str(item).strip()]
            return [item.strip() for item in stripped.split(",") if item.strip()]
        return []

    def model_post_init(self, __context: Any) -> None:
        """
        Kiểm tra an toàn cấu hình theo môi trường:
        - production / staging: Bắt buộc JWT_SECRET_KEY mạnh (>= 32 ký tự, không dùng mẫu yếu)
          và DATABASE_URL không chứa mật khẩu mẫu CHANGE_ME. Fail-fast ngay nếu vi phạm.
        - development / test: Cho phép fallback sang khóa tạm thời trong phiên chạy kèm cảnh báo.
        """
        if self.FRONTEND_URL:
            fe = self.FRONTEND_URL.strip()
            if fe and fe not in self.CORS_ORIGINS:
                self.CORS_ORIGINS.append(fe)

        raw_secret = (self.JWT_SECRET_KEY or "").strip()
        is_prod_like = self.APP_ENV in ("production", "staging")

        if is_prod_like:
            if not raw_secret:
                msg = (
                    f"[FATAL] APP_ENV={self.APP_ENV}: Bắt buộc phải cấu hình biến môi trường "
                    f"JWT_SECRET_KEY (độ dài tối thiểu {MIN_PROD_JWT_SECRET_LEN} ký tự)."
                )
                logger.critical(msg)
                raise ValueError(msg)

            if is_weak_jwt_secret(raw_secret):
                msg = (
                    f"[FATAL] APP_ENV={self.APP_ENV}: JWT_SECRET_KEY không hợp lệ "
                    f"(phải dài tối thiểu {MIN_PROD_JWT_SECRET_LEN} ký tự và không được dùng "
                    "giá trị mặc định/placeholder như 'secret', 'changeme', 'dev-secret')."
                )
                logger.critical(msg)
                raise ValueError(msg)

            db_url_lower = (self.DATABASE_URL or "").strip().lower()
            if not db_url_lower or any(m in db_url_lower for m in WEAK_DB_PASSWORD_MARKERS):
                msg = (
                    f"[FATAL] APP_ENV={self.APP_ENV}: DATABASE_URL chưa được cấu hình hợp lệ "
                    "hoặc vẫn đang chứa mật khẩu mẫu mặc định."
                )
                logger.critical(msg)
                raise ValueError(msg)

            object.__setattr__(self, "JWT_SECRET_KEY", raw_secret)
        else:
            if is_weak_jwt_secret(raw_secret):
                generated = secrets.token_hex(32)
                object.__setattr__(self, "JWT_SECRET_KEY", generated)
                logger.warning(
                    "APP_ENV=%s: JWT_SECRET_KEY chưa cấu hình hoặc là giá trị mẫu dev. "
                    "Đang dùng khóa ngẫu nhiên tạm thời cho phiên làm việc này.",
                    self.APP_ENV,
                )
            else:
                object.__setattr__(self, "JWT_SECRET_KEY", raw_secret)


@lru_cache
def get_settings() -> Settings:
    """Trả về singleton Settings instance (cached)."""
    return Settings()


# Instance tiện dụng dùng chung toàn ứng dụng
settings = get_settings()
