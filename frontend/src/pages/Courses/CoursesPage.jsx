/**
 * CoursesPage — Trang Quản lý môn học / học phần
 * - Quản trị viên: Thêm, xóa môn học và thiết lập quan hệ học phần tiên quyết
 * - Giảng viên / Sinh viên: Tra cứu danh mục học phần và điều kiện tiên quyết
 */
import { useState, useEffect, useCallback } from "react";
import {
  Library,
  Plus,
  GitBranch,
  Trash2,
  Search,
  Save,
  X,
  AlertCircle,
} from "lucide-react";
import { coursesApi } from "../../api";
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

export default function CoursesPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  // Biểu mẫu thêm học phần mới
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ course_id: "", course_name: "" });
  const [selectedPrereqs, setSelectedPrereqs] = useState([]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  // Xác nhận xóa học phần
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Hộp thoại quản lý môn tiên quyết
  const [prereqModal, setPrereqModal] = useState(null);
  const [prereqList, setPrereqList] = useState([]);
  const [prereqLoading, setPrereqLoading] = useState(false);
  const [addPrereqId, setAddPrereqId] = useState("");
  const [prereqError, setPrereqError] = useState("");
  const [prereqSaving, setPrereqSaving] = useState(false);
  const [removePrereqTarget, setRemovePrereqTarget] = useState(null);
  const [removingPrereq, setRemovingPrereq] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await coursesApi.list();
      setCourses(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setError(extractApiError(err, "Không thể tải danh sách môn học."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const togglePrereq = (courseId) => {
    setSelectedPrereqs((prev) =>
      prev.includes(courseId)
        ? prev.filter((id) => id !== courseId)
        : [...prev, courseId]
    );
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      await coursesApi.create(form);
      for (const prereqId of selectedPrereqs) {
        try {
          await coursesApi.addPrerequisite(form.course_id, prereqId);
        } catch {
          // Bỏ qua nếu đã tồn tại
        }
      }
      toast.success(`Đã thêm môn học "${form.course_name}" (${form.course_id}).`);
      setShowForm(false);
      setForm({ course_id: "", course_name: "" });
      setSelectedPrereqs([]);
      fetchData();
    } catch (err) {
      setFormError(extractApiError(err, "Thêm môn học mới thất bại."));
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDeleteCourse = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await coursesApi.delete(deleteTarget.course_id);
      toast.success(`Đã xóa môn học ${deleteTarget.course_id}.`);
      setDeleteTarget(null);
      fetchData();
    } catch (err) {
      toast.error(extractApiError(err, "Xóa môn học thất bại."));
    } finally {
      setDeleting(false);
    }
  };

  const openPrereqModal = async (course) => {
    setPrereqModal(course);
    setAddPrereqId("");
    setPrereqError("");
    setPrereqLoading(true);
    try {
      const res = await coursesApi.getById(course.course_id);
      setPrereqList(Array.isArray(res.data?.prerequisites) ? res.data.prerequisites : []);
    } catch (err) {
      setPrereqError(
        extractApiError(err, "Không thể tải danh sách môn tiên quyết.")
      );
    } finally {
      setPrereqLoading(false);
    }
  };

  const closePrereqModal = () => {
    setPrereqModal(null);
    setPrereqList([]);
    setAddPrereqId("");
    setPrereqError("");
  };

  const handleAddPrereq = async () => {
    if (!addPrereqId.trim() || !prereqModal) return;
    setPrereqSaving(true);
    setPrereqError("");
    try {
      await coursesApi.addPrerequisite(prereqModal.course_id, addPrereqId.trim());
      toast.success(
        `Đã thêm môn tiên quyết ${addPrereqId.trim()} cho ${prereqModal.course_id}.`
      );
      setAddPrereqId("");
      const res = await coursesApi.getById(prereqModal.course_id);
      setPrereqList(Array.isArray(res.data?.prerequisites) ? res.data.prerequisites : []);
    } catch (err) {
      setPrereqError(extractApiError(err, "Không thể thêm môn tiên quyết."));
    } finally {
      setPrereqSaving(false);
    }
  };

  const handleConfirmRemovePrereq = async () => {
    if (!removePrereqTarget || !prereqModal) return;
    setRemovingPrereq(true);
    setPrereqError("");
    try {
      await coursesApi.removePrerequisite(
        prereqModal.course_id,
        removePrereqTarget
      );
      setPrereqList((prev) =>
        prev.filter((p) => p.prerequisite_course_id !== removePrereqTarget)
      );
      toast.success(
        `Đã gỡ môn tiên quyết ${removePrereqTarget} khỏi ${prereqModal.course_id}.`
      );
      setRemovePrereqTarget(null);
    } catch (err) {
      toast.error(extractApiError(err, "Gỡ môn tiên quyết thất bại."));
    } finally {
      setRemovingPrereq(false);
    }
  };

  const filtered = courses.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      c.course_id?.toLowerCase().includes(q) ||
      c.course_name?.toLowerCase().includes(q)
    );
  });

  const columns = [
    {
      key: "course_id",
      header: "Mã học phần",
      render: (c) => <span className="badge badge-indigo font-mono">{c.course_id}</span>,
    },
    {
      key: "course_name",
      header: "Tên môn học",
      render: (c) => <span className="table-cell-title">{c.course_name}</span>,
    },
    {
      key: "prerequisites",
      header: "Học phần tiên quyết",
      render: (c) => (
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => openPrereqModal(c)}
        >
          <GitBranch size={14} aria-hidden="true" />
          <span>Xem / Thiết lập</span>
        </button>
      ),
    },
  ];

  if (isAdmin) {
    columns.push({
      key: "actions",
      header: "Thao tác",
      align: "right",
      render: (c) => (
        <button
          type="button"
          className="btn btn-danger-soft btn-sm"
          onClick={() => setDeleteTarget(c)}
        >
          <Trash2 size={14} aria-hidden="true" />
          <span>Xóa</span>
        </button>
      ),
    });
  }

  return (
    <div>
      <PageHeader
        title="Danh mục môn học"
        subtitle="Quản lý thông tin học phần và điều kiện học phần tiên quyết"
        badge={<span className="badge badge-muted">{filtered.length} môn học</span>}
        actions={
          isAdmin && (
            <button
              type="button"
              className={`btn ${showForm ? "btn-secondary" : "btn-primary"}`}
              onClick={() => {
                setShowForm((prev) => !prev);
                setFormError("");
              }}
            >
              {showForm ? (
                <>
                  <X size={16} aria-hidden="true" />
                  <span>Đóng biểu mẫu</span>
                </>
              ) : (
                <>
                  <Plus size={16} aria-hidden="true" />
                  <span>Thêm môn học</span>
                </>
              )}
            </button>
          )
        }
      />

      {showForm && isAdmin && (
        <section className="card form-card" aria-label="Thêm môn học mới">
          <div className="card-header">
            <div className="card-title-group">
              <h2 className="card-title">Thêm học phần mới</h2>
              <span className="card-subtitle">
                Khai báo mã học phần, tên môn và các học phần tiên quyết (nếu có)
              </span>
            </div>
          </div>

          {formError && (
            <div className="alert alert-error" role="alert">
              <AlertCircle size={18} aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          <form onSubmit={handleSave}>
            <div className="form-grid-1-2">
              <div className="form-group">
                <label className="form-label" htmlFor="new-course-id">
                  Mã học phần *
                </label>
                <input
                  id="new-course-id"
                  className="form-input"
                  placeholder="VD: CS101"
                  maxLength={10}
                  required
                  value={form.course_id}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, course_id: e.target.value }))
                  }
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="new-course-name">
                  Tên môn học *
                </label>
                <input
                  id="new-course-name"
                  className="form-input"
                  placeholder="VD: Hệ điều hành"
                  maxLength={100}
                  required
                  value={form.course_name}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, course_name: e.target.value }))
                  }
                />
              </div>
            </div>

            <div className="form-group">
              <span className="form-label">Chọn môn học tiên quyết (tùy chọn)</span>
              <div className="prereq-picker-box">
                {courses.length === 0 ? (
                  <span className="text-muted">
                    Chưa có môn học nào trong hệ thống để chọn làm tiên quyết.
                  </span>
                ) : (
                  courses.map((c) => {
                    const checked = selectedPrereqs.includes(c.course_id);
                    return (
                      <label
                        key={c.course_id}
                        className={`prereq-option ${checked ? "is-selected" : ""}`}
                      >
                        <input
                          type="checkbox"
                          className="checkbox-input"
                          checked={checked}
                          onChange={() => togglePrereq(c.course_id)}
                        />
                        <span className="font-mono">{c.course_id}</span>
                        <span>{c.course_name}</span>
                      </label>
                    );
                  })
                )}
              </div>

              {selectedPrereqs.length > 0 && (
                <div className="prereq-selected-bar">
                  <span>Đã chọn ({selectedPrereqs.length}):</span>
                  <strong>{selectedPrereqs.join(", ")}</strong>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setSelectedPrereqs([])}
                  >
                    <X size={13} aria-hidden="true" />
                    <span>Bỏ chọn tất cả</span>
                  </button>
                </div>
              )}
            </div>

            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={saving}>
                <Save size={15} aria-hidden="true" />
                <span>{saving ? "Đang lưu..." : "Lưu môn học"}</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setShowForm(false);
                  setSelectedPrereqs([]);
                }}
                disabled={saving}
              >
                Hủy
              </button>
            </div>
          </form>
        </section>
      )}

      <div className="toolbar">
        <div className="toolbar-group">
          <div className="toolbar-search">
            <Search className="search-icon" size={16} aria-hidden="true" />
            <input
              type="search"
              className="form-input"
              placeholder="Tìm theo mã học phần hoặc tên môn học..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Tìm kiếm môn học"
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
        rowKey="course_id"
        loading={loading}
        loadingText="Đang tải danh mục môn học..."
        error={error}
        onRetry={fetchData}
        emptyIcon={Library}
        emptyTitle={
          search ? "Không tìm thấy môn học phù hợp" : "Chưa có môn học nào"
        }
        emptyDescription={
          search
            ? "Thử tìm kiếm với mã học phần hoặc từ khóa khác."
            : isAdmin
            ? "Nhấn nút Thêm môn học để khởi tạo danh mục học phần."
            : "Danh mục môn học hiện đang trống."
        }
        emptyAction={
          !search &&
          isAdmin && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setShowForm(true)}
            >
              <Plus size={14} aria-hidden="true" />
              <span>Thêm môn học</span>
            </button>
          )
        }
      />

      {/* Modal quản lý học phần tiên quyết */}
      {prereqModal && (
        <Modal
          open
          title="Học phần tiên quyết"
          subtitle={`${prereqModal.course_id} — ${prereqModal.course_name}`}
          onClose={closePrereqModal}
          footer={
            <button
              type="button"
              className="btn btn-secondary"
              onClick={closePrereqModal}
            >
              Đóng
            </button>
          }
        >
          {prereqError && (
            <div className="alert alert-error" role="alert">
              <AlertCircle size={18} aria-hidden="true" />
              <span>{prereqError}</span>
            </div>
          )}

          {isAdmin && (
            <div className="form-group">
              <label className="form-label" htmlFor="add-prereq-select">
                Thêm học phần tiên quyết
              </label>
              <div className="form-actions">
                <select
                  id="add-prereq-select"
                  className="form-select toolbar-select"
                  value={addPrereqId}
                  onChange={(e) => setAddPrereqId(e.target.value)}
                >
                  <option value="">Chọn học phần</option>
                  {courses
                    .filter(
                      (c) =>
                        c.course_id !== prereqModal.course_id &&
                        !prereqList.some(
                          (p) => p.prerequisite_course_id === c.course_id
                        )
                    )
                    .map((c) => (
                      <option key={c.course_id} value={c.course_id}>
                        {c.course_id} — {c.course_name}
                      </option>
                    ))}
                </select>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={!addPrereqId || prereqSaving}
                  onClick={handleAddPrereq}
                >
                  <Plus size={15} aria-hidden="true" />
                  <span>{prereqSaving ? "Đang thêm..." : "Thêm"}</span>
                </button>
              </div>
            </div>
          )}

          {prereqLoading ? (
            <div className="loading-page" role="status">
              <span className="spinner" aria-hidden="true" />
              <span>Đang tải điều kiện tiên quyết...</span>
            </div>
          ) : prereqList.length === 0 ? (
            <EmptyState
              icon={GitBranch}
              title="Không có môn tiên quyết"
              description="Sinh viên có thể đăng ký trực tiếp học phần này mà không cần điều kiện tiên quyết."
              compact
            />
          ) : (
            <div className="prereq-list">
              {prereqList.map((p) => (
                <div key={p.prerequisite_course_id} className="prereq-row">
                  <div>
                    <span className="badge badge-indigo font-mono">
                      {p.prerequisite_course_id}
                    </span>
                    {p.prerequisite_course_name && (
                      <span className="program-name">
                        {" "}
                        — {p.prerequisite_course_name}
                      </span>
                    )}
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      className="btn btn-danger-soft btn-sm"
                      onClick={() =>
                        setRemovePrereqTarget(p.prerequisite_course_id)
                      }
                    >
                      <Trash2 size={13} aria-hidden="true" />
                      <span>Gỡ</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </Modal>
      )}

      {/* Xác nhận xóa môn học */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Xóa môn học"
        message={
          deleteTarget
            ? `Bạn có chắc chắn muốn xóa môn học "${deleteTarget.course_name}" (${deleteTarget.course_id})?`
            : ""
        }
        note="Không thể xóa học phần nếu đang có lớp học phần hoặc dữ liệu đăng ký phụ thuộc."
        confirmLabel="Xóa môn học"
        loading={deleting}
        onConfirm={handleConfirmDeleteCourse}
        onCancel={() => setDeleteTarget(null)}
      />

      {/* Xác nhận gỡ môn tiên quyết */}
      <ConfirmDialog
        open={Boolean(removePrereqTarget)}
        title="Gỡ môn tiên quyết"
        message={
          removePrereqTarget && prereqModal
            ? `Gỡ học phần tiên quyết "${removePrereqTarget}" khỏi môn "${prereqModal.course_id}"?`
            : ""
        }
        confirmLabel="Gỡ tiên quyết"
        loading={removingPrereq}
        onConfirm={handleConfirmRemovePrereq}
        onCancel={() => setRemovePrereqTarget(null)}
      />
    </div>
  );
}
