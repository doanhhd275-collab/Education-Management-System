"""
Script khởi tạo dữ liệu mẫu đầy đủ cho toàn bộ hệ thống Paradis EMS.
Bao gồm: Vai trò, Người dùng (Admin, 4 Giảng viên, 12 Sinh viên), Chương trình ĐT,
Môn học, Môn tiên quyết, Lớp học phần (có đủ Thứ/Tiết/Phòng cho Thời khóa biểu),
Phân công giảng dạy, Đăng ký học & Điểm số, Bài tập & Bài nộp, Điểm danh,
Tài liệu học tập, Nhật ký hoạt động và Nhật ký kỹ thuật.

Cách chạy (từ thư mục gốc dự án):
    .\\venv\\Scripts\\python.exe scripts\\seed_data.py
"""
import os
import sys
from datetime import datetime

# Thêm thư mục backend vào sys.path
ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
BACKEND_DIR = os.path.join(ROOT_DIR, "backend")
sys.path.insert(0, BACKEND_DIR)

from dotenv import load_dotenv

load_dotenv(os.path.join(BACKEND_DIR, ".env"))

from app.core.database import Base, SessionLocal, engine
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


def seed():
    print("Đang kiểm tra cấu trúc bảng CSDL...")
    Base.metadata.create_all(bind=engine)

    db = SessionLocal()
    try:
        print("Đang làm sạch dữ liệu cũ theo thứ tự khóa ngoại...")
        # Xóa bằng DELETE thay vì DROP TABLE để không khóa kết nối khi uvicorn đang chạy
        db.query(AssignmentReport).delete()
        db.query(Assignment).delete()
        db.query(LessonReport).delete()
        db.query(Document).delete()
        db.query(Enrollment).delete()
        db.query(TeacherClass).delete()
        db.query(CourseTeacher).delete()
        db.query(Class).delete()
        db.query(CurriculumCourse).delete()
        db.query(CoursePrerequisite).delete()
        db.query(ReportLog).delete()
        db.query(SystemLog).delete()
        db.query(Student).delete()
        db.query(Teacher).delete()
        db.query(UserRole).delete()
        db.query(User).delete()
        db.query(Course).delete()
        db.query(Curriculum).delete()
        db.query(Role).delete()
        db.flush()

        print("Đang nạp dữ liệu mẫu đầy đủ...")

        # ── 1. Vai trò (RoleName <= 30) ──────────────────────────────────────
        roles = [
            Role(role_id="ADMIN", role_name="Quản trị viên"),
            Role(role_id="TEACHER", role_name="Giảng viên"),
            Role(role_id="STUDENT", role_name="Sinh viên"),
        ]
        db.add_all(roles)
        db.flush()

        # ── 2. Người dùng (Name <= 30, Email <= 50, Contact <= 15) ───────────
        pw_hash = hash_password("Admin@123")
        users_spec = [
            # Admin
            ("U001", "admin@ems.edu.vn", "Nguyễn Minh Quân", "0901234501", datetime(1988, 5, 14), "ADMIN"),
            # 4 Giảng viên
            ("U002", "teacher1@ems.edu.vn", "TS. Trần Văn Giảng", "0902345601", datetime(1984, 9, 20), "TEACHER"),
            ("U003", "teacher2@ems.edu.vn", "PGS. Lê Thị Hương", "0902345602", datetime(1980, 3, 12), "TEACHER"),
            ("U014", "teacher3@ems.edu.vn", "ThS. Đỗ Hoàng Long", "0902345603", datetime(1990, 11, 5), "TEACHER"),
            ("U015", "teacher4@ems.edu.vn", "TS. Vũ Thu Hà", "0902345604", datetime(1986, 7, 28), "TEACHER"),
            # 12 Sinh viên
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

        for uid, email, name, contact, birth, role_id in users_spec:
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
            db.add(UserRole(user_id=uid, role_id=role_id))
        db.flush()

        # ── 3. Chương trình đào tạo (ProgramID <= 10, ProgramName <= 30) ─────
        curriculums_spec = [
            ("CS2024", "Khoa học Máy tính"),
            ("IT2024", "Công nghệ Thông tin"),
            ("SE2024", "Kỹ thuật Phần mềm"),
            ("DS2024", "Khoa học Dữ liệu & AI"),
            ("IS2024", "An toàn Thông tin"),
        ]
        for pid, pname in curriculums_spec:
            assert len(pname) <= 30, pname
            db.add(Curriculum(program_id=pid, program_name=pname))
        db.flush()

        # ── 4. Hồ sơ Giảng viên ──────────────────────────────────────────────
        teachers_spec = [
            ("T001", "U002"),
            ("T002", "U003"),
            ("T003", "U014"),
            ("T004", "U015"),
        ]
        for tid, uid in teachers_spec:
            db.add(Teacher(teacher_id=tid, user_id=uid))
        db.flush()

        # ── 5. Hồ sơ Sinh viên ───────────────────────────────────────────────
        students_spec = [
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
        for uid, pid, cpa, gpa, warn, grad in students_spec:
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
        db.flush()

        # ── 6. Môn học / Học phần (CourseID <= 10, CourseName <= 30) ─────────
        courses_spec = [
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
        for cid, cname in courses_spec:
            assert len(cname) <= 30, cname
            db.add(Course(course_id=cid, course_name=cname))
        db.flush()

        # ── 7. Học phần tiên quyết ───────────────────────────────────────────
        prereqs_spec = [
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
        for cid, pre_id in prereqs_spec:
            db.add(CoursePrerequisite(course_id=cid, prerequisite_course_id=pre_id))
        db.flush()

        # ── 8. Gắn môn học vào Chương trình đào tạo ──────────────────────────
        curriculum_courses_map = {
            "CS2024": ["MI101", "MI102", "CS101", "CS201", "CS202", "CS301", "CS302", "CS405"],
            "IT2024": ["MI101", "CS101", "CS201", "CS301", "CS305", "CS401", "CS402"],
            "SE2024": ["CS101", "CS201", "CS202", "CS301", "CS401", "CS402"],
            "DS2024": ["MI101", "MI102", "CS101", "CS201", "CS301", "CS405", "CS410"],
            "IS2024": ["MI102", "CS101", "CS302", "CS305", "CS401"],
        }
        for pid, cids in curriculum_courses_map.items():
            for cid in cids:
                db.add(CurriculumCourse(program_id=pid, course_id=cid))
        db.flush()

        # ── 9. Lớp học phần + Phân công Giảng viên ───────────────────────────
        # (course_id, class_id, semester, cap, day_of_week, start_p, end_p, room, teacher_id)
        classes_spec = [
            # Học kỳ 2026.1 (hiện hành — trải đều Thứ 2 đến Thứ 7, sáng & chiều)
            ("CS101", "CS101-01", "2026.1", 60, "2", 1, 3, "D9-301", "T001"),
            ("CS201", "CS201-01", "2026.1", 55, "3", 4, 6, "B1-204", "T001"),
            ("CS301", "CS301-01", "2026.1", 60, "4", 7, 9, "D3-402", "T002"),
            ("CS401", "CS401-01", "2026.1", 50, "5", 1, 3, "D9-401", "T001"),
            ("CS405", "CS405-01", "2026.1", 45, "6", 7, 9, "B1-302", "T003"),
            ("CS305", "CS305-01", "2026.1", 50, "7", 2, 4, "D5-105", "T001"),
            ("CS410", "CS410-01", "2026.1", 40, "4", 1, 3, "D9-502", "T004"),
            ("CS402", "CS402-01", "2026.1", 55, "6", 1, 3, "D3-201", "T002"),
            # Học kỳ 2025.2 (đã hoàn thành — để có điểm tổng kết PASSED / FAILED)
            ("MI101", "MI101-01", "2025.2", 70, "2", 7, 9, "D3-101", "T004"),
            ("MI102", "MI102-01", "2025.2", 70, "4", 4, 6, "D3-102", "T003"),
            ("CS202", "CS202-01", "2025.2", 60, "5", 7, 9, "B1-105", "T002"),
        ]

        course_teacher_pairs = set()
        for cid, clsid, sem, cap, dow, sp, ep, room, tid in classes_spec:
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
            db.add(
                TeacherClass(
                    teacher_id=tid,
                    semester=sem,
                    class_id=clsid,
                    course_id=cid,
                )
            )
            course_teacher_pairs.add((cid, tid))
        for cid, tid in course_teacher_pairs:
            db.add(CourseTeacher(course_id=cid, teacher_id=tid))
        db.flush()

        # ── 10. Đăng ký học tập & Điểm số (Grade CHAR(1)) ────────────────────
        enrollments_spec = [
            # Sinh viên mẫu U004 (student1@ems.edu.vn): 5 lớp đang học kỳ 2026.1 + 3 lớp đã qua kỳ 2025.2
            ("MI101-01", "MI101", "U004", 8.5, 9.0, "A", "PASSED"),
            ("MI102-01", "MI102", "U004", 7.5, 8.0, "B", "PASSED"),
            ("CS202-01", "CS202", "U004", 8.0, 8.5, "A", "PASSED"),
            ("CS101-01", "CS101", "U004", 8.5, None, None, "STUDYING"),
            ("CS201-01", "CS201", "U004", 8.0, None, None, "STUDYING"),
            ("CS301-01", "CS301", "U004", 7.5, None, None, "STUDYING"),
            ("CS401-01", "CS401", "U004", 9.0, None, None, "STUDYING"),
            ("CS405-01", "CS405", "U004", None, None, None, "STUDYING"),
            # Sinh viên U005 (student2@ems.edu.vn)
            ("MI101-01", "MI101", "U005", 6.5, 7.0, "B", "PASSED"),
            ("MI102-01", "MI102", "U005", 3.5, 3.0, "F", "FAILED"),
            ("CS101-01", "CS101", "U005", 7.0, None, None, "STUDYING"),
            ("CS201-01", "CS201", "U005", 6.5, None, None, "STUDYING"),
            ("CS401-01", "CS401", "U005", 7.5, None, None, "STUDYING"),
            # Các sinh viên khác trong các lớp của T001, T002, T003, T004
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
        for clsid, cid, sid, mid, fin, grd, st in enrollments_spec:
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
        db.flush()

        # ── 11. Tài liệu học tập (DocumentName <= 50) ────────────────────────
        docs_spec = [
            ("DOC001", "Đề cương học phần Nhập môn Lập trình", "T001", "CS101", "CS101-01", "https://docs.python.org/3/tutorial/", None),
            ("DOC002", "Bài giảng Tuần 1-4: Ngôn ngữ Python cơ bản", "T001", "CS101", "CS101-01", "https://realpython.com/", datetime(2026, 12, 20, 23, 59)),
            ("DOC003", "Slide Cấu trúc Dữ liệu: Cây nhị phân & Đồ thị", "T001", "CS201", "CS201-01", "https://visualgo.net/en", datetime(2026, 12, 25, 23, 59)),
            ("DOC004", "Giáo trình Cơ sở Dữ liệu Quan hệ & SQL", "T002", "CS301", "CS301-01", "https://www.postgresql.org/docs/", None),
            ("DOC005", "Tài liệu React 18 & Thiết kế RESTful API", "T001", "CS401", "CS401-01", "https://react.dev/learn", datetime(2026, 12, 28, 23, 59)),
            ("DOC006", "Tổng quan Trí tuệ Nhân tạo & Tìm kiếm Heuristic", "T003", "CS405", "CS405-01", "https://aima.cs.berkeley.edu/", None),
            ("DOC007", "Hướng dẫn thực hành Wireshark & TCP/IP", "T001", "CS305", "CS305-01", "https://www.wireshark.org/docs/", None),
            ("DOC008", "Tài liệu Học máy cơ bản với Scikit-Learn", "T004", "CS410", "CS410-01", "https://scikit-learn.org/stable/", None),
        ]
        for did, dname, tid, cid, clsid, url, dl in docs_spec:
            assert len(dname) <= 50, dname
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
        db.flush()

        # ── 12. Bài tập & Bài nộp (AssignmentName <= 50) ─────────────────────
        assignments_spec = [
            ("ASG001", "Bài tập tuần 3: Xử lý mảng và chuỗi", datetime(2026, 11, 25, 23, 59), "CS101-01", "CS101", "T001", "2026.1", "https://github.com/topics/python-exercises"),
            ("ASG002", "Thực hành Cây tìm kiếm nhị phân AVL", datetime(2026, 12, 15, 23, 59), "CS201-01", "CS201", "T001", "2026.1", "https://visualgo.net/en/bst"),
            ("ASG003", "Thiết kế lược đồ CSDL Quản lý Thư viện", datetime(2026, 12, 18, 23, 59), "CS301-01", "CS301", "T002", "2026.1", "https://dbdiagram.io/"),
            ("ASG004", "Bài tập lớn: Xây dựng giao diện Web Quản lý", datetime(2026, 12, 22, 23, 59), "CS401-01", "CS401", "T001", "2026.1", "https://react.dev/"),
            ("ASG005", "Cài đặt thuật toán A* giải bài toán 8-Puzzle", datetime(2026, 12, 26, 23, 59), "CS405-01", "CS405", "T003", "2026.1", "https://aima.cs.berkeley.edu/"),
            ("ASG006", "Phân tích gói tin HTTP/DNS bằng Wireshark", datetime(2026, 12, 14, 17, 0), "CS305-01", "CS305", "T001", "2026.1", "https://www.wireshark.org/"),
        ]
        for aid, aname, dl, clsid, cid, tid, sem, url in assignments_spec:
            assert len(aname) <= 50, aname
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
        db.flush()

        reports_spec = [
            # ASG001 (đã qua hạn, đã chấm điểm)
            ("ASG001", "CS101-01", datetime(2026, 11, 24, 20, 15), "U004", "https://github.com/phamvanan/cs101-bt3", 9.0, "Code sạch, xử lý đầy đủ các trường hợp biên."),
            ("ASG001", "CS101-01", datetime(2026, 11, 25, 22, 40), "U005", "https://github.com/nguyenbinh/cs101-bt3", 7.5, "Đúng yêu cầu cơ bản, cần tối ưu vòng lặp."),
            ("ASG001", "CS101-01", datetime(2026, 11, 26, 9, 10), "U007", "https://github.com/trinhdung/cs101-bt3", 6.0, "Nộp muộn 1 ngày, thiếu kiểm tra dữ liệu rỗng."),
            ("ASG001", "CS101-01", datetime(2026, 11, 23, 18, 0), "U006", "https://github.com/hoangcuong/cs101-bt3", 9.5, "Hoàn thành xuất sắc."),
            # ASG002 (sắp tới hạn, một số SV đã nộp sớm chờ chấm)
            ("ASG002", "CS201-01", datetime(2026, 12, 5, 21, 30), "U004", "https://github.com/phamvanan/cs201-avl", None, None),
            ("ASG002", "CS201-01", datetime(2026, 12, 5, 19, 45), "U008", "https://github.com/lehoangnam/cs201-avl", 8.5, "Cài đặt phép xoay cây chuẩn xác."),
            # ASG004 (Lập trình Web — U004 đã nộp và được chấm)
            ("ASG004", "CS401-01", datetime(2026, 12, 6, 10, 0), "U004", "https://github.com/phamvanan/paradis-ui", 9.5, "Giao diện hiện đại, phân cấp rõ và chuẩn WCAG AA."),
            ("ASG004", "CS401-01", datetime(2026, 12, 6, 11, 15), "U006", "https://github.com/hoangcuong/web-project", None, None),
        ]
        for aid, clsid, sdate, sid, url, grd, fb in reports_spec:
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
        db.flush()

        # ── 13. Điểm danh chuyên cần (LessonReport) ──────────────────────────
        attendance_sessions = [
            # CS101-01 (3 buổi)
            ("CS101-01", "CS101", datetime(2026, 11, 16, 7, 30), "Buổi 1", [("U004", False, True), ("U005", False, True), ("U006", False, True), ("U007", False, False), ("U008", False, True), ("U009", True, False)]),
            ("CS101-01", "CS101", datetime(2026, 11, 23, 7, 30), "Buổi 2", [("U004", False, True), ("U005", False, True), ("U006", False, True), ("U007", True, False), ("U008", False, True), ("U009", False, False)]),
            ("CS101-01", "CS101", datetime(2026, 11, 30, 7, 30), "Buổi 3", [("U004", False, True), ("U005", True, False), ("U006", False, True), ("U007", False, True), ("U008", False, True), ("U009", True, False)]),
            # CS201-01 (3 buổi)
            ("CS201-01", "CS201", datetime(2026, 11, 17, 9, 50), "Buổi 1", [("U004", False, True), ("U005", False, True), ("U006", False, True), ("U008", False, True), ("U010", False, True)]),
            ("CS201-01", "CS201", datetime(2026, 11, 24, 9, 50), "Buổi 2", [("U004", True, False), ("U005", False, True), ("U006", False, True), ("U008", False, True), ("U010", False, True)]),
            ("CS201-01", "CS201", datetime(2026, 12, 1, 9, 50), "Buổi 3", [("U004", False, True), ("U005", False, True), ("U006", False, True), ("U008", False, True), ("U010", False, True)]),
            # CS401-01 (2 buổi)
            ("CS401-01", "CS401", datetime(2026, 11, 26, 7, 30), "Buổi 1", [("U004", False, True), ("U005", False, True), ("U006", False, True), ("U008", False, True), ("U011", False, False)]),
            ("CS401-01", "CS401", datetime(2026, 12, 3, 7, 30), "Buổi 2", [("U004", False, True), ("U005", False, True), ("U006", False, True), ("U008", True, False), ("U011", False, True)]),
        ]
        for clsid, cid, day_dt, lid, sv_rows in attendance_sessions:
            for sid, is_absent, sub_ok in sv_rows:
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
        db.flush()

        # ── 14. Nhật ký hoạt động & Nhật ký kỹ thuật ─────────────────────────
        report_logs_spec = [
            ("U001", "192.168.1.10", "Khởi tạo danh mục lớp học phần học kỳ 2026.1", datetime(2026, 12, 5, 8, 30)),
            ("U001", "192.168.1.10", "Phân công giảng viên TS. Trần Văn Giảng phụ trách lớp CS401-01", datetime(2026, 12, 5, 9, 15)),
            ("U002", "192.168.1.24", "Đăng tải tài liệu React 18 & Thiết kế RESTful API cho lớp CS401-01", datetime(2026, 12, 5, 14, 20)),
            ("U002", "192.168.1.24", "Thực hiện điểm danh Buổi 3 lớp CS201-01", datetime(2026, 12, 5, 16, 45)),
            ("U004", "10.0.12.48", "Nộp bài tập lớn: Xây dựng giao diện Web Quản lý (CS401-01)", datetime(2026, 12, 6, 10, 0)),
            ("U002", "192.168.1.24", "Chấm điểm bài tập lớn lớp CS401-01 cho sinh viên U004 (9.5/10)", datetime(2026, 12, 6, 11, 5)),
            ("U003", "192.168.1.31", "Cập nhật điểm giữa kỳ lớp CS301-01", datetime(2026, 12, 6, 13, 10)),
        ]
        for uid, ip, content, tlog in report_logs_spec:
            db.add(ReportLog(user_id=uid, ip=ip, content=content, time_log=tlog))

        system_logs_spec = [
            ("SYS001", "127.0.0.1", "INFO", "U001", "Khởi động dịch vụ API Paradis EMS v1.0.0 thành công", datetime(2026, 12, 5, 8, 0)),
            ("SYS002", "127.0.0.1", "INFO", "U001", "Đồng bộ cấu trúc bảng và chỉ mục PostgreSQL hoàn tất", datetime(2026, 12, 5, 8, 1)),
            ("SYS003", "10.0.18.92", "WARN", "U009", "Nhập sai mật khẩu đăng nhập 3 lần liên tiếp", datetime(2026, 12, 5, 21, 14)),
            ("SYS004", "192.168.1.24", "INFO", "U002", "Xuất báo cáo chuyên cần học kỳ 2026.1", datetime(2026, 12, 6, 9, 40)),
            ("SYS005", "10.0.22.11", "ERROR", "U007", "Liên kết bài nộp trả về mã trạng thái không hợp lệ khi kiểm tra tự động", datetime(2026, 12, 6, 10, 50)),
        ]
        for lid, ip, act, uid, content, tlog in system_logs_spec:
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

        db.commit()
        print("Hoàn tất seed dữ liệu mẫu đầy đủ cho Paradis EMS!")
        print("------------------------------------------------------------")
        print("Tài khoản đăng nhập thử nghiệm (Mật khẩu chung: Admin@123):")
        print("  - Quản trị viên : admin@ems.edu.vn")
        print("  - Giảng viên    : teacher1@ems.edu.vn (4 lớp HK 2026.1)")
        print("                    teacher2@ems.edu.vn | teacher3@ems.edu.vn | teacher4@ems.edu.vn")
        print("  - Sinh viên     : student1@ems.edu.vn (5 lớp HK 2026.1 + 3 lớp đã qua)")
        print("                    student2@ems.edu.vn ... student12@ems.edu.vn")
        print("------------------------------------------------------------")

    except Exception as exc:
        db.rollback()
        print(f"Lỗi khi seed dữ liệu: {exc}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    seed()
