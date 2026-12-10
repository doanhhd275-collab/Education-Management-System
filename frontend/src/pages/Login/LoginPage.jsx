/**
 * Trang đăng nhập — Bố cục 2 cột (Thương hiệu Paradis + Form đăng nhập)
 *
 * Giữ nguyên luồng xác thực: xóa token cũ -> gọi /auth/login -> lưu ems_token
 * -> gọi /auth/me -> lưu ems_user -> window.location.replace('/dashboard').
 */
import { useState } from "react";
import {
  AlertCircle,
  Eye,
  EyeOff,
  GraduationCap,
  BookOpen,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { authApi } from "../../api";
import apiClient from "../../api/client";

const DEV_TEST_ACCOUNTS = [
  { role: "Quản trị viên", badge: "badge-admin",   email: "admin@ems.edu.vn" },
  { role: "Giảng viên",    badge: "badge-teacher", email: "teacher1@ems.edu.vn" },
  { role: "Sinh viên",     badge: "badge-student", email: "student1@ems.edu.vn" },
];

export default function LoginPage() {
  const [email, setEmail]               = useState("");
  const [password, setPassword]         = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError]               = useState("");
  const [loading, setLoading]           = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      // Bước 1: Xóa token cũ (nếu có) trước khi đăng nhập mới
      localStorage.removeItem("ems_token");
      localStorage.removeItem("ems_user");

      // Bước 2: Đăng nhập → lấy token
      const loginRes = await authApi.login(email, password);
      const token    = loginRes.data.access_token;

      // Bước 3: Lưu token vào localStorage VÀ gắn vào axios header
      localStorage.setItem("ems_token", token);
      apiClient.defaults.headers.common["Authorization"] = `Bearer ${token}`;

      // Bước 4: Lấy thông tin người dùng đầy đủ
      let user = { email, name: email, user_id: "", user_roles: [] };
      try {
        const meRes = await authApi.getMe();
        user = meRes.data;
      } catch (meErr) {
        console.warn("Lỗi /auth/me (dùng user tối giản):", meErr.message);
      }

      // Bước 5: Lưu vào localStorage
      localStorage.setItem("ems_user", JSON.stringify(user));

      // Bước 6: Chuyển hướng bằng window.location (full reload)
      window.location.replace("/dashboard");
    } catch (err) {
      console.error("Login error:", err.response?.status, err.message);
      const status = err.response?.status;
      if (status === 401 || status === 422) {
        setError("Email hoặc mật khẩu không đúng.");
      } else if (!err.response) {
        setError("Không kết nối được máy chủ. Vui lòng kiểm tra kết nối mạng hoặc dịch vụ hệ thống.");
      } else {
        setError(err.response?.data?.detail || "Đăng nhập thất bại. Vui lòng thử lại.");
      }
      setLoading(false);
    }
  };

  return (
    <div className="login-split-page">
      {/* Cột trái: Không gian thương hiệu Paradis */}
      <section className="login-showcase" aria-label="Giới thiệu hệ thống HUST Paradis">
        <div className="login-showcase-grid-bg" aria-hidden="true" />
        <div className="login-shape login-shape-1" aria-hidden="true" />
        <div className="login-shape login-shape-2" aria-hidden="true" />

        <div className="login-showcase-top">
          <div className="login-brand-badge">
            <div className="login-brand-emblem" aria-hidden="true">
              P
            </div>
            <div className="login-brand-text">
              <span className="login-brand-title">HUST Paradis</span>
              <span className="login-brand-caption">Hệ thống Quản lý Đào tạo Đại học</span>
            </div>
          </div>
        </div>

        <div className="login-showcase-center">
          <div className="login-eyebrow">
            <Sparkles size={14} aria-hidden="true" />
            <span>Cổng thông tin học vụ tập trung</span>
          </div>

          <h1 className="login-hero-heading">
            Kết nối quản trị đào tạo, giảng dạy và học tập trên một nền tảng.
          </h1>

          <p className="login-hero-desc">
            Đồng bộ chương trình đào tạo, thời khóa biểu, điểm danh và kết quả học tập
            minh bạch, trực quan cho toàn trường.
          </p>

          <div className="login-bento-cards">
            <div className="login-bento-item">
              <div className="login-bento-icon" aria-hidden="true">
                <ShieldCheck size={18} />
              </div>
              <div className="login-bento-title">Quản trị viên</div>
              <div className="login-bento-sub">Điều phối học phần, lớp học và nhân sự</div>
            </div>

            <div className="login-bento-item">
              <div className="login-bento-icon" aria-hidden="true">
                <BookOpen size={18} />
              </div>
              <div className="login-bento-title">Giảng viên</div>
              <div className="login-bento-sub">Theo dõi lịch dạy, điểm danh và chấm điểm</div>
            </div>

            <div className="login-bento-item">
              <div className="login-bento-icon" aria-hidden="true">
                <GraduationCap size={18} />
              </div>
              <div className="login-bento-title">Sinh viên</div>
              <div className="login-bento-sub">Đăng ký tín chỉ, xem GPA/CPA và nộp bài</div>
            </div>
          </div>
        </div>

        <div className="login-showcase-footer">
          <span>© HUST Paradis</span>
          <span>Chuẩn hóa quy trình đào tạo tín chỉ</span>
        </div>
      </section>

      {/* Cột phải: Form đăng nhập */}
      <main className="login-form-panel">
        <div className="login-form-box">
          <div className="login-form-header">
            <h2 className="login-form-title">Đăng nhập hệ thống</h2>
            <p className="login-form-subtitle">
              Nhập tài khoản email nhà trường cung cấp để tiếp tục.
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate>
            {error && (
              <div className="alert alert-error" role="alert" aria-live="assertive">
                <AlertCircle size={18} aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <div className="form-group">
              <label className="form-label" htmlFor="email">
                Email tài khoản
              </label>
              <input
                id="email"
                type="email"
                className="form-input"
                placeholder="ten.nguoidung@ems.edu.vn"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoFocus
                autoComplete="email"
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="password">
                Mật khẩu
              </label>
              <div className="form-input-group">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  className="form-input form-input-with-action"
                  placeholder="Nhập mật khẩu của bạn"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="form-input-action"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  title={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-lg login-submit-btn"
              disabled={loading}
            >
              {loading ? (
                <>
                  <span className="spinner spinner-sm spinner-on-brand" aria-hidden="true" />
                  <span>Đang xác thực...</span>
                </>
              ) : (
                "Đăng nhập"
              )}
            </button>
          </form>

          {import.meta.env.DEV && (
            <div className="login-dev-accounts" aria-label="Tài khoản thử nghiệm môi trường phát triển">
              <div className="login-dev-header">
                <span>Tài khoản thử nghiệm (chỉ hiện ở DEV)</span>
                <span className="badge badge-muted">Nhấn để điền</span>
              </div>

              <div className="login-dev-list">
                {DEV_TEST_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    className="login-dev-item"
                    onClick={() => {
                      setEmail(acc.email);
                      if (import.meta.env.VITE_DEV_DEMO_PASSWORD) {
                        setPassword(import.meta.env.VITE_DEV_DEMO_PASSWORD);
                      }
                      setError("");
                    }}
                  >
                    <span className={`badge ${acc.badge}`}>{acc.role}</span>
                    <span className="login-dev-email">{acc.email}</span>
                  </button>
                ))}
              </div>

              <div className="login-dev-pw">
                Mật khẩu lấy từ biến <code>SEED_DEFAULT_PASSWORD</code> (hoặc <code>VITE_DEV_DEMO_PASSWORD</code>)
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
