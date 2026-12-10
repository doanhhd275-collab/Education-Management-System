"""
app/cli/seed.py — CLI khởi tạo dữ liệu mẫu độc lập & Idempotent 100%.

Nguyên tắc thiết kế:
- Đã tách hoàn toàn khỏi startup/lifespan của FastAPI.
- KHÔNG gọi Base.metadata.create_all() (cấu trúc bảng do `alembic upgrade head` quản lý).
- Mặc định là IDEMPOTENT (chỉ INSERT bản ghi chưa tồn tại, chạy lặp lại nhiều lần không lỗi).
- Tùy chọn `--reset` chỉ hoạt động trên môi trường development/test để làm sạch & nạp lại từ đầu.
- KHÔNG chứa mật khẩu cứng trong mã nguồn: đọc từ biến `SEED_DEFAULT_PASSWORD`
  (hoặc tự sinh mật khẩu ngẫu nhiên một lần ở môi trường dev nếu bỏ trống).

Cách chạy (từ thư mục backend/):
    python -m app.cli.seed
    python -m app.cli.seed --reset
"""
import argparse
import logging
import os
import secrets
import sys
from datetime import datetime

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import SessionLocal
from app.core.logging import setup_logging
from app.core.security import hash_password
import app.models  # noqa: F401
from app.models.assignment import Assignment, AssignmentReport
from app.models.attendance import LessonReport
from app.models.class_ import Class, TeacherClass
from app.models.course import Course, CoursePrerequisite
from app.models.curriculum import Curriculum, CurriculumCourse
from app.models.document import Document
from app.models.enrollment import Enrollment
from app.models.log import ReportLog, SystemLog
from app.models.student import Student
from app.models.teacher import CourseTeacher, Teacher
from app.models.user import Role, User, UserRole

logger = logging.getLogger(__name__)


ROLES_SPEC = [
    ("ADMIN", "Quản trị viên"),
    ("TEACHER", "Giảng viên"),
    ("STUDENT", "Sinh viên"),
]

USERS_SPEC = [
    ("U001", "admin@ems.edu.vn", "Nguyễn Minh Quân", "0901234501", datetime(1988, 5, 14), "ADMIN"),
    ("U002", "teacher1@ems.edu.vn", "TS. Trần Văn Giảng", "0902345601", datetime(1984, 9, 20), "TEACHER"),
    ("U003", "teacher2@ems.edu.vn", "PGS. Lê Thị Hương", "0902345602", datetime(1980, 3, 12), "TEACHER"),
    ("U014", "teacher3@ems.edu.vn", "ThS. Đỗ Hoàng Long", "0902345603", datetime(1990, 11, 5), "TEACHER"),
    ("U015", "teacher4@ems.edu.vn", "TS. Vũ Thu Hà", "0902345604", datetime(1986, 7, 28), "TEACHER"),
    ("U004", "student1@ems.edu.vn", "Phạm Văn An", "0913456701", datetime(2005, 2, 18), "STUDENT"),
    ("U005", "student2@ems.edu.vn", "Nguyễn Thị Bình", "0913456702", datetime(2005, 6, 22), "STUDENT"),
    ("U006", "student3@ems.edu.vn", "Hoàng Văn Cường", "0913456703", datetime(2005, 10, 9), "STUDENT"),
    ("U007", "student4@ems.edu.vn", "Trịnh Thị Dung", "0913456704", datetime(2005, 1, 30), "STUDENT"),
    ("U008", "student5@ems.edu.vn", "Lê Hoàng Nam", "0913456705", datetime(2004, 8, 15), "STUDENT"),
    ("U009", "student6@ems.edu.vn", "Bùi Minh Tuấn", "0913456706", datetime(2005, 4, 11), "STUDENT"),
    ("U010", "student7@ems.edu.vn", "Đặng Ngọc Ánh", "0913456707", datetime(2004, 12, 3), "STUDENT"),
    ("U011", "student8@ems.edu.vn", "Ngô Quốc Khánh", "0913456708", datetime(2005, 9, 2), "STUDENT"),
    ("U012", "student9@ems.edu.vn", "Phan Thanh Thảo", "0913456709", datetime(2004, 5, 25), "STUDENT"),
    ("U013", "student10@ems.edu.vn", "Võ Đức Anh", "0913456710", datetime(2005, 7, 19), "STUDENT"),
    ("U016", "student11@ems.edu.vn", "Mai Phương Linh", "0913456711", datetime(2004, 3, 8), "STUDENT"),
    ("U017", "student12@ems.edu.vn", "Đinh Gia Bảo", "0913456712", datetime(2005, 11, 27), "STUDENT"),
]

