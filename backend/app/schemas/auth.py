"""
Schemas cho Authentication: Login request và Token response.
"""
from pydantic import BaseModel, EmailStr


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int = 86400  # giây — 24 tiếng (đồng bộ với ACCESS_TOKEN_EXPIRE_HOURS)


class LogoutResponse(BaseModel):
    message: str = "Logged out successfully"
