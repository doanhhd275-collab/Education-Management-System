/**
 * ProfilePage — Trang Hồ sơ cá nhân
 * Hiển thị thông tin định danh tài khoản và hồ sơ học vụ / giảng dạy tương ứng với vai trò.
 */
import { useState, useEffect } from "react";
import { ShieldCheck, GraduationCap, BookOpen } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { studentsApi, teachersApi } from "../../api";
import { PageHeader } from "../../components/UI";

const ROLE_LABELS = {
  ADMIN: "Quản trị viên",
  TEACHER: "Giảng viên",
  STUDENT: "Sinh viên",
};

const ROLE_BADGES = {
  ADMIN: "badge-admin",
  TEACHER: "badge-teacher",
  STUDENT: "badge-student",
};

export default function ProfilePage() {
  const { user, roles, isStudent, isTeacher } = useAuth();
  const [studentProfile, setStudentProfile] = useState(null);
  const [teacherProfile, setTeacherProfile] = useState(null);

  useEffect(() => {
    let cancelled = false;
    if (!user?.user_id) return undefined;

    if (isStudent) {
      studentsApi
        .getById(user.user_id)
        .then((res) => {
          if (!cancelled) setStudentProfile(res.data);
        })
        .catch(() => {});
    } else if (isTeacher) {
      teachersApi
        .getMyInfo()
        .then((res) => {
          if (!cancelled) setTeacherProfile(res.data);
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
    };
  }, [user?.user_id, isStudent, isTeacher]);

  if (!user) return null;

  const displayName = user.name || user.email || "Người dùng";
  const initial = displayName.trim().charAt(0).toUpperCase() || "P";

  return (
    <div>
      <PageHeader
        title="Hồ sơ cá nhân"
        subtitle="Thông tin tài khoản định danh và phân quyền trên hệ thống HUST Paradis"
      />

      <div className="profile-grid">
        {/* Cột trái: Thẻ nhận diện tài khoản */}
        <section className="profile-summary-card" aria-label="Tóm tắt tài khoản">
          <div className="profile-cover" aria-hidden="true" />
          <div className="profile-summary-body">
            <div className="profile-avatar-xl" aria-hidden="true">
              {initial}
            </div>
            <h2 className="profile-name">{displayName}</h2>
            <p className="profile-email">{user.email}</p>

            <div className="profile-roles">
              {roles.length > 0 ? (
                roles.map((r) => (
                  <span
                    key={r}
                    className={`badge ${ROLE_BADGES[r] || "badge-muted"}`}
                  >
                    <ShieldCheck size={12} aria-hidden="true" />
                    <span>{ROLE_LABELS[r] || r}</span>
                  </span>
                ))
              ) : (
                <span className="badge badge-muted">Người dùng</span>
              )}
            </div>
          </div>
        </section>

        {/* Cột phải: Chi tiết thông tin cá nhân */}
        <section className="card" aria-label="Thông tin chi tiết">
          <div className="card-header">
            <div className="card-title-group">
              <h2 className="card-title">Thông tin định danh</h2>
              <span className="card-subtitle">
                Dữ liệu tài khoản được quản lý bởi Phòng Đào tạo
              </span>
            </div>
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="profile-user-id">
                Mã tài khoản
              </label>
              <input
                id="profile-user-id"
                className="form-input is-readonly font-mono"
                value={user.user_id || "—"}
                readOnly
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="profile-fullname">
                Họ và tên
              </label>
              <input
                id="profile-fullname"
                className="form-input is-readonly"
                value={user.name || "Chưa cập nhật"}
                readOnly
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="profile-email">
                Email nhà trường
              </label>
              <input
                id="profile-email"
                className="form-input is-readonly"
                value={user.email || "—"}
                readOnly
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="profile-contact">
                Số điện thoại liên hệ
              </label>
              <input
                id="profile-contact"
                className="form-input is-readonly"
                value={user.contact || "Chưa cập nhật"}
                readOnly
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="profile-birth">
                Ngày sinh
              </label>
              <input
                id="profile-birth"
                className="form-input is-readonly"
                value={
                  user.birth
                    ? new Date(user.birth).toLocaleDateString("vi-VN")
                    : "Chưa cập nhật"
                }
                readOnly
              />
            </div>

            {teacherProfile?.teacher_id && (
              <div className="form-group">
                <label className="form-label" htmlFor="profile-teacher-id">
                  Mã giảng viên
                </label>
                <input
                  id="profile-teacher-id"
                  className="form-input is-readonly font-mono"
                  value={teacherProfile.teacher_id}
                  readOnly
                />
              </div>
            )}
          </div>

          {studentProfile && (
            <div className="form-section-divider">
              <div className="form-section-title">
                <GraduationCap size={14} aria-hidden="true" />
                <span>Thông tin học vụ sinh viên</span>
              </div>

              <div className="form-grid-3">
                <div className="form-group">
                  <label className="form-label" htmlFor="profile-program">
                    Chương trình đào tạo
                  </label>
                  <input
                    id="profile-program"
                    className="form-input is-readonly font-mono"
                    value={studentProfile.program_id || "Chưa phân ngành"}
                    readOnly
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="profile-gpa">
                    GPA / CPA
                  </label>
                  <input
                    id="profile-gpa"
                    className="form-input is-readonly"
                    value={`${
                      (studentProfile.GPA ?? studentProfile.gpa) != null
                        ? Number(studentProfile.GPA ?? studentProfile.gpa).toFixed(2)
                        : "—"
                    } / ${
                      (studentProfile.CPA ?? studentProfile.cpa) != null
                        ? Number(studentProfile.CPA ?? studentProfile.cpa).toFixed(2)
                        : "—"
                    }`}
                    readOnly
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="profile-warning">
                    Trạng thái học vụ
                  </label>
                  <input
                    id="profile-warning"
                    className="form-input is-readonly"
                    value={
                      studentProfile.warning_level ??
                      studentProfile.warning ??
                      "Bình thường"
                    }
                    readOnly
                  />
                </div>
              </div>
            </div>
          )}

          {teacherProfile && !studentProfile && (
            <div className="context-banner">
              <BookOpen size={15} aria-hidden="true" />
              <span>
                Tài khoản giảng viên được phân quyền nhập điểm, điểm danh và đăng tải học liệu cho các lớp phụ trách.
              </span>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
