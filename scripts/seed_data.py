"""
Wrapper CLI gọi mô-đun seed chuẩn hóa `app.cli.seed`.

Lưu ý: Hãy chạy `alembic upgrade head` (từ thư mục backend/) trước khi seed lần đầu.
Cách chạy (từ thư mục gốc dự án):
    python scripts/seed_data.py
    python scripts/seed_data.py --reset
"""
import os
import sys

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
BACKEND_DIR = os.path.join(ROOT_DIR, "backend")
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from dotenv import load_dotenv  # noqa: E402

load_dotenv(os.path.join(BACKEND_DIR, ".env"), override=False)

from app.cli.seed import main  # noqa: E402

if __name__ == "__main__":
    sys.exit(main())
