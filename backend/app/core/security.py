"""
core/security.py — Security utilities

- Băm mật khẩu bằng bcrypt trực tiếp
- Tạo và giải mã JWT token (HS256, hết hạn sau ACCESS_TOKEN_EXPIRE_HOURS)
- Đọc cấu hình động qua get_settings() thay vì đóng băng biến ở thời điểm import.
"""
import logging
from datetime import datetime, timedelta, timezone

import bcrypt
from jose import jwt

from app.core.config import get_settings

logger = logging.getLogger(__name__)


# ── Băm mật khẩu (bcrypt trực tiếp) ────────────────────────

def hash_password(plain_password: str) -> str:
    """Băm mật khẩu plain-text → bcrypt hash để lưu vào DB."""
    password_bytes = plain_password.encode("utf-8")
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password_bytes, salt).decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """So sánh plain-text với hash đã lưu trong DB. Trả về True nếu khớp."""
    try:
        return bcrypt.checkpw(
            plain_password.encode("utf-8"),
            hashed_password.encode("utf-8"),
        )
    except Exception:
        return False


# ── JWT ─────────────────────────────────────────────────────

def create_access_token(user_id: str, roles: list[str]) -> str:
    """Tạo JWT access token chứa sub (user_id) và roles."""
    cfg = get_settings()
    now = datetime.now(timezone.utc)
    expire = now + timedelta(hours=cfg.ACCESS_TOKEN_EXPIRE_HOURS)
    payload = {
        "sub": user_id,
        "roles": roles,
        "exp": expire,
        "iat": now,
    }
    return jwt.encode(payload, cfg.JWT_SECRET_KEY, algorithm=cfg.JWT_ALGORITHM)


def decode_token(token: str) -> dict:
    """
    Giải mã và xác thực JWT token.
    Raises JWTError nếu token không hợp lệ hoặc đã hết hạn.
    """
    cfg = get_settings()
    return jwt.decode(token, cfg.JWT_SECRET_KEY, algorithms=[cfg.JWT_ALGORITHM])
