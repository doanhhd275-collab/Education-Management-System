# Kế Hoạch Nâng Cấp Nền Tảng — Giai Đoạn 0 (Foundation Upgrade Plan)

- **Dự án:** Education Management System (`HUST Paradis EMS`)
- **Repository:** `https://github.com/doanhhd275-collab/Education-Management-System`
- **Nhánh khảo sát:** `ui-redesign` (commit `38c1614`)
- **Trạng thái:** `DRAFT — Chờ phê duyệt ("DUYỆT") trước khi triển khai code`

---

## 1. Khảo Sát Hiện Trạng Codebase (Current State Audit)

### 1.1. Tech Stack thực tế
| Tầng | Công nghệ & Phiên bản thực tế | Ghi chú hiện trạng & Độ lệch tài liệu (Drift) |
|---|---|---|
| **Backend** | Python 3.12+, **FastAPI `0.115.5`**, Uvicorn `0.32.1`, Pydantic `2.10.3`, `pydantic-settings==2.7.0` | Entrypoint thực tế là `backend/main.py` (`uvicorn main:app` chạy từ `backend/`). Tuy nhiên `README.md` (dòng `149, 293, 337, 402`) và `start.sh` (dòng `41`) đều ghi sai thành `uvicorn app.main:app` (file `backend/app/main.py` không tồn tại). |
| **Database & ORM** | **PostgreSQL 15/16** + **SQLAlchemy `2.0.36`** (`DeclarativeBase`), driver đồng bộ `psycopg2-binary==2.9.10` | Có **19 bảng ORM** trong `backend/app/models/` sử dụng tên cột vật lý **PascalCase có nháy kép** (`"UserID"`, `"CourseID"`, `"ClassID"`, `"LinkURL"`…), nhiều khóa chính/khóa ngoại tổ hợp (composite PK/FK) và 10 `Index` tường minh. `alembic==1.14.0` đã có trong `backend/requirements.txt:9` nhưng **chưa khởi tạo** `alembic.ini` hay thư mục `alembic/`. |
| **Auth & Security** | `python-jose[cryptography]==3.3.0` (`HS256`), `bcrypt` trực tiếp | `backend/app/core/security.py:9` gọi `import bcrypt` trực tiếp, trong khi `backend/requirements.txt:18` lại khai báo `passlib[bcrypt]==1.7.4` mà chưa ghim tường minh gói `bcrypt`. Token là stateless Bearer JWT 24 giờ (`ACCESS_TOKEN_EXPIRE_HOURS = 24`), không có refresh token như `README.md:33` mô tả. |
| **Frontend** | **React `18.3.1`** + **Vite `5.2.0`**, `react-router-dom` `6.23.1`, `axios` `1.6.8`, `lucide-react` `1.52.0` | `frontend/src/api/client.js:15` đọc `import.meta.env.VITE_API_URL \|\| "/api/v1"` (trong khi `README.md:351` ghi lệch thành `VITE_API_BASE_URL`). `frontend/package.json` mới có `dev`, `build`, `preview`, **chưa có script `lint`**. Ngoài ra còn tồn tại file thừa `frontend/prisma/schema.prisma` (372 dòng, schema `snake_case` cũ cho Next.js, xung đột với schema SQLAlchemy thực tế). |
| **Docker & Infra** | Chưa có Dockerfile / Compose | **Chưa tồn tại** `docker-compose.yml`, `backend/Dockerfile`, `frontend/Dockerfile` dù `README.md:129, 325` và `start.sh:21` đều gọi `docker compose up -d`. File `infrastructure/nginx/default.conf` hiện đang **rỗng (0 byte)**. |
| **Testing & CI** | Chưa có `pytest` & GitHub Actions | Chưa có `.github/workflows/`. Chưa có `pytest`/`httpx` trong `requirements.txt`. Chỉ có `backend/test_all_apis.py` là script thủ công dùng `requests` bắn thẳng vào `http://127.0.0.1:8000` (nếu chạy `pytest` mặc định sẽ quét trúng hàm `def test_endpoints()` ở dòng 15 và lỗi kết nối). |

### 1.2. Vị trí chính xác đang chạy Auto-Create / Auto-Migrate / Auto-Seed lúc Startup
1. **`backend/main.py` (dòng `42–71`) — Hàm `_run_migrations()`:**
   - Thực thi trực tiếp 11 câu lệnh DDL thô `ALTER TABLE ... ADD COLUMN IF NOT EXISTS "..."` trên `engine.connect()` mỗi khi ứng dụng khởi động, và bắt mọi lỗi bằng `except Exception` chỉ ghi `logger.warning` (dòng `69–70`).
   - Đối chiếu với 11 file trong `backend/app/models/` xác nhận **toàn bộ 11 cột này đã được khai báo đầy đủ trong ORM models** (`Document`, `Assignment`, `AssignmentReport`, `Class`).
2. **`backend/main.py` (dòng `74–80`) — Lifespan hook của FastAPI:**
   ```python
   @asynccontextmanager
   async def lifespan(app: FastAPI):
       """Chạy khi app khởi động: tạo bảng DB + migration + seed dữ liệu mặc định."""
       Base.metadata.create_all(bind=engine)  # Dòng 77
       _run_migrations()                      # Dòng 78
       seed_database()                        # Dòng 79
       yield
   ```
   - **Rủi ro thực tế:** Khi chạy multi-worker (`uvicorn --workers N`) hoặc scale nhiều container replica, mọi worker đồng thời chiếm DDL lock và chạy `seed_database()` (`backend/app/core/seed.py:96–114`), dễ gây race condition (`UniqueViolation` giữa bước `SELECT` kiểm tra tồn tại ở dòng `121, 131, 165, 174` và bước `db.commit()` ở dòng `107`).
3. **Tồn tại song song 3 nguồn khởi tạo dữ liệu mẫu chưa đồng nhất:**
   - `backend/app/core/seed.py` (dòng `1–177`): Idempotent nhưng dữ liệu tối giản (5 users, 3 curriculums, 5 courses), đang gắn cứng vào startup.
   - `scripts/seed_data.py` (dòng `1–485`): Bộ dữ liệu mẫu đầy đủ cả 19 bảng (Admin, 4 GV, 12 SV, TKB, đăng ký học, bài tập, bài nộp, điểm danh, tài liệu, logs), **nhưng không idempotent**: dòng `42` vẫn gọi `Base.metadata.create_all(bind=engine)` và dòng `48–67` gọi `.delete()` xóa sạch toàn bộ 19 bảng trước khi insert.
   - `infrastructure/db/init.sql` (dòng `1–135`): Script SQL cũ dùng mã học phần `IT3000–IT3006` và chương trình `CNTT-K65`, lệch với dữ liệu của Python seeder.

