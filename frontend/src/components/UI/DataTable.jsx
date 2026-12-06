import { AlertCircle, RefreshCw } from "lucide-react";
import EmptyState from "./EmptyState";

/**
 * DataTable — Bảng dữ liệu chuẩn hóa:
 * - Tiêu đề cột cố định (sticky thead)
 * - Cuộn ngang mượt trên màn hình nhỏ
 * - Đầy đủ 3 trạng thái: đang tải (skeleton), lỗi (kèm nút thử lại) và rỗng (EmptyState)
 */
export default function DataTable({
  columns = [],
  data = [],
  rowKey,
  loading = false,
  loadingText = "Đang tải dữ liệu...",
  error = "",
  onRetry,
  emptyIcon,
  emptyTitle = "Chưa có dữ liệu",
  emptyDescription,
  emptyAction,
  rowClassName,
  title,
  subtitle,
  headerActions,
  stickyHeader = true,
}) {
  const resolveKey = (row, index) => {
    if (typeof rowKey === "function") return rowKey(row, index);
    if (typeof rowKey === "string" && row?.[rowKey] !== undefined) return row[rowKey];
    return index;
  };

  const getAlignClass = (align) => {
    if (align === "center") return "text-center";
    if (align === "right") return "text-right";
    return "";
  };

  return (
    <section className="data-table-card">
      {(title || headerActions) && (
        <div className="data-table-card-header">
          <div className="card-title-group">
            {title && <h2 className="card-title">{title}</h2>}
            {subtitle && <span className="card-subtitle">{subtitle}</span>}
          </div>
          {headerActions && <div className="data-table-header-actions">{headerActions}</div>}
        </div>
      )}

      {error ? (
        <div className="data-table-error" role="alert">
          <div className="data-table-error-icon" aria-hidden="true">
            <AlertCircle size={22} />
          </div>
          <h3>Không thể tải dữ liệu</h3>
          <p>{error}</p>
          {onRetry && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
              <RefreshCw size={14} aria-hidden="true" />
              <span>Thử lại</span>
            </button>
          )}
        </div>
      ) : loading ? (
        <div
          className={`data-table-scroll ${stickyHeader ? "is-sticky" : ""}`}
          role="status"
          aria-live="polite"
          aria-label={loadingText}
        >
          <table className="table">
            <thead>
              <tr>
                {columns.map((col) => (
                  <th
                    key={col.key}
                    className={`${getAlignClass(col.align)} ${col.headerClassName || ""}`.trim()}
                  >
                    {col.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[1, 2, 3, 4, 5].map((rowIdx) => (
                <tr key={rowIdx}>
                  {columns.map((col) => (
                    <td key={col.key}>
                      <div className="skeleton table-skeleton-cell" />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : data.length === 0 ? (
        <div className="data-table-empty-wrap">
          <EmptyState
            icon={emptyIcon}
            title={emptyTitle}
            description={emptyDescription}
            action={emptyAction}
            compact
          />
        </div>
      ) : (
        <div className={`data-table-scroll ${stickyHeader ? "is-sticky" : ""}`}>
          <table className="table">
            <thead>
              <tr>
                {columns.map((col) => (
                  <th
                    key={col.key}
                    className={`${getAlignClass(col.align)} ${col.headerClassName || ""}`.trim()}
                  >
                    {col.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map((row, index) => {
                const extraRowClass = rowClassName ? rowClassName(row, index) : "";
                return (
                  <tr key={resolveKey(row, index)} className={extraRowClass || undefined}>
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={`${getAlignClass(col.align)} ${col.className || ""}`.trim()}
                      >
                        {col.render ? col.render(row, index) : row?.[col.key] ?? "—"}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
