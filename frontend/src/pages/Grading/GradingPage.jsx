/**
 * GradingPage — Trang Nhập điểm & Bảng điểm theo lớp học phần
 * - Giảng viên: Xem danh sách lớp đang phụ trách, chọn lớp và nhập điểm cho từng sinh viên
 * - Quản trị viên: Tra cứu bảng điểm sinh viên của tất cả các lớp học phần
 */
import { useState, useEffect, useCallback } from "react";
import {
  PenTool,
  School,
  Users,
  RefreshCw,
  Save,
  AlertCircle,
} from "lucide-react";
import { teachersApi, enrollmentsApi, classesApi } from "../../api";
import { useAuth } from "../../context/AuthContext";
import {
  PageHeader,
  DataTable,
  Modal,
  EmptyState,
  useToast,
} from "../../components/UI";

/* ── Modal Nhập / Cập nhật điểm ────────────────────────────────── */
function ScoreModal({ enrollment, onClose, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState({
    midterm_score: enrollment.midterm_score ?? "",
    final_term_score: enrollment.final_term_score ?? "",
    grade: enrollment.grade ?? "",
    status: enrollment.status ?? "STUDYING",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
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
      toast.success(`Đã cập nhật điểm sinh viên ${enrollment.student_id}.`);
      onSaved();
      onClose();
    } catch (err) {
      setError(err.response?.data?.detail || "Cập nhật điểm thất bại.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      title="Nhập điểm sinh viên"
      subtitle={`Mã sinh viên: ${enrollment.student_id} · Lớp: ${enrollment.class_id}`}
      size="sm"
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            disabled={saving}
          >
            Hủy
          </button>
          <button
            type="submit"
            form="grading-score-form"
            className="btn btn-primary"
            disabled={saving}
          >
            <Save size={15} aria-hidden="true" />
            <span>{saving ? "Đang lưu..." : "Lưu điểm"}</span>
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

      <form id="grading-score-form" onSubmit={handleSubmit}>
        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label" htmlFor="grading-midterm">
              Điểm giữa kỳ (0–10)
            </label>
            <input
              id="grading-midterm"
              className="form-input"
              type="number"
              step="0.1"
              min="0"
              max="10"
              placeholder="0.0"
              value={form.midterm_score}
              onChange={(e) =>
                setForm({ ...form, midterm_score: e.target.value })
              }
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="grading-final">
              Điểm cuối kỳ (0–10)
            </label>
            <input
              id="grading-final"
              className="form-input"
              type="number"
              step="0.1"
              min="0"
              max="10"
              placeholder="0.0"
              value={form.final_term_score}
              onChange={(e) =>
                setForm({ ...form, final_term_score: e.target.value })
              }
            />
          </div>
        </div>

        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label" htmlFor="grading-letter">
              Xếp loại chữ
            </label>
            <select
              id="grading-letter"
              className="form-select"
              value={form.grade}
              onChange={(e) => setForm({ ...form, grade: e.target.value })}
            >
              <option value="">Chưa xếp loại</option>
              {["A", "B+", "B", "C+", "C", "D+", "D", "F"].map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="grading-status">
              Trạng thái học phần
            </label>
            <select
              id="grading-status"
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

function GradeBadge({ grade }) {
  if (!grade) return <span className="text-muted">—</span>;
  const map = {
    A: "success",
    "B+": "success",
    B: "primary",
    "C+": "primary",
    C: "warning",
    "D+": "warning",
    D: "warning",
    F: "danger",
  };
  return <span className={`badge badge-${map[grade] || "muted"}`}>{grade}</span>;
}

function StatusBadge({ status }) {
  const map = {
    STUDYING: <span className="badge badge-info">Đang học</span>,
    PASSED: <span className="badge badge-success">Đã qua</span>,
    FAILED: <span className="badge badge-danger">Chưa đạt</span>,
  };
  return map[status] || <span className="badge badge-muted">{status || "—"}</span>;
}

/* ── Main GradingPage ──────────────────────────────────────────── */
export default function GradingPage() {
  const { isAdmin, isTeacher } = useAuth();

  const [teacherClasses, setTeacherClasses] = useState([]);
  const [selectedClass, setSelectedClass] = useState(null);
  const [enrollments, setEnrollments] = useState([]);
  const [scoreTarget, setScoreTarget] = useState(null);

  const [loading, setLoading] = useState(true);
  const [classError, setClassError] = useState("");
  const [loadingEnroll, setLoadingEnroll] = useState(false);
  const [enrollError, setEnrollError] = useState("");

  const loadClassesList = useCallback(async () => {
    setLoading(true);
    setClassError("");
    try {
      if (isTeacher) {
        const meRes = await teachersApi.getMyInfo();
        const classRes = await teachersApi.getClasses(meRes.data.teacher_id);
        setTeacherClasses(Array.isArray(classRes.data) ? classRes.data : []);
      } else if (isAdmin) {
        const classRes = await classesApi.list(null, null, 1, 100);
        setTeacherClasses(Array.isArray(classRes.data) ? classRes.data : []);
      }
    } catch (err) {
      setClassError(
        err.response?.data?.detail || "Không thể tải danh sách lớp học phần."
      );
    } finally {
      setLoading(false);
    }
  }, [isTeacher, isAdmin]);

  useEffect(() => {
    loadClassesList();
  }, [loadClassesList]);

  const handleSelectClass = useCallback(async (cls) => {
    setSelectedClass(cls);
    setEnrollments([]);
    setEnrollError("");
    setLoadingEnroll(true);
    try {
      const res = await enrollmentsApi.list({
        class_id: cls.class_id,
        course_id: cls.course_id,
      });
      setEnrollments(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setEnrollError(
        err.response?.data?.detail || "Không thể tải danh sách sinh viên của lớp."
      );
    } finally {
      setLoadingEnroll(false);
    }
  }, []);

  const columns = [
    {
      key: "student_id",
      header: "Mã sinh viên",
      render: (e) => <span className="badge badge-muted font-mono">{e.student_id}</span>,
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
      render: (e) => <GradeBadge grade={e.grade} />,
    },
    {
      key: "status",
      header: "Trạng thái",
      align: "center",
      render: (e) => <StatusBadge status={e.status} />,
    },
  ];

  if (isTeacher) {
    columns.push({
      key: "actions",
      header: "Thao tác",
      align: "right",
      render: (e) => (
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => setScoreTarget(e)}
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
        title={isTeacher ? "Nhập điểm học phần" : "Bảng điểm lớp học phần"}
        subtitle={
          isTeacher
            ? "Chọn lớp phụ trách bên trái để cập nhật điểm quá trình và cuối kỳ"
            : "Tra cứu điểm số và trạng thái hoàn thành học phần theo từng lớp"
        }
        badge={
          <span className="badge badge-muted">
            {teacherClasses.length} lớp học phần
          </span>
        }
      />

      {classError && (
        <div className="alert alert-error" role="alert">
          <AlertCircle size={18} aria-hidden="true" />
          <span>{classError}</span>
        </div>
      )}

      {loading ? (
        <div className="loading-page" role="status" aria-live="polite">
          <span className="spinner" aria-hidden="true" />
          <span>Đang tải danh sách lớp học phần...</span>
        </div>
      ) : (
        <div className="split-sidebar-layout">
          {/* Cột trái: Danh sách lớp */}
          <aside className="selector-card" aria-label="Danh sách lớp học phần">
            <div className="selector-card-header">
              {isTeacher ? "Lớp đang phụ trách" : "Danh sách lớp học"} (
              {teacherClasses.length})
            </div>

            {teacherClasses.length === 0 ? (
              <EmptyState
                icon={School}
                title={
                  isTeacher
                    ? "Chưa được phân công lớp"
                    : "Chưa có lớp học phần nào"
                }
                compact
              />
            ) : (
              <div className="selector-list">
                {teacherClasses.map((cls) => {
                  const isSelected =
                    selectedClass?.class_id === cls.class_id &&
                    selectedClass?.course_id === cls.course_id;

                  return (
                    <button
                      key={`${cls.course_id}-${cls.class_id}`}
                      type="button"
                      className={`selector-item ${isSelected ? "is-selected" : ""}`}
                      onClick={() => handleSelectClass(cls)}
                    >
                      <span className="selector-item-title font-mono">
                        {cls.class_id}
                      </span>
                      <span className="selector-item-sub">
                        Môn: {cls.course_id}
                        {cls.semester ? ` · Kỳ ${cls.semester}` : ""}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </aside>

          {/* Cột phải: Bảng điểm sinh viên */}
          <div>
            {!selectedClass ? (
              <div className="card">
                <EmptyState
                  icon={School}
                  title="Chọn một lớp học phần để xem bảng điểm"
                  description={
                    isTeacher
                      ? "Nhấn vào một lớp ở danh sách bên trái để hiển thị sinh viên và nhập điểm."
                      : "Nhấn vào một lớp ở danh sách bên trái để tra cứu bảng điểm chi tiết."
                  }
                  compact
                />
              </div>
            ) : (
              <DataTable
                title={`Lớp ${selectedClass.class_id} — Môn ${selectedClass.course_id}`}
                subtitle={`Học kỳ ${selectedClass.semester || "—"} · ${
                  enrollments.length
                } sinh viên đăng ký`}
                headerActions={
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleSelectClass(selectedClass)}
                  >
                    <RefreshCw size={14} aria-hidden="true" />
                    <span>Làm mới</span>
                  </button>
                }
                columns={columns}
                data={enrollments}
                rowKey={(e) => `${e.class_id}-${e.student_id}`}
                loading={loadingEnroll}
                loadingText="Đang tải danh sách sinh viên..."
                error={enrollError}
                onRetry={() => handleSelectClass(selectedClass)}
                emptyIcon={Users}
                emptyTitle="Chưa có sinh viên đăng ký lớp này"
                emptyDescription="Danh sách sinh viên sẽ xuất hiện sau khi có lượt đăng ký học phần."
              />
            )}
          </div>
        </div>
      )}

      {scoreTarget && isTeacher && (
        <ScoreModal
          enrollment={scoreTarget}
          onClose={() => setScoreTarget(null)}
          onSaved={() => handleSelectClass(selectedClass)}
        />
      )}
    </div>
  );
}
