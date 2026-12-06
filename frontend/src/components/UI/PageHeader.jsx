/**
 * PageHeader — Tiêu đề trang đồng nhất kèm mô tả, huy hiệu số lượng và cụm nút thao tác.
 */
export default function PageHeader({ title, subtitle, badge, actions }) {
  return (
    <header className="page-header">
      <div className="page-header-copy">
        <div className="page-title-row">
          <h1 className="page-title">{title}</h1>
          {badge && <span className="page-header-badge">{badge}</span>}
        </div>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="page-header-actions">{actions}</div>}
    </header>
  );
}
