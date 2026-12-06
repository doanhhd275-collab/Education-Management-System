import { Inbox } from "lucide-react";

/**
 * EmptyState — Trạng thái rỗng dùng chung cho bảng, danh sách và thẻ nội dung.
 */
export default function EmptyState({
  icon: Icon = Inbox,
  title = "Chưa có dữ liệu",
  description,
  action,
  compact = false,
}) {
  return (
    <div className={`empty-state ${compact ? "is-compact" : ""}`}>
      <div className="empty-state-icon" aria-hidden="true">
        <Icon size={22} />
      </div>
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {action && <div className="empty-state-action">{action}</div>}
    </div>
  );
}
