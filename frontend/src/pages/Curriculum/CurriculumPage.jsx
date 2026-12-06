/**
 * CurriculumPage — Trang Quản lý chương trình đào tạo
 * - Quản trị viên: Tạo, đổi tên, xóa chương trình đào tạo; thêm hoặc gỡ học phần khỏi chương trình
 * - Giảng viên / Sinh viên: Tra cứu khung chương trình đào tạo và danh sách học phần tương ứng
 */
import { useState, useEffect, useCallback } from "react";
import {
  BookOpen,
  Plus,
  PenTool,
  Trash2,
  Save,
  X,
  AlertCircle,
} from "lucide-react";
import { curriculumApi, coursesApi } from "../../api";
import { useAuth } from "../../context/AuthContext";
import {
  PageHeader,
  DataTable,
  ConfirmDialog,
  useToast,
} from "../../components/UI";

function extractApiError(err, fallback) {
  const detail = err?.response?.data?.detail;
  if (Array.isArray(detail)) {
    return detail.map((d) => d.msg || JSON.stringify(d)).join("; ");
  }
  return typeof detail === "string" ? detail : fallback;
}

export default function CurriculumPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();

  // Danh sách chương trình
  const [programs, setPrograms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Biểu mẫu tạo mới
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ program_id: "", program_name: "" });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  // Đổi tên trực tiếp
  const [editId, setEditId] = useState(null);
  const [editName, setEditName] = useState("");
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState("");

  // Xóa chương trình
  const [deleteProgramTarget, setDeleteProgramTarget] = useState(null);
  const [deletingProgram, setDeletingProgram] = useState(false);

  // Chi tiết học phần thuộc chương trình
  const [detailId, setDetailId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [allCourses, setAllCourses] = useState([]);
  const [addCourseId, setAddCourseId] = useState("");
  const [addPrereqId, setAddPrereqId] = useState("");
  const [courseAdding, setCourseAdding] = useState(false);
  const [courseError, setCourseError] = useState("");

  // Gỡ học phần khỏi chương trình
  const [removeCourseTarget, setRemoveCourseTarget] = useState(null);
  const [removingCourse, setRemovingCourse] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await curriculumApi.list();
      setPrograms(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setError(
        extractApiError(err, "Không thể tải danh sách chương trình đào tạo.")
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const openDetail = useCallback(async (programId) => {
    setDetailId(programId);
    setDetailLoading(true);
    setDetailError("");
    setCourseError("");
    setAddCourseId("");
    setAddPrereqId("");
    try {
      const [detRes, cRes] = await Promise.all([
        curriculumApi.getById(programId),
        coursesApi.list(),
      ]);
      setDetail(detRes.data);
      setAllCourses(Array.isArray(cRes.data) ? cRes.data : []);
    } catch (err) {
      setDetailError(
        extractApiError(err, "Không thể tải chi tiết học phần của chương trình.")
      );
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const closeDetail = () => {
    setDetailId(null);
    setDetail(null);
    setDetailError("");
    setCourseError("");
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      await curriculumApi.create(form);
      toast.success(`Đã tạo chương trình đào tạo "${form.program_name}".`);
      setShowForm(false);
      setForm({ program_id: "", program_name: "" });
      fetchData();
    } catch (err) {
      setFormError(extractApiError(err, "Tạo chương trình đào tạo thất bại."));
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDeleteProgram = async () => {
    if (!deleteProgramTarget) return;
    setDeletingProgram(true);
    try {
      await curriculumApi.delete(deleteProgramTarget.program_id);
      if (detailId === deleteProgramTarget.program_id) {
        closeDetail();
      }
      toast.success(
        `Đã xóa chương trình đào tạo ${deleteProgramTarget.program_id}.`
      );
      setDeleteProgramTarget(null);
      fetchData();
    } catch (err) {
      toast.error(extractApiError(err, "Xóa chương trình đào tạo thất bại."));
    } finally {
      setDeletingProgram(false);
    }
  };

  const startEdit = (program) => {
    setEditId(program.program_id);
    setEditName(program.program_name);
    setEditError("");
  };

  const cancelEdit = () => {
    setEditId(null);
    setEditName("");
    setEditError("");
  };

  const handleSaveEdit = async (programId) => {
    if (!editName.trim()) {
      setEditError("Tên chương trình không được để trống.");
      return;
    }
    setEditSaving(true);
    setEditError("");
    try {
      await curriculumApi.update(programId, { program_name: editName.trim() });
      setPrograms((prev) =>
        prev.map((p) =>
          p.program_id === programId ? { ...p, program_name: editName.trim() } : p
        )
      );
      if (detailId === programId) {
        setDetail((prev) =>
          prev ? { ...prev, program_name: editName.trim() } : prev
        );
      }
      toast.success(`Đã cập nhật tên chương trình ${programId}.`);
      cancelEdit();
    } catch (err) {
      setEditError(extractApiError(err, "Cập nhật tên chương trình thất bại."));
    } finally {
      setEditSaving(false);
    }
  };

  const handleAddCourse = async () => {
    if (!addCourseId) {
      setCourseError("Vui lòng chọn một môn học cần thêm.");
      return;
    }
    setCourseAdding(true);
    setCourseError("");
    try {
      await curriculumApi.addCourse(detailId, addCourseId);
      if (addPrereqId) {
        try {
          await coursesApi.addPrerequisite(addCourseId, addPrereqId);
        } catch {
          // Quan hệ tiên quyết có thể đã tồn tại
        }
      }
      const res = await curriculumApi.getById(detailId);
      setDetail(res.data);
      toast.success(
        `Đã thêm môn ${addCourseId} vào chương trình ${detailId}.`
      );
      setAddCourseId("");
      setAddPrereqId("");
    } catch (err) {
      setCourseError(extractApiError(err, "Thêm môn học vào chương trình thất bại."));
    } finally {
      setCourseAdding(false);
    }
  };

  const handleConfirmRemoveCourse = async () => {
    if (!removeCourseTarget || !detailId) return;
    setRemovingCourse(true);
    setCourseError("");
    try {
      await curriculumApi.removeCourse(detailId, removeCourseTarget);
      setDetail((prev) => ({
        ...prev,
        curriculum_courses: (prev?.curriculum_courses || []).filter(
          (cc) => cc.course_id !== removeCourseTarget
        ),
      }));
      toast.success(
        `Đã gỡ môn ${removeCourseTarget} khỏi chương trình ${detailId}.`
      );
      setRemoveCourseTarget(null);
    } catch (err) {
      toast.error(extractApiError(err, "Gỡ môn học khỏi chương trình thất bại."));
    } finally {
      setRemovingCourse(false);
    }
  };

  const addedCourseIds = new Set(
    (detail?.curriculum_courses || []).map((cc) => cc.course_id)
  );
  const availableCourses = allCourses.filter(
    (c) => !addedCourseIds.has(c.course_id)
  );

  const programColumns = [
    {
      key: "program_id",
      header: "Mã chương trình",
      render: (p) => (
        <span className="badge badge-indigo font-mono">{p.program_id}</span>
      ),
    },
    {
      key: "program_name",
      header: "Tên chương trình đào tạo",
      render: (p) =>
        isAdmin && editId === p.program_id ? (
          <div className="inline-edit-group">
            <input
              className="form-input"
              value={editName}
              maxLength={100}
              autoFocus
              aria-label="Tên chương trình đào tạo mới"
              onChange={(e) => setEditName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSaveEdit(p.program_id);
                if (e.key === "Escape") cancelEdit();
              }}
            />
            {editError && <span className="form-error">{editError}</span>}
            <div className="form-actions">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => handleSaveEdit(p.program_id)}
                disabled={editSaving}
              >
                <Save size={13} aria-hidden="true" />
                <span>{editSaving ? "Đang lưu..." : "Lưu"}</span>
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={cancelEdit}
                disabled={editSaving}
              >
                Hủy
              </button>
            </div>
          </div>
        ) : (
          <span className="table-cell-title">{p.program_name}</span>
        ),
    },
    {
      key: "actions",
      header: "Thao tác",
      align: "right",
      render: (p) => (
        <div className="table-actions">
          <button
            type="button"
            className={`btn btn-sm ${
              detailId === p.program_id ? "btn-primary" : "btn-secondary"
            }`}
            onClick={() =>
              detailId === p.program_id ? closeDetail() : openDetail(p.program_id)
            }
          >
            <BookOpen size={14} aria-hidden="true" />
            <span>{detailId === p.program_id ? "Đang mở" : "Môn học"}</span>
          </button>

          {isAdmin && editId !== p.program_id && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => startEdit(p)}
              title="Đổi tên chương trình"
            >
              <PenTool size={14} aria-hidden="true" />
              <span>Sửa</span>
            </button>
          )}

          {isAdmin && (
            <button
              type="button"
              className="btn btn-danger-soft btn-sm"
              onClick={() => setDeleteProgramTarget(p)}
              title="Xóa chương trình"
            >
              <Trash2 size={14} aria-hidden="true" />
              <span>Xóa</span>
            </button>
          )}
        </div>
      ),
    },
  ];

  const detailCourseColumns = [
    {
      key: "course_id",
      header: "Mã học phần",
      render: (cc) => <span className="code-chip">{cc.course_id}</span>,
    },
    {
      key: "course_name",
      header: "Tên môn học",
      render: (cc) => (
        <span className="table-cell-title">
          {cc.course?.course_name || cc.course_id}
        </span>
      ),
    },
  ];

  if (isAdmin) {
    detailCourseColumns.push({
      key: "remove",
      header: "",
      align: "right",
      render: (cc) => (
        <button
          type="button"
          className="btn btn-danger-soft btn-sm"
          onClick={() => setRemoveCourseTarget(cc.course_id)}
        >
          <Trash2 size={13} aria-hidden="true" />
          <span>Gỡ</span>
        </button>
      ),
    });
  }

  return (
    <div>
      <PageHeader
        title="Chương trình đào tạo"
        subtitle="Quản lý khung chương trình đào tạo theo ngành và danh mục học phần cấu thành"
        badge={
          <span className="badge badge-muted">{programs.length} chương trình</span>
        }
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
                  <span>Thêm chương trình</span>
                </>
              )}
            </button>
          )
        }
      />

      {showForm && isAdmin && (
        <section className="card form-card" aria-label="Thêm chương trình đào tạo">
          <div className="card-header">
            <div className="card-title-group">
              <h2 className="card-title">Thêm chương trình đào tạo mới</h2>
              <span className="card-subtitle">
                Nhập mã định danh và tên chương trình đào tạo chính thức
              </span>
            </div>
          </div>

          {formError && (
            <div className="alert alert-error" role="alert">
              <AlertCircle size={18} aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          <form onSubmit={handleCreate}>
            <div className="form-grid-1-2">
              <div className="form-group">
                <label className="form-label" htmlFor="cur-program-id">
                  Mã chương trình *
                </label>
                <input
                  id="cur-program-id"
                  className="form-input"
                  placeholder="VD: CS2025"
                  maxLength={10}
                  required
                  value={form.program_id}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, program_id: e.target.value }))
                  }
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="cur-program-name">
                  Tên chương trình *
                </label>
                <input
                  id="cur-program-name"
                  className="form-input"
                  placeholder="VD: Khoa học Máy tính"
                  maxLength={30}
                  required
                  value={form.program_name}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, program_name: e.target.value }))
                  }
                />
              </div>
            </div>

            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={saving}>
                <Save size={15} aria-hidden="true" />
                <span>{saving ? "Đang lưu..." : "Lưu chương trình"}</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowForm(false)}
                disabled={saving}
              >
                Hủy
              </button>
            </div>
          </form>
        </section>
      )}

      <div className={detailId ? "split-detail-layout" : ""}>
        <DataTable
          title={`Danh sách chương trình (${programs.length})`}
          columns={programColumns}
          data={programs}
          rowKey="program_id"
          rowClassName={(p) =>
            detailId === p.program_id ? "is-selected-row" : ""
          }
          loading={loading}
          loadingText="Đang tải chương trình đào tạo..."
          error={error}
          onRetry={fetchData}
          emptyIcon={BookOpen}
          emptyTitle="Chưa có chương trình đào tạo nào"
          emptyDescription={
            isAdmin
              ? "Nhấn nút Thêm chương trình để tạo khung chương trình đào tạo đầu tiên."
              : "Danh sách chương trình đào tạo hiện đang trống."
          }
          emptyAction={
            isAdmin && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setShowForm(true)}
              >
                <Plus size={14} aria-hidden="true" />
                <span>Thêm chương trình</span>
              </button>
            )
          }
        />

        {/* Khung chi tiết danh mục môn học của chương trình */}
        {detailId && (
          <div className="data-table-card">
            <div className="data-table-card-header">
              <div className="card-title-group">
                <h2 className="card-title">
                  Học phần thuộc <span className="font-mono">{detailId}</span>
                </h2>
                {detail && (
                  <span className="card-subtitle">{detail.program_name}</span>
                )}
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={closeDetail}
              >
                <X size={15} aria-hidden="true" />
                <span>Đóng</span>
              </button>
            </div>

            {isAdmin && !detailLoading && !detailError && (
              <div className="detail-panel-section">
                <div className="form-grid-2">
                  <div className="form-group">
                    <label className="form-label" htmlFor="cur-add-course">
                      Thêm học phần vào khung *
                    </label>
                    <select
                      id="cur-add-course"
                      className="form-select"
                      value={addCourseId}
                      onChange={(e) => {
                        setAddCourseId(e.target.value);
                        setCourseError("");
                      }}
                    >
                      <option value="">Chọn học phần</option>
                      {availableCourses.map((c) => (
                        <option key={c.course_id} value={c.course_id}>
                          [{c.course_id}] {c.course_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="cur-add-prereq">
                      Gắn môn tiên quyết (tùy chọn)
                    </label>
                    <select
                      id="cur-add-prereq"
                      className="form-select"
                      value={addPrereqId}
                      onChange={(e) => setAddPrereqId(e.target.value)}
                      disabled={!addCourseId}
                    >
                      <option value="">Không có</option>
                      {(detail?.curriculum_courses || []).map((cc) => (
                        <option key={cc.course_id} value={cc.course_id}>
                          [{cc.course_id}] {cc.course?.course_name || cc.course_id}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {courseError && (
                  <div className="alert alert-error" role="alert">
                    <AlertCircle size={16} aria-hidden="true" />
                    <span>{courseError}</span>
                  </div>
                )}

                <div className="form-actions">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={handleAddCourse}
                    disabled={courseAdding || !addCourseId}
                  >
                    <Plus size={14} aria-hidden="true" />
                    <span>
                      {courseAdding ? "Đang thêm..." : "Thêm vào chương trình"}
                    </span>
                  </button>
                  {availableCourses.length === 0 && (
                    <span className="form-hint">
                      Tất cả môn học trên hệ thống đã thuộc chương trình này.
                    </span>
                  )}
                </div>
              </div>
            )}

            <DataTable
              columns={detailCourseColumns}
              data={detail?.curriculum_courses || []}
              rowKey="course_id"
              loading={detailLoading}
              loadingText="Đang tải danh sách môn học..."
              error={detailError}
              onRetry={() => openDetail(detailId)}
              emptyIcon={BookOpen}
              emptyTitle="Chương trình chưa có học phần nào"
              emptyDescription={
                isAdmin
                  ? "Chọn học phần ở khung bên trên để thêm vào chương trình đào tạo."
                  : "Chưa có học phần nào được gán vào chương trình đào tạo này."
              }
            />
          </div>
        )}
      </div>

      {/* Xác nhận xóa chương trình đào tạo */}
      <ConfirmDialog
        open={Boolean(deleteProgramTarget)}
        title="Xóa chương trình đào tạo"
        message={
          deleteProgramTarget
            ? `Bạn có chắc chắn muốn xóa chương trình "${deleteProgramTarget.program_name}" (${deleteProgramTarget.program_id})?`
            : ""
        }
        note="Thao tác này không thể hoàn tác. Đảm bảo không còn sinh viên đang thuộc chương trình này."
        confirmLabel="Xóa chương trình"
        loading={deletingProgram}
        onConfirm={handleConfirmDeleteProgram}
        onCancel={() => setDeleteProgramTarget(null)}
      />

      {/* Xác nhận gỡ học phần khỏi chương trình */}
      <ConfirmDialog
        open={Boolean(removeCourseTarget)}
        title="Gỡ môn học khỏi chương trình"
        message={
          removeCourseTarget
            ? `Gỡ học phần "${removeCourseTarget}" khỏi chương trình đào tạo "${detailId}"?`
            : ""
        }
        confirmLabel="Gỡ học phần"
        loading={removingCourse}
        onConfirm={handleConfirmRemoveCourse}
        onCancel={() => setRemoveCourseTarget(null)}
      />
    </div>
  );
}