CURRICULUMS_SPEC = [
    ("CS2024", "Khoa học Máy tính"),
    ("IT2024", "Công nghệ Thông tin"),
    ("SE2024", "Kỹ thuật Phần mềm"),
    ("DS2024", "Khoa học Dữ liệu & AI"),
    ("IS2024", "An toàn Thông tin"),
]

TEACHERS_SPEC = [
    ("T001", "U002"),
    ("T002", "U003"),
    ("T003", "U014"),
    ("T004", "U015"),
]

STUDENTS_SPEC = [
    ("U004", "CS2024", 3.38, 3.52, 0, False),
    ("U005", "CS2024", 2.82, 2.75, 0, False),
    ("U006", "IT2024", 3.65, 3.72, 0, True),
    ("U007", "SE2024", 2.15, 1.95, 1, False),
    ("U008", "CS2024", 3.45, 3.60, 0, True),
    ("U009", "IT2024", 1.72, 1.55, 2, False),
    ("U010", "DS2024", 3.80, 3.88, 0, True),
    ("U011", "SE2024", 2.95, 3.10, 0, False),
    ("U012", "DS2024", 3.22, 3.15, 0, False),
    ("U013", "IS2024", 2.40, 2.25, 1, False),
    ("U016", "IS2024", 3.50, 3.48, 0, False),
    ("U017", "CS2024", 3.05, 3.18, 0, False),
]

COURSES_SPEC = [
    ("MI101", "Giải tích 1"),
    ("MI102", "Đại số Tuyến tính"),
    ("CS101", "Nhập môn Lập trình"),
    ("CS201", "Cấu trúc Dữ liệu & GT"),
    ("CS202", "Lập trình Hướng đối tượng"),
    ("CS301", "Cơ sở Dữ liệu"),
    ("CS302", "Hệ điều hành"),
    ("CS305", "Mạng Máy tính"),
    ("CS401", "Lập trình Web hiện đại"),
    ("CS402", "Công nghệ Phần mềm"),
    ("CS405", "Trí tuệ Nhân tạo"),
    ("CS410", "Học máy Ứng dụng"),
]

PREREQS_SPEC = [
    ("CS201", "CS101"),
    ("CS202", "CS101"),
    ("CS301", "CS201"),
    ("CS302", "CS201"),
    ("CS401", "CS301"),
    ("CS402", "CS202"),
    ("CS405", "CS201"),
    ("CS410", "CS405"),
    ("CS410", "MI102"),
]

CURRICULUM_COURSES_MAP = {
    "CS2024": ["MI101", "MI102", "CS101", "CS201", "CS202", "CS301", "CS302", "CS405"],
    "IT2024": ["MI101", "CS101", "CS201", "CS301", "CS305", "CS401", "CS402"],
    "SE2024": ["CS101", "CS201", "CS202", "CS301", "CS401", "CS402"],
    "DS2024": ["MI101", "MI102", "CS101", "CS201", "CS301", "CS405", "CS410"],
    "IS2024": ["MI102", "CS101", "CS302", "CS305", "CS401"],
}