### 1.3. Vị trí đọc `JWT_SECRET_KEY` & Lỗ hổng cấu hình môi trường
1. **`backend/app/core/config.py` (dòng `17–55`):**
   - **Thiếu biến định danh môi trường:** Class `Settings` chưa khai báo trường `ENV` / `APP_ENV` / `ENVIRONMENT`. Do `SettingsConfigDict(..., extra="ignore")` ở dòng `24`, biến `ENVIRONMENT=development` trong `backend/.env.example:12` hiện bị **bỏ qua hoàn toàn**.
   - **Fallback ngẫu nhiên nguy hiểm ở Production (dòng `31` & `47–54`):**
     ```python
     JWT_SECRET_KEY: str = ""
     ...
     def model_post_init(self, __context) -> None:
         if not self.JWT_SECRET_KEY:
             object.__setattr__(self, "JWT_SECRET_KEY", secrets.token_hex(32))
             logger.warning("JWT_SECRET_KEY không được cấu hình! ...")
     ```
     Khi quên cấu hình `JWT_SECRET_KEY` trên production, app **không dừng lại (không fail-fast)** mà âm thầm tự sinh khóa ngẫu nhiên riêng cho từng worker — làm hỏng xác thực chéo giữa các worker và làm mất hiệu lực toàn bộ phiên đăng nhập sau mỗi lần restart.
   - **Không kiểm tra độ mạnh của khóa:** Chấp nhận mọi chuỗi ngắn hoặc chuỗi mẫu yếu (`secret`, `changeme`, `hust-ems-super-secret-key`, hay chính giá trị mặc định `CHANGE_ME_USE_RANDOM_SECRET_MIN_32_CHARS` dài 40 ký tự trong `backend/.env.example:9`).
2. **`backend/app/core/security.py` (dòng `20–22`, `65`, `79`):**
   - Dòng `20`: `SECRET_KEY = settings.JWT_SECRET_KEY` copy giá trị sang biến mức module ngay tại thời điểm import. Cần chuyển sang đọc qua `settings.JWT_SECRET_KEY` (hoặc `get_settings()`) bên trong `create_access_token()` và `decode_token()` để đảm bảo tính nhất quán khi test cấu hình động.

### 1.4. Rà soát Secret / Thông tin nhạy cảm trong `README.md` và toàn bộ Codebase
*(Kiểm tra `git ls-files` xác nhận `backend/.env` và `frontend/.env.local` đã được `.gitignore` chặn đúng và chưa từng bị commit lên Git).*

Các vị trí trong file đang được Git theo dõi (tracked files) cần làm sạch:
- **`README.md`:**
  - Dòng `131`: Phơi bày thông tin DB mẫu dạng cứng `User: ems_admin, Pass: ems_password123`.
  - Dòng `174`: Ghi cứng `Mật khẩu mặc định: Admin@123`.
  - Dòng `366`: Bảng biến môi trường chứa `postgresql://ems_admin:ems_password123@localhost:5432/hust_ems`.
  - Dòng `367`: Bảng biến môi trường chứa khóa mẫu yếu `hust-ems-super-secret-key` (25 ký tự, dễ bị copy nguyên văn lên production).
- **Codebase & Scripts:**
  - `backend/app/core/config.py:28`: Default cứng `DATABASE_URL: str = "postgresql://postgres:postgres@localhost:5432/ems"`.
  - `backend/app/core/seed.py` (dòng `36, 44, 53, 62, 71`), `scripts/seed_data.py` (dòng `81, 468`), `scripts/gen_password.py` (dòng `11`), `start.sh` (dòng `70–72`), `infrastructure/db/init.sql` (dòng `17–26, 131–135`), `backend/test_all_apis.py` (dòng `23, 26, 29`): Hardcode mật khẩu `"Admin@123"`.
  - `frontend/src/pages/Login/LoginPage.jsx` (dòng `225–254`): Khối điền nhanh mật khẩu `"Admin@123"` đã được bọc trong `{import.meta.env.DEV && (...)}` (Vite tự động loại bỏ khỏi bundle production khi chạy `vite build`), tuy nhiên nên đọc mật khẩu gợi ý dev qua biến `import.meta.env.VITE_DEV_DEMO_PASSWORD` (hoặc tắt mặc định nếu không bật cờ dev demo) để sạch chuỗi mật khẩu cứng trong mã nguồn UI.

---

## 2. Thiết Kế Chi Tiết Theo 5 Hạng Mục

### Hạng mục 1: Chuyển Migration sang Alembic & Tách khỏi Startup

1. **Cấu trúc thư mục Alembic tại `backend/`:**
   - Tạo `backend/alembic.ini` (không chứa bất kỳ `sqlalchemy.url` thật nào; để trống hoặc placeholder vì URL được nạp động trong `env.py`).
   - Tạo `backend/alembic/env.py`, `backend/alembic/script.py.mako`, và `backend/alembic/versions/0001_initial_baseline.py`.
   - Trong `backend/alembic/env.py`:
     - Đưa thư mục `backend/` vào `sys.path`.
     - Đọc URL động từ `app.core.config.get_settings().DATABASE_URL` (escape ký tự `%` thành `%%` cho `ConfigParser` của Alembic nếu password URL-encoded có `%`).
     - Import `import app.models` và gán `target_metadata = Base.metadata` để nhận diện trọn vẹn **19 bảng**, composite PK/FK và 10 indexes cho `alembic revision --autogenerate`.
     - Bật `compare_type=True` và `compare_server_default=True`.
   - *(Lưu ý kỹ thuật cho Alembic):* Việc validate `JWT_SECRET_KEY` ở `Settings` sẽ được tách hợp lý hoặc `migrate` container cũng dùng chung biến môi trường hợp lệ của backend để `alembic upgrade head` hoạt động trơn tru trên mọi môi trường.
