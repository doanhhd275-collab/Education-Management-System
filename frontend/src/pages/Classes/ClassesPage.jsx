/**
 * Trang Quản lý lớp học (ClassesPage)
 * - Quản trị viên: Tạo lớp học phần, sửa lịch & phòng học, phân công giảng viên, xóa lớp
 * - Giảng viên: Xem danh sách các lớp được phân công giảng dạy
 * - Sinh viên: Xem danh sách các lớp đã đăng ký
 */
import { useState, useEffect, useCallback } from "react";
import {
  Plus,
  Search,
  Calendar,
  UserPlus,
  Trash2,
  School,
  Info,
  Save,
  AlertCircle,
  X,
} from "lucide-react";
import { classesApi, teachersApi } from "../../api";
import { useAuth } from "../../context/AuthContext";
import {
  PageHeader,
  DataTable,
  Modal,
  ConfirmDialog,
  useToast,
} from "../../components/UI";

const DAY_LABELS = {
  "2": "Thứ Hai",
  "3": "Thứ Ba",
  "4": "Thứ Tư",
  "5": "Thứ Năm",
  "6": "Thứ Sáu",
  "7": "Thứ Bảy",
};

const PERIODS = Array.from({ length: 12 }, (_, i) => i + 1);
const periodLabel = (p) => (p <= 6 ? `Tiết ${p} (sáng)` : `Tiết ${p} (chiều)`);

function extractApiError(err, fallback) {
  const detail = err?.response?.data?.detail;
  if (Array.isArray(detail)) {
    return detail.map((d) => d.msg || JSON.stringify(d)).join("; ");
  }
  return typeof detail === "string" ? detail : fallback;
}