CLASSES_SPEC = [
    ("CS101", "CS101-01", "2026.1", 60, "2", 1, 3, "D9-301", "T001"),
    ("CS201", "CS201-01", "2026.1", 55, "3", 4, 6, "B1-204", "T001"),
    ("CS301", "CS301-01", "2026.1", 60, "4", 7, 9, "D3-402", "T002"),
    ("CS401", "CS401-01", "2026.1", 50, "5", 1, 3, "D9-401", "T001"),
    ("CS405", "CS405-01", "2026.1", 45, "6", 7, 9, "B1-302", "T003"),
    ("CS305", "CS305-01", "2026.1", 50, "7", 2, 4, "D5-105", "T001"),
    ("CS410", "CS410-01", "2026.1", 40, "4", 1, 3, "D9-502", "T004"),
    ("CS402", "CS402-01", "2026.1", 55, "6", 1, 3, "D3-201", "T002"),
    ("MI101", "MI101-01", "2025.2", 70, "2", 7, 9, "D3-101", "T004"),
    ("MI102", "MI102-01", "2025.2", 70, "4", 4, 6, "D3-102", "T003"),
    ("CS202", "CS202-01", "2025.2", 60, "5", 7, 9, "B1-105", "T002"),
]

ENROLLMENTS_SPEC = [
    ("MI101-01", "MI101", "U004", 8.5, 9.0, "A", "PASSED"),
    ("MI102-01", "MI102", "U004", 7.5, 8.0, "B", "PASSED"),
    ("CS202-01", "CS202", "U004", 8.0, 8.5, "A", "PASSED"),
    ("CS101-01", "CS101", "U004", 8.5, None, None, "STUDYING"),
    ("CS201-01", "CS201", "U004", 8.0, None, None, "STUDYING"),
    ("CS301-01", "CS301", "U004", 7.5, None, None, "STUDYING"),
    ("CS401-01", "CS401", "U004", 9.0, None, None, "STUDYING"),
    ("CS405-01", "CS405", "U004", None, None, None, "STUDYING"),
    ("MI101-01", "MI101", "U005", 6.5, 7.0, "B", "PASSED"),
    ("MI102-01", "MI102", "U005", 3.5, 3.0, "F", "FAILED"),
    ("CS101-01", "CS101", "U005", 7.0, None, None, "STUDYING"),
    ("CS201-01", "CS201", "U005", 6.5, None, None, "STUDYING"),
    ("CS401-01", "CS401", "U005", 7.5, None, None, "STUDYING"),
    ("CS101-01", "CS101", "U006", 9.0, None, None, "STUDYING"),
    ("CS101-01", "CS101", "U007", 5.5, None, None, "STUDYING"),
    ("CS101-01", "CS101", "U008", 8.5, None, None, "STUDYING"),
    ("CS101-01", "CS101", "U009", 4.0, None, None, "STUDYING"),
    ("CS101-01", "CS101", "U011", None, None, None, "STUDYING"),
    ("CS201-01", "CS201", "U006", 8.5, None, None, "STUDYING"),
    ("CS201-01", "CS201", "U008", 9.0, None, None, "STUDYING"),
    ("CS201-01", "CS201", "U010", 9.5, None, None, "STUDYING"),
    ("CS201-01", "CS201", "U012", 7.5, None, None, "STUDYING"),
    ("CS301-01", "CS301", "U006", 8.0, None, None, "STUDYING"),
    ("CS301-01", "CS301", "U007", 6.0, None, None, "STUDYING"),
    ("CS301-01", "CS301", "U010", 9.0, None, None, "STUDYING"),
    ("CS401-01", "CS401", "U006", 8.5, None, None, "STUDYING"),
    ("CS401-01", "CS401", "U008", 8.0, None, None, "STUDYING"),
    ("CS401-01", "CS401", "U011", 7.0, None, None, "STUDYING"),
    ("CS401-01", "CS401", "U013", None, None, None, "STUDYING"),
    ("CS405-01", "CS405", "U010", 9.5, None, None, "STUDYING"),
    ("CS405-01", "CS405", "U012", 8.0, None, None, "STUDYING"),
    ("CS305-01", "CS305", "U009", 5.0, None, None, "STUDYING"),
    ("CS305-01", "CS305", "U013", 6.5, None, None, "STUDYING"),
    ("CS305-01", "CS305", "U016", 8.5, None, None, "STUDYING"),
    ("CS410-01", "CS410", "U010", 9.0, None, None, "STUDYING"),
    ("CS410-01", "CS410", "U012", 8.0, None, None, "STUDYING"),
    ("CS402-01", "CS402", "U007", 6.0, None, None, "STUDYING"),
    ("CS402-01", "CS402", "U011", 7.5, None, None, "STUDYING"),
    ("CS202-01", "CS202", "U006", 9.0, 9.5, "A", "PASSED"),
    ("CS202-01", "CS202", "U007", 5.0, 4.0, "F", "FAILED"),
    ("CS202-01", "CS202", "U008", 8.5, 8.5, "A", "PASSED"),
]

