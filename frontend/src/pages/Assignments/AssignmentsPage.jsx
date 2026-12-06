/**
 * Trang Bài tập (AssignmentsPage)
 * - Giảng viên / Quản trị viên: Tạo bài tập, xem danh sách bài nộp, chấm điểm & xóa bài tập
 * - Sinh viên: Lọc bài tập theo lớp, nộp/nộp lại link bài làm và xem điểm số, nhận xét
 */
import { useState, useEffect, useCallback } from "react";
import {
  ClipboardList,
  Plus,
  Upload,
  ExternalLink,
  Clock,
  Save,
  Trash2,
  Eye,
  MessageSquare,
  RotateCcw,
  Search,
  X,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { assignmentsApi, classesApi } from "../../api";
import { useAuth } from "../../context/AuthContext";
import {
  PageHeader,
  DataTable,
  Modal,
  ConfirmDialog,
  EmptyState,
  useToast,
} from "../../components/UI";

function extractApiError(err, fallback) {
  const detail = err?.response?.data?.detail;
  if (Array.isArray(detail)) {
    return detail.map((d) => d.msg || JSON.stringify(d)).join("; ");
  }
  return typeof detail === "string" ? detail : fallback;
}

/* ── Modal Xem & Chấm điểm bài nộp (Giảng viên / Quản trị viên) ── */
function ViewReportsModal({ assignment, onClose }) {
  const toast = useToast();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [grading, setGrading] = useState({});
  const [saving, setSaving] = useState({});

  const loadReports = useCallback(() => {
    setLoading(true);
    setError("");
    assignmentsApi
      .getReports(assignment.assignment_id)
      .then((r) => {
        const list = Array.isArray(r.data) ? r.data : [];
        setReports(list);
        const init = {};
        list.forEach((rp) => {
          init[rp.student_id] = {
            grade: rp.grade ?? "",
            feedback: rp.feedback ?? "",
          };
        });
        setGrading(init);
      })
      .catch(() => setError("Không thể tải danh sách bài nộp."))
      .finally(() => setLoading(false));
  }, [assignment.assignment_id]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const handleGrade = async (studentId) => {
    const entry = grading[studentId] || {};
    if (entry.grade === "" || entry.grade === null || entry.grade === undefined) {
      toast.warning("Vui lòng nhập điểm số (0–10) trước khi lưu.");
      return;
    }

    setSaving((s) => ({ ...s, [studentId]: true }));
    try {
      await assignmentsApi.gradeSubmission(assignment.assignment_id, studentId, {
        grade: Number(entry.grade),
        feedback: entry.feedback || undefined,
      });
      toast.success(`Đã lưu điểm bài tập cho sinh viên ${studentId}.`);
      loadReports();
    } catch (err) {
      toast.error(extractApiError(err, "Chấm điểm bài nộp thất bại."));
    } finally {
      setSaving((s) => ({ ...s, [studentId]: false }));
    }
  };

  const columns = [
    {
      key: "student_id",
      header: "Mã SV",
      render: (r) => <span className="badge badge-muted font-mono">{r.student_id}</span>,
    },
    {
      key: "student_name",
      header: "Họ và tên",
      render: (r) => <span className="table-cell-title">{r.student_name || "—"}</span>,
    },
    {
      key: "submit_date",
      header: "Thời gian nộp",
      render: (r) =>
        r.submit_date ? new Date(r.submit_date).toLocaleString("vi-VN") : "—",
    },
    {
      key: "link_url",
      header: "Bài làm",
      render: (r) =>
        r.link_url ? (
          <a
            href={r.link_url}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-secondary btn-sm"
          >
            <ExternalLink size={13} aria-hidden="true" />
            <span>Mở bài nộp</span>
          </a>
        ) : (
          <span className="text-muted">Chưa có liên kết</span>
        ),
    },
    {
      key: "timeliness",
      header: "Tiến độ",
      align: "center",
      render: (r) =>
        r.is_late ? (
          <span className="badge badge-warning">Nộp muộn</span>
        ) : r.submit_date ? (
          <span className="badge badge-success">Đúng hạn</span>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
    {
      key: "grade",
      header: "Điểm (0–10)",
      render: (r) => (
        <input
          type="number"
          min={0}
          max={10}
          step={0.5}
          className="form-input input-grade-sm"
          placeholder="0–10"
          aria-label={`Điểm của sinh viên ${r.student_id}`}
          value={grading[r.student_id]?.grade ?? ""}
          onChange={(e) =>
            setGrading((g) => ({
              ...g,
              [r.student_id]: { ...g[r.student_id], grade: e.target.value },
            }))
          }
        />
      ),
    },
    {
      key: "feedback",
      header: "Nhận xét",
      render: (r) => (
        <input
          type="text"
          className="form-input input-feedback-sm"
          placeholder="Nhận xét cho SV..."
          aria-label={`Nhận xét cho sinh viên ${r.student_id}`}
          value={grading[r.student_id]?.feedback ?? ""}
          onChange={(e) =>
            setGrading((g) => ({
              ...g,
              [r.student_id]: { ...g[r.student_id], feedback: e.target.value },
            }))
          }
        />
      ),
    },
    {
      key: "save",
      header: "Thao tác",
      align: "right",
      render: (r) => (
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={Boolean(saving[r.student_id])}
          onClick={() => handleGrade(r.student_id)}
        >
          <Save size={13} aria-hidden="true" />
          <span>{saving[r.student_id] ? "Đang lưu" : "Lưu"}</span>
        </button>
      ),
    },
  ];

  return (
    <Modal
      open
      size="lg"
      title={`Danh sách bài nộp — ${assignment.assignment_name}`}
      subtitle={`Mã bài tập: ${assignment.assignment_id} · Lớp ${assignment.class_id} · Tổng ${reports.length} bài nộp`}
      onClose={onClose}
      footer={
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          Đóng
        </button>
      }
    >
      <DataTable
        columns={columns}
        data={reports}
        rowKey="student_id"
        loading={loading}
        loadingText="Đang tải bài nộp của sinh viên..."
        error={error}
        onRetry={loadReports}
        emptyIcon={ClipboardList}
        emptyTitle="Chưa có sinh viên nào nộp bài"
        emptyDescription="Danh sách bài nộp sẽ cập nhật ngay khi sinh viên gửi liên kết bài làm."
      />
    </Modal>
  );
}

/* ── Modal Nộp bài tập (Sinh viên) ─────────────────────────────── */
function SubmitModal({ assignment, studentId, existingUrl = "", onClose, onSubmitted }) {
  const toast = useToast();
  const [linkUrl, setLinkUrl] = useState(existingUrl);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!linkUrl.trim()) {
      setError("Vui lòng nhập đường dẫn bài làm của bạn.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      await assignmentsApi.submit(assignment.assignment_id, {
        assignment_id: assignment.assignment_id,
        student_id: studentId,
        class_id: assignment.class_id || "",
        link_url: linkUrl.trim(),
      });
      toast.success(`Đã gửi bài nộp cho "${assignment.assignment_name}".`);
      onSubmitted();
      onClose();
    } catch (err) {
      setError(extractApiError(err, "Nộp bài tập thất bại."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open
      title="Nộp bài tập trực tuyến"
      subtitle={`${assignment.assignment_name} · Môn ${assignment.course_id} · Lớp ${assignment.class_id}`}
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
            form="submit-assignment-form"
            className="btn btn-primary"
            disabled={loading}
          >
            <Upload size={15} aria-hidden="true" />
            <span>{loading ? "Đang gửi..." : "Xác nhận nộp bài"}</span>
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

      <form id="submit-assignment-form" onSubmit={handleSubmit}>
        <div className="form-group">
          <label className="form-label" htmlFor="submit-link-url">
            Đường dẫn bài nộp *
          </label>
          <input
            id="submit-link-url"
            className="form-input"
            type="url"
            placeholder="https://drive.google.com/... hoặc https://github.com/..."
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            required
          />
          <p className="form-hint">
            Đảm bảo liên kết Google Drive, GitHub hoặc tài liệu đã mở quyền xem cho giảng viên.
          </p>
        </div>
      </form>
    </Modal>
  );
}

/* ── Modal Tạo bài tập mới (Giảng viên / Quản trị viên) ────────── */
function CreateAssignmentModal({ onClose, onCreated, myClasses }) {
  const toast = useToast();
  const [form, setForm] = useState({
    assignment_name: "",
    class_id: "",
    course_id: "",
    link_url: "",
    deadline: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleClassChange = (e) => {
    const sel = myClasses.find((c) => c.class_id === e.target.value);
    setForm((f) => ({
      ...f,
      class_id: e.target.value,
      course_id: sel ? sel.course_id : f.course_id,
    }));
  };

  const genId = () =>
    "ASS-" + Math.random().toString(36).slice(2, 6).toUpperCase();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await assignmentsApi.create({
        assignment_id: genId(),
        assignment_name: form.assignment_name,
        class_id: form.class_id,
        course_id: form.course_id,
        link_url: form.link_url || undefined,
        deadline: form.deadline || undefined,
      });
      toast.success(`Đã tạo bài tập "${form.assignment_name}".`);
      onCreated();
      onClose();
    } catch (err) {
      setError(extractApiError(err, "Tạo bài tập mới thất bại."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open
      title="Giao bài tập mới"
      subtitle="Thiết lập đề bài, lớp học phần áp dụng và thời hạn nộp"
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
            form="create-assignment-form"
            className="btn btn-primary"
            disabled={loading}
          >
            {loading ? "Đang tạo..." : "Giao bài tập"}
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

      <form id="create-assignment-form" onSubmit={handleSubmit}>
        <div className="form-group">
          <label className="form-label" htmlFor="asg-name">
            Tên bài tập *
          </label>
          <input
            id="asg-name"
            className="form-input"
            placeholder="VD: Bài tập thực hành tuần 3"
            required
            maxLength={50}
            value={form.assignment_name}
            onChange={(e) =>
              setForm({ ...form, assignment_name: e.target.value })
            }
          />
        </div>

        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label" htmlFor="asg-class">
              Lớp học phần *
            </label>
            {myClasses.length > 0 ? (
              <select
                id="asg-class"
                className="form-select"
                required
                value={form.class_id}
                onChange={handleClassChange}
              >
                <option value="">Chọn lớp học phần</option>
                {myClasses.map((c) => (
                  <option key={`${c.course_id}-${c.class_id}`} value={c.class_id}>
                    {c.course_id} · {c.class_id}
                  </option>
                ))}
              </select>
            ) : (
              <input
                id="asg-class"
                className="form-input"
                placeholder="VD: CS101-01"
                required
                maxLength={10}
                value={form.class_id}
                onChange={(e) => setForm({ ...form, class_id: e.target.value })}
              />
            )}
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="asg-course">
              Mã học phần *
            </label>
            <input
              id="asg-course"
              className="form-input"
              placeholder="VD: CS101"
              required
              maxLength={10}
              value={form.course_id}
              onChange={(e) => setForm({ ...form, course_id: e.target.value })}
            />
          </div>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="asg-link">
            Đường dẫn đề bài (tùy chọn)
          </label>
          <input
            id="asg-link"
            className="form-input"
            type="url"
            placeholder="https://drive.google.com/..."
            value={form.link_url}
            onChange={(e) => setForm({ ...form, link_url: e.target.value })}
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="asg-deadline">
            Hạn nộp bài (tùy chọn)
          </label>
          <input
            id="asg-deadline"
            className="form-input"
            type="datetime-local"
            value={form.deadline}
            onChange={(e) => setForm({ ...form, deadline: e.target.value })}
          />
        </div>
      </form>
    </Modal>
  );
}

/* ── Main AssignmentsPage ──────────────────────────────────────── */
export default function AssignmentsPage() {
  const { isTeacher, isAdmin, isStudent, user } = useAuth();
  const toast = useToast();

  const [assignments, setAssignments] = useState([]);
  const [myClasses, setMyClasses] = useState([]);
  const [mySubmissions, setMySubmissions] = useState({});
  const [filterClass, setFilterClass] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showCreate, setShowCreate] = useState(false);
  const [submitTarget, setSubmitTarget] = useState(null);
  const [viewReportsTarget, setViewReportsTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = filterClass ? { class_id: filterClass } : {};
      const [assRes, classRes] = await Promise.all([
        assignmentsApi.list(params),
        classesApi.list(null, null, 1, 100),
      ]);

      const assignmentList = Array.isArray(assRes.data) ? assRes.data : [];
      const classList = Array.isArray(classRes.data) ? classRes.data : [];
      setAssignments(assignmentList);

      if (user?.user_id) {
        let relevant = [];
        if (isTeacher) {
          relevant = classList.filter((c) =>
            c.teachers?.some(
              (t) => t.teacher_id === user.user_id || t.user_id === user.user_id
            )
          );
        } else if (isStudent) {
          relevant = classList.filter((c) =>
            c.students?.some(
              (s) => s.student_id === user.user_id || s.user_id === user.user_id
            )
          );
        }
        setMyClasses(relevant.length > 0 ? relevant : classList);
      } else {
        setMyClasses(classList);
      }

      if (isStudent) {
        try {
          const subRes = await assignmentsApi.getMySubmissions();
          const subMap = {};
          (Array.isArray(subRes.data) ? subRes.data : []).forEach((s) => {
            subMap[s.assignment_id] = s;
          });
          setMySubmissions(subMap);
        } catch {
          // Bỏ qua nếu chưa có bài nộp
        }
      }
    } catch {
      setError("Không thể tải danh sách bài tập.");
    } finally {
      setLoading(false);
    }
  }, [filterClass, isTeacher, isStudent, user?.user_id]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await assignmentsApi.delete(deleteTarget.assignment_id);
      toast.success(`Đã xóa bài tập "${deleteTarget.assignment_name}".`);
      setDeleteTarget(null);
      loadAll();
    } catch (err) {
      toast.error(extractApiError(err, "Xóa bài tập thất bại."));
    } finally {
      setDeleting(false);
    }
  };

  const isOverdue = (deadline) => deadline && new Date(deadline) < new Date();

  const filtered = assignments.filter((a) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      a.assignment_name?.toLowerCase().includes(q) ||
      a.assignment_id?.toLowerCase().includes(q) ||
      a.course_id?.toLowerCase().includes(q) ||
      a.class_id?.toLowerCase().includes(q)
    );
  });

  return (
    <div>
      <PageHeader
        title="Quản lý bài tập"
        subtitle={
          isStudent
            ? "Theo dõi hạn nộp bài, gửi bài làm và xem kết quả chấm điểm"
            : "Giao bài tập mới, thu nhận bài làm và chấm điểm trực tuyến"
        }
        badge={<span className="badge badge-muted">{filtered.length} bài tập</span>}
        actions={
          (isTeacher || isAdmin) && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setShowCreate(true)}
            >
              <Plus size={16} aria-hidden="true" />
              <span>Giao bài tập</span>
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
              placeholder="Tìm theo tên bài tập, mã môn hoặc mã lớp..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Tìm kiếm bài tập"
            />
          </div>

          <select
            className="form-select toolbar-select"
            value={filterClass}
            onChange={(e) => setFilterClass(e.target.value)}
            aria-label="Lọc bài tập theo lớp học phần"
          >
            <option value="">Tất cả lớp học phần</option>
            {myClasses.map((c) => (
              <option key={`${c.course_id}-${c.class_id}`} value={c.class_id}>
                {c.course_id} · {c.class_id}
              </option>
            ))}
          </select>

          {(search || filterClass) && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setSearch("");
                setFilterClass("");
              }}
            >
              <X size={14} aria-hidden="true" />
              <span>Xóa bộ lọc</span>
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="loading-page" role="status" aria-live="polite">
          <span className="spinner" aria-hidden="true" />
          <span>Đang tải danh sách bài tập...</span>
        </div>
      ) : error ? (
        <div className="data-table-card">
          <div className="data-table-error" role="alert">
            <div className="data-table-error-icon" aria-hidden="true">
              <AlertCircle size={22} />
            </div>
            <h3>Không thể tải bài tập</h3>
            <p>{error}</p>
            <button type="button" className="btn btn-secondary btn-sm" onClick={loadAll}>
              <RefreshCw size={14} aria-hidden="true" />
              <span>Thử lại</span>
            </button>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title={
            search || filterClass
              ? "Không tìm thấy bài tập phù hợp"
              : "Chưa có bài tập nào"
          }
          description={
            search || filterClass
              ? "Thử thay đổi từ khóa tìm kiếm hoặc chọn lớp học phần khác."
              : isTeacher || isAdmin
              ? "Nhấn nút Giao bài tập để tạo bài tập đầu tiên cho lớp học phần."
              : "Giảng viên hiện chưa đăng bài tập mới cho lớp của bạn."
          }
          action={
            !search &&
            !filterClass &&
            (isTeacher || isAdmin) && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setShowCreate(true)}
              >
                <Plus size={14} aria-hidden="true" />
                <span>Giao bài tập</span>
              </button>
            )
          }
        />
      ) : (
        <div className="assignment-stack">
          {filtered.map((a) => {
            const mySub = mySubmissions[a.assignment_id];
            const overdue = isOverdue(a.deadline);

            return (
              <article key={a.assignment_id} className="assignment-card">
                <div className="assignment-top">
                  <div className="assignment-title-group">
                    <span className="badge badge-primary font-mono">
                      {a.assignment_id}
                    </span>
                    <h2 className="assignment-name">{a.assignment_name}</h2>
                  </div>

                  <div className="assignment-badges">
                    {a.deadline && (
                      <span
                        className={`badge ${
                          overdue ? "badge-danger" : "badge-warning"
                        }`}
                      >
                        <Clock size={12} aria-hidden="true" />
                        <span>
                          {overdue ? "Quá hạn: " : "Hạn nộp: "}
                          {new Date(a.deadline).toLocaleDateString("vi-VN")}
                        </span>
                      </span>
                    )}

                    {isStudent && mySub?.grade != null && (
                      <span className="badge badge-success">
                        Điểm: {mySub.grade}/10
                      </span>
                    )}

                    {isStudent && mySub && mySub.grade == null && (
                      <span className="badge badge-info">Đã nộp · Chờ chấm</span>
                    )}

                    {isStudent && mySub?.is_late && (
                      <span className="badge badge-warning">Nộp muộn</span>
                    )}
                  </div>
                </div>

                <div className="assignment-meta-row">
                  <span>
                    Mã học phần: <strong className="font-mono">{a.course_id}</strong>
                  </span>
                  <span>
                    Mã lớp: <strong className="font-mono">{a.class_id}</strong>
                  </span>
                  {isStudent && mySub?.feedback && (
                    <span className="assignment-feedback">
                      <MessageSquare size={12} aria-hidden="true" /> Nhận xét:{" "}
                      {mySub.feedback}
                    </span>
                  )}
                </div>

                <div className="assignment-actions">
                  {a.link_url ? (
                    <a
                      href={a.link_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-secondary btn-sm"
                    >
                      <ExternalLink size={14} aria-hidden="true" />
                      <span>Xem đề bài</span>
                    </a>
                  ) : (
                    <span className="badge badge-muted">Chưa đính kèm liên kết đề</span>
                  )}

                  {isStudent && (
                    <button
                      type="button"
                      className={`btn btn-sm ${
                        mySub ? "btn-secondary" : "btn-primary"
                      }`}
                      onClick={() => setSubmitTarget(a)}
                    >
                      {mySub ? (
                        <>
                          <RotateCcw size={14} aria-hidden="true" />
                          <span>Nộp lại bài</span>
                        </>
                      ) : (
                        <>
                          <Upload size={14} aria-hidden="true" />
                          <span>Nộp bài</span>
                        </>
                      )}
                    </button>
                  )}

                  {(isTeacher || isAdmin) && (
                    <>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setViewReportsTarget(a)}
                      >
                        <Eye size={14} aria-hidden="true" />
                        <span>Xem bài nộp</span>
                      </button>

                      <button
                        type="button"
                        className="btn btn-danger-soft btn-sm"
                        onClick={() => setDeleteTarget(a)}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                        <span>Xóa</span>
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {showCreate && (
        <CreateAssignmentModal
          onClose={() => setShowCreate(false)}
          onCreated={loadAll}
          myClasses={myClasses}
        />
      )}

      {submitTarget && user?.user_id && (
        <SubmitModal
          assignment={submitTarget}
          studentId={user.user_id}
          existingUrl={mySubmissions[submitTarget.assignment_id]?.link_url || ""}
          onClose={() => setSubmitTarget(null)}
          onSubmitted={loadAll}
        />
      )}

      {viewReportsTarget && (
        <ViewReportsModal
          assignment={viewReportsTarget}
          onClose={() => setViewReportsTarget(null)}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Xóa bài tập"
        message={
          deleteTarget
            ? `Bạn có chắc chắn muốn xóa bài tập "${deleteTarget.assignment_name}" (${deleteTarget.assignment_id})?`
            : ""
        }
        note="Hành động này không thể hoàn tác. Toàn bộ bài nộp của sinh viên thuộc bài tập này cũng sẽ bị xóa."
        confirmLabel="Xác nhận xóa"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
