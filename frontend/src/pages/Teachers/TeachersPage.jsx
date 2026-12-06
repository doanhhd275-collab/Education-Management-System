/**
 * TeachersPage — Trang Quản lý giảng viên
 * Tra cứu danh sách giảng viên và xem chi tiết các lớp học phần đang phụ trách.
 */
import { useState, useEffect, useCallback } from "react";
import { UserCog, Search, Eye, School, X } from "lucide-react";
import { teachersApi } from "../../api";
import { useAuth } from "../../context/AuthContext";
import { PageHeader, DataTable, Modal, EmptyState } from "../../components/UI";

function TeacherDetailModal({ teacher, onClose }) {
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    teachersApi
      .getClasses(teacher.teacher_id)
      .then((res) => {
        if (!cancelled) {
          setClasses(Array.isArray(res.data) ? res.data : []);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [teacher.teacher_id]);

  return (
    <Modal
      open
      title="Thông tin giảng viên"
      subtitle={`Mã giảng viên: ${teacher.teacher_id}`}
      onClose={onClose}
      footer={
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          Đóng
        </button>
      }
    >
      <div className="form-grid-2">
        <div className="form-group">
          <span className="form-label">Họ và tên</span>
          <input
            className="form-input is-readonly"
            value={teacher.user?.name || "Chưa cập nhật"}
            readOnly
          />
        </div>
        <div className="form-group">
          <span className="form-label">Mã tài khoản</span>
          <input
            className="form-input is-readonly font-mono"
            value={teacher.user_id || "—"}
            readOnly
          />
        </div>
        <div className="form-group">
          <span className="form-label">Email liên hệ</span>
          <input
            className="form-input is-readonly"
            value={teacher.user?.email || "—"}
            readOnly
          />
        </div>
        <div className="form-group">
          <span className="form-label">Số điện thoại</span>
          <input
            className="form-input is-readonly"
            value={teacher.user?.contact || "Chưa cập nhật"}
            readOnly
          />
        </div>
      </div>

      <div className="form-section-divider">
        <div className="form-section-title">
          <School size={14} aria-hidden="true" />
          <span>Lớp học phần phụ trách ({classes.length})</span>
        </div>

        {loading ? (
          <div className="context-banner" role="status">
            <span className="spinner spinner-sm" aria-hidden="true" />
            <span>Đang tải danh sách lớp giảng dạy...</span>
          </div>
        ) : classes.length === 0 ? (
          <EmptyState
            icon={School}
            title="Chưa phụ trách lớp học phần nào"
            description="Giảng viên này hiện chưa được phân công lớp giảng dạy."
            compact
          />
        ) : (
          <div className="prereq-list">
            {classes.map((cls) => (
              <div
                key={`${cls.course_id}-${cls.class_id}-${cls.semester || ""}`}
                className="prereq-row"
              >
                <div className="form-actions">
                  <span className="badge badge-primary font-mono">
                    {cls.class_id}
                  </span>
                  <span className="code-chip">{cls.course_id}</span>
                </div>
                {cls.semester && (
                  <span className="badge badge-indigo">Kỳ {cls.semester}</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}

export default function TeachersPage() {
  const { isAdmin } = useAuth();
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [detailTarget, setDetailTarget] = useState(null);

  const loadTeachers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await teachersApi.list(1, 100);
      setTeachers(Array.isArray(res.data) ? res.data : []);
    } catch {
      setError("Không thể tải danh sách giảng viên.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTeachers();
  }, [loadTeachers]);

  const filtered = teachers.filter((t) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      t.user?.name?.toLowerCase().includes(q) ||
      t.user?.email?.toLowerCase().includes(q) ||
      t.teacher_id?.toLowerCase().includes(q) ||
      t.user_id?.toLowerCase().includes(q)
    );
  });

  const columns = [
    {
      key: "teacher_id",
      header: "Mã giảng viên",
      render: (t) => (
        <span className="badge badge-indigo font-mono">{t.teacher_id}</span>
      ),
    },
    {
      key: "name",
      header: "Họ và tên",
      render: (t) => (
        <span className="table-cell-title">{t.user?.name || "—"}</span>
      ),
    },
    {
      key: "email",
      header: "Email",
      render: (t) => t.user?.email || <span className="text-muted">—</span>,
    },
    {
      key: "contact",
      header: "Số điện thoại",
      render: (t) => t.user?.contact || <span className="text-muted">—</span>,
    },
  ];

  if (isAdmin) {
    columns.push({
      key: "actions",
      header: "Thao tác",
      align: "right",
      render: (t) => (
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => setDetailTarget(t)}
        >
          <Eye size={14} aria-hidden="true" />
          <span>Xem chi tiết</span>
        </button>
      ),
    });
  }

  return (
    <div>
      <PageHeader
        title="Quản lý giảng viên"
        subtitle="Danh mục đội ngũ giảng viên và thông tin phân công giảng dạy"
        badge={
          <span className="badge badge-muted">{filtered.length} giảng viên</span>
        }
      />

      <div className="toolbar">
        <div className="toolbar-group">
          <div className="toolbar-search">
            <Search className="search-icon" size={16} aria-hidden="true" />
            <input
              type="search"
              className="form-input"
              placeholder="Tìm theo tên giảng viên, mã GV hoặc email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Tìm kiếm giảng viên"
            />
          </div>

          {search && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setSearch("")}
            >
              <X size={14} aria-hidden="true" />
              <span>Xóa tìm kiếm</span>
            </button>
          )}
        </div>
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        rowKey="teacher_id"
        loading={loading}
        loadingText="Đang tải danh sách giảng viên..."
        error={error}
        onRetry={loadTeachers}
        emptyIcon={UserCog}
        emptyTitle={
          search
            ? "Không tìm thấy giảng viên phù hợp"
            : "Chưa có hồ sơ giảng viên nào"
        }
        emptyDescription={
          search
            ? "Thử thay đổi từ khóa tìm kiếm."
            : "Hồ sơ giảng viên được khởi tạo khi cấp tài khoản vai trò Giảng viên."
        }
      />

      {detailTarget && (
        <TeacherDetailModal
          teacher={detailTarget}
          onClose={() => setDetailTarget(null)}
        />
      )}
    </div>
  );
}
