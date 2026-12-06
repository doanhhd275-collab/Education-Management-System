/**
 * UsersPage — Trang Quản lý người dùng (Dành cho Quản trị viên)
 * Chức năng: Xem danh sách, tìm kiếm & lọc vai trò, tạo tài khoản gán vai trò, xóa người dùng.
 */
import { useState, useEffect, useCallback } from "react";
import {
  Users,
  UserPlus,
  Trash2,
  Search,
  Save,
  X,
  AlertCircle,
} from "lucide-react";
import { usersApi } from "../../api";
import {
  PageHeader,
  DataTable,
  Modal,
  ConfirmDialog,
  useToast,
} from "../../components/UI";

const ROLES = [
  { id: "ADMIN", label: "Quản trị viên" },
  { id: "TEACHER", label: "Giảng viên" },
  { id: "STUDENT", label: "Sinh viên" },
];

const ROLE_LABELS = {
  ADMIN: "Quản trị viên",
  TEACHER: "Giảng viên",
  STUDENT: "Sinh viên",
};

const EMPTY_FORM = {
  user_id: "",
  email: "",
  name: "",
  contact: "",
  password: "",
  role_id: "STUDENT",
};

function extractApiError(err, fallback) {
  const detail = err?.response?.data?.detail;
  if (Array.isArray(detail)) {
    return detail.map((d) => d.msg || JSON.stringify(d)).join("; ");
  }
  return typeof detail === "string" ? detail : fallback;
}