DOCS_SPEC = [
    ("DOC001", "Đề cương học phần Nhập môn Lập trình", "T001", "CS101", "CS101-01", "https://docs.python.org/3/tutorial/", None),
    ("DOC002", "Bài giảng Tuần 1-4: Ngôn ngữ Python cơ bản", "T001", "CS101", "CS101-01", "https://realpython.com/", datetime(2026, 12, 20, 23, 59)),
    ("DOC003", "Slide Cấu trúc Dữ liệu: Cây nhị phân & Đồ thị", "T001", "CS201", "CS201-01", "https://visualgo.net/en", datetime(2026, 12, 25, 23, 59)),
    ("DOC004", "Giáo trình Cơ sở Dữ liệu Quan hệ & SQL", "T002", "CS301", "CS301-01", "https://www.postgresql.org/docs/", None),
    ("DOC005", "Tài liệu React 18 & Thiết kế RESTful API", "T001", "CS401", "CS401-01", "https://react.dev/learn", datetime(2026, 12, 28, 23, 59)),
    ("DOC006", "Tổng quan Trí tuệ Nhân tạo & Tìm kiếm Heuristic", "T003", "CS405", "CS405-01", "https://aima.cs.berkeley.edu/", None),
    ("DOC007", "Hướng dẫn thực hành Wireshark & TCP/IP", "T001", "CS305", "CS305-01", "https://www.wireshark.org/docs/", None),
    ("DOC008", "Tài liệu Học máy cơ bản với Scikit-Learn", "T004", "CS410", "CS410-01", "https://scikit-learn.org/stable/", None),
]

ASSIGNMENTS_SPEC = [
    ("ASG001", "Bài tập tuần 3: Xử lý mảng và chuỗi", datetime(2026, 11, 25, 23, 59), "CS101-01", "CS101", "T001", "2026.1", "https://github.com/topics/python-exercises"),
    ("ASG002", "Thực hành Cây tìm kiếm nhị phân AVL", datetime(2026, 12, 15, 23, 59), "CS201-01", "CS201", "T001", "2026.1", "https://visualgo.net/en/bst"),
    ("ASG003", "Thiết kế lược đồ CSDL Quản lý Thư viện", datetime(2026, 12, 18, 23, 59), "CS301-01", "CS301", "T002", "2026.1", "https://dbdiagram.io/"),
    ("ASG004", "Bài tập lớn: Xây dựng giao diện Web Quản lý", datetime(2026, 12, 22, 23, 59), "CS401-01", "CS401", "T001", "2026.1", "https://react.dev/"),
    ("ASG005", "Cài đặt thuật toán A* giải bài toán 8-Puzzle", datetime(2026, 12, 26, 23, 59), "CS405-01", "CS405", "T003", "2026.1", "https://aima.cs.berkeley.edu/"),
    ("ASG006", "Phân tích gói tin HTTP/DNS bằng Wireshark", datetime(2026, 12, 14, 17, 0), "CS305-01", "CS305", "T001", "2026.1", "https://www.wireshark.org/"),
]

