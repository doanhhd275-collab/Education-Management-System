"""
tests/test_auth_rbac.py — Kiểm thử Đăng nhập JWT, xác thực token và phân quyền RBAC.
"""


def test_login_success_and_get_me(client, seeded_accounts):
    """Đăng nhập hợp lệ trả về Bearer JWT và gọi được GET /api/v1/auth/me."""
    login_resp = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@ems.edu.vn", "password": seeded_accounts["password"]},
    )
    assert login_resp.status_code == 200
    body = login_resp.json()
    assert "access_token" in body
    assert body["token_type"] == "bearer"

    me_resp = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {body['access_token']}"},
    )
    assert me_resp.status_code == 200
    me_data = me_resp.json()
    assert me_data["user_id"] == "U001"
    assert me_data["email"] == "admin@ems.edu.vn"
    assert any(r["role_id"] == "ADMIN" for r in me_data["user_roles"])


def test_login_wrong_password_or_unknown_email_returns_401(client, seeded_accounts):
    """Sai mật khẩu hoặc email không tồn tại đều trả 401 Unauthorized."""
    bad_pw = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@ems.edu.vn", "password": "WrongPassword!"},
    )
    assert bad_pw.status_code == 401

    unknown = client.post(
        "/api/v1/auth/login",
        json={"email": "nobody@ems.edu.vn", "password": seeded_accounts["password"]},
    )
    assert unknown.status_code == 401


def test_protected_route_missing_or_tampered_token_returns_401(client):
    """Thiếu Authorization header hoặc token giả mạo bị từ chối với 401."""
    no_token = client.get("/api/v1/auth/me")
    assert no_token.status_code == 401

    tampered = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": "Bearer invalid.jwt.signature"},
    )
    assert tampered.status_code == 401


def test_rbac_student_cannot_access_admin_endpoints(client, seeded_accounts):
    """Tài khoản STUDENT bị chặn (403 Forbidden) khi gọi các API đặc quyền của ADMIN."""
    st_headers = seeded_accounts["student1_headers"]

    assert client.get("/api/v1/users", headers=st_headers).status_code == 403
    assert (
        client.post(
            "/api/v1/courses",
            json={"course_id": "CS999", "course_name": "Môn Trái Phép"},
            headers=st_headers,
        ).status_code
        == 403
    )
    assert client.get("/api/v1/logs/system", headers=st_headers).status_code == 403


def test_user_profile_isolation(client, seeded_accounts):
    """Sinh viên chỉ xem được hồ sơ của chính mình; xem hồ sơ người khác nhận 403, ADMIN xem được tất cả."""
    st1 = seeded_accounts["student1_headers"]
    admin = seeded_accounts["admin_headers"]

    own_resp = client.get("/api/v1/users/U004", headers=st1)
    assert own_resp.status_code == 200
    assert own_resp.json()["user_id"] == "U004"

    other_resp = client.get("/api/v1/users/U005", headers=st1)
    assert other_resp.status_code == 403

    admin_view = client.get("/api/v1/users/U005", headers=admin)
    assert admin_view.status_code == 200
