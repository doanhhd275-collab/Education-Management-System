import { useState, useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";

const SIDEBAR_STORAGE_KEY = "paradis_sidebar_collapsed";

export default function Layout() {
  const location = useLocation();
  const [isCollapsed, setIsCollapsed] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
    } catch {
      return false;
    }
  });
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  // Tự đóng ngăn kéo mobile khi chuyển trang
  useEffect(() => {
    setIsMobileOpen(false);
  }, [location.pathname]);

  // Hỗ trợ đóng ngăn kéo mobile bằng phím Escape và khóa cuộn nền
  useEffect(() => {
    if (!isMobileOpen) return undefined;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setIsMobileOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isMobileOpen]);

  const handleToggleCollapse = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Bỏ qua lỗi ghi localStorage
      }
      return next;
    });
  };

  return (
    <div className={`app-layout ${isCollapsed ? "is-collapsed" : ""}`}>
      <a href="#main-content" className="skip-link">
        Bỏ qua điều hướng, đến nội dung chính
      </a>

      <div
        className={`sidebar-backdrop ${isMobileOpen ? "is-visible" : ""}`}
        onClick={() => setIsMobileOpen(false)}
        aria-hidden="true"
      />

      <Sidebar
        isCollapsed={isCollapsed}
        onToggleCollapse={handleToggleCollapse}
        isMobileOpen={isMobileOpen}
        onCloseMobile={() => setIsMobileOpen(false)}
      />

      <div className="main-content">
        <Topbar
          isMobileOpen={isMobileOpen}
          onOpenMobileMenu={() => setIsMobileOpen(true)}
        />

        <main id="main-content" className="page-container" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
