# 🎓 Education Management System (HUST Paradis EMS)

> **Hệ thống Quản lý Đào tạo Đại học** — Nền tảng quản lý chương trình đào tạo, học phần, lớp học, thời khóa biểu, đăng ký học tập, điểm danh, bài tập và nhật ký vận hành theo phân quyền.

[![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?logo=fastapi)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react)](https://react.dev/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791?logo=postgresql)](https://www.postgresql.org/)
[![Alembic](https://img.shields.io/badge/Alembic-1.14-6BA81E)](https://alembic.sqlalchemy.org/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker)](https://docs.docker.com/compose/)

---

## 📋 Mục lục

- [Tổng quan & Kiến trúc](#tổng-quan--kiến-trúc)
- [Tính năng theo phân quyền](#tính-năng-theo-phân-quyền)
- [Khởi chạy nhanh bằng Docker Compose (Khuyến nghị)](#khởi-chạy-nhanh-bằng-docker-compose-khuyến-nghị)
- [Cài đặt & Phát triển Local (Manual)](#cài-đặt--phát-triển-local-manual)
- [Quản lý Migration (Alembic) & Seed Dữ liệu](#quản-lý-migration-alembic--seed-dữ-liệu)
- [Biến môi trường & Quy tắc Bảo mật Production](#biến-môi-trường--quy-tắc-bảo-mật-production)
- [Health Probes & API Endpoints](#health-probes--api-endpoints)
- [Kiểm thử Tự động & CI/CD](#kiểm-thử-tự-động--cicd)
- [Cấu trúc dự án](#cấu-trúc-dự-án)

---

## Tổng quan & Kiến trúc

Hệ thống được thiết kế theo kiến trúc **REST API + SPA** sẵn sàng container hóa và mở rộng nhiều worker mà không gặp race condition lúc khởi động:

```text
┌─────────────────────────────────────────────────────────────┐
│                  FRONTEND (React 18 + Vite)                 │
│  Production: Non-root Nginx (:8080) phục vụ SPA &           │
│              Reverse Proxy /api/* -> backend:8000           │
└──────────────────────────────┬──────────────────────────────┘
                               │ HTTP / REST (Axios)
┌──────────────────────────────▼──────────────────────────────┐
│                 BACKEND (FastAPI + SQLAlchemy 2.0)          │
│  Python 3.12 · Non-root container (:8000) · JWT HS256       │
│  Probes: GET /healthz (Liveness) · GET /readyz (Readiness)  │
└──────────────────────────────┬──────────────────────────────┘
                               │
        ┌──────────────────────┴──────────────────────┐
        ▼                                             ▼
┌──────────────────────────────┐     ┌────────────────────────┐
│   INIT JOB: migrate          │     │  DATABASE (PostgreSQL) │
│   alembic upgrade head       │────▶│  Persistent Volume     │
│   (chạy trước khi mở API)    │     │  Healthcheck pg_isready│
└──────────────────────────────┘     └────────────────────────┘
```

---

## Tính năng theo phân quyền

| Vai trò | Nhóm chức năng chính |
|---|---|
| **ADMIN** | Quản lý người dùng & gán vai trò; quản lý hồ sơ sinh viên/giảng viên; CRUD chương trình đào tạo, môn học & môn tiên quyết; mở lớp học phần, xếp thời khóa biểu/phòng học & phân công giảng viên; tra cứu nhật ký hệ thống (`report_logs`, `system_logs`). |
| **TEACHER** | Xem thời khóa biểu giảng dạy; xem danh sách lớp & sinh viên phụ trách; điểm danh theo buổi học (`bulk attendance`); nhập điểm giữa kỳ/cuối kỳ/xếp loại học phần; tạo bài tập, chấm điểm bài nộp & chia sẻ tài liệu học tập. |
| **STUDENT** | Xem thời khóa biểu cá nhân; đăng ký học phần theo sĩ số lớp; xem lịch sử chuyên cần, tài liệu môn học; nộp bài tập qua liên kết và tra cứu kết quả học tập. |

---

## Khởi chạy nhanh bằng Docker Compose (Khuyến nghị)

### 1. Chuẩn bị file `.env`
Sao chép từ `.env.example` và điền mật khẩu CSDL cùng khóa ký JWT ngẫu nhiên ($\ge 32$ ký tự):

```bash
cp .env.example .env
# Sinh khóa JWT an toàn (64 ký tự hex):
python3 -c "import secrets; print(secrets.token_hex(32))"
```

Cập nhật tối thiểu 2 giá trị bắt buộc trong `.env`:
- `POSTGRES_PASSWORD`: Mật khẩu mạnh cho PostgreSQL.
- `JWT_SECRET_KEY`: Chuỗi bí mật ngẫu nhiên tối thiểu **32 ký tự** (không dùng chuỗi mẫu/mặc định).

### 2. Build & khởi chạy toàn bộ stack
```bash
docker compose up -d --build
```
Thứ tự điều phối tự động:
1. `db` khởi động và vượt qua `pg_isready` healthcheck.
2. `migrate` chạy `alembic upgrade head` cập nhật đủ 19 bảng & chỉ mục rồi thoát (`Exited 0`).
3. `backend` kiểm tra bảo mật cấu hình (fail-fast), mở API tại `http://localhost:8000` và kiểm tra `/readyz`.
4. `frontend` khởi chạy Nginx non-root tại `http://localhost:3000` (hoặc cổng `FRONTEND_PORT` cấu hình trong `.env`).

### 3. (Tùy chọn) Khởi tạo dữ liệu mẫu bằng CLI Seed
```bash
SEED_DEFAULT_PASSWORD="<MẬT_KHẨU_DEMO_CỦA_BẠN>" docker compose --profile seed run --rm seed
```
*(Script seed có tính **idempotent** — chạy lại nhiều lần không gây trùng lặp hay ghi đè dữ liệu hiện có).*

---

## Cài đặt & Phát triển Local (Manual)

### 1. Khởi động PostgreSQL
```bash
cp .env.example .env
# Điền POSTGRES_PASSWORD và JWT_SECRET_KEY vào .env
docker compose up -d --wait db
```

### 2. Backend (FastAPI)
```bash
python3 -m venv venv
source venv/bin/activate        # Windows PowerShell: .\venv\Scripts\Activate.ps1
pip install -r backend/requirements.txt

cp backend/.env.example backend/.env
# Cập nhật DATABASE_URL trong backend/.env khớp với thông tin DB ở bước 1

cd backend
alembic upgrade head
SEED_DEFAULT_PASSWORD="<MẬT_KHẨU_DEV_TỰ_CHỌN>" python -m app.cli.seed
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

### 3. Frontend (React + Vite)
```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```
- **Giao diện Dev**: `http://localhost:5173`
- **Swagger UI**: `http://localhost:8000/docs`

---

## Quản lý Migration (Alembic) & Seed Dữ liệu

Toàn bộ lệnh tự động tạo bảng (`create_all`), auto-migrate và auto-seed đã được **tách hoàn toàn khỏi quá trình khởi động của ứng dụng**.

```bash
cd backend

# Áp dụng toàn bộ migration mới nhất
alembic upgrade head

# Kiểm tra ORM models có khớp 100% với migration hiện tại không
alembic check

# Tạo bản migration mới sau khi chỉnh sửa app/models/*
alembic revision --autogenerate -m "mo_ta_thay_doi"

# Nếu nâng cấp từ database cũ từng tạo bằng create_all (chưa có bảng alembic_version):
alembic stamp head
```

**CLI Seed dữ liệu mẫu (`app.cli.seed`):**
- Chạy thêm dữ liệu còn thiếu (an toàn, idempotent): `python -m app.cli.seed`
- Làm sạch và nạp lại dữ liệu demo từ đầu *(chỉ hoạt động ở `development`/`test`, bị khóa cứng ở `production`)*: `python -m app.cli.seed --reset`
- Nếu không truyền `SEED_DEFAULT_PASSWORD` ở môi trường `development`, CLI sẽ tự sinh một mật khẩu ngẫu nhiên và in ra màn hình console một lần duy nhất cho các tài khoản mẫu (`admin@ems.edu.vn`, `teacher1@ems.edu.vn`, `student1@ems.edu.vn`…).

---

## Biến môi trường & Quy tắc Bảo mật Production

| Biến | Bắt buộc ở Prod | Mô tả |
|---|---|---|
| `ENV` *(hoặc `APP_ENV` / `ENVIRONMENT`)* | Có | Môi trường chạy: `development`, `test`, `staging`, `production`. |
| `DATABASE_URL` | Có | Chuỗi kết nối PostgreSQL (không được chứa mật khẩu mẫu `CHANGE_ME`). |
| `JWT_SECRET_KEY` | **Bắt buộc** | Khóa ký JWT `HS256`. Khi `ENV=production` / `staging`: bắt buộc **$\ge 32$ ký tự** và không được dùng các khóa yếu (`secret`, `changeme`, `dev-secret`, placeholder…). Vi phạm sẽ **fail-fast** từ chối khởi động ngay lập tức. |
| `ACCESS_TOKEN_EXPIRE_HOURS` | Không | Thời hạn hiệu lực của access token (mặc định: `24`). |
| `CORS_ORIGINS` | Không | Danh sách origin được phép (phân tách bởi dấu phẩy hoặc JSON array). |
| `SEED_DEFAULT_PASSWORD` | Chỉ khi chạy CLI seed | Mật khẩu gán cho các tài khoản mẫu mới được tạo bởi `python -m app.cli.seed`. |
| `VITE_API_URL` | Không (Frontend) | Base path gọi API từ trình duyệt (mặc định `/api/v1`). |

---

## Health Probes & API Endpoints

### Health & Readiness
| Method | Endpoint | Mục đích | Hành vi |
|---|---|---|---|
| `GET` | `/healthz` | **Liveness Probe** | Trả `200 OK` (`{"status": "ok"}`) tức thì, không truy vấn DB. |
| `GET` | `/readyz` | **Readiness Probe** | Kiểm tra kết nối DB thực tế (`SELECT 1` với timeout ngắn). Trả `200 OK` khi DB sẵn sàng, `503 Service Unavailable` khi mất kết nối (không rò rỉ connection string). |

### Nhóm REST API nghiệp vụ (`/api/v1`)
- **Xác thực**: `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`
- **Người dùng (`ADMIN`)**: `GET/POST /users`, `GET/PUT/DELETE /users/{user_id}`, `POST/DELETE /users/{user_id}/roles`
- **Sinh viên & Giảng viên**: `/students`, `/teachers`, `/teachers/me`, `/teachers/{teacher_id}/classes`
- **Chương trình & Học phần**: `/curriculum`, `/courses`, `/courses/{course_id}/prerequisites`
- **Lớp học & Thời khóa biểu**: `/classes`, `/classes/{course_id}/{class_id}/teachers`, `/classes/timetable/teacher`, `/classes/timetable/student`
- **Đăng ký học & Điểm học phần**: `GET/POST /enrollments`, `PUT /enrollments/{class_id}/{student_id}` (nhập điểm), `DELETE /enrollments/{class_id}/{student_id}`
- **Bài tập, Tài liệu & Điểm danh**: `/assignments`, `/assignments/{id}/submit`, `/assignments/{id}/reports/{student_id}/grade`, `/documents`, `/attendance`
- **Nhật ký hệ thống (`ADMIN`)**: `GET /logs/report`, `GET/POST /logs/system`

---

## Kiểm thử Tự động & CI/CD

Pipeline GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) tự động kích hoạt trên mọi `push` và `pull_request` để kiểm định:
1. Chạy `alembic upgrade head`, `alembic check`, `alembic downgrade base` và `python -m app.cli.seed` (2 lần liên tiếp) trên PostgreSQL 16 sạch.
2. Kiểm tra cơ chế fail-fast khi cấu hình sai `JWT_SECRET_KEY` ở `ENV=production`.
3. Chạy bộ `pytest` bao phủ `/healthz`, `/readyz`, Auth/JWT, RBAC và các luồng CRUD cốt lõi.
4. Chạy `npm run lint` (ESLint) và `npm run build` cho Frontend.
5. Xác thực `docker compose config` và build thử Docker images của cả `backend` và `frontend`.

Chạy kiểm thử tại máy local:
```bash
# Backend tests
cd backend && pytest -v

# Frontend lint & build
cd frontend && npm run lint && npm run build
```

---

## Cấu trúc dự án

```text
Education-Management-System/
├── .github/workflows/ci.yml    # GitHub Actions CI pipeline
├── backend/
│   ├── alembic/                # Quản lý phiên bản schema CSDL (Alembic)
│   │   ├── env.py
│   │   └── versions/0001_initial_baseline.py
│   ├── app/
│   │   ├── api/                # Health probes (/healthz, /readyz) & REST API v1
│   │   ├── cli/seed.py         # CLI khởi tạo dữ liệu mẫu idempotent
│   │   ├── core/               # Config fail-fast, SQLAlchemy engine, JWT/bcrypt, RBAC
│   │   ├── models/             # 19 bảng SQLAlchemy 2.0 ORM
│   │   ├── schemas/            # Pydantic v2 request/response schemas
│   │   └── services/           # Tầng xử lý logic nghiệp vụ
│   ├── tests/                  # Bộ kiểm thử tự động Pytest
│   ├── Dockerfile              # Multi-stage, non-root Python image
│   ├── alembic.ini
│   ├── main.py                 # FastAPI entrypoint
│   └── requirements.txt
├── frontend/
│   ├── src/                    # Ứng dụng React 18 SPA (Pages, Components, Context, Axios)
│   ├── Dockerfile              # Multi-stage Node build -> Non-root Nginx (:8080)
│   ├── eslint.config.js
│   ├── nginx.conf
│   └── package.json
├── infrastructure/
│   └── nginx/default.conf      # Cấu hình mẫu Nginx SPA & Reverse Proxy
├── scripts/
│   ├── gen_password.py         # Công cụ băm mật khẩu bcrypt qua CLI
│   └── seed_data.py            # Wrapper gọi app.cli.seed từ thư mục gốc
├── docs/                       # Tài liệu kiến trúc & kế hoạch nâng cấp
├── .env.example                # Mẫu biến môi trường cho Docker Compose
├── docker-compose.yml          # Điều phối db -> migrate -> backend -> frontend
└── start.sh                    # Script hỗ trợ chạy môi trường Local Dev
```

---

## 📄 License

MIT License — Phục vụ mục đích học tập và nghiên cứu kỹ thuật phần mềm.
