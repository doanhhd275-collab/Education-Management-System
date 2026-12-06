import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import {
  LayoutDashboard,
  User,
  Calendar,
  Users,
  GraduationCap,
  UserCog,
  BookOpen,
  Library,
  School,
  UserCheck,
  PenTool,
  CheckSquare,
  FileText,
  ClipboardList,
  Settings,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from "lucide-react";

const NAV_CONFIG = [
  {
    title: "Chính",
    items: [
      { path: "/dashboard", label: "Tổng quan", icon: LayoutDashboard },
      { path: "/profile", label: "Hồ sơ cá nhân", icon: User },
      { path: "/timetable", label: "Thời khóa biểu", icon: Calendar },
    ],
  },
  {
    title: "Quản lý",
    items: [
      { path: "/users", label: "Quản lý người dùng", roles: ["ADMIN"], icon: Users },
      { path: "/students", label: "Quản lý sinh viên", roles: ["ADMIN", "TEACHER"], icon: GraduationCap },
      { path: "/teachers", label: "Quản lý giảng viên", roles: ["ADMIN"], icon: UserCog },
    ],
  },
  {
    title: "Học tập",
    items: [
      { path: "/curriculum", label: "Chương trình đào tạo", icon: BookOpen },
      { path: "/courses", label: "Môn học", icon: Library },
      { path: "/classes", label: "Lớp học", icon: School },
      { path: "/enrollments", label: "Đăng ký học tập", roles: ["STUDENT", "ADMIN"], icon: UserCheck },
    ],
  },
  {
    title: "Đánh giá & Theo dõi",
    items: [
      { path: "/grading", label: "Nhập điểm", roles: ["TEACHER"], icon: PenTool },
      { path: "/grading", label: "Bảng điểm", roles: ["ADMIN"], icon: PenTool },
      { path: "/attendance", label: "Điểm danh", roles: ["ADMIN", "TEACHER", "STUDENT"], icon: CheckSquare },
    ],
  },
  {
    title: "Tài nguyên",
    items: [
      { path: "/documents", label: "Tài liệu học tập", icon: FileText },
      { path: "/assignments", label: "Bài tập", icon: ClipboardList },
    ],
  },
  {
    title: "Hệ thống",
    items: [
      { path: "/logs", label: "Nhật ký hệ thống", roles: ["ADMIN"], icon: Settings },
    ],
  },
];

export default function Sidebar({
  isCollapsed,
  onToggleCollapse,
  isMobileOpen,
  onCloseMobile,
}) {
  const { user, hasRole, logout } = useAuth();

  const displayName = user?.name || user?.email || "Người dùng";
  const userInitial = displayName.trim().charAt(0).toUpperCase() || "N";

  let displayRole = "Người dùng";
  if (hasRole("ADMIN")) displayRole = "Quản trị viên";
  else if (hasRole("TEACHER")) displayRole = "Giảng viên";
  else if (hasRole("STUDENT")) displayRole = "Sinh viên";

  return (
    <aside
      id="app-sidebar"
      className={`sidebar ${isMobileOpen ? "is-mobile-open" : ""}`}
      aria-label="Điều hướng chính"
    >
      <div className="sidebar-header">
        <Link to="/dashboard" className="sidebar-brand" onClick={onCloseMobile}>
          <div className="sidebar-logo-mark" aria-hidden="true">
            P
          </div>
          <div className="sidebar-brand-copy">
            <span className="sidebar-brand-name">HUST Paradis</span>
            <span className="sidebar-brand-sub">Quản lý đào tạo đại học</span>
          </div>
        </Link>

        <button
          type="button"
          className="sidebar-icon-btn sidebar-collapse-desktop"
          onClick={onToggleCollapse}
          aria-label={isCollapsed ? "Mở rộng thanh điều hướng" : "Thu gọn thanh điều hướng"}
          title={isCollapsed ? "Mở rộng thanh điều hướng" : "Thu gọn thanh điều hướng"}
        >
          {isCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
        </button>

        <button
          type="button"
          className="sidebar-icon-btn sidebar-close-mobile"
          onClick={onCloseMobile}
          aria-label="Đóng menu điều hướng"
        >
          <X size={20} />
        </button>
      </div>

      <nav className="sidebar-nav" aria-label="Danh mục chức năng">
        {NAV_CONFIG.map((section) => {
          const visibleItems = section.items.filter((item) => {
            if (!item.roles) return true;
            return item.roles.some((role) => hasRole(role));
          });

          if (visibleItems.length === 0) return null;

          return (
            <div key={section.title} className="nav-section">
              <div className="nav-section-title">{section.title}</div>
              {visibleItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={`${item.path}-${item.label}`}
                    to={item.path}
                    onClick={onCloseMobile}
                    title={isCollapsed ? item.label : undefined}
                    aria-label={item.label}
                    className={({ isActive }) =>
                      `nav-item ${isActive ? "active" : ""}`
                    }
                  >
                    <Icon size={18} strokeWidth={2} aria-hidden="true" />
                    <span className="nav-item-label">{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        <Link
          to="/profile"
          onClick={onCloseMobile}
          className="sidebar-user-card"
          title={`${displayName} — ${displayRole}`}
        >
          <div className="sidebar-user-avatar" aria-hidden="true">
            {userInitial}
          </div>
          <div className="sidebar-user-info">
            <div className="sidebar-user-name">{displayName}</div>
            <div className="sidebar-user-role">{displayRole}</div>
          </div>
        </Link>

        <button
          type="button"
          className="sidebar-logout-btn"
          onClick={logout}
          title={isCollapsed ? "Đăng xuất" : undefined}
          aria-label="Đăng xuất"
        >
          <LogOut size={16} aria-hidden="true" />
          <span className="sidebar-logout-label">Đăng xuất</span>
        </button>
      </div>
    </aside>
  );
}