export default function UsersPage() {
  const toast = useToast();

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");

  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await usersApi.list(1, 100);
      setUsers(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setError(
        extractApiError(err, "Không tải được danh sách tài khoản người dùng.")
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      const { role_id, ...userData } = form;
      const res = await usersApi.create(userData);
      const newUserId = res.data.user_id;
      await usersApi.assignRole(newUserId, role_id);

      toast.success(`Đã tạo tài khoản "${form.name}" (${newUserId}).`);
      setShowCreate(false);
      setForm(EMPTY_FORM);
      fetchUsers();
    } catch (err) {
      setFormError(extractApiError(err, "Tạo người dùng mới thất bại."));
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await usersApi.delete(deleteTarget.user_id);
      setUsers((prev) =>
        prev.filter((u) => u.user_id !== deleteTarget.user_id)
      );
      toast.success(`Đã xóa người dùng ${deleteTarget.user_id}.`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(extractApiError(err, "Xóa người dùng thất bại."));
    } finally {
      setDeleting(false);
    }
  };

  const filtered = users.filter((u) => {
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      u.user_id?.toLowerCase().includes(q) ||
      u.name?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q) ||
      u.contact?.toLowerCase().includes(q);
    const matchRole =
      !roleFilter ||
      u.user_roles?.some((ur) => ur.role_id === roleFilter);
    return matchSearch && matchRole;
  });

  const columns = [
    {
      key: "user_id",
      header: "Mã định danh",
      render: (u) => <span className="code-chip">{u.user_id}</span>,
    },
    {
      key: "name",
      header: "Họ và tên",
      render: (u) => <span className="table-cell-title">{u.name || "—"}</span>,
    },
    {
      key: "email",
      header: "Email",
      render: (u) => u.email || "—",
    },
    {
      key: "contact",
      header: "Số điện thoại",
      render: (u) => u.contact || <span className="text-muted">—</span>,
    },
    {
      key: "roles",
      header: "Vai trò",
      render: (u) =>
        u.user_roles?.length > 0 ? (
          <div className="form-actions">
            {u.user_roles.map((ur) => (
              <span
                key={ur.role_id}
                className={`badge badge-${ur.role_id.toLowerCase()}`}
              >
                {ROLE_LABELS[ur.role_id] || ur.role_id}
              </span>
            ))}
          </div>
        ) : (
          <span className="badge badge-muted">Chưa gán vai trò</span>
        ),
    },
    {
      key: "actions",
      header: "Thao tác",
      align: "right",
      render: (u) => (
        <button
          type="button"
          className="btn btn-danger-soft btn-sm"
          onClick={() => setDeleteTarget(u)}
        >
          <Trash2 size={14} aria-hidden="true" />
          <span>Xóa</span>
        </button>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Quản lý người dùng"
        subtitle="Cấp phát tài khoản, phân quyền vai trò và quản trị danh mục người dùng hệ thống"
        badge={
          <span className="badge badge-muted">{filtered.length} tài khoản</span>
        }
        actions={
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setShowCreate(true);
              setFormError("");
            }}
          >
            <UserPlus size={16} aria-hidden="true" />
            <span>Thêm người dùng</span>
          </button>
        }
      />

      <div className="toolbar">
        <div className="toolbar-group">
          <div className="toolbar-search">
            <Search className="search-icon" size={16} aria-hidden="true" />
            <input
              type="search"
              className="form-input"
              placeholder="Tìm theo mã, họ tên, email hoặc số điện thoại..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Tìm kiếm người dùng"
            />
          </div>

          <select
            className="form-select toolbar-select"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            aria-label="Lọc theo vai trò"
          >
            <option value="">Tất cả vai trò</option>
            {ROLES.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>

          {(search || roleFilter) && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setSearch("");
                setRoleFilter("");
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
        rowKey="user_id"
        loading={loading}
        loadingText="Đang tải danh sách người dùng..."
        error={error}
        onRetry={fetchUsers}
        emptyIcon={Users}
        emptyTitle={
          search || roleFilter
            ? "Không tìm thấy người dùng phù hợp"
            : "Chưa có tài khoản người dùng nào"
        }
        emptyDescription={
          search || roleFilter
            ? "Thử thay đổi từ khóa tìm kiếm hoặc vai trò lọc."
            : "Nhấn nút Thêm người dùng để khởi tạo tài khoản mới."
        }
      />

      {showCreate && (
        <Modal
          open
          title="Thêm người dùng mới"
          subtitle="Khởi tạo thông tin đăng nhập và gán vai trò mặc định"
          onClose={() => {
            setShowCreate(false);
            setForm(EMPTY_FORM);
          }}
          footer={
            <>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setShowCreate(false);
                  setForm(EMPTY_FORM);
                }}
                disabled={saving}
              >
                Hủy
              </button>
              <button
                type="submit"
                form="create-user-form"
                className="btn btn-primary"
                disabled={saving}
              >
                <Save size={15} aria-hidden="true" />
                <span>{saving ? "Đang lưu..." : "Lưu người dùng"}</span>
              </button>
            </>
          }
        >
          {formError && (
            <div className="alert alert-error" role="alert">
              <AlertCircle size={18} aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          <form id="create-user-form" onSubmit={handleSave}>
            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label" htmlFor="user-id-input">
                  Mã người dùng *
                </label>
                <input
                  id="user-id-input"
                  className="form-input"
                  placeholder="VD: U010"
                  maxLength={10}
                  required
                  value={form.user_id}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, user_id: e.target.value }))
                  }
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="user-name-input">
                  Họ và tên *
                </label>
                <input
                  id="user-name-input"
                  className="form-input"
                  placeholder="VD: Nguyễn Văn A"
                  maxLength={30}
                  required
                  value={form.name}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, name: e.target.value }))
                  }
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="user-email-input">
                  Email đăng nhập *
                </label>
                <input
                  id="user-email-input"
                  className="form-input"
                  type="email"
                  placeholder="VD: sv@ems.edu.vn"
                  required
                  value={form.email}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, email: e.target.value }))
                  }
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="user-password-input">
                  Mật khẩu khởi tạo *
                </label>
                <input
                  id="user-password-input"
                  className="form-input"
                  type="password"
                  placeholder="Tối thiểu 6 ký tự"
                  minLength={6}
                  required
                  value={form.password}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, password: e.target.value }))
                  }
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="user-contact-input">
                  Số điện thoại
                </label>
                <input
                  id="user-contact-input"
                  className="form-input"
                  placeholder="VD: 0901234567"
                  maxLength={15}
                  value={form.contact}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, contact: e.target.value }))
                  }
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="user-role-select">
                  Vai trò hệ thống *
                </label>
                <select
                  id="user-role-select"
                  className="form-select"
                  value={form.role_id}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, role_id: e.target.value }))
                  }
                >
                  {ROLES.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </form>
        </Modal>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Xóa tài khoản người dùng"
        message={
          deleteTarget
            ? `Bạn có chắc chắn muốn xóa tài khoản "${deleteTarget.name || deleteTarget.user_id}" (${deleteTarget.user_id})?`
            : ""
        }
        note="Hành động này không thể hoàn tác. Hồ sơ sinh viên hoặc giảng viên gắn liền với tài khoản này có thể bị ảnh hưởng."
        confirmLabel="Xóa người dùng"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
