import { createContext, useContext, useState, useCallback, useMemo } from "react";
import {
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Info,
  X,
} from "lucide-react";

const ToastContext = createContext(null);

const TOAST_ICONS = {
  success: CheckCircle2,
  error: AlertCircle,
  warning: AlertTriangle,
  info: Info,
};

let nextToastId = 1;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (type, message, duration = 4000) => {
      const id = nextToastId++;
      setToasts((prev) => [...prev, { id, type, message }]);
      if (duration > 0) {
        window.setTimeout(() => {
          dismiss(id);
        }, duration);
      }
      return id;
    },
    [dismiss]
  );

  const toast = useMemo(
    () => ({
      success: (msg, duration) => push("success", msg, duration),
      error: (msg, duration) => push("error", msg, duration),
      warning: (msg, duration) => push("warning", msg, duration),
      info: (msg, duration) => push("info", msg, duration),
    }),
    [push]
  );

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div
        className="toast-viewport"
        role="region"
        aria-label="Thông báo hệ thống"
        aria-live="polite"
      >
        {toasts.map((item) => {
          const Icon = TOAST_ICONS[item.type] || Info;
          return (
            <div
              key={item.id}
              className={`toast-item is-${item.type}`}
              role={item.type === "error" ? "alert" : "status"}
            >
              <span className="toast-icon" aria-hidden="true">
                <Icon size={18} />
              </span>
              <span className="toast-message">{item.message}</span>
              <button
                type="button"
                className="toast-close"
                onClick={() => dismiss(item.id)}
                aria-label="Đóng thông báo"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast phải được sử dụng bên trong <ToastProvider>");
  }
  return ctx;
}
