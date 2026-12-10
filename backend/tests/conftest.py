"""
tests/conftest.py — Cấu hình fixtures dùng chung cho toàn bộ test suite.

- Mặc định chạy độc lập trên SQLite in-memory (StaticPool, bật PRAGMA foreign_keys=ON).
- Trên CI (hoặc khi truyền TEST_DATABASE_URL), tự động chạy trực tiếp trên PostgreSQL thật.
"""
import os
from datetime import datetime

# Thiết lập biến môi trường test TRƯỚC khi import app
os.environ["ENV"] = "test"
os.environ["JWT_SECRET_KEY"] = "test_only_strong_jwt_secret_key_at_least_32_bytes_2026!"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import create_engine, event  # noqa: E402
from sqlalchemy.orm import sessionmaker  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402

from app.core.config import get_settings  # noqa: E402

get_settings.cache_clear()

import app.models  # noqa: F401, E402
from app.core.dependencies import get_db  # noqa: E402
from app.core.security import create_access_token, hash_password  # noqa: E402
from app.models.base import Base  # noqa: E402
from app.models.curriculum import Curriculum  # noqa: E402
from app.models.student import Student  # noqa: E402
from app.models.teacher import Teacher  # noqa: E402
from app.models.user import Role, User, UserRole  # noqa: E402
from main import app  # noqa: E402


def _make_test_engine():
    test_db_url = os.getenv("TEST_DATABASE_URL", "").strip()
    if test_db_url:
        return create_engine(test_db_url, pool_pre_ping=True)

    eng = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )

    @event.listens_for(eng, "connect")
    def _enable_sqlite_fks(dbapi_connection, _connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    return eng


@pytest.fixture()
def db_session():
    """Tạo schema sạch cho mỗi test case và dọn dẹp hoàn toàn sau khi chạy xong."""
    test_engine = _make_test_engine()
    Base.metadata.drop_all(bind=test_engine)
    Base.metadata.create_all(bind=test_engine)

    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=test_engine)
        test_engine.dispose()


@pytest.fixture()
def client(db_session):
    """FastAPI TestClient đã override dependency get_db vào phiên DB test cô lập."""
    def _override_get_db():
        yield db_session

    app.dependency_overrides[get_db] = _override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture()
def seeded_accounts(db_session):
    """Khởi tạo bộ tài khoản cơ sở (ADMIN, TEACHER, 2 STUDENT) phục vụ test Auth/RBAC/CRUD."""
    test_pw = "UnitTest_StrongPass_2026!"
    pw_hash = hash_password(test_pw)

    db_session.add_all(
        [
            Role(role_id="ADMIN", role_name="Quản trị viên"),
            Role(role_id="TEACHER", role_name="Giảng viên"),
            Role(role_id="STUDENT", role_name="Sinh viên"),
        ]
    )
    db_session.add(Curriculum(program_id="CS2024", program_name="Khoa học Máy tính"))
    db_session.flush()

    users = [
        User(user_id="U001", email="admin@ems.edu.vn", password=pw_hash, name="Admin Test", contact="0900000001"),
        User(user_id="U002", email="teacher1@ems.edu.vn", password=pw_hash, name="Teacher One", contact="0900000002"),
        User(user_id="U004", email="student1@ems.edu.vn", password=pw_hash, name="Student One", contact="0900000004", birth=datetime(2005, 1, 1)),
        User(user_id="U005", email="student2@ems.edu.vn", password=pw_hash, name="Student Two", contact="0900000005", birth=datetime(2005, 2, 2)),
    ]
    db_session.add_all(users)
    db_session.flush()

    db_session.add_all(
        [
            UserRole(user_id="U001", role_id="ADMIN"),
            UserRole(user_id="U002", role_id="TEACHER"),
            UserRole(user_id="U004", role_id="STUDENT"),
            UserRole(user_id="U005", role_id="STUDENT"),
            Teacher(teacher_id="T001", user_id="U002"),
            Student(user_id="U004", program_id="CS2024", gpa=3.5, cpa=3.4, warning_level=0, graduation_condition=False),
            Student(user_id="U005", program_id="CS2024", gpa=3.0, cpa=3.0, warning_level=0, graduation_condition=False),
        ]
    )
    db_session.commit()

    return {
        "password": test_pw,
        "admin_headers": {"Authorization": f"Bearer {create_access_token('U001', ['ADMIN'])}"},
        "teacher_headers": {"Authorization": f"Bearer {create_access_token('U002', ['TEACHER'])}"},
        "student1_headers": {"Authorization": f"Bearer {create_access_token('U004', ['STUDENT'])}"},
        "student2_headers": {"Authorization": f"Bearer {create_access_token('U005', ['STUDENT'])}"},
    }
