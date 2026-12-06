/**
 * ProtectedRoute — Bảo vệ route cần đăng nhập hoặc phân quyền theo vai trò.
 */
import { Navigate } from "react-router-dom";
import { ShieldOff } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import EmptyState from "./UI/EmptyState";

export default function ProtectedRoute({ children, roles = [] }) {
  const { isLoggedIn, hasRole, loading } = useAuth();

  if (loading) {
    return (
      <div className="auth-boot-screen" role="status" aria-live="polite">
        <span className="spinner" aria-hidden="true" />
        <span>Đang tải phiên làm việc...</span>
      </div>
    );
  }

  if (!isLoggedIn) {
    return <Navigate to="/login" replace />;
  }

  if (roles.length > 0 && !roles.some((r) => hasRole(r))) {
    return (
      <div className="forbidden-wrap">
        <EmptyState
          icon={ShieldOff}
          title="Không có quyền truy cập"
          description="Tài khoản của bạn không được cấp quyền truy cập phân hệ này."
        />
      </div>
    );
  }

  return children;
}
