"""
tests/test_core_flows.py — Kiểm thử tích hợp các luồng CRUD nghiệp vụ cốt lõi của EMS.
"""


def test_admin_curriculum_and_course_crud_flow(client, seeded_accounts):
    """ADMIN tạo chương trình đào tạo, tạo môn học, gắn môn tiên quyết và gắn môn vào chương trình."""
    admin = seeded_accounts["admin_headers"]

    cur_resp = client.post(
        "/api/v1/curriculum",
        json={"program_id": "AI2026", "program_name": "Trí tuệ Nhân tạo"},
        headers=admin,
    )
    assert cur_resp.status_code == 201
    assert cur_resp.json()["program_id"] == "AI2026"

    c1 = client.post(
        "/api/v1/courses",
        json={"course_id": "CS101", "course_name": "Nhập môn Lập trình"},
        headers=admin,
    )
    c2 = client.post(
        "/api/v1/courses",
        json={"course_id": "CS201", "course_name": "Cấu trúc Dữ liệu"},
        headers=admin,
    )
    assert c1.status_code == 201
    assert c2.status_code == 201

    pre_resp = client.post(
        "/api/v1/courses/CS201/prerequisites",
        json={"course_id": "CS201", "prerequisite_course_id": "CS101"},
        headers=admin,
    )
    assert pre_resp.status_code == 201

    link_resp = client.post(
        "/api/v1/curriculum/AI2026/courses",
        json={"program_id": "AI2026", "course_id": "CS201"},
        headers=admin,
    )
    assert link_resp.status_code == 201

    detail = client.get("/api/v1/courses/CS201", headers=admin)
    assert detail.status_code == 200
    prereq_ids = [p["prerequisite_course_id"] for p in detail.json()["prerequisites"]]
    assert "CS101" in prereq_ids


def test_class_teacher_assignment_enrollment_capacity_and_grading_flow(client, seeded_accounts):
    """
    Luồng xuyên suốt:
    1. ADMIN tạo môn CS101, tạo lớp CS101-01 (sĩ số tối đa = 1) và phân công giảng viên T001.
    2. TEACHER xem thời khóa biểu thấy lớp được phân công.
    3. STUDENT U004 chặn đăng ký hộ U005 (403), tự đăng ký thành công (201), chặn đăng ký trùng (400).
    4. STUDENT U005 đăng ký vào lớp đã đầy (capacity=1) bị chặn (400).
    5. TEACHER nhập điểm cho U004 (PUT /api/v1/enrollments/CS101-01/U004) -> U004 xem được điểm PASSED.
    """
    admin = seeded_accounts["admin_headers"]
    teacher = seeded_accounts["teacher_headers"]
    st1 = seeded_accounts["student1_headers"]
    st2 = seeded_accounts["student2_headers"]

    assert (
        client.post(
            "/api/v1/courses",
            json={"course_id": "CS101", "course_name": "Nhập môn Lập trình"},
            headers=admin,
        ).status_code
        == 201
    )

    cls_resp = client.post(
        "/api/v1/classes",
        json={
            "course_id": "CS101",
            "class_id": "CS101-01",
            "semester": "2026.1",
            "capacity": 1,
            "day_of_week": "2",
            "start_period": 1,
            "end_period": 3,
        },
        headers=admin,
    )
    assert cls_resp.status_code == 201

    assign_tc = client.post(
        "/api/v1/classes/CS101/CS101-01/teachers",
        json={
            "teacher_id": "T001",
            "semester": "2026.1",
            "class_id": "CS101-01",
            "course_id": "CS101",
        },
        headers=admin,
    )
    assert assign_tc.status_code == 201

    tt_teacher = client.get("/api/v1/classes/timetable/teacher", headers=teacher)
    assert tt_teacher.status_code == 200
    assert any(item["class_id"] == "CS101-01" for item in tt_teacher.json())

    # U004 không được phép đăng ký hộ U005
    forbid_other = client.post(
        "/api/v1/enrollments",
        json={"class_id": "CS101-01", "course_id": "CS101", "student_id": "U005"},
        headers=st1,
    )
    assert forbid_other.status_code == 403

    # U004 tự đăng ký hợp lệ
    enr_ok = client.post(
        "/api/v1/enrollments",
        json={"class_id": "CS101-01", "course_id": "CS101", "student_id": "U004"},
        headers=st1,
    )
    assert enr_ok.status_code == 201
    assert enr_ok.json()["status"] == "STUDYING"

    # Đăng ký trùng bị từ chối
    enr_dup = client.post(
        "/api/v1/enrollments",
        json={"class_id": "CS101-01", "course_id": "CS101", "student_id": "U004"},
        headers=st1,
    )
    assert enr_dup.status_code == 400

    # Lớp capacity=1 đã đầy -> U005 bị từ chối
    enr_full = client.post(
        "/api/v1/enrollments",
        json={"class_id": "CS101-01", "course_id": "CS101", "student_id": "U005"},
        headers=st2,
    )
    assert enr_full.status_code == 400

    # Giảng viên nhập điểm tổng kết cho U004
    grade_resp = client.put(
        "/api/v1/enrollments/CS101-01/U004",
        json={
            "midterm_score": 8.5,
            "final_term_score": 9.0,
            "grade": "A",
            "status": "PASSED",
        },
        headers=teacher,
    )
    assert grade_resp.status_code == 200
    assert grade_resp.json()["grade"] == "A"

    # U004 tra cứu danh sách đăng ký của mình
    my_enr = client.get("/api/v1/enrollments", headers=st1)
    assert my_enr.status_code == 200
    assert len(my_enr.json()) == 1
    assert my_enr.json()[0]["final_term_score"] == 9.0

    # U005 không nhìn thấy enrollment của U004
    st2_enr = client.get("/api/v1/enrollments", headers=st2)
    assert st2_enr.status_code == 200
    assert st2_enr.json() == []


