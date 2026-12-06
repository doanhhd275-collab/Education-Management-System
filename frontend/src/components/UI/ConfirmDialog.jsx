import { AlertTriangle, AlertCircle } from "lucide-react";
import Modal from "./Modal";

/**
 * ConfirmDialog — Hộp thoại xác nhận thay thế hoàn toàn window.confirm().
 */
export default function ConfirmDialog({
  open = false,
  title = "Xác nhận thao tác",
  message,
  note,
  confirmLabel = "Xác nhận",
  cancelLabel = "Hủy",
  variant = "danger",
  loading = false,
  error = "",
  onConfirm,
  onCancel,
}) {
  if (!open) return null;

  const isDanger = variant === "danger";

  return (
    <Modal
      open={open}
      title={title}
      size="sm"
      onClose={loading ? undefined : onCancel}
      footer={
        <>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onCancel}
            disabled={loading}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`btn ${isDanger ? "btn-danger" : "btn-primary"}`}
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? (
              <>
                <span className="spinner spinner-sm spinner-on-brand" aria-hidden="true" />
                <span>Đang xử lý...</span>
              </>
            ) : (
              confirmLabel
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

      <div className={`confirm-dialog-box ${isDanger ? "is-danger" : ""}`}>
        <div className="confirm-dialog-icon" aria-hidden="true">
          <AlertTriangle size={20} />
        </div>
        <div className="confirm-dialog-copy">
          <div className="confirm-dialog-message">{message}</div>
          {note && <p className="confirm-dialog-note">{note}</p>}
        </div>
      </div>
    </Modal>
  );
}