REPORTS_SPEC = [
    ("ASG001", "CS101-01", datetime(2026, 11, 24, 20, 15), "U004", "https://github.com/phamvanan/cs101-bt3", 9.0, "Code sạch, xử lý đầy đủ các trường hợp biên."),
    ("ASG001", "CS101-01", datetime(2026, 11, 25, 22, 40), "U005", "https://github.com/nguyenbinh/cs101-bt3", 7.5, "Đúng yêu cầu cơ bản, cần tối ưu vòng lặp."),
    ("ASG001", "CS101-01", datetime(2026, 11, 26, 9, 10), "U007", "https://github.com/trinhdung/cs101-bt3", 6.0, "Nộp muộn 1 ngày, thiếu kiểm tra dữ liệu rỗng."),
    ("ASG001", "CS101-01", datetime(2026, 11, 23, 18, 0), "U006", "https://github.com/hoangcuong/cs101-bt3", 9.5, "Hoàn thành xuất sắc."),
    ("ASG002", "CS201-01", datetime(2026, 12, 5, 21, 30), "U004", "https://github.com/phamvanan/cs201-avl", None, None),
    ("ASG002", "CS201-01", datetime(2026, 12, 5, 19, 45), "U008", "https://github.com/lehoangnam/cs201-avl", 8.5, "Cài đặt phép xoay cây chuẩn xác."),
    ("ASG004", "CS401-01", datetime(2026, 12, 6, 10, 0), "U004", "https://github.com/phamvanan/paradis-ui", 9.5, "Giao diện hiện đại, phân cấp rõ và chuẩn WCAG AA."),
    ("ASG004", "CS401-01", datetime(2026, 12, 6, 11, 15), "U006", "https://github.com/hoangcuong/web-project", None, None),
]

ATTENDANCE_SESSIONS = [
    ("CS101-01", "CS101", datetime(2026, 11, 16, 7, 30), "Buổi 1", [("U004", False, True), ("U005", False, True), ("U006", False, True), ("U007", False, False), ("U008", False, True), ("U009", True, False)]),
    ("CS101-01", "CS101", datetime(2026, 11, 23, 7, 30), "Buổi 2", [("U004", False, True), ("U005", False, True), ("U006", False, True), ("U007", True, False), ("U008", False, True), ("U009", False, False)]),
    ("CS101-01", "CS101", datetime(2026, 11, 30, 7, 30), "Buổi 3", [("U004", False, True), ("U005", True, False), ("U006", False, True), ("U007", False, True), ("U008", False, True), ("U009", True, False)]),
    ("CS201-01", "CS201", datetime(2026, 11, 17, 9, 50), "Buổi 1", [("U004", False, True), ("U005", False, True), ("U006", False, True), ("U008", False, True), ("U010", False, True)]),
    ("CS201-01", "CS201", datetime(2026, 11, 24, 9, 50), "Buổi 2", [("U004", True, False), ("U005", False, True), ("U006", False, True), ("U008", False, True), ("U010", False, True)]),
    ("CS201-01", "CS201", datetime(2026, 12, 1, 9, 50), "Buổi 3", [("U004", False, True), ("U005", False, True), ("U006", False, True), ("U008", False, True), ("U010", False, True)]),
    ("CS401-01", "CS401", datetime(2026, 11, 26, 7, 30), "Buổi 1", [("U004", False, True), ("U005", False, True), ("U006", False, True), ("U008", False, True), ("U011", False, False)]),
    ("CS401-01", "CS401", datetime(2026, 12, 3, 7, 30), "Buổi 2", [("U004", False, True), ("U005", False, True), ("U006", False, True), ("U008", True, False), ("U011", False, True)]),
]

REPORT_LOGS_SPEC = [
    ("U001", "192.168.1.10", "Khởi tạo danh mục lớp học phần học kỳ 2026.1", datetime(2026, 12, 5, 8, 30)),
    ("U001", "192.168.1.10", "Phân công giảng viên TS. Trần Văn Giảng phụ trách lớp CS401-01", datetime(2026, 12, 5, 9, 15)),
    ("U002", "192.168.1.24", "Đăng tải tài liệu React 18 & Thiết kế RESTful API cho lớp CS401-01", datetime(2026, 12, 5, 14, 20)),
    ("U002", "192.168.1.24", "Thực hiện điểm danh Buổi 3 lớp CS201-01", datetime(2026, 12, 5, 16, 45)),
    ("U004", "10.0.12.48", "Nộp bài tập lớn: Xây dựng giao diện Web Quản lý (CS401-01)", datetime(2026, 12, 6, 10, 0)),
    ("U002", "192.168.1.24", "Chấm điểm bài tập lớn lớp CS401-01 cho sinh viên U004 (9.5/10)", datetime(2026, 12, 6, 11, 5)),
    ("U003", "192.168.1.31", "Cập nhật điểm giữa kỳ lớp CS301-01", datetime(2026, 12, 6, 13, 10)),
]