def test_assignment_submission_and_teacher_grading_flow(client, seeded_accounts):
    """Luồng tạo bài tập (TEACHER) -> nộp bài qua link (STUDENT) -> chấm điểm bài nộp (TEACHER)."""
    admin = seeded_accounts["admin_headers"]
    teacher = seeded_accounts["teacher_headers"]
    st1 = seeded_accounts["student1_headers"]

    client.post("/api/v1/courses", json={"course_id": "CS401", "course_name": "Lập trình Web"}, headers=admin)
    client.post(
        "/api/v1/classes",
        json={"course_id": "CS401", "class_id": "CS401-01", "semester": "2026.1", "capacity": 30},
        headers=admin,
    )
    client.post(
        "/api/v1/classes/CS401/CS401-01/teachers",
        json={"teacher_id": "T001", "semester": "2026.1", "class_id": "CS401-01", "course_id": "CS401"},
        headers=admin,
    )

    asg_resp = client.post(
        "/api/v1/assignments",
        json={
            "assignment_id": "ASG01",
            "assignment_name": "Thiết kế REST API chuẩn",
            "deadline": "2026-12-30T23:59:00",
            "class_id": "CS401-01",
            "course_id": "CS401",
            "teacher_id": "T001",
            "semester": "2026.1",
            "link_url": "https://example.edu/spec",
        },
        headers=teacher,
    )
    assert asg_resp.status_code == 201

    sub_resp = client.post(
        "/api/v1/assignments/ASG01/submit",
        json={
            "assignment_id": "ASG01",
            "student_id": "U004",
            "class_id": "CS401-01",
            "link_url": "https://github.com/student1/ems-hw1",
        },
        headers=st1,
    )
    assert sub_resp.status_code == 201
    assert sub_resp.json()["is_late"] is False

    grade_sub = client.put(
        "/api/v1/assignments/ASG01/reports/U004/grade",
        json={"grade": 9.5, "feedback": "Kiến trúc rõ ràng, đầy đủ test"},
        headers=teacher,
    )
    assert grade_sub.status_code == 200
    assert grade_sub.json()["grade"] == 9.5

    my_subs = client.get("/api/v1/assignments/my-submissions", headers=st1)
    assert my_subs.status_code == 200
    assert len(my_subs.json()) == 1
    assert my_subs.json()[0]["grade"] == 9.5