2. **Baseline Migration (`0001_initial_baseline.py`):**
   - Tạo đầy đủ 19 bảng theo đúng thứ tự phụ thuộc khóa ngoại:
     1. `roles`, `users`, `curriculums`, `courses`
     2. `user_roles`, `curriculum_courses`, `course_prerequisites`, `teachers`, `students`
     3. `course_teachers`, `classes`, `report_logs`, `system_logs`, `documents`
     4. `teacher_classes`
     5. `enrollments` (+ 5 indexes), `assignments` (+ 1 index), `lesson_reports` (+ 2 indexes)
     6. `assignment_reports` (+ 2 indexes)
   - Hàm `downgrade()` xóa bảng theo đúng thứ tự đảo ngược.
   - Hỗ trợ DB cũ đã từng chạy `create_all`: cung cấp hướng dẫn `alembic stamp head` trong tài liệu vận hành nếu nâng cấp trên volume DB cũ đã có đủ bảng.
3. **Dọn sạch `backend/main.py`:**
   - Xóa hoàn toàn hàm `_run_migrations()` (`main.py:42–71`), xóa import `seed_database`, và gỡ bỏ `Base.metadata.create_all(bind=engine)`, `_run_migrations()`, `seed_database()` khỏi `lifespan(app)`.
   - Trong `lifespan(app)`: chỉ thực hiện kiểm tra cấu hình khởi động (`validate_runtime_settings()`) và log trạng thái khởi động/tắt ứng dụng + `engine.dispose()` khi shutdown.
4. **CLI Seeder độc lập & Idempotent (`backend/scripts/seed.py` hoặc chạy qua `python -m app.cli.seed`):**
   - Hợp nhất logic dữ liệu mẫu phong phú của `scripts/seed_data.py` với nguyên tắc **idempotent tuyệt đối (upsert / check-before-insert theo PK hoặc unique key)** của `app/core/seed.py`:
     - Mặc định chạy `python -m app.cli.seed` (hoặc `python scripts/seed_data.py`): **KHÔNG gọi `create_all`**, **KHÔNG xóa dữ liệu hiện có**; bản ghi nào chưa có thì thêm mới, đã có thì bỏ qua an toàn — chạy lặp lại $N$ lần kết quả không đổi và không báo lỗi trùng khóa.
     - Hỗ trợ cờ tùy chọn `--reset` (bị chặn cứng nếu `ENV=production`) dành riêng cho lập trình viên muốn làm sạch và nạp lại dữ liệu demo ở môi trường `development`.
     - Mật khẩu tài khoản seed không còn hardcode cứng trong code: đọc từ biến môi trường `SEED_DEFAULT_PASSWORD` (ở `development` nếu không truyền sẽ sinh mật khẩu ngẫu nhiên hoặc yêu cầu truyền qua `.env`, in thông báo rõ trên console).

---

### Hạng mục 2: Container hóa với Dockerfile & Docker Compose

1. **`backend/Dockerfile` (Multi-stage, Non-root, Cache-friendly):**
   - **Stage 1 (`builder`):** Base `python:3.12-slim`, cài đặt gói build tối thiểu, tạo virtualenv `/opt/venv` và `pip install --no-cache-dir -r requirements.txt` (copy `requirements.txt` trước khi copy code để tận dụng Docker layer cache).
   - **Stage 2 (`runtime`):** Base `python:3.12-slim`, chỉ copy `/opt/venv` từ `builder` và mã nguồn `backend/` (`main.py`, `alembic.ini`, `alembic/`, `app/`). Tạo user hệ thống `appuser` (UID `10001`, không quyền root), bật `PYTHONDONTWRITEBYTECODE=1`, `PYTHONUNBUFFERED=1`, `PATH="/opt/venv/bin:$PATH"`.
   - Default `CMD`: `["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]`.
2. **`frontend/Dockerfile` (Multi-stage Build + Non-root Nginx):**
   - **Stage 1 (`builder`):** Base `node:20-alpine`, copy `package.json` + `package-lock.json` $\rightarrow$ `npm ci` $\rightarrow$ copy mã nguồn `frontend/` (loại trừ `prisma/`) $\rightarrow$ `npm run build` tạo tĩnh ra `/app/dist`.
   - **Stage 2 (`runtime`):** Base `nginxinc/nginx-unprivileged:1.27-alpine` (chạy sẵn dưới non-root user UID `101`, lắng nghe cổng nội bộ `8080`, an toàn chuẩn production). Copy `/app/dist` vào `/usr/share/nginx/html` và nạp cấu hình Nginx SPA + Reverse Proxy từ `infrastructure/nginx/default.conf`.
3. **Hoàn thiện `infrastructure/nginx/default.conf` (hiện đang rỗng):**
   - Phục vụ React Router SPA (`try_files $uri $uri/ /index.html;`).
   - Reverse-proxy toàn bộ `/api/` (cũng như `/healthz`, `/readyz`, `/docs`, `/openapi.json` nếu cần) sang `http://backend:8000` với đầy đủ `Host`, `X-Real-IP`, `X-Forwarded-For`, `X-Forwarded-Proto`. Nhờ đó `VITE_API_URL=/api/v1` hoạt động đồng nhất mà không lo lỗi CORS.
   - Bật `gzip` và security headers cơ bản (`X-Content-Type-Options`, `X-Frame-Options`).
4. **`.dockerignore` (`backend/.dockerignore` và `frontend/.dockerignore`):**
   - Loại bỏ `.git`, `venv`, `.venv`, `__pycache__`, `.pytest_cache`, `.env*`, `node_modules`, `dist`, `.agents`, `prisma`, `*.md` để giảm dung lượng context build và ngăn rò rỉ `.env` vào image.
5. **Kiến trúc & Thứ tự khởi động `docker-compose.yml`:**

