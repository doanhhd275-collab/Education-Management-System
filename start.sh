#!/bin/bash
# =================================================================
# EMS - Script khởi động môi trường phát triển cục bộ (Local Dev)
# Chạy: bash start.sh
# =================================================================

set -e

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
FRONTEND_DIR="$ROOT_DIR/frontend"
VENV_DIR="$ROOT_DIR/venv"

echo "============================================"
echo "  EMS - Hệ Thống Quản Lý Đào Tạo (Local Dev)"
echo "============================================"

if [ ! -f "$ROOT_DIR/.env" ]; then
    echo "⚠️  Chưa có file .env ở thư mục gốc. Hãy sao chép từ .env.example và điền mật khẩu/secret trước."
    exit 1
fi

# ── 1. Khởi động Database ────────────────────────────────────
echo ""
echo "[1/5] Khởi động PostgreSQL qua Docker Compose..."
docker compose up -d --wait db
echo "      ✓ Database sẵn sàng"

# ── 2. Cài Python packages ───────────────────────────────────
echo ""
echo "[2/5] Cài đặt Python packages..."
if [ ! -d "$VENV_DIR" ]; then
    python3 -m venv "$VENV_DIR"
fi
source "$VENV_DIR/bin/activate"
pip install -r "$BACKEND_DIR/requirements.txt" -q
echo "      ✓ Python packages OK"

# ── 3. Chạy Alembic Migration ────────────────────────────────
echo ""
echo "[3/5] Đồng bộ lược đồ CSDL (alembic upgrade head)..."
cd "$BACKEND_DIR"
alembic upgrade head
echo "      ✓ Schema migration hoàn tất"

# ── 4. Khởi động Backend ─────────────────────────────────────
echo ""
echo "[4/5] Khởi động FastAPI Backend (port 8000)..."
uvicorn main:app --host 0.0.0.0 --port 8000 --reload &
BACKEND_PID=$!
echo "      ✓ Backend PID: $BACKEND_PID"
sleep 2

# ── 5. Khởi động Frontend ────────────────────────────────────
echo ""
echo "[5/5] Khởi động React Frontend (port 5173)..."
cd "$FRONTEND_DIR"
if [ ! -d "node_modules" ]; then
    npm install
fi
npm run dev &
FRONTEND_PID=$!
echo "      ✓ Frontend PID: $FRONTEND_PID"

echo ""
echo "============================================"
echo "  ✅ Hệ thống đã khởi động!"
echo "============================================"
echo "  Frontend : http://localhost:5173"
echo "  Backend  : http://localhost:8000"
echo "  API Docs : http://localhost:8000/docs"
echo "  Liveness : http://localhost:8000/healthz"
echo "  Readiness: http://localhost:8000/readyz"
echo ""
echo "  Gợi ý nạp dữ liệu mẫu (idempotent):"
echo "    cd backend && python -m app.cli.seed"
echo ""
echo "  Nhấn Ctrl+C để dừng hệ thống"
echo "============================================"

trap "echo ''; echo 'Đang tắt...'; kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit 0" INT
wait
