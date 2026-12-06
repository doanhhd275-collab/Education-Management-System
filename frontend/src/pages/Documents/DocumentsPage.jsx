/**
 * Trang Tài liệu học tập (DocumentsPage)
 * - Giảng viên / Quản trị viên: Đăng tải liên kết tài liệu theo môn/lớp và quản lý xóa
 * - Sinh viên: Tìm kiếm, lọc tài liệu theo lớp học phần và mở tài liệu tham khảo
 */
import { useState, useEffect, useCallback } from "react";
import {
  FileText,
  Plus,
  Search,
  ExternalLink,
  Trash2,
  Clock,
  X,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { documentsApi, classesApi } from "../../api";
import { useAuth } from "../../context/AuthContext";
import {
  PageHeader,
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

/* ── Modal Đăng tài liệu mới (Giảng viên / Quản trị viên) ───────── */
function CreateDocModal({ onClose, onCreated, myClasses }) {
  const toast = useToast();
  const [form, setForm] = useState({
    document_id: "",
    document_name: "",
    link_url: "",
    deadline: "",
    class_id: "",
    course_id: "",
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await documentsApi.create({
        document_id: form.document_id,
        document_name: form.document_name,
        link_url: form.link_url || undefined,
        deadline: form.deadline || undefined,
        class_id: form.class_id || undefined,
        course_id: form.course_id || undefined,
      });
      toast.success(`Đã đăng tài liệu "${form.document_name}".`);
      onCreated();
      onClose();
    } catch (err) {
      setError(extractApiError(err, "Đăng tài liệu học tập thất bại."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open
      title="Đăng tài liệu học tập mới"
      subtitle="Chia sẻ bài giảng, đề cương hoặc tài liệu tham khảo cho lớp học phần"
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
            form="create-doc-form"
            className="btn btn-primary"
            disabled={loading}
          >
            {loading ? "Đang lưu..." : "Đăng tài liệu"}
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

      <form id="create-doc-form" onSubmit={handleSubmit}>
        <div className="form-grid-1-2">
          <div className="form-group">
            <label className="form-label" htmlFor="doc-id">
              Mã tài liệu *
            </label>
            <input
              id="doc-id"
              className="form-input"
              placeholder="VD: DOC010"
              required
              maxLength={10}
              value={form.document_id}
              onChange={(e) =>
                setForm({ ...form, document_id: e.target.value })
              }
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="doc-name">
              Tên tài liệu *
            </label>
            <input
              id="doc-name"
              className="form-input"
              placeholder="VD: Bài giảng Chương 1 — Tổng quan"
              required
              maxLength={50}
              value={form.document_name}
              onChange={(e) =>
                setForm({ ...form, document_name: e.target.value })
              }
            />
          </div>
        </div>

        <div className="form-grid-2">
          <div className="form-group">
            <label className="form-label" htmlFor="doc-class">
              Lớp học phần (tùy chọn)
            </label>
            {myClasses.length > 0 ? (
              <select
                id="doc-class"
                className="form-select"
                value={form.class_id}
                onChange={handleClassChange}
              >
                <option value="">Tất cả / Không chọn riêng</option>
                {myClasses.map((c) => (
                  <option key={`${c.course_id}-${c.class_id}`} value={c.class_id}>
                    {c.course_id} · {c.class_id}
                  </option>
                ))}
              </select>
            ) : (
              <input
                id="doc-class"
                className="form-input"
                placeholder="VD: CS101-01"
                maxLength={10}
                value={form.class_id}
                onChange={(e) => setForm({ ...form, class_id: e.target.value })}
              />
            )}
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="doc-course">
              Mã học phần (tùy chọn)
            </label>
            <input
              id="doc-course"
              className="form-input"
              placeholder="VD: CS101"
              maxLength={10}
              value={form.course_id}
              onChange={(e) => setForm({ ...form, course_id: e.target.value })}
            />
          </div>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="doc-link">
            Đường dẫn tài liệu
          </label>
          <input
            id="doc-link"
            className="form-input"
            type="url"
            placeholder="https://drive.google.com/..."
            value={form.link_url}
            onChange={(e) => setForm({ ...form, link_url: e.target.value })}
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="doc-deadline">
            Thời hạn tham khảo (tùy chọn)
          </label>
          <input
            id="doc-deadline"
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

/* ── Main DocumentsPage ────────────────────────────────────────── */
export default function DocumentsPage() {
  const { isTeacher, isAdmin, isStudent, user } = useAuth();
  const toast = useToast();

  const [docs, setDocs] = useState([]);
  const [myClasses, setMyClasses] = useState([]);
  const [filterClass, setFilterClass] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showCreate, setShowCreate] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [docRes, classRes] = await Promise.all([
        documentsApi.list(null, 1, 100, filterClass || undefined),
        classesApi.list(null, null, 1, 100),
      ]);

      const docList = Array.isArray(docRes.data) ? docRes.data : [];
      const classList = Array.isArray(classRes.data) ? classRes.data : [];
      setDocs(docList);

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
    } catch {
      setError("Không thể tải kho tài liệu học tập.");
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
      await documentsApi.delete(deleteTarget.document_id);
      toast.success(`Đã xóa tài liệu "${deleteTarget.document_name}".`);
      setDeleteTarget(null);
      loadAll();
    } catch (err) {
      toast.error(extractApiError(err, "Xóa tài liệu thất bại."));
    } finally {
      setDeleting(false);
    }
  };

  const filtered = docs.filter((d) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      d.document_name?.toLowerCase().includes(q) ||
      d.document_id?.toLowerCase().includes(q) ||
      d.course_id?.toLowerCase().includes(q) ||
      d.class_id?.toLowerCase().includes(q)
    );
  });

  return (
    <div>
      <PageHeader
        title="Tài liệu học tập"
        subtitle="Bài giảng, giáo trình và học liệu số phục vụ giảng dạy và tự học"
        badge={<span className="badge badge-muted">{filtered.length} tài liệu</span>}
        actions={
          (isTeacher || isAdmin) && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setShowCreate(true)}
            >
              <Plus size={16} aria-hidden="true" />
              <span>Đăng tài liệu</span>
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
              placeholder="Tìm theo tên tài liệu, mã tài liệu hoặc mã môn..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Tìm kiếm tài liệu học tập"
            />
          </div>

          <select
            className="form-select toolbar-select"
            value={filterClass}
            onChange={(e) => setFilterClass(e.target.value)}
            aria-label="Lọc tài liệu theo lớp học phần"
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
          <span>Đang tải tài liệu học tập...</span>
        </div>
      ) : error ? (
        <div className="data-table-card">
          <div className="data-table-error" role="alert">
            <div className="data-table-error-icon" aria-hidden="true">
              <AlertCircle size={22} />
            </div>
            <h3>Không thể tải tài liệu</h3>
            <p>{error}</p>
            <button type="button" className="btn btn-secondary btn-sm" onClick={loadAll}>
              <RefreshCw size={14} aria-hidden="true" />
              <span>Thử lại</span>
            </button>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={
            search || filterClass
              ? "Không tìm thấy tài liệu phù hợp"
              : "Chưa có tài liệu học tập nào"
          }
          description={
            search || filterClass
              ? "Thử thay đổi từ khóa hoặc chọn lớp học phần khác."
              : isTeacher || isAdmin
              ? "Nhấn nút Đăng tài liệu để chia sẻ học liệu cho lớp học phần."
              : "Giảng viên hiện chưa đăng tải tài liệu cho học phần này."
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
                <span>Đăng tài liệu</span>
              </button>
            )
          }
        />
      ) : (
        <div className="doc-grid">
          {filtered.map((doc) => (
            <article key={doc.document_id} className="doc-card">
              <div>
                <div className="doc-card-head">
                  <div className="doc-icon-box" aria-hidden="true">
                    <FileText size={20} />
                  </div>
                  <div className="doc-card-info">
                    <h2 className="doc-card-title" title={doc.document_name}>
                      {doc.document_name}
                    </h2>
                    <div className="doc-card-meta">
                      <span className="font-mono">Mã: {doc.document_id}</span>
                      {doc.teacher_id && (
                        <>
                          <span>·</span>
                          <span>GV: {doc.teacher_id}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {(doc.course_id || doc.class_id || doc.deadline) && (
                  <div className="doc-card-tags">
                    {doc.course_id && (
                      <span className="badge badge-indigo font-mono">
                        {doc.course_id}
                      </span>
                    )}
                    {doc.class_id && (
                      <span className="badge badge-primary font-mono">
                        {doc.class_id}
                      </span>
                    )}
                    {doc.deadline && (
                      <span className="badge badge-muted">
                        <Clock size={11} aria-hidden="true" />
                        <span>
                          Hạn: {new Date(doc.deadline).toLocaleDateString("vi-VN")}
                        </span>
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="doc-card-footer">
                {doc.link_url ? (
                  <a
                    href={doc.link_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-secondary btn-sm"
                  >
                    <ExternalLink size={14} aria-hidden="true" />
                    <span>Mở tài liệu</span>
                  </a>
                ) : (
                  <span className="badge badge-muted">Chưa có liên kết</span>
                )}

                {(isTeacher || isAdmin) && (
                  <button
                    type="button"
                    className="btn btn-danger-soft btn-sm"
                    onClick={() => setDeleteTarget(doc)}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                    <span>Xóa</span>
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {showCreate && (
        <CreateDocModal
          onClose={() => setShowCreate(false)}
          onCreated={loadAll}
          myClasses={myClasses}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Xóa tài liệu học tập"
        message={
          deleteTarget
            ? `Bạn có chắc chắn muốn xóa tài liệu "${deleteTarget.document_name}" (${deleteTarget.document_id})?`
            : ""
        }
        note="Tài liệu sau khi xóa sẽ không còn hiển thị với sinh viên của lớp."
        confirmLabel="Xóa tài liệu"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