```mermaid
flowchart LR
    DB["1. db (postgres:16-alpine)\nVolume: pgdata\nHealthcheck: pg_isready"]
    MIG["2. migrate (init job)\nCommand: alembic upgrade head\nRestart: 'no'"]
    BE["3. backend (FastAPI non-root)\nPort: 8000\nHealthcheck: GET /readyz"]
    FE["4. frontend (nginx-unprivileged)\nPort: ${FRONTEND_PORT:-8080}:8080\nProxy /api -> backend:8000"]

    DB -- "service_healthy" --> MIG
    DB -- "service_healthy" --> BE
    MIG -- "service_completed_successfully" --> BE
    BE -- "service_healthy" --> FE
```

   - **`db`:** Image `postgres:16-alpine`, gắn named volume `ems_pgdata:/var/lib/postgresql/data`, cấu hình qua biến `${POSTGRES_USER}`, `${POSTGRES_PASSWORD}`, `${POSTGRES_DB}`, `healthcheck` bằng `pg_isready -U $$POSTGRES_USER -d $$POSTGRES_DB` (`interval: 5s, timeout: 3s, retries: 10`).
   - **`migrate`:** Dùng chung image build từ `./backend`, chạy lệnh `["alembic", "upgrade", "head"]`, `restart: "no"`, `depends_on: db: { condition: service_healthy }`. Tự động thoát mã `0` ngay khi cập nhật schema xong.
   - **`backend`:** Dùng chung image `./backend`, `depends_on` kép:
     - `db: { condition: service_healthy }`
     - `migrate: { condition: service_completed_successfully }`
     Gắn `healthcheck` gọi Python `urllib.request.urlopen("http://127.0.0.1:8000/healthz")` (vì `python:3.12-slim` không cài sẵn `curl`, dùng `python -c` giúp không phải cài thêm package hệ thống dư thừa).
   - **`frontend`:** Build từ `./frontend`, `depends_on: backend: { condition: service_healthy }`, mở cổng `${FRONTEND_PORT:-3000}:8080` (hoặc `80:8080`), có `healthcheck` nội bộ.
   - *(Tùy chọn tiện lợi):* Thêm service `seed` đặt dưới `profiles: ["seed"]` chạy `python -m app.cli.seed` để người dùng chỉ cần gõ `docker compose --profile seed run --rm seed` khi muốn nạp dữ liệu mẫu mà không ảnh hưởng luồng production mặc định.

---

### Hạng mục 3: Health Check & Readiness Check (`/healthz` và `/readyz`)

Thiết kế module router riêng `backend/app/api/health.py` (đăng ký ở root của `app` trong `backend/main.py`, giữ lại `GET /health` làm alias tương thích ngược nếu có công cụ cũ đang gọi):

1. **`GET /healthz` (Liveness Probe):**
   - Không mở DB session, không chạm I/O ngoài.
   - Trả ngay `HTTP 200 OK` với payload gọn: `{"status": "ok"}`.
2. **`GET /readyz` (Readiness Probe):**
   - Thực thi truy vấn nhẹ `SELECT 1` xuống database với **timeout ngắn** (cấu hình `connect_args={"connect_timeout": 3}` trên `create_engine` với PostgreSQL + `SET LOCAL statement_timeout = '2000'` hoặc kiểm tra kết nối trực tiếp trên `engine.connect()`).
   - **Khi kết nối thành công:** Trả `HTTP 200 OK` — `{"status": "ready", "database": "ok"}`.
   - **Khi mất kết nối / timeout / lỗi xác thực DB:**
     - Ghi log chi tiết lỗi kỹ thuật ở phía server (`logger.error(...)`, đã che mật khẩu nếu có).
     - Trả `HTTP 503 Service Unavailable` với body an toàn tuyệt đối: `{"status": "not_ready", "database": "unavailable"}` — **tuyệt đối không trả chuỗi `str(exc)` hay `DATABASE_URL` ra HTTP response**.

---

### Hạng mục 4: Bộ Test Tự Động & Thiết Lập CI (GitHub Actions)

1. **Hạ tầng Test Backend (`pytest` + `httpx`):**
   - Bổ sung vào `backend/requirements.txt` (hoặc `backend/requirements-dev.txt` được include): `pytest==8.3.4`, `httpx==0.28.1`, `bcrypt==4.2.1` (ghim tường minh để đồng bộ với `security.py`).
   - Cấu hình `[tool.pytest.ini_options]` trong `backend/pytest.ini` với `testpaths = tests` (để không quét nhầm script thủ công cũ, đồng thời chuyển script cũ sang `scripts/` hoặc xóa theo quyết định mục 5).
   - Thiết kế `backend/tests/conftest.py`:
     - Hỗ trợ chạy linh hoạt cả với **PostgreSQL thật** (trên GitHub Actions CI qua biến `TEST_DATABASE_URL`) lẫn **SQLite in-memory** (`StaticPool`) khi chạy unit test nhanh ở local mà chưa bật Docker! *(Tất cả 19 model SQLAlchemy hiện tại chỉ dùng `String`, `Integer`, `Float`, `Boolean`, `DateTime`, composite PK/FK và `Index` chuẩn SQL nên tương thích 100% với cả PostgreSQL và SQLite).*
     - Dùng transaction rollback hoặc fixture tạo schema sạch cho mỗi module/test để các test độc lập hoàn toàn.
2. **Thiết kế `.github/workflows/ci.yml`:**
   - Kích hoạt trên `push` (mọi nhánh chính như `main`, `ui-redesign`, `develop`) và mọi `pull_request`.
   - Gồm **3 jobs chạy song song / tuần tự rõ ràng**:
     - **Job 1 — `backend-migrate-and-test`:**
       - Khởi tạo service container `postgres:16-alpine` với `pg_isready` healthcheck.
       - Cài đặt Python `3.12` (có cache `pip`).
       - Bước kiểm định Migration: Chạy `alembic upgrade head` trên DB PostgreSQL trống sạch + kiểm tra `alembic check` (xác nhận không còn model diff nào bị sót so với migration) + chạy thử `alembic downgrade base` rồi `alembic upgrade head` lại để chứng minh migration hai chiều hoàn hảo!
       - Bước kiểm định CLI Seed idempotent: Chạy `python -m app.cli.seed` **2 lần liên tiếp** trên DB vừa migrate, xác nhận cả 2 lần đều exit `0`.
       - Bước chạy Test Suite: Chạy `pytest -v --tb=short` với `TEST_DATABASE_URL` trỏ vào PostgreSQL của CI.
     - **Job 2 — `frontend-lint-and-build`:**
       - Cài đặt Node.js `20` (có cache `npm`).
       - Chạy `npm ci`, `npm run lint` (bổ sung cấu hình ESLint 9 phẳng nhẹ cho React 18 trong `frontend/`) và `npm run build` xác nhận bundle production biên dịch sạch không lỗi.
     - **Job 3 — `docker-validate-and-build`:**
       - Tạo `.env` giả lập hợp lệ từ `.env.example` (điền secret ngẫu nhiên 64 ký tự cho CI).
       - Chạy `docker compose config --quiet` xác minh cú pháp `docker-compose.yml`.
       - Build thử cả hai Docker images (`backend` và `frontend`) bằng `docker compose build` để đảm bảo `Dockerfile` không bao giờ bị gãy.

---

### Hạng mục 5: Làm Sạch Secret & Cơ Chế Fail-Fast `JWT_SECRET_KEY` ở Production

