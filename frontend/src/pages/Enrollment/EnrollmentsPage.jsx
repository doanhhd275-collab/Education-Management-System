/**
 * Trang Đăng ký học tập (EnrollmentsPage)
 * - Sinh viên: Xem kết quả & các lớp đã đăng ký, đăng ký lớp học phần mới
 * - Quản trị viên: Theo dõi toàn bộ danh sách đăng ký học tập
 * - Giảng viên: Cập nhật điểm thành phần và xếp loại
 */
import { useState, useEffect, useCallback } from "react";
import {
  UserCheck,
  Plus,
  PenTool,
  Search,
  Save,
  AlertCircle,
  X,
} from "lucide-react";
import { enrollmentsApi, classesApi } from "../../api";
import { useAuth } from "../../context/AuthContext";
import { PageHeader, DataTable, Modal, useToast } from "../../components/UI";

/* ── Modal Đăng ký lớp học phần mới (Sinh viên) ────────────────── */
function EnrollModal({ onClose, onEnrolled, studentId }) {
  const toast = useToast();
  const [availableClasses, setAvailableClasses] = useState([]);
  const [selectedClass, setSelectedClass] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [fetchingClasses, setFetchingClasses] = useState(true);

  useEffect(() => {
    classesApi
      .list(null, null, 1, 100)
      .then((r) => setAvailableClasses(Array.isArray(r.data) ? r.data : []))
      .catch(() => setError("Không thể tải danh sách lớp học phần mở đăng ký."))
      .finally(() => setFetchingClasses(false));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedClass) {
      setError("Vui lòng chọn một lớp học phần để đăng ký.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      await enrollmentsApi.enroll({
        class_id: selectedClass.class_id,
        course_id: selectedClass.course_id,
        student_id: studentId,
      });
      toast.success(`Đăng ký thành công lớp ${selectedClass.class_id}.`);
      onEnrolled();
      onClose();
    } catch (err) {
      setError(err.response?.data?.detail || "Đăng ký lớp học thất bại.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open
      title="Đăng ký lớp học phần"
      subtitle="Chọn lớp học phần đang mở trong học kỳ để đăng ký tín chỉ"
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            disabled={loading}
          >
            Hủy
          </button>
          <button
            type="submit"
            form="enroll-form"
            className="btn btn-primary"
            disabled={loading || fetchingClasses || availableClasses.length === 0}
          >
            {loading ? "Đang đăng ký..." : "Xác nhận đăng ký"}
          </button>
        </>
      }
    >
      {error && (
        <div className="alert alert-error" role="alert">
          <AlertCircle size={18} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <form id="enroll-form" onSubmit={handleSubmit}>
        <div className="form-group">
          <label className="form-label" htmlFor="enroll-class-select">
            Chọn lớp học phần *
          </label>
          {fetchingClasses ? (
            <div className="context-banner" role="status">
              <span className="spinner spinner-sm" aria-hidden="true" />
              <span>Đang tải danh sách lớp học phần...</span>
            </div>
          ) : availableClasses.length === 0 ? (
            <div className="context-banner">
              Hiện chưa có lớp học phần nào mở đăng ký. Vui lòng liên hệ Phòng Đào tạo.
            </div>
          ) : (
            <select
              id="enroll-class-select"
              className="form-select"
              required
              onChange={(e) => {
                const cls = availableClasses.find(
                  (c) => `${c.course_id}__${c.class_id}` === e.target.value
                );
                setSelectedClass(cls || null);
              }}
            >
              <option value="">Chọn lớp học phần</option>
              {availableClasses.map((c) => (
                <option
                  key={`${c.course_id}-${c.class_id}`}
                  value={`${c.course_id}__${c.class_id}`}
                >
                  {c.class_id} — Môn {c.course_id}
                  {c.semester ? ` · Kỳ ${c.semester}` : ""}
                  {c.capacity ? ` · Chỉ tiêu ${c.capacity}` : ""}
                </option>
              ))}
            </select>
          )}
        </div>

        {selectedClass && (
          <div className="context-banner">
            <span>
              Lớp đã chọn: <strong>{selectedClass.class_id}</strong>
            </span>
            <span>·</span>
            <span>
              Mã môn: <strong>{selectedClass.course_id}</strong>
            </span>
            {selectedClass.semester && (
              <>
                <span>·</span>
                <span>
                  Học kỳ: <strong>{selectedClass.semester}</strong>
                </span>
              </>
            )}
          </div>
        )}
      </form>
    </Modal>
  );
}

/* ── Modal Cập nhật điểm số ────────────────────────────────────── */
function ScoreModal({ enrollment, onClose, onUpdated }) {
  const toast = useToast();
  const [form, setForm] = useState({
    midterm_score: enrollment.midterm_score ?? "",
    final_term_score: enrollment.final_term_score ?? "",
    grade: enrollment.grade ?? "",
    status: enrollment.status ?? "STUDYING",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await enrollmentsApi.updateScore(enrollment.class_id, enrollment.student_id, {
        midterm_score:
          form.midterm_score !== "" ? Number(form.midterm_score) : undefined,
        final_term_score:
          form.final_term_score !== "" ? Number(form.final_term_score) : undefined,
        grade: form.grade || undefined,
        status: form.status,
      });
      toast.success(`Đã lưu điểm cho sinh viên ${enrollment.student_id}.`);
      onUpdated();
      onClose();
    } catch (err) {
      setError(err.response?.data?.detail || "Cập nhật điểm thất bại.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open
      title="Nhập điểm học phần"
      subtitle={`Sinh viên ${enrollment.student_id} · Lớp ${enrollment.class_id}`}
      size="sm"
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            disabled={loading}
          >
            Hủy
          </button>
          <button
            type="submit"
            form="enrollment-score-form"
            className="btn btn-primary"
            disabled={loading}
          >
            <Save size={15} aria-hidden="true" />
            <span>{loading ? "Đang lưu..." : "Lưu điểm"}</span>
          </button>
        </>
      }
    >
      {error && (
        <div className="alert alert-error" role="alert">
          <AlertCircle size={18} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <form id="enrollment-score-form" onSubmit={handleSubmit}>
        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label" htmlFor="enroll-midterm">
              Điểm giữa kỳ (0–10)
            </label>
            <input
              id="enroll-midterm"
              className="form-input"
              type="number"
              step="0.1"
              min="0"
              max="10"
              value={form.midterm_score}
              onChange={(e) => setForm({ ...form, midterm_score: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="enroll-final">
              Điểm cuối kỳ (0–10)
            </label>
            <input
              id="enroll-final"
              className="form-input"
              type="number"
              step="0.1"
              min="0"
              max="10"
              value={form.final_term_score}
              onChange={(e) =>
                setForm({ ...form, final_term_score: e.target.value })
              }
            />
          </div>
        </div>

        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label" htmlFor="enroll-grade">
              Xếp loại chữ
            </label>
            <select
              id="enroll-grade"
              className="form-select"
              value={form.grade}
              onChange={(e) => setForm({ ...form, grade: e.target.value })}
            >
              <option value="">Chọn xếp loại</option>
              {["A", "B", "C", "D", "F"].map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="enroll-status">
              Trạng thái học phần
            </label>
            <select
              id="enroll-status"
              className="form-select"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              <option value="STUDYING">Đang học</option>
              <option value="PASSED">Đã qua</option>
              <option value="FAILED">Chưa đạt</option>
            </select>
          </div>
        </div>
      </form>
    </Modal>
  );
}

/* ── Main EnrollmentsPage ──────────────────────────────────────── */
export default function EnrollmentsPage() {
  const { user, isStudent, isTeacher } = useAuth();
  const [enrollments, setEnrollments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [showEnroll, setShowEnroll] = useState(false);
  const [editEnrollment, setEditEnrollment] = useState(null);

  const loadEnrollments = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const filters = isStudent && user?.user_id ? { student_id: user.user_id } : {};
      const res = await enrollmentsApi.list(filters);
      setEnrollments(Array.isArray(res.data) ? res.data : []);
    } catch {
      setError("Không thể tải danh sách đăng ký học tập.");
    } finally {
      setLoading(false);
    }
  }, [isStudent, user?.user_id]);

  useEffect(() => {
    loadEnrollments();
  }, [loadEnrollments]);

  const getStatusBadge = (status) =>
    ({
      STUDYING: <span className="badge badge-info">Đang học</span>,
      PASSED: <span className="badge badge-success">Đã qua</span>,
      FAILED: <span className="badge badge-danger">Chưa đạt</span>,
    }[status] || <span className="badge badge-muted">{status || "—"}</span>);

  const getGradeBadge = (grade) =>
    ({
      A: <span className="badge badge-success">A</span>,
      "B+": <span className="badge badge-success">B+</span>,
      B: <span className="badge badge-primary">B</span>,
      "C+": <span className="badge badge-primary">C+</span>,
      C: <span className="badge badge-warning">C</span>,
      "D+": <span className="badge badge-warning">D+</span>,
      D: <span className="badge badge-warning">D</span>,
      F: <span className="badge badge-danger">F</span>,
    }[grade] || <span className="text-muted">—</span>);

  const filtered = enrollments.filter((e) => {
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      e.class_id?.toLowerCase().includes(q) ||
      e.course_id?.toLowerCase().includes(q) ||
      e.student_id?.toLowerCase().includes(q);
    const matchStatus = !statusFilter || e.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const columns = [];
  if (!isStudent) {
    columns.push({
      key: "student_id",
      header: "Mã sinh viên",
      render: (e) => <span className="badge badge-muted font-mono">{e.student_id}</span>,
    });
  }

  columns.push(
    {
      key: "class_id",
      header: "Mã lớp",
      render: (e) => <span className="badge badge-primary font-mono">{e.class_id}</span>,
    },
    {
      key: "course_id",
      header: "Mã học phần",
      render: (e) => <span className="code-chip">{e.course_id}</span>,
    },
    {
      key: "midterm_score",
      header: "Điểm giữa kỳ",
      align: "center",
      render: (e) =>
        e.midterm_score != null ? (
          <span className={e.midterm_score >= 5 ? "score-pass" : "score-fail"}>
            {Number(e.midterm_score).toFixed(1)}
          </span>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
    {
      key: "final_term_score",
      header: "Điểm cuối kỳ",
      align: "center",
      render: (e) =>
        e.final_term_score != null ? (
          <span className={e.final_term_score >= 5 ? "score-pass" : "score-fail"}>
            {Number(e.final_term_score).toFixed(1)}
          </span>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
    {
      key: "grade",
      header: "Xếp loại",
      align: "center",
      render: (e) => getGradeBadge(e.grade),
    },
    {
      key: "status",
      header: "Trạng thái",
      align: "center",
      render: (e) => getStatusBadge(e.status),
    }
  );

  if (isTeacher) {
    columns.push({
      key: "actions",
      header: "Thao tác",
      align: "right",
      render: (e) => (
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => setEditEnrollment(e)}
        >
          <PenTool size={14} aria-hidden="true" />
          <span>Nhập điểm</span>
        </button>
      ),
    });
  }

  return (
    <div>
      <PageHeader
        title="Đăng ký học tập"
        subtitle={
          isStudent
            ? "Quản lý học phần đã đăng ký và tra cứu điểm thành phần"
            : "Danh sách đăng ký lớp học phần và kết quả đánh giá"
        }
        badge={
          <span className="badge badge-muted">{filtered.length} lượt đăng ký</span>
        }
        actions={
          isStudent && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setShowEnroll(true)}
            >
              <Plus size={16} aria-hidden="true" />
              <span>Đăng ký lớp học</span>
            </button>
          )
        }
      />

      <div className="toolbar">
        <div className="toolbar-group">
          <div className="toolbar-search">
            <Search className="search-icon" size={16} aria-hidden="true" />
            <input
              type="search"
              className="form-input"
              placeholder={
                isStudent
                  ? "Tìm theo mã lớp hoặc mã học phần..."
                  : "Tìm theo mã SV, mã lớp hoặc mã học phần..."
              }
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Tìm kiếm đăng ký học tập"
            />
          </div>

          <select
            className="form-select toolbar-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Lọc theo trạng thái học phần"
          >
            <option value="">Tất cả trạng thái</option>
            <option value="STUDYING">Đang học</option>
            <option value="PASSED">Đã qua</option>
            <option value="FAILED">Chưa đạt</option>
          </select>

          {(search || statusFilter) && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setSearch("");
                setStatusFilter("");
              }}
            >
              <X size={14} aria-hidden="true" />
              <span>Xóa bộ lọc</span>
            </button>
          )}
        </div>
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        rowKey={(e) => `${e.class_id}-${e.student_id}`}
        loading={loading}
        loadingText="Đang tải danh sách đăng ký học tập..."
        error={error}
        onRetry={loadEnrollments}
        emptyIcon={UserCheck}
        emptyTitle={
          search || statusFilter
            ? "Không tìm thấy kết quả phù hợp"
            : "Chưa có lượt đăng ký học phần nào"
        }
        emptyDescription={
          search || statusFilter
            ? "Thử thay đổi từ khóa tìm kiếm hoặc trạng thái lọc."
            : isStudent
            ? "Nhấn nút Đăng ký lớp học để bắt đầu chọn học phần cho kỳ này."
            : "Sinh viên chưa thực hiện đăng ký lớp học phần nào."
        }
        emptyAction={
          !search &&
          !statusFilter &&
          isStudent && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setShowEnroll(true)}
            >
              <Plus size={14} aria-hidden="true" />
              <span>Đăng ký lớp học</span>
            </button>
          )
        }
      />

      {showEnroll && user?.user_id && (
        <EnrollModal
          studentId={user.user_id}
          onClose={() => setShowEnroll(false)}
          onEnrolled={loadEnrollments}
        />
      )}

      {editEnrollment && isTeacher && (
        <ScoreModal
          enrollment={editEnrollment}
          onClose={() => setEditEnrollment(null)}
          onUpdated={loadEnrollments}
        />
      )}
    </div>
  );
}