/* ── Modal Tạo lớp học mới ─────────────────────────────────────── */
function CreateClassModal({ onClose, onCreated }) {
  const toast = useToast();
  const [form, setForm] = useState({
    course_id: "",
    class_id: "",
    semester: "",
    capacity: "",
    day_of_week: "",
    start_period: "",
    end_period: "",
    room: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await classesApi.create({
        ...form,
        capacity: form.capacity ? Number(form.capacity) : undefined,
        start_period: form.start_period ? Number(form.start_period) : undefined,
        end_period: form.end_period ? Number(form.end_period) : undefined,
        day_of_week: form.day_of_week || undefined,
      });
      toast.success(`Đã tạo lớp học phần ${form.class_id}.`);
      onCreated();
      onClose();
    } catch (err) {
      setError(extractApiError(err, "Tạo lớp học thất bại."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open
      title="Tạo lớp học phần mới"
      subtitle="Thiết lập thông tin lớp, chỉ tiêu sĩ số và lịch học dự kiến"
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
            form="create-class-form"
            className="btn btn-primary"
            disabled={loading}
          >
            {loading ? (
              <>
                <span className="spinner spinner-sm spinner-on-brand" aria-hidden="true" />
                <span>Đang tạo...</span>
              </>
            ) : (
              "Tạo lớp học"
            )}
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

      <div className="alert alert-info">
        <Info size={18} aria-hidden="true" />
        <span>
          Môn học cần được khởi tạo trước trong mục <strong>Môn học</strong>. Vui lòng nhập đúng mã học phần.
        </span>
      </div>

      <form id="create-class-form" onSubmit={handleSubmit}>
        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label" htmlFor="create-course-id">
              Mã môn học *
            </label>
            <input
              id="create-course-id"
              className="form-input"
              placeholder="VD: CS101"
              required
              maxLength={10}
              value={form.course_id}
              onChange={(e) => setForm({ ...form, course_id: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="create-class-id">
              Mã lớp *
            </label>
            <input
              id="create-class-id"
              className="form-input"
              placeholder="VD: CS101-01"
              required
              maxLength={10}
              value={form.class_id}
              onChange={(e) => setForm({ ...form, class_id: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="create-semester">
              Học kỳ
            </label>
            <input
              id="create-semester"
              className="form-input"
              placeholder="VD: 2026.1"
              maxLength={10}
              value={form.semester}
              onChange={(e) => setForm({ ...form, semester: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="create-capacity">
              Sĩ số tối đa
            </label>
            <input
              id="create-capacity"
              className="form-input"
              type="number"
              placeholder="VD: 50"
              min={1}
              value={form.capacity}
              onChange={(e) => setForm({ ...form, capacity: e.target.value })}
            />
          </div>
        </div>

        <div className="form-section-divider">
          <div className="form-section-title">
            <Calendar size={14} aria-hidden="true" />
            <span>Thiết lập lịch học</span>
          </div>

          <div className="form-grid-3">
            <div className="form-group">
              <label className="form-label" htmlFor="create-day">
                Thứ học
              </label>
              <select
                id="create-day"
                className="form-select"
                value={form.day_of_week}
                onChange={(e) => setForm({ ...form, day_of_week: e.target.value })}
              >
                <option value="">Chọn thứ</option>
                {Object.entries(DAY_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="create-start-period">
                Tiết bắt đầu
              </label>
              <select
                id="create-start-period"
                className="form-select"
                value={form.start_period}
                onChange={(e) => setForm({ ...form, start_period: e.target.value })}
              >
                <option value="">Chọn tiết</option>
                {PERIODS.map((p) => (
                  <option key={p} value={p}>
                    {periodLabel(p)}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="create-end-period">
                Tiết kết thúc
              </label>
              <select
                id="create-end-period"
                className="form-select"
                value={form.end_period}
                onChange={(e) => setForm({ ...form, end_period: e.target.value })}
              >
                <option value="">Chọn tiết</option>
                {PERIODS.filter(
                  (p) => !form.start_period || p >= Number(form.start_period)
                ).map((p) => (
                  <option key={p} value={p}>
                    {periodLabel(p)}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="create-room">
            Phòng học
          </label>
          <input
            id="create-room"
            className="form-input"
            placeholder="VD: B1-301, D9-201"
            maxLength={20}
            value={form.room}
            onChange={(e) => setForm({ ...form, room: e.target.value })}
          />
        </div>
      </form>
    </Modal>
  );
}

/* ── Modal Cập nhật lịch học & phòng học ───────────────────────── */
function EditScheduleModal({ classItem, onClose, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState({
    day_of_week: classItem.day_of_week || "",
    start_period: classItem.start_period || "",
    end_period: classItem.end_period || "",
    room: classItem.room || "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (
      form.start_period &&
      form.end_period &&
      Number(form.end_period) < Number(form.start_period)
    ) {
      setError("Tiết kết thúc không được nhỏ hơn tiết bắt đầu.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      await classesApi.update(classItem.course_id, classItem.class_id, {
        day_of_week: form.day_of_week || null,
        start_period: form.start_period ? Number(form.start_period) : null,
        end_period: form.end_period ? Number(form.end_period) : null,
        room: form.room || null,
      });
      toast.success(`Đã lưu lịch học lớp ${classItem.class_id}.`);
      onSaved();
      onClose();
    } catch (err) {
      setError(extractApiError(err, "Cập nhật lịch học thất bại."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open
      title="Cập nhật lịch học"
      subtitle={`Lớp ${classItem.class_id} · Môn ${classItem.course_id}`}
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
            form="edit-schedule-form"
            className="btn btn-primary"
            disabled={loading}
          >
            <Save size={15} aria-hidden="true" />
            <span>{loading ? "Đang lưu..." : "Lưu lịch học"}</span>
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

      <form id="edit-schedule-form" onSubmit={handleSubmit}>
        <div className="form-group">
          <label className="form-label" htmlFor="schedule-day">
            Thứ học
          </label>
          <select
            id="schedule-day"
            className="form-select"
            value={form.day_of_week}
            onChange={(e) => setForm({ ...form, day_of_week: e.target.value })}
          >
            <option value="">Chưa xếp lịch</option>
            {Object.entries(DAY_LABELS).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </div>

        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label" htmlFor="schedule-start">
              Tiết bắt đầu
            </label>
            <select
              id="schedule-start"
              className="form-select"
              value={form.start_period}
              onChange={(e) =>
                setForm({
                  ...form,
                  start_period: e.target.value,
                  end_period: e.target.value || "",
                })
              }
            >
              <option value="">Chưa xếp</option>
              {PERIODS.map((p) => (
                <option key={p} value={p}>
                  {periodLabel(p)}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="schedule-end">
              Tiết kết thúc
            </label>
            <select
              id="schedule-end"
              className="form-select"
              value={form.end_period}
              onChange={(e) => setForm({ ...form, end_period: e.target.value })}
            >
              <option value="">Chưa xếp</option>
              {PERIODS.filter(
                (p) => !form.start_period || p >= Number(form.start_period)
              ).map((p) => (
                <option key={p} value={p}>
                  {periodLabel(p)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="schedule-room">
            Phòng học
          </label>
          <input
            id="schedule-room"
            className="form-input"
            placeholder="VD: B1-301, D9-201"
            maxLength={20}
            value={form.room}
            onChange={(e) => setForm({ ...form, room: e.target.value })}
          />
          <p className="form-hint">
            Lịch học và phòng học sẽ đồng bộ ngay trên Thời khóa biểu của giảng viên và sinh viên.
          </p>
        </div>
      </form>
    </Modal>
  );
}

/* ── Modal Phân công giảng viên ────────────────────────────────── */
function AssignTeacherModal({ classItem, onClose, onAssigned }) {
  const toast = useToast();
  const [teachers, setTeachers] = useState([]);
  const [form, setForm] = useState({
    teacher_id: "",
    semester: classItem.semester || "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    teachersApi
      .list(1, 100)
      .then((r) => setTeachers(Array.isArray(r.data) ? r.data : []))
      .catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await classesApi.assignTeacher(classItem.course_id, classItem.class_id, {
        teacher_id: form.teacher_id,
        semester: form.semester,
        class_id: classItem.class_id,
        course_id: classItem.course_id,
      });
      toast.success(`Đã gán giảng viên ${form.teacher_id} vào lớp ${classItem.class_id}.`);
      onAssigned();
      onClose();
    } catch (err) {
      setError(extractApiError(err, "Phân công giảng viên thất bại."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open
      title="Phân công giảng viên"
      subtitle={`Lớp ${classItem.class_id} · Môn ${classItem.course_id}`}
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
            form="assign-teacher-form"
            className="btn btn-primary"
            disabled={loading}
          >
            {loading ? "Đang gán..." : "Xác nhận phân công"}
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

      <form id="assign-teacher-form" onSubmit={handleSubmit}>
        <div className="form-group">
          <label className="form-label" htmlFor="assign-teacher-select">
            Chọn giảng viên *
          </label>
          <select
            id="assign-teacher-select"
            className="form-select"
            required
            value={form.teacher_id}
            onChange={(e) => setForm({ ...form, teacher_id: e.target.value })}
          >
            <option value="">Chọn giảng viên phụ trách</option>
            {teachers.map((t) => (
              <option key={t.teacher_id} value={t.teacher_id}>
                {t.teacher_id} — {t.user?.name || "Chưa cập nhật tên"}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="assign-semester">
            Học kỳ *
          </label>
          <input
            id="assign-semester"
            className="form-input"
            placeholder="VD: 2026.1"
            required
            maxLength={10}
            value={form.semester}
            onChange={(e) => setForm({ ...form, semester: e.target.value })}
          />
        </div>
      </form>
    </Modal>
  );
}

/* ── Main ClassesPage ──────────────────────────────────────────── */
export default function ClassesPage() {
  const { isAdmin, isTeacher, isStudent } = useAuth();
  const toast = useToast();

  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [semesterFilter, setSemesterFilter] = useState("");

  const [showCreate, setShowCreate] = useState(false);
  const [assignTarget, setAssignTarget] = useState(null);
  const [scheduleTarget, setScheduleTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadClasses = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      let res;
      if (isTeacher) {
        res = await classesApi.getTeacherTimetable();
      } else if (isStudent) {
        res = await classesApi.getStudentTimetable();
      } else {
        res = await classesApi.list(null, semesterFilter || null, 1, 100);
      }
      setClasses(Array.isArray(res?.data) ? res.data : []);
    } catch {
      setError("Không thể tải danh sách lớp học phần.");
    } finally {
      setLoading(false);
    }
  }, [semesterFilter, isTeacher, isStudent]);

  useEffect(() => {
    loadClasses();
  }, [loadClasses]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await classesApi.delete(deleteTarget.course_id, deleteTarget.class_id);
      setClasses((prev) =>
        prev.filter(
          (c) =>
            !(
              c.course_id === deleteTarget.course_id &&
              c.class_id === deleteTarget.class_id
            )
        )
      );
      toast.success(`Đã xóa lớp học phần ${deleteTarget.class_id}.`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(extractApiError(err, "Xóa lớp học phần thất bại."));
    } finally {
      setDeleting(false);
    }
  };

  const filtered = classes.filter((c) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      c.class_id?.toLowerCase().includes(q) ||
      c.course_id?.toLowerCase().includes(q) ||
      c.course_name?.toLowerCase().includes(q);
    const matchesSemester = semesterFilter ? c.semester === semesterFilter : true;
    return matchesSearch && matchesSemester;
  });

  const semesters = [...new Set(classes.map((c) => c.semester).filter(Boolean))];

  const pageTitle = isStudent
    ? "Lớp học của tôi"
    : isTeacher
    ? "Lớp học phụ trách"
    : "Quản lý lớp học phần";

  const pageSubtitle = isStudent
    ? "Danh sách các lớp học phần bạn đã đăng ký"
    : isTeacher
    ? "Danh sách các lớp học phần bạn được phân công giảng dạy"
    : "Tạo lớp học phần, xếp lịch phòng học và phân công giảng viên";

  const columns = [
    {
      key: "class_id",
      header: "Mã lớp",
      render: (c) => <span className="badge badge-primary font-mono">{c.class_id}</span>,
    },
    {
      key: "course_id",
      header: "Mã môn",
      render: (c) => <span className="code-chip">{c.course_id}</span>,
    },
    {
      key: "course_name",
      header: "Tên học phần",
      render: (c) => (
        <span className="table-cell-title">{c.course_name || c.course_id}</span>
      ),
    },
    {
      key: "semester",
      header: "Học kỳ",
      render: (c) =>
        c.semester ? (
          <span className="badge badge-indigo">{c.semester}</span>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
    {
      key: "capacity",
      header: "Sĩ số tối đa",
      align: "center",
      render: (c) => c.capacity ?? "—",
    },
    {
      key: "schedule",
      header: "Lịch học",
      render: (c) =>
        c.day_of_week && c.start_period ? (
          <div>
            <div className="table-cell-title">
              {DAY_LABELS[c.day_of_week] || `Thứ ${c.day_of_week}`}
            </div>
            <div className="table-cell-sub">
              Tiết {c.start_period}
              {c.end_period && c.end_period !== c.start_period
                ? `–${c.end_period}`
                : ""}
            </div>
          </div>
        ) : (
          <span className="text-muted">Chưa xếp lịch</span>
        ),
    },
    {
      key: "room",
      header: "Phòng",
      align: "center",
      render: (c) =>
        c.room ? (
          <span className="badge badge-success font-mono">{c.room}</span>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
  ];

  if (isAdmin) {
    columns.push({
      key: "actions",
      header: "Thao tác",
      align: "right",
      render: (c) => (
        <div className="table-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setScheduleTarget(c)}
            title="Cập nhật lịch và phòng học"
          >
            <Calendar size={14} aria-hidden="true" />
            <span>Lịch học</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setAssignTarget(c)}
            title="Phân công giảng viên"
          >
            <UserPlus size={14} aria-hidden="true" />
            <span>Gán GV</span>
          </button>
          <button
            type="button"
            className="btn btn-danger-soft btn-sm"
            onClick={() => setDeleteTarget(c)}
            title="Xóa lớp học phần"
          >
            <Trash2 size={14} aria-hidden="true" />
            <span>Xóa</span>
          </button>
        </div>
      ),
    });
  }

  return (
    <div>
      <PageHeader
        title={pageTitle}
        subtitle={pageSubtitle}
        badge={<span className="badge badge-muted">{filtered.length} lớp</span>}
        actions={
          isAdmin && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setShowCreate(true)}
            >
              <Plus size={16} aria-hidden="true" />
              <span>Tạo lớp học</span>
            </button>
          )
        }
      />

      {isAdmin && (
        <section className="workflow-guide" aria-label="Quy trình mở lớp học phần">
          <div className="workflow-guide-title">
            <Info size={16} aria-hidden="true" />
            <span>Quy trình mở và vận hành lớp học phần</span>
          </div>
          <ol className="workflow-steps">
            <li className="workflow-step">
              <span className="workflow-step-num">1</span>
              <span>Khởi tạo học phần tại trang Môn học.</span>
            </li>
            <li className="workflow-step">
              <span className="workflow-step-num">2</span>
              <span>Mở lớp học phần và thiết lập thứ, tiết, phòng học.</span>
            </li>
            <li className="workflow-step">
              <span className="workflow-step-num">3</span>
              <span>Phân công giảng viên phụ trách thông qua nút Gán GV.</span>
            </li>
            <li className="workflow-step">
              <span className="workflow-step-num">4</span>
              <span>Sinh viên đăng ký tín chỉ tại mục Đăng ký học tập.</span>
            </li>
          </ol>
        </section>
      )}

      <div className="toolbar">
        <div className="toolbar-group">
          <div className="toolbar-search">
            <Search className="search-icon" size={16} aria-hidden="true" />
            <input
              type="search"
              className="form-input"
              placeholder="Tìm theo mã lớp, mã môn hoặc tên học phần..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Tìm kiếm lớp học phần"
            />
          </div>

          <select
            className="form-select toolbar-select"
            value={semesterFilter}
            onChange={(e) => setSemesterFilter(e.target.value)}
            aria-label="Lọc theo học kỳ"
          >
            <option value="">Tất cả học kỳ</option>
            {semesters.map((s) => (
              <option key={s} value={s}>
                Học kỳ {s}
              </option>
            ))}
          </select>

          {(search || semesterFilter) && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setSearch("");
                setSemesterFilter("");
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
        rowKey={(c) => `${c.course_id}-${c.class_id}`}
        loading={loading}
        loadingText="Đang tải danh sách lớp học..."
        error={error}
        onRetry={loadClasses}
        emptyIcon={School}
        emptyTitle={
          search || semesterFilter
            ? "Không tìm thấy lớp học phù hợp"
            : isStudent
            ? "Bạn chưa đăng ký lớp học nào"
            : isTeacher
            ? "Chưa có lớp học phần được phân công"
            : "Chưa có lớp học phần nào"
        }
        emptyDescription={
          search || semesterFilter
            ? "Hãy thử từ khóa khác hoặc xóa bộ lọc học kỳ."
            : isAdmin
            ? "Nhấn nút Tạo lớp học để mở lớp học phần đầu tiên."
            : isStudent
            ? "Truy cập mục Đăng ký học tập để chọn lớp học phần cho kỳ này."
            : undefined
        }
        emptyAction={
          !search &&
          !semesterFilter &&
          isAdmin && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setShowCreate(true)}
            >
              <Plus size={14} aria-hidden="true" />
              <span>Tạo lớp học</span>
            </button>
          )
        }
      />

      {showCreate && (
        <CreateClassModal
          onClose={() => setShowCreate(false)}
          onCreated={loadClasses}
        />
      )}

      {assignTarget && (
        <AssignTeacherModal
          classItem={assignTarget}
          onClose={() => setAssignTarget(null)}
          onAssigned={loadClasses}
        />
      )}

      {scheduleTarget && (
        <EditScheduleModal
          classItem={scheduleTarget}
          onClose={() => setScheduleTarget(null)}
          onSaved={loadClasses}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Xóa lớp học phần"
        message={
          deleteTarget
            ? `Bạn có chắc chắn muốn xóa lớp "${deleteTarget.class_id}" (môn ${deleteTarget.course_id})?`
            : ""
        }
        note="Tất cả bản ghi đăng ký học tập liên quan đến lớp này cũng sẽ bị xóa vĩnh viễn."
        confirmLabel="Xóa lớp học"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