1. **Chuẩn hóa biến môi trường giữa Local, CI và Production (`backend/app/core/config.py`):**
   - Khai báo trường môi trường linh hoạt nhận đồng thời cả 3 tên biến phổ biến theo đúng yêu cầu (`ENV`, `APP_ENV`, `ENVIRONMENT`) thông qua `AliasChoices("ENV", "APP_ENV", "ENVIRONMENT")`:
     ```python
     APP_ENV: Literal["development", "test", "staging", "production"] = Field(
         default="development",
         validation_alias=AliasChoices("ENV", "APP_ENV", "ENVIRONMENT"),
     )
     ```
   - Danh sách đen các giá trị `JWT_SECRET_KEY` yếu / mặc định bị cấm ở `production` (và `staging`):
     - Chuỗi rỗng hoặc toàn khoảng trắng.
     - Độ dài `< 32` ký tự (`len(key.strip()) < 32`).
     - Trùng (không phân biệt hoa/thường) hoặc chứa các pattern placeholder: `secret`, `changeme`, `change_me`, `dev-secret`, `dev_secret`, `default`, `password`, `hust-ems-super-secret-key`, `your-secure-secret`, `change_me_use_random_secret_min_32_chars`.
   - **Hành vi theo môi trường:**
     - **Khi `APP_ENV == "production"` (hoặc `"staging"`):** Nếu `JWT_SECRET_KEY` vi phạm bất kỳ điều kiện nào ở trên $\rightarrow$ ghi `logger.critical(...)` nêu rõ nguyên nhân và **ném `ValueError` / `RuntimeError` ngay lập tức** khi khởi tạo `Settings()`, khiến tiến trình Uvicorn/Container **từ chối khởi động (exit code != 0 / fail-fast)**. Đồng thời cấm dùng default `DATABASE_URL` localhost ở production nếu biến `DATABASE_URL` không được truyền tường minh.
     - **Khi `APP_ENV in ("development", "test")`:** Nếu không đặt `JWT_SECRET_KEY` hoặc đang để placeholder `.env.example`, cho phép fallback sang một khóa dev cố định trong phiên (`dev-only-...` hoặc sinh tự động kèm `logger.warning` rõ ràng) để trải nghiệm local dev và chạy `pytest` không bị gián đoạn.
2. **Cấu trúc biến môi trường mẫu (`.env.example`):**
   - Tạo `.env.example` ở thư mục gốc (dành cho `docker-compose.yml`) và chuẩn hóa `backend/.env.example`, `frontend/.env.example` chỉ dùng các giá trị placeholder rõ ràng (`<CHANGE_ME_...>`).
   - Cập nhật toàn bộ `README.md`: xóa `ems_password123`, `hust-ems-super-secret-key`, `Admin@123`, sửa lại lệnh `uvicorn main:app`, tên biến `VITE_API_URL`, quy trình chạy `docker compose up --build`, quy trình `alembic upgrade head` và chạy CLI seed.

---

## 3. Danh Sách Thay Đổi Cấp Độ File (File-by-File Change Manifest)