SYSTEM_LOGS_SPEC = [
    ("SYS001", "127.0.0.1", "INFO", "U001", "Khởi động dịch vụ API Paradis EMS v1.0.0 thành công", datetime(2026, 12, 5, 8, 0)),
    ("SYS002", "127.0.0.1", "INFO", "U001", "Đồng bộ cấu trúc bảng và chỉ mục PostgreSQL hoàn tất", datetime(2026, 12, 5, 8, 1)),
    ("SYS003", "10.0.18.92", "WARN", "U009", "Nhập sai mật khẩu đăng nhập 3 lần liên tiếp", datetime(2026, 12, 5, 21, 14)),
    ("SYS004", "192.168.1.24", "INFO", "U002", "Xuất báo cáo chuyên cần học kỳ 2026.1", datetime(2026, 12, 6, 9, 40)),
    ("SYS005", "10.0.22.11", "ERROR", "U007", "Liên kết bài nộp trả về mã trạng thái không hợp lệ khi kiểm tra tự động", datetime(2026, 12, 6, 10, 50)),
]


def _resolve_seed_password(app_env: str) -> tuple[str, bool]:
    """Lấy mật khẩu khởi tạo từ SEED_DEFAULT_PASSWORD hoặc sinh tạm thời ở môi trường dev."""
    env_pw = os.getenv("SEED_DEFAULT_PASSWORD", "").strip()
    if env_pw and not env_pw.lower().startswith(("change_me", "<change")):
        return env_pw, False

    if app_env in ("production", "staging"):
        raise RuntimeError(
            f"[FATAL] APP_ENV={app_env}: Vui lòng truyền tường minh biến SEED_DEFAULT_PASSWORD "
            "khi chạy seed dữ liệu mẫu."
        )

    generated_pw = secrets.token_urlsafe(14)
    return generated_pw, True


def _wipe_all_tables(db: Session) -> None:
    """Xóa dữ liệu theo thứ tự khóa ngoại (chỉ dùng khi truyền --reset ở dev/test)."""
    for model in (
        AssignmentReport,
        Assignment,
        LessonReport,
        Document,
        Enrollment,
        TeacherClass,
        CourseTeacher,
        Class,
        CurriculumCourse,
        CoursePrerequisite,
        ReportLog,
        SystemLog,
        Student,
        Teacher,
        UserRole,
        User,
        Course,
        Curriculum,
        Role,
    ):
        db.query(model).delete()
    db.flush()


