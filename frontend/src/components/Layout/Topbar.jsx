import { Link, useLocation } from "react-router-dom";
import { Menu } from "lucide-react";
import { useAuth } from "../../context/AuthContext";

const PAGE_TITLES = {
  "/dashboard":   "Tổng quan",
  "/profile":     "Hồ sơ cá nhân",
  "/timetable":   "Thời khóa biểu",
  "/users":       "Quản lý người dùng",
  "/students":    "Quản lý sinh viên",
  "/teachers":    "Quản lý giảng viên",
  "/curriculum":  "Chương trình đào tạo",
  "/courses":     "Môn học",
  "/classes":     "Lớp học",
  "/enrollments": "Đăng ký học tập",
  "/grading":     "Nhập điểm",
  "/attendance":  "Điểm danh",
  "/documents":   "Tài liệu học tập",
  "/assignments": "Bài tập",
  "/logs":        "Nhật ký hệ thống",
};

export default function Topbar({ isMobileOpen, onOpenMobileMenu }) {
  const location = useLocation();
  const { user, isAdmin, isTeacher, isStudent } = useAuth();

  let pageTitle =
    Object.entries(PAGE_TITLES).find(([path]) =>
      location.pathname.startsWith(path)
    )?.[1] || "HUST Paradis";

  if (location.pathname.startsWith("/grading") && !isTeacher) {
    pageTitle = "Bảng điểm";
  }

  let roleLabel = "Người dùng";
  let roleBadgeClass = "badge-muted";
  if (isAdmin) {
    roleLabel = "Quản trị viên";
    roleBadgeClass = "badge-admin";
  } else if (isTeacher) {
    roleLabel = "Giảng viên";
    roleBadgeClass = "badge-teacher";
  } else if (isStudent) {
    roleLabel = "Sinh viên";
    roleBadgeClass = "badge-student";
  }

  const displayName = user?.name || user?.email || "Tài khoản";
  const initial = displayName.trim().charAt(0).toUpperCase() || "P";

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="topbar-menu-btn"
          onClick={onOpenMobileMenu}
          aria-label="Mở menu điều hướng"
          aria-expanded={isMobileOpen}
          aria-controls="app-sidebar"
        >
          <Menu size={20} />
        </button>

        <div className="topbar-breadcrumb">
          <span className="topbar-app-label">HUST Paradis</span>
          <span className="topbar-sep" aria-hidden="true">/</span>
          <h1 className="topbar-title">{pageTitle}</h1>
        </div>
      </div>

      <div className="topbar-actions">
        <span className={`badge ${roleBadgeClass}`}>{roleLabel}</span>

        <Link
          to="/profile"
          className="topbar-profile-link"
          title="Xem hồ sơ cá nhân"
          aria-label={`Hồ sơ cá nhân: ${displayName}`}
        >
          <span className="topbar-profile-avatar" aria-hidden="true">
            {initial}
          </span>
          <span className="topbar-profile-name">{displayName}</span>
        </Link>
      </div>
    </header>
  );
}