### 3.1. Tạo mới `[CREATE]`
| Đường dẫn File | Mô tả nội dung |
|---|---|
| `.env.example` | File mẫu biến môi trường cấp root cho `docker-compose.yml` (`POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `ENV`, `JWT_SECRET_KEY`, `CORS_ORIGINS`, `SEED_DEFAULT_PASSWORD`) dùng toàn bộ placeholder an toàn. |
| `docker-compose.yml` | Định nghĩa trọn bộ stack `db` (healthcheck + persistent volume), `migrate` (init job `alembic upgrade head`), `backend` (chờ `db` healthy + `migrate` completed_successfully + healthcheck), `frontend` (Nginx non-root reverse proxy), và profile `seed` tùy chọn. |
| `backend/Dockerfile` | Multi-stage build (`python:3.12-slim`), cài virtualenv tách biệt, chạy dưới non-root user `appuser` (UID `10001`). |
| `backend/.dockerignore` | Loại bỏ `venv`, `__pycache__`, `.pytest_cache`, `.env*`, `tests` cache khỏi Docker build context. |
| `backend/alembic.ini` | Cấu hình chuẩn của Alembic (không chứa connection string cứng). |
| `backend/alembic/env.py` | Load `DATABASE_URL` động từ `app.core.config.get_settings()`, import `app.models` và gắn `Base.metadata` hỗ trợ `--autogenerate`. |
| `backend/alembic/script.py.mako` | Template sinh file revision chuẩn của Alembic. |
| `backend/alembic/versions/0001_initial_baseline.py` | Baseline migration tạo chính xác toàn bộ 19 bảng, khóa chính/khóa ngoại tổ hợp và 10 chỉ mục (`Index`) khớp 100% với ORM hiện tại. |
| `backend/app/api/health.py` | Định nghĩa `GET /healthz` (liveness tức thì) và `GET /readyz` (readiness `SELECT 1` với DB timeout ngắn, trả `503` không lộ thông tin nhạy cảm khi lỗi). |
| `backend/app/cli/__init__.py` | Package CLI nội bộ của backend. |
| `backend/app/cli/seed.py` | CLI seeder độc lập, idempotent 100% (chạy lặp lại không lỗi trùng, không gọi `create_all`, không tự xóa DB trừ khi truyền `--reset` ở dev; đọc mật khẩu từ `SEED_DEFAULT_PASSWORD`). |
| `backend/pytest.ini` | Cấu hình `pytest` (`testpaths = tests`, `pythonpath = .`). |
| `backend/tests/__init__.py` | Package test của backend. |
| `backend/tests/conftest.py` | Fixtures dùng chung: DB test cô lập (PostgreSQL trên CI / SQLite in-memory ở local), override `get_db`, `TestClient`, helper tạo user & cấp JWT cho 3 role (`ADMIN`, `TEACHER`, `STUDENT`). |
| `backend/tests/test_health.py` | Test `/healthz` và `/readyz` (kịch bản DB sống `200` & kịch bản mock lỗi DB trả `503` không rò rỉ secret). |
| `backend/tests/test_config_security.py` | Test cơ chế fail-fast `JWT_SECRET_KEY` khi `ENV=production` / `APP_ENV=production` (thiếu key, key ngắn `<32` ký tự, key mặc định yếu, và key hợp lệ $\ge 32$ ký tự). |
| `backend/tests/test_auth_rbac.py` | Test luồng đăng nhập `/api/v1/auth/login`, `/api/v1/auth/me`, token sai/hết hạn (`401`), và phân quyền RBAC (`403` khi `STUDENT`/`TEACHER` gọi API của `ADMIN`). |
| `backend/tests/test_core_flows.py` | Test luồng CRUD nghiệp vụ cốt lõi xuyên suốt: Curriculum $\rightarrow$ Course $\rightarrow$ Class (+ gán Teacher) $\rightarrow$ Student Enrollment $\rightarrow$ Teacher chấm điểm Enrollment & tạo/nộp/chấm Assignment. |
| `frontend/Dockerfile` | Multi-stage build (`node:20-alpine` build Vite $\rightarrow$ `nginxinc/nginx-unprivileged:1.27-alpine` chạy non-root trên cổng `8080`). |
| `frontend/.dockerignore` | Loại bỏ `node_modules`, `dist`, `.env*`, `.agents`, `prisma` khỏi Docker build context. |
| `frontend/eslint.config.js` | Cấu hình ESLint phẳng gọn nhẹ cho React 18 + JSX để chạy kiểm định chất lượng code trên CI. |
| `.github/workflows/ci.yml` | Pipeline GitHub Actions tự động hóa kiểm tra Alembic migration trên Postgres sạch, chạy seed idempotent, chạy `pytest`, lint/build frontend và validate/build Docker Compose. |

### 3.2. Chỉnh sửa `[MODIFY]`
| Đường dẫn File | Mô tả nội dung thay đổi |
|---|---|
| `backend/main.py` | Xóa `_run_migrations()`, xóa `Base.metadata.create_all()`, xóa `seed_database()` khỏi `lifespan`; đăng ký router `health.py` (`/healthz`, `/readyz`, giữ `/health` tương thích ngược); gọi kiểm tra config lúc boot và `engine.dispose()` lúc shutdown. |
| `backend/app/core/config.py` | Bổ sung `APP_ENV` (`AliasChoices("ENV", "APP_ENV", "ENVIRONMENT")`), validator fail-fast cho `JWT_SECRET_KEY` (cấm rỗng, cấm `<32` ký tự, cấm weak defaults khi chạy `production`), gỡ credentials mặc định nhạy cảm, hỗ trợ parse `CORS_ORIGINS` từ biến môi trường. |
| `backend/app/core/database.py` | Bổ sung `pool_pre_ping=True` và `connect_timeout` ngắn cho PostgreSQL engine để hỗ trợ `/readyz` phát hiện đứt kết nối nhanh và phục hồi kết nối bền vững. |
| `backend/app/core/security.py` | Bỏ việc gán cứng `SECRET_KEY` ở thời điểm import module; đọc động từ `get_settings()` trong `create_access_token` và `decode_token`. |
| `backend/requirements.txt` | Ghim tường minh `bcrypt==4.2.1` (đang được `security.py` import trực tiếp), bổ sung `pytest==8.3.4` và `httpx==0.28.1` phục vụ test suite & CI. |
| `backend/.env.example` | Đồng bộ tên biến `ENV=development`, cập nhật hướng dẫn sinh `JWT_SECRET_KEY` an toàn và placeholder không chứa mật khẩu thật. |
| `scripts/seed_data.py` | Chuyển thành wrapper gọn gọi thẳng `app.cli.seed` (hoặc cập nhật sang logic idempotent không gọi `create_all`, không hardcode `"Admin@123"`). |
| `scripts/gen_password.py` | Đọc mật khẩu cần hash từ tham số dòng lệnh / `getpass` thay vì hardcode `"Admin@123"`, đồng thời dùng trực tiếp `bcrypt` thống nhất với `security.py`. |
| `infrastructure/nginx/default.conf` | Viết cấu hình Nginx hoàn chỉnh cho container non-root (`listen 8080;`), hỗ trợ SPA fallback `/index.html` và reverse proxy `/api/` sang `http://backend:8000`. |
| `frontend/package.json` | Thêm script `"lint": "eslint src"` và devDependencies tối thiểu (`eslint`, `@eslint/js`, `globals`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`). |
| `frontend/src/pages/Login/LoginPage.jsx` | Gỡ chuỗi mật khẩu cứng `"Admin@123"` khỏi mã nguồn JSX; chỉ hiển thị/điền nhanh khi chạy DEV **và** có cấu hình biến `VITE_DEV_DEMO_PASSWORD` trong `frontend/.env.local`. |
| `start.sh` | Sửa lỗi đường dẫn `uvicorn main:app`, chạy `alembic upgrade head` trước khi bật backend local, và gỡ bỏ dòng in mật khẩu cứng `"Admin@123"`. |
| `README.md` | Gỡ toàn bộ mật khẩu/secret cứng (`ems_password123`, `hust-ems-super-secret-key`, `Admin@123`), sửa lại các lệnh sai (`uvicorn main:app`, `VITE_API_URL`), bổ sung hướng dẫn Docker Compose full-stack, Alembic migration, CLI seed và Health probes. |

### 3.3. Xóa hoặc Dọn dẹp `[DELETE]` *(chờ xác nhận tại Mục 5)*
| Đường dẫn File | Lý do đề xuất xóa |
|---|---|
| `backend/app/core/seed.py` | Đã được thay thế hoàn toàn bởi CLI seeder độc lập `backend/app/cli/seed.py` và không còn được gọi từ `main.py` lúc startup. |
| `backend/test_all_apis.py` | Script bắn `requests` thủ công vào `127.0.0.1:8000` (dễ làm `pytest` hiểu nhầm là unit test và chứa mật khẩu cứng `"Admin@123"`), đã được thay thế bằng bộ `backend/tests/` chuẩn hóa. |
| `frontend/prisma/schema.prisma` | Schema Prisma cũ (Next.js/`snake_case`) không được sử dụng bởi Vite SPA và mâu thuẫn hoàn toàn với schema SQLAlchemy thực tế, gây nhầm lẫn khi bảo trì DB. *(Xem Mục 5.3)*. |

---

## 4. Danh Mục Test Cases Chi Tiết

Toàn bộ test cases trong `backend/tests/` bám sát **100% route, schema và service thực tế** của dự án:

### 4.1. Nhóm Health & Readiness (`backend/tests/test_health.py`)
1. `test_healthz_liveness_always_200`: Gọi `GET /healthz` $\rightarrow$ trả `200 OK`, JSON `{"status": "ok"}`, kể cả khi mock DB session/engine ném lỗi kết nối (chứng minh liveness không phụ thuộc DB).
2. `test_readyz_when_db_connected_returns_200`: Gọi `GET /readyz` khi DB hoạt động bình thường $\rightarrow$ thực thi `SELECT 1` thành công, trả `200 OK` và `{"status": "ready", "database": "ok"}`.
3. `test_readyz_when_db_down_returns_503_without_leaking_secrets`: Monkeypatch `engine.connect()` ném `OperationalError` có chứa chuỗi nhạy cảm `postgresql://ems_admin:SuperSecretPass@db:5432/hust_ems` $\rightarrow$ gọi `GET /readyz` phải trả `503 Service Unavailable`, và trong `response.text` **tuyệt đối không xuất hiện** `SuperSecretPass`, `postgresql://` hay stack trace.

### 4.2. Nhóm Bảo mật Cấu hình & Fail-Fast Production (`backend/tests/test_config_security.py`)
4. `test_prod_env_missing_jwt_secret_fails_fast`: Đặt `ENV=production`, `JWT_SECRET_KEY=""` $\rightarrow$ khởi tạo `Settings(_env_file=None)` ném `ValidationError` / `ValueError`.
5. `test_app_env_alias_production_also_enforced`: Đặt `APP_ENV=production` ( và tương tự với `ENVIRONMENT=production`) với key không hợp lệ $\rightarrow$ đều chặn khởi động nhất quán.
6. `test_prod_env_rejects_weak_and_placeholder_keys`: Kiểm tra lần lượt các giá trị yếu (`"secret"`, `"changeme"`, `"dev-secret"`, `"hust-ems-super-secret-key"`, `"CHANGE_ME_USE_RANDOM_SECRET_MIN_32_CHARS"`, chuỗi 31 ký tự) ở `ENV=production` $\rightarrow$ tất cả đều fail-fast.
7. `test_prod_env_accepts_strong_32plus_char_secret`: Đặt `ENV=production` cùng chuỗi ngẫu nhiên $\ge 32$ ký tự và `DATABASE_URL` hợp lệ $\rightarrow$ khởi tạo `Settings` thành công.
8. `test_dev_and_test_env_allows_fallback`: Đặt `ENV=development` hoặc `ENV=test` mà không truyền `JWT_SECRET_KEY` $\rightarrow$ ứng dụng vẫn khởi tạo thành công với khóa tạm phục vụ dev/test.

### 4.3. Nhóm Xác thực JWT & Phân quyền RBAC (`backend/tests/test_auth_rbac.py`)
9. `test_login_success_and_get_me`: `POST /api/v1/auth/login` với email/password đúng $\rightarrow$ trả `200` kèm `access_token` (`token_type="bearer"`); dùng token đó gọi `GET /api/v1/auth/me` $\rightarrow$ trả `200` đúng `user_id`, `email` và danh sách `user_roles`.
10. `test_login_wrong_password_or_unknown_email_returns_401`: Gọi `POST /api/v1/auth/login` sai mật khẩu hoặc email không tồn tại $\rightarrow$ trả `401 Unauthorized`.
11. `test_protected_route_missing_or_tampered_token_returns_401`: Gọi `GET /api/v1/auth/me` không có header `Authorization` hoặc token bị sửa chữ ký $\rightarrow$ trả `401 Unauthorized`.
12. `test_rbac_student_cannot_access_admin_endpoints`: Dùng JWT của `STUDENT` gọi `GET /api/v1/users`, `POST /api/v1/courses`, `POST /api/v1/classes`, `GET /api/v1/logs/system` $\rightarrow$ tất cả đều bị chặn với `403 Forbidden`.
13. `test_user_profile_isolation`: `STUDENT` `U004` gọi `GET /api/v1/users/U004` nhận `200`, nhưng gọi `GET /api/v1/users/U005` nhận `403 Forbidden`; trong khi `ADMIN` xem được cả hai (`200`).

### 4.4. Nhóm Luồng Nghiệp vụ CRUD Trọng tâm (`backend/tests/test_core_flows.py`)
14. `test_admin_curriculum_and_course_crud_flow`:
    - `ADMIN` tạo chương trình đào tạo `POST /api/v1/curriculum` (`program_id="CS2026"`) $\rightarrow$ `201`.
    - `ADMIN` tạo 2 học phần `POST /api/v1/courses` (`CS101`, `CS201`), gắn môn tiên quyết `POST /api/v1/courses/CS201/prerequisites` và gắn vào chương trình `POST /api/v1/curriculum/CS2026/courses` $\rightarrow$ `201`; kiểm tra `GET /api/v1/courses/CS201` trả đúng `prerequisites`.
15. `test_admin_class_creation_and_teacher_assignment_flow`:
    - `ADMIN` tạo user & hồ sơ giảng viên (`POST /api/v1/users` + gán role `TEACHER` + `POST /api/v1/teachers` tạo `T001`).
    - `ADMIN` mở lớp học phần `POST /api/v1/classes` (`course_id="CS101"`, `class_id="CS101-01"`, `capacity=2`, `day_of_week="2"`, `start_period=1`, `end_period=3`) và gán giảng viên `POST /api/v1/classes/CS101/CS101-01/teachers` $\rightarrow$ `201`.
    - `TEACHER` gọi `GET /api/v1/classes/timetable/teacher` thấy đúng lịch dạy lớp `CS101-01`.
16. `test_student_enrollment_capacity_and_grading_flow`:
    - `STUDENT` `U004` tự đăng ký vào lớp `POST /api/v1/enrollments` (`class_id="CS101-01"`, `course_id="CS101"`, `student_id="U004"`) $\rightarrow$ `201` (`status="STUDYING"`).
    - Kiểm tra chặn đăng ký trùng (`400`), chặn `U004` đăng ký hộ `U005` (`403`), và kiểm tra chặn vượt sĩ số `capacity` (`400`).
    - `TEACHER` nhập điểm `PUT /api/v1/enrollments/CS101-01/U004` (`midterm_score=8.5`, `final_term_score=9.0`, `grade="A"`, `status="PASSED"`) $\rightarrow$ `200`; `STUDENT` gọi `GET /api/v1/enrollments` chỉ nhìn thấy bản ghi của chính mình với điểm đã cập nhật.
17. `test_assignment_submission_and_teacher_grading_flow`:
    - `TEACHER` tạo bài tập `POST /api/v1/assignments` (`ASG001` cho lớp `CS101-01`) $\rightarrow$ `201`.
    - `STUDENT` nộp bài qua `POST /api/v1/assignments/ASG001/submit` kèm `link_url` $\rightarrow$ `201`.
    - `TEACHER` chấm điểm bài nộp `PUT /api/v1/assignments/ASG001/reports/U004/grade` (`grade=9.5`, `feedback="Tốt"`) $\rightarrow$ `200`; `STUDENT` kiểm tra `GET /api/v1/assignments/my-submissions` thấy điểm `9.5`.

---

## 5. Điểm Cần Xác Nhận & Rủi Ro Tiềm Ẩn (Open Decisions & Risks)

Trước khi chuyển sang Giai đoạn Triển khai, vui lòng xác nhận (hoặc giữ theo phương án đề xuất mặc định) 4 điểm sau:

1. **[Breaking Change khi khởi động Local / Render] Dữ liệu không còn tự động tạo & seed khi chạy `uvicorn`:**
   - Sau khi tách migration và seed khỏi `lifespan`, một database trống mới khởi tạo **bắt buộc** phải chạy `alembic upgrade head` (tự động hóa hoàn toàn trong `docker-compose.yml` qua service `migrate`) và chạy lệnh CLI `python -m app.cli.seed` nếu muốn nạp dữ liệu mẫu.
   - *Rủi ro với DB cũ đang có sẵn dữ liệu:* Nếu bạn tái sử dụng volume PostgreSQL cũ đã tạo bằng `create_all` trước đây (chưa có bảng `alembic_version`), chạy thẳng `alembic upgrade head` sẽ báo bảng đã tồn tại. Giải pháp chuẩn là chạy 1 lần `alembic stamp head` trên DB cũ đó (sẽ được ghi rõ trong `README.md`), hoặc reset volume DB local mới.
2. **Chính sách mật khẩu cho CLI Seed (`SEED_DEFAULT_PASSWORD`):**
   - *Đề xuất:* Gỡ hoàn toàn chuỗi `"Admin@123"` khỏi mọi file code, script và `README.md`. Khi chạy CLI seed (`python -m app.cli.seed`), script sẽ đọc biến môi trường `SEED_DEFAULT_PASSWORD`. Nếu không đặt biến này ở môi trường dev, script sẽ tự sinh ngẫu nhiên 1 mật khẩu mạnh tạm thời và in ra terminal một lần duy nhất cho lập trình viên đăng nhập. Bạn đồng ý với cơ chế này chứ?
3. **Dọn dẹp các file cũ gây nhiễu (`frontend/prisma/schema.prisma`, `infrastructure/db/init.sql`, `backend/test_all_apis.py`, `backend/app/core/seed.py`):**
   - `frontend/prisma/schema.prisma` và `infrastructure/db/init.sql` hiện chứa lược đồ / mã môn cũ lệch hoàn toàn với SQLAlchemy backend.
   - *Đề xuất:* Xóa `backend/app/core/seed.py`, `backend/test_all_apis.py`, `frontend/prisma/schema.prisma` và `infrastructure/db/init.sql` để Alembic + `app/cli/seed.py` trở thành nguồn chân lý duy nhất (Single Source of Truth). Nếu bạn muốn giữ lại file nào làm tư liệu môn học, hãy báo tôi giữ nguyên.
4. **Cổng mặc định của Frontend trong `docker-compose.yml`:**
   - *Đề xuất:* Map cổng host mặc định `${FRONTEND_PORT:-3000}:8080` (hoặc `80:8080` tùy bạn chọn; mặc định `8080` hoặc `3000` giúp tránh lỗi xung đột cổng `80` trên máy Windows/Linux cá nhân, vẫn cấu hình đổi về `80` dễ dàng qua biến `FRONTEND_PORT=80` trong `.env`).

---

## 6. Kịch Bản Nghiệm Thu (Verification Checklist)

Sau khi triển khai xong ở Giai đoạn 2, toàn bộ 5 hạng mục sẽ được kiểm chứng tuần tự bằng các lệnh CLI sau:

```bash
# 1. Kiểm tra không còn secret nhạy cảm bị lộ trong các file được Git theo dõi
git grep -n -i -E "(ems_password123|hust-ems-super-secret-key|Admin@123)" -- ":!docs/PHASE_0_UPGRADE_PLAN.md"
# Kỳ vọng: Không có kết quả nào (exit code 1)

# 2. Kiểm tra cơ chế Fail-Fast JWT_SECRET_KEY ở chế độ Production
cd backend
ENV=production JWT_SECRET_KEY="weak" python -c "from app.core.config import Settings; Settings(_env_file=None)"
# Kỳ vọng: Fail ngay lập tức với ValidationError / ValueError rõ ràng (exit code != 0)

# 3. Kiểm tra Alembic Migration (upgrade -> check -> downgrade -> upgrade) và Idempotent CLI Seed
alembic upgrade head
alembic downgrade base
alembic upgrade head
SEED_DEFAULT_PASSWORD="DevOnly_ChangeMe_2026!" python -m app.cli.seed
SEED_DEFAULT_PASSWORD="DevOnly_ChangeMe_2026!" python -m app.cli.seed
# Kỳ vọng: Migration 2 chiều mượt mà; chạy seed lần 2 không phát sinh lỗi trùng dữ liệu

# 4. Chạy toàn bộ Automated Test Suite của Backend
pytest -v --tb=short
# Kỳ vọng: 100% test cases (healthz/readyz, config fail-fast, auth/RBAC, core CRUD) PASS

# 5. Kiểm tra Lint & Production Build của Frontend
cd ../frontend
npm ci
npm run lint
npm run build
# Kỳ vọng: Lint 0 errors, Vite build xuất thư mục dist/ sạch sẽ

# 6. Nghiệm thu trọn bộ Docker Compose Stack & Health Probes
cd ..
cp .env.example .env
# (Điền POSTGRES_PASSWORD và JWT_SECRET_KEY >= 32 ký tự ngẫu nhiên vào .env)
docker compose config --quiet
docker compose up -d --build
docker compose ps
# Kỳ vọng:
#   - container `migrate` ở trạng thái Exited (0)
#   - container `db`, `backend`, `frontend` đều đạt trạng thái `healthy`
curl -i http://localhost:8000/healthz
# Kỳ vọng: HTTP/1.1 200 OK — {"status":"ok"}
curl -i http://localhost:8000/readyz
# Kỳ vọng: HTTP/1.1 200 OK — {"status":"ready","database":"ok"}

# 7. Kiểm chứng /readyz trả 503 an toàn khi mất kết nối Database
docker compose pause db
curl -i http://localhost:8000/readyz
# Kỳ vọng: HTTP/1.1 503 Service Unavailable (không lộ DATABASE_URL trong body)
docker compose unpause db
```