def run_seed(db: Session, default_password: str, reset: bool = False) -> dict[str, int]:
    """Thực thi seed idempotent trên một SQLAlchemy Session (dễ tái sử dụng cả trong test)."""
    if reset:
        _wipe_all_tables(db)

    inserted: dict[str, int] = {}

    def bump(key: str) -> None:
        inserted[key] = inserted.get(key, 0) + 1

    # 1. Roles
    for rid, rname in ROLES_SPEC:
        if not db.get(Role, rid):
            db.add(Role(role_id=rid, role_name=rname))
            bump("roles")
    db.flush()

    # 2. Users + UserRoles
    pw_hash: str | None = None
    for uid, email, name, contact, birth, role_id in USERS_SPEC:
        user = db.get(User, uid) or db.query(User).filter(User.email == email).first()
        if not user:
            if pw_hash is None:
                pw_hash = hash_password(default_password)
            db.add(
                User(
                    user_id=uid,
                    email=email,
                    password=pw_hash,
                    name=name,
                    contact=contact,
                    birth=birth,
                )
            )
            bump("users")
            target_uid = uid
        else:
            target_uid = user.user_id

        if not db.get(UserRole, (target_uid, role_id)):
            db.add(UserRole(user_id=target_uid, role_id=role_id))
            bump("user_roles")
    db.flush()

    # 3. Curriculums
    for pid, pname in CURRICULUMS_SPEC:
        if not db.get(Curriculum, pid):
            db.add(Curriculum(program_id=pid, program_name=pname))
            bump("curriculums")
    db.flush()

    # 4. Teachers
    for tid, uid in TEACHERS_SPEC:
        if not db.get(Teacher, tid) and not db.query(Teacher).filter(Teacher.user_id == uid).first():
            db.add(Teacher(teacher_id=tid, user_id=uid))
            bump("teachers")
    db.flush()

    # 5. Students
    for uid, pid, cpa, gpa, warn, grad in STUDENTS_SPEC:
        if not db.get(Student, uid):
            db.add(
                Student(
                    user_id=uid,
                    program_id=pid,
                    cpa=cpa,
                    gpa=gpa,
                    warning_level=warn,
                    graduation_condition=grad,
                )
            )
            bump("students")
    db.flush()

    # 6. Courses
    for cid, cname in COURSES_SPEC:
        if not db.get(Course, cid):
            db.add(Course(course_id=cid, course_name=cname))
            bump("courses")
    db.flush()

    # 7. CoursePrerequisites
    for cid, pre_id in PREREQS_SPEC:
        if not db.get(CoursePrerequisite, (cid, pre_id)):
            db.add(CoursePrerequisite(course_id=cid, prerequisite_course_id=pre_id))
            bump("course_prerequisites")
    db.flush()

    # 8. CurriculumCourses
    for pid, cids in CURRICULUM_COURSES_MAP.items():
        for cid in cids:
            if not db.get(CurriculumCourse, (pid, cid)):
                db.add(CurriculumCourse(program_id=pid, course_id=cid))
                bump("curriculum_courses")
    db.flush()

    # 9. Classes + TeacherClasses + CourseTeachers
    for cid, clsid, sem, cap, dow, sp, ep, room, tid in CLASSES_SPEC:
        if not db.get(Class, (cid, clsid)):
            db.add(
                Class(
                    course_id=cid,
                    class_id=clsid,
                    semester=sem,
                    capacity=cap,
                    day_of_week=dow,
                    start_period=sp,
                    end_period=ep,
                    room=room,
                )
            )
            bump("classes")
        db.flush()

        if not db.get(TeacherClass, (tid, sem, clsid)):
            db.add(TeacherClass(teacher_id=tid, semester=sem, class_id=clsid, course_id=cid))
            bump("teacher_classes")

        if not db.get(CourseTeacher, (cid, tid)):
            db.add(CourseTeacher(course_id=cid, teacher_id=tid))
            bump("course_teachers")
    db.flush()

    # 10. Enrollments
    for clsid, cid, sid, mid, fin, grd, st in ENROLLMENTS_SPEC:
        if not db.get(Enrollment, (clsid, sid)):
            db.add(
                Enrollment(
                    class_id=clsid,
                    course_id=cid,
                    student_id=sid,
                    midterm_score=mid,
                    final_term_score=fin,
                    grade=grd,
                    status=st,
                )
            )
            bump("enrollments")
    db.flush()

    # 11. Documents
    for did, dname, tid, cid, clsid, url, dl in DOCS_SPEC:
        if not db.get(Document, did):
            db.add(
                Document(
                    document_id=did,
                    document_name=dname,
                    teacher_id=tid,
                    course_id=cid,
                    class_id=clsid,
                    link_url=url,
                    deadline=dl,
                )
            )
            bump("documents")
    db.flush()

    # 12. Assignments & AssignmentReports
    for aid, aname, dl, clsid, cid, tid, sem, url in ASSIGNMENTS_SPEC:
        if not db.get(Assignment, aid):
            db.add(
                Assignment(
                    assignment_id=aid,
                    assignment_name=aname,
                    deadline=dl,
                    class_id=clsid,
                    course_id=cid,
                    teacher_id=tid,
                    semester=sem,
                    link_url=url,
                )
            )
            bump("assignments")
    db.flush()

    for aid, clsid, sdate, sid, url, grd, fb in REPORTS_SPEC:
        if not db.get(AssignmentReport, (aid, sid)):
            db.add(
                AssignmentReport(
                    assignment_id=aid,
                    class_id=clsid,
                    submit_date=sdate,
                    student_id=sid,
                    link_url=url,
                    grade=grd,
                    feedback=fb,
                )
            )
            bump("assignment_reports")
    db.flush()

    # 13. Attendance (LessonReport)
    for clsid, cid, day_dt, lid, sv_rows in ATTENDANCE_SESSIONS:
        for sid, is_absent, sub_ok in sv_rows:
            if not db.get(LessonReport, (clsid, day_dt, sid, lid)):
                db.add(
                    LessonReport(
                        class_id=clsid,
                        course_id=cid,
                        day=day_dt,
                        student_id=sid,
                        lesson_id=lid,
                        absent=is_absent,
                        submit_assignment_status=sub_ok,
                    )
                )
                bump("lesson_reports")
    db.flush()

    # 14. Logs
    for uid, ip, content, tlog in REPORT_LOGS_SPEC:
        exists = (
            db.query(ReportLog)
            .filter(
                ReportLog.user_id == uid,
                ReportLog.time_log == tlog,
                ReportLog.content == content,
            )
            .first()
        )
        if not exists:
            db.add(ReportLog(user_id=uid, ip=ip, content=content, time_log=tlog))
            bump("report_logs")

    for lid, ip, act, uid, content, tlog in SYSTEM_LOGS_SPEC:
        if not db.get(SystemLog, lid):
            db.add(
                SystemLog(
                    log_id=lid,
                    ip=ip,
                    action=act,
                    user_id=uid,
                    content=content,
                    time_log=tlog,
                )
            )
            bump("system_logs")

    db.commit()
    return inserted


