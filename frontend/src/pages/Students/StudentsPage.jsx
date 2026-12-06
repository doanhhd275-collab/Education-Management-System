/**
 * StudentsPage — Trang Quản lý hồ sơ sinh viên
 * Dành cho Quản trị viên và Giảng viên tra cứu chương trình học, GPA, CPA và mức cảnh báo học vụ.
 */
import { useState, useEffect, useCallback } from "react";
import { GraduationCap, Search, CheckCircle2, X } from "lucide-react";
import { studentsApi } from "../../api";
import { PageHeader, DataTable } from "../../components/UI";

function renderWarningBadge(level) {
  if (level === 0 || level === "0" || level === "Bình thường" || level == null) {
    return <span className="badge badge-success">Bình thường</span>;
  }
  if (level === 1 || level === "1" || level === "Cảnh báo 1") {
    return <span className="badge badge-warning">Cảnh báo 1</span>;
  }
  const label = typeof level === "number" ? `Cảnh báo ${level}` : String(level);
  return <span className="badge badge-danger">{label}</span>;
}

function renderScore(val) {
  if (val === null || val === undefined) {
    return <span className="text-muted">—</span>;
  }
  const num = Number(val);
  const cls =
    num >= 3.0 ? "score-pass" : num >= 2.0 ? "score-warn" : "score-fail";
  return <span className={cls}>{num.toFixed(2)}</span>;
}

export default function StudentsPage() {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [programFilter, setProgramFilter] = useState("");

  const loadStudents = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await studentsApi.list(null, 1, 100);
      setStudents(Array.isArray(res.data) ? res.data : []);
    } catch {
      setError("Không thể tải danh sách hồ sơ sinh viên.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  const programs = [
    ...new Set(students.map((s) => s.program_id).filter(Boolean)),
  ];

  const filtered = students.filter((s) => {
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      s.user?.name?.toLowerCase().includes(q) ||
      s.user?.email?.toLowerCase().includes(q) ||
      s.user_id?.toLowerCase().includes(q) ||
      s.program_id?.toLowerCase().includes(q);
    const matchProgram = !programFilter || s.program_id === programFilter;
    return matchSearch && matchProgram;
  });

  const columns = [
    {
      key: "user_id",
      header: "Mã sinh viên",
      render: (s) => <span className="badge badge-muted font-mono">{s.user_id}</span>,
    },
    {
      key: "name",
      header: "Họ và tên",
      render: (s) => (
        <div>
          <div className="table-cell-title">{s.user?.name || "—"}</div>
          {s.user?.email && <div className="table-cell-sub">{s.user.email}</div>}
        </div>
      ),
    },
    {
      key: "program_id",
      header: "Chương trình ĐT",
      render: (s) =>
        s.program_id ? (
          <span className="badge badge-indigo font-mono">{s.program_id}</span>
        ) : (
          <span className="text-muted">Chưa phân ngành</span>
        ),
    },
    {
      key: "gpa",
      header: "GPA",
      align: "center",
      render: (s) => renderScore(s.gpa ?? s.GPA),
    },
    {
      key: "cpa",
      header: "CPA",
      align: "center",
      render: (s) => renderScore(s.cpa ?? s.CPA),
    },
    {
      key: "warning_level",
      header: "Cảnh báo học vụ",
      align: "center",
      render: (s) => renderWarningBadge(s.warning_level ?? s.warning),
    },
    {
      key: "graduation_condition",
      header: "Điều kiện tốt nghiệp",
      align: "center",
      render: (s) =>
        s.graduation_condition ? (
          <span className="badge badge-success">
            <CheckCircle2 size={12} aria-hidden="true" />
            <span>Đủ điều kiện</span>
          </span>
        ) : (
          <span className="badge badge-muted">Đang tích lũy</span>
        ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Quản lý sinh viên"
        subtitle="Theo dõi hồ sơ sinh viên, điểm trung bình tích lũy và tình trạng cảnh báo học vụ"
        badge={
          <span className="badge badge-muted">{filtered.length} sinh viên</span>
        }
      />

      <div className="toolbar">
        <div className="toolbar-group">
          <div className="toolbar-search">
            <Search className="search-icon" size={16} aria-hidden="true" />
            <input
              type="search"
              className="form-input"
              placeholder="Tìm theo họ tên, mã sinh viên, email hoặc chương trình..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Tìm kiếm sinh viên"
            />
          </div>

          {programs.length > 0 && (
            <select
              className="form-select toolbar-select"
              value={programFilter}
              onChange={(e) => setProgramFilter(e.target.value)}
              aria-label="Lọc theo chương trình đào tạo"
            >
              <option value="">Tất cả chương trình</option>
              {programs.map((prog) => (
                <option key={prog} value={prog}>
                  Chương trình {prog}
                </option>
              ))}
            </select>
          )}

          {(search || programFilter) && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setSearch("");
                setProgramFilter("");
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
        loadingText="Đang tải danh sách sinh viên..."
        error={error}
        onRetry={loadStudents}
        emptyIcon={GraduationCap}
        emptyTitle={
          search || programFilter
            ? "Không tìm thấy sinh viên phù hợp"
            : "Chưa có hồ sơ sinh viên nào"
        }
        emptyDescription={
          search || programFilter
            ? "Thử thay đổi từ khóa tìm kiếm hoặc chương trình đào tạo."
            : "Hồ sơ sinh viên sẽ tự động được tạo khi cấp phát tài khoản vai trò Sinh viên."
        }
      />
    </div>
  );
}
