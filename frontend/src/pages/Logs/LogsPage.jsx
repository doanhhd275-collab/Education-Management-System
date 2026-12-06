/**
 * LogsPage — Trang Nhật ký hệ thống (Chỉ dành cho Quản trị viên)
 * Giám sát lịch sử thao tác người dùng (Report Logs) và nhật ký kỹ thuật hệ thống (System Logs).
 */
import { useState, useEffect, useCallback } from "react";
import { Navigate } from "react-router-dom";
import { Activity, Terminal, Search, RefreshCw, X } from "lucide-react";
import { logsApi } from "../../api";
import { useAuth } from "../../context/AuthContext";
import { PageHeader, DataTable } from "../../components/UI";

const LEVEL_LABELS = {
  ERROR: "Lỗi",
  WARN: "Cảnh báo",
  INFO: "Thông tin",
};

export default function LogsPage() {
  const { isAdmin } = useAuth();
  const [reportLogs, setReportLogs] = useState([]);
  const [systemLogs, setSystemLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("report"); // "report" | "system"
  const [search, setSearch] = useState("");
  const [levelFilter, setLevelFilter] = useState("");

  const loadLogs = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError("");
    try {
      if (tab === "report") {
        const res = await logsApi.getReportLogs();
        setReportLogs(Array.isArray(res.data) ? res.data : []);
      } else {
        const filters = levelFilter ? { action: levelFilter } : {};
        const res = await logsApi.getSystemLogs(filters);
        setSystemLogs(Array.isArray(res.data) ? res.data : []);
      }
    } catch {
      setError("Không thể tải dữ liệu nhật ký hệ thống.");
    } finally {
      setLoading(false);
    }
  }, [isAdmin, tab, levelFilter]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  if (!isAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  const rawLogs = tab === "report" ? reportLogs : systemLogs;
  const filtered = rawLogs.filter((log) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      String(log.log_id || "")
        .toLowerCase()
        .includes(q) ||
      log.user_id?.toLowerCase().includes(q) ||
      log.content?.toLowerCase().includes(q) ||
      log.ip?.toLowerCase().includes(q) ||
      log.action?.toLowerCase().includes(q)
    );
  });

  const columns = [];
  if (tab === "system") {
    columns.push(
      {
        key: "log_id",
        header: "Mã nhật ký",
        render: (log) => <span className="code-chip">{log.log_id}</span>,
      },
      {
        key: "action",
        header: "Mức độ",
        align: "center",
        render: (log) => {
          const act = (log.action || "INFO").toUpperCase();
          const badgeCls =
            act === "ERROR"
              ? "badge-danger"
              : act === "WARN"
              ? "badge-warning"
              : "badge-info";
          return (
            <span className={`badge ${badgeCls}`}>
              {LEVEL_LABELS[act] || act}
            </span>
          );
        },
      }
    );
  }

  columns.push(
    {
      key: "user_id",
      header: "Người dùng",
      render: (log) =>
        log.user_id ? (
          <span className="badge badge-primary font-mono">{log.user_id}</span>
        ) : (
          <span className="text-muted">Hệ thống</span>
        ),
    },
    {
      key: "content",
      header: "Nội dung chi tiết",
      render: (log) => log.content || log.action_details || "—",
    },
    {
      key: "ip",
      header: "Địa chỉ IP",
      render: (log) =>
        log.ip ? (
          <span className="font-mono">{log.ip}</span>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
    {
      key: "time_log",
      header: "Thời gian ghi nhận",
      render: (log) =>
        log.time_log ? new Date(log.time_log).toLocaleString("vi-VN") : "—",
    }
  );

  return (
    <div>
      <PageHeader
        title="Nhật ký hệ thống"
        subtitle="Theo dõi lịch sử thao tác người dùng và cảnh báo kỹ thuật vận hành"
        badge={<span className="badge badge-muted">{filtered.length} bản ghi</span>}
        actions={
          <div className="form-actions">
            <div
              className="segmented-control"
              role="tablist"
              aria-label="Phân loại nhật ký"
            >
              <button
                type="button"
                role="tab"
                aria-selected={tab === "report"}
                className={`segmented-btn ${tab === "report" ? "is-active" : ""}`}
                onClick={() => setTab("report")}
              >
                <Activity size={15} aria-hidden="true" />
                <span>Lịch sử hoạt động</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "system"}
                className={`segmented-btn ${tab === "system" ? "is-active" : ""}`}
                onClick={() => setTab("system")}
              >
                <Terminal size={15} aria-hidden="true" />
                <span>Nhật ký kỹ thuật</span>
              </button>
            </div>

            <button
              type="button"
              className="btn btn-secondary btn-icon"
              onClick={loadLogs}
              aria-label="Làm mới nhật ký"
              title="Làm mới nhật ký"
            >
              <RefreshCw size={16} aria-hidden="true" />
            </button>
          </div>
        }
      />

      <div className="toolbar">
        <div className="toolbar-group">
          <div className="toolbar-search">
            <Search className="search-icon" size={16} aria-hidden="true" />
            <input
              type="search"
              className="form-input"
              placeholder="Tìm theo mã người dùng, nội dung hoặc địa chỉ IP..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Tìm kiếm trong nhật ký"
            />
          </div>

          {tab === "system" && (
            <select
              className="form-select toolbar-select"
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value)}
              aria-label="Lọc theo mức độ cảnh báo"
            >
              <option value="">Tất cả mức độ</option>
              <option value="ERROR">Lỗi (ERROR)</option>
              <option value="WARN">Cảnh báo (WARN)</option>
              <option value="INFO">Thông tin (INFO)</option>
            </select>
          )}

          {(search || levelFilter) && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setSearch("");
                setLevelFilter("");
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
        rowKey={(log, i) => `${tab}-${log.log_id ?? i}-${log.time_log ?? i}`}
        loading={loading}
        loadingText="Đang tải nhật ký hệ thống..."
        error={error}
        onRetry={loadLogs}
        emptyIcon={tab === "report" ? Activity : Terminal}
        emptyTitle={
          search || levelFilter
            ? "Không tìm thấy bản ghi nhật ký phù hợp"
            : tab === "report"
            ? "Chưa có lịch sử hoạt động nào"
            : "Chưa ghi nhận nhật ký kỹ thuật nào"
        }
        emptyDescription={
          search || levelFilter
            ? "Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc mức độ."
            : "Các bản ghi nhật ký mới sẽ tự động cập nhật trong quá trình hệ thống vận hành."
        }
      />
    </div>
  );
}