def main(argv: list[str] | None = None) -> int:
    setup_logging()
    parser = argparse.ArgumentParser(description="Khởi tạo dữ liệu mẫu idempotent cho EMS.")
    parser.add_argument(
        "--reset",
        action="store_true",
        help="Xóa dữ liệu cũ và nạp lại từ đầu (chỉ cho phép ở development/test).",
    )
    args = parser.parse_args(argv)

    cfg = get_settings()
    if args.reset and cfg.APP_ENV in ("production", "staging"):
        logger.critical("Cờ --reset bị chặn tuyệt đối trên môi trường %s!", cfg.APP_ENV)
        return 1

    seed_pw, was_generated = _resolve_seed_password(cfg.APP_ENV)

    db = SessionLocal()
    try:
        summary = run_seed(db, default_password=seed_pw, reset=args.reset)
        total_new = sum(summary.values())
        logger.info("Seed hoàn tất (idempotent). Tổng bản ghi mới được chèn: %d | Chi tiết: %s", total_new, summary)
        if total_new > 0 and summary.get("users", 0) > 0:
            print("------------------------------------------------------------")
            print("Tài khoản mẫu đã được khởi tạo:")
            print("  - Admin     : admin@ems.edu.vn")
            print("  - Giảng viên: teacher1@ems.edu.vn .. teacher4@ems.edu.vn")
            print("  - Sinh viên : student1@ems.edu.vn .. student12@ems.edu.vn")
            if was_generated:
                print(f"  - Mật khẩu ngẫu nhiên (lưu lại ngay): {seed_pw}")
            else:
                print("  - Mật khẩu  : Theo biến môi trường SEED_DEFAULT_PASSWORD")
            print("------------------------------------------------------------")
        return 0
    except Exception as exc:
        db.rollback()
        logger.error("Lỗi khi chạy CLI seed: %s", exc, exc_info=True)
        return 1
    finally:
        db.close()


if __name__ == "__main__":
    sys.exit(main())
