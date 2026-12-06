/**
 * DashboardPage — Trang tổng quan cá nhân hóa theo từng vai trò
 * - ADMIN: Quy mô đào tạo thực tế từ API, lớp học phần hiện có, nhật ký hoạt động & chương trình đào tạo.
 * - TEACHER: Ca dạy hôm nay & lịch dạy trong tuần lên đầu, bài tập đã giao, tác vụ giảng dạy nhanh.
 * - STUDENT: GPA, CPA, trạng thái học vụ & tiến độ môn học lên đầu, lịch học trong tuần, bài tập cần làm.
 *
 * Tuyệt đối không ghi cứng số liệu hay phần trăm tăng trưởng giả.
 */
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import {
  studentsApi,
  teachersApi,
  classesApi,
  curriculumApi,
  coursesApi,
  enrollmentsApi,
  assignmentsApi,
  logsApi,
} from "../../api";
import {
  Users,
  GraduationCap,
  UserCog,
  BookOpen,
  Library,
  School,
  UserCheck,
  PenTool,
  CheckSquare,
  FileText,
  ClipboardList,
  Settings,
  Calendar,
  Award,
  ShieldAlert,
  ArrowRight,
  Clock,
  Activity,
} from "lucide-react";

const DAY_LABELS = {
  "2": "Thứ Hai",
  "3": "Thứ Ba",
  "4": "Thứ Tư",
  "5": "Thứ Năm",
  "6": "Thứ Sáu",
  "7": "Thứ Bảy",
};

const PERIOD_START_END = {
  1: ["07:00", "07:50"],
  2: ["07:50", "08:40"],
  3: ["08:40", "09:30"],
  4: ["09:40", "10:30"],
  5: ["10:30", "11:20"],
  6: ["11:20", "12:10"],
  7: ["13:00", "13:50"],
  8: ["13:50", "14:40"],
  9: ["14:40", "15:30"],
  10: ["15:40", "16:30"],
  11: ["16:30", "17:20"],
  12: ["17:20", "18:10"],
};

function getTodayCode() {
  const jsDay = new Date().getDay(); // 0 = CN, 1 = Thứ 2 ... 6 = Thứ 7
  if (jsDay >= 1 && jsDay <= 6) return String(jsDay + 1);
  return null;
}

function formatPeriodRange(start, end) {
  if (!start) return "Chưa xếp tiết";
  const label = start === end || !end ? `Tiết ${start}` : `Tiết ${start}–${end}`;
  const tStart = PERIOD_START_END[start]?.[0];
  const tEnd = PERIOD_START_END[end || start]?.[1];
  return tStart && tEnd ? `${label} (${tStart}–${tEnd})` : label;
}

function formatDateTimeVN(value) {
  if (!value) return "Không giới hạn";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Đếm tổng bản ghi thực tế từ API phân trang (tối đa 10 trang an toàn)
async function fetchAllPaginated(fetchPageFn) {
  const pageSize = 100;
  let all = [];
  for (let page = 1; page <= 10; page += 1) {
    const res = await fetchPageFn(page, pageSize);
    const chunk = Array.isArray(res?.data) ? res.data : [];
    all = all.concat(chunk);
    if (chunk.length < pageSize) break;
  }
  return all;
}

function StatCard({
  label,
  value,
  meta,
  icon: Icon,
  tone = "brand",
  valueTone = "",
  isTextValue = false,
}) {
  const iconToneClass =
    tone === "indigo"
      ? "is-indigo"
      : tone === "success"
      ? "is-success"
      : tone === "warning"
      ? "is-warning"
      : tone === "danger"
      ? "is-danger"
      : tone === "info"
      ? "is-info"
      : "";

  return (
    <div className="stat-card">
      <div className="stat-content">
        <span className="stat-label">{label}</span>
        <div
          className={`stat-value ${isTextValue ? "is-text-status" : ""} ${valueTone}`}
        >
          {value ?? "—"}
        </div>
        {meta && <span className="stat-meta">{meta}</span>}
      </div>
      <div className={`stat-icon ${iconToneClass}`} aria-hidden="true">
        <Icon size={20} />
      </div>
    </div>
  );
}

function QuickLinksCard({ title, links }) {
  return (
    <section className="bento-card" aria-label={title}>
      <div className="bento-card-header">
        <div className="card-title-group">
          <h2 className="card-title">{title}</h2>
          <span className="card-subtitle">Đi tới các phân hệ làm việc chính</span>
        </div>
      </div>

      <div className="quick-links-grid">
        {links.map((item) => {
          const Icon = item.icon;
          return (
            <Link key={item.to + item.label} to={item.to} className="quick-link-tile">
              <span
                className={`quick-link-icon ${item.indigo ? "is-indigo" : ""}`}
                aria-hidden="true"
              >
                <Icon size={17} />
              </span>
              <span className="quick-link-label">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

/* ==========================================================================
   1. DASHBOARD QUẢN TRỊ VIÊN (ADMIN)
   ========================================================================== */

function AdminDashboard() {
  const [data, setData] = useState({
    studentsCount: null,
    teachersCount: null,
    classesCount: null,
    curriculums: null,
    coursesCount: null,
    recentClasses: [],
    recentLogs: [],
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const loadAdminData = async () => {
      setLoading(true);
      const [svRes, gvRes, clsRes, curRes, crsRes, logRes] =
        await Promise.allSettled([
          fetchAllPaginated((page, size) => studentsApi.list(null, page, size)),
          fetchAllPaginated((page, size) => teachersApi.list(page, size)),
          fetchAllPaginated((page, size) => classesApi.list(null, null, page, size)),
          curriculumApi.list(),
          coursesApi.list(),
          logsApi.getReportLogs({ page: 1, page_size: 5 }),
        ]);

      if (cancelled) return;

      const allClasses = clsRes.status === "fulfilled" ? clsRes.value : null;
      const curriculums =
        curRes.status === "fulfilled" && Array.isArray(curRes.value.data)
          ? curRes.value.data
          : null;
      const courses =
        crsRes.status === "fulfilled" && Array.isArray(crsRes.value.data)
          ? crsRes.value.data
          : null;
      const logs =
        logRes.status === "fulfilled" && Array.isArray(logRes.value.data)
          ? logRes.value.data
          : [];

      setData({
        studentsCount: svRes.status === "fulfilled" ? svRes.value.length : null,
        teachersCount: gvRes.status === "fulfilled" ? gvRes.value.length : null,
        classesCount: allClasses ? allClasses.length : null,
        curriculums,
        coursesCount: courses ? courses.length : null,
        recentClasses: allClasses ? allClasses.slice(0, 5) : [],
        recentLogs: logs.slice(0, 5),
      });
      setLoading(false);
    };

    loadAdminData();
    return () => {
      cancelled = true;
    };
  }, []);

  const adminLinks = [
    { icon: Users,         label: "Người dùng",       to: "/users" },
    { icon: GraduationCap, label: "Sinh viên",        to: "/students", indigo: true },
    { icon: UserCog,       label: "Giảng viên",       to: "/teachers" },
    { icon: BookOpen,      label: "Chương trình ĐT",  to: "/curriculum", indigo: true },
    { icon: Library,       label: "Môn học",          to: "/courses" },
    { icon: School,        label: "Lớp học phần",     to: "/classes", indigo: true },
    { icon: PenTool,       label: "Bảng điểm",        to: "/grading" },
    { icon: Settings,      label: "Nhật ký hệ thống", to: "/logs", indigo: true },
  ];

  return (
    <>
      {loading ? (
        <div className="stats-grid" aria-busy="true" aria-label="Đang tải thống kê hệ thống">
          {[1, 2, 3, 4, 5].map((n) => (
            <div key={n} className="skeleton skeleton-stat" />
          ))}
        </div>
      ) : (
        <section className="stats-grid" aria-label="Chỉ số quy mô đào tạo">
          {data.studentsCount !== null && (
            <StatCard
              label="Tổng sinh viên"
              value={data.studentsCount}
              meta="Hồ sơ sinh viên trên hệ thống"
              icon={GraduationCap}
              tone="brand"
            />
          )}
          {data.teachersCount !== null && (
            <StatCard
              label="Tổng giảng viên"
              value={data.teachersCount}
              meta="Giảng viên cơ hữu & thỉnh giảng"
              icon={UserCog}
              tone="indigo"
            />
          )}
          {data.classesCount !== null && (
            <StatCard
              label="Lớp học phần"
              value={data.classesCount}
              meta="Tổng số lớp đã mở"
              icon={School}
              tone="success"
            />
          )}
          {data.curriculums !== null && (
            <StatCard
              label="Chương trình đào tạo"
              value={data.curriculums.length}
              meta="Khung chương trình hiện hành"
              icon={BookOpen}
              tone="info"
            />
          )}
          {data.coursesCount !== null && (
            <StatCard
              label="Học phần"
              value={data.coursesCount}
              meta="Danh mục môn học toàn trường"
              icon={Library}
              tone="warning"
            />
          )}
        </section>
      )}

      <div className="bento-grid">
        <div className="bento-stack">
          {/* Bảng lớp học phần thực tế */}
          <section className="bento-card">
            <div className="bento-card-header">
              <div className="card-title-group">
                <h2 className="card-title">Lớp học phần hiện có</h2>
                <span className="card-subtitle">
                  Dữ liệu trực tiếp từ phân hệ quản lý lớp học
                </span>
              </div>
              <Link to="/classes" className="btn btn-secondary btn-sm">
                <span>Quản lý lớp</span>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>

            {loading ? (
              <div className="skeleton skeleton-block" />
            ) : data.recentClasses.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon" aria-hidden="true">
                  <School size={22} />
                </div>
                <h3>Chưa có lớp học phần nào</h3>
                <p>Bắt đầu mở lớp học phần và phân công giảng viên giảng dạy.</p>
                <div className="empty-state-action">
                  <Link to="/classes" className="btn btn-primary btn-sm">
                    Mở lớp học phần
                  </Link>
                </div>
              </div>
            ) : (
              <div className="table-wrapper">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Mã lớp</th>
                      <th>Mã học phần</th>
                      <th>Học kỳ</th>
                      <th>Lịch học</th>
                      <th className="text-right">Chỉ tiêu</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recentClasses.map((cls) => (
                      <tr key={`${cls.course_id}-${cls.class_id}`}>
                        <td>
                          <span className="badge badge-primary font-mono">
                            {cls.class_id}
                          </span>
                        </td>
                        <td className="font-mono">{cls.course_id}</td>
                        <td>{cls.semester || "—"}</td>
                        <td>
                          {cls.day_of_week ? (
                            <span>
                              {DAY_LABELS[cls.day_of_week] || `Thứ ${cls.day_of_week}`}
                              {cls.start_period
                                ? ` · Tiết ${cls.start_period}–${cls.end_period || cls.start_period}`
                                : ""}
                              {cls.room ? ` · ${cls.room}` : ""}
                            </span>
                          ) : (
                            <span className="text-muted">Chưa xếp lịch</span>
                          )}
                        </td>
                        <td className="text-right">{cls.capacity ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Nhật ký hoạt động gần đây */}
          <section className="bento-card">
            <div className="bento-card-header">
              <div className="card-title-group">
                <h2 className="card-title">
                  <Activity size={18} aria-hidden="true" />
                  <span>Hoạt động hệ thống gần đây</span>
                </h2>
                <span className="card-subtitle">5 bản ghi thao tác mới nhất</span>
              </div>
              <Link to="/logs" className="btn btn-ghost btn-sm">
                <span>Xem nhật ký</span>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>

            {loading ? (
              <div className="skeleton skeleton-block" />
            ) : data.recentLogs.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon" aria-hidden="true">
                  <Activity size={22} />
                </div>
                <h3>Chưa ghi nhận nhật ký mới</h3>
                <p>Các thao tác quan trọng trên hệ thống sẽ được lưu vết tại đây.</p>
              </div>
            ) : (
              <div>
                {data.recentLogs.map((log) => (
                  <div key={log.log_id} className="log-item">
                    <div className="log-main">
                      <div className="log-content">
                        {log.content || "Thao tác người dùng trên hệ thống"}
                      </div>
                      <div className="log-meta">
                        <span className="badge badge-muted font-mono">
                          {log.user_id}
                        </span>
                        {log.ip && <span className="font-mono">IP: {log.ip}</span>}
                        <span>{formatDateTimeVN(log.time_log)}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="bento-stack">
          <QuickLinksCard title="Phân hệ quản trị" links={adminLinks} />

          <section className="bento-card">
            <div className="bento-card-header">
              <div className="card-title-group">
                <h2 className="card-title">Chương trình đào tạo</h2>
                <span className="card-subtitle">
                  {data.curriculums
                    ? `${data.curriculums.length} chương trình đang áp dụng`
                    : "Danh mục chương trình đào tạo"}
                </span>
              </div>
              <Link to="/curriculum" className="btn btn-ghost btn-sm">
                Chi tiết
              </Link>
            </div>

            {loading ? (
              <div className="skeleton skeleton-stat" />
            ) : !data.curriculums || data.curriculums.length === 0 ? (
              <p className="text-muted">Chưa có chương trình đào tạo nào.</p>
            ) : (
              <div className="program-list">
                {data.curriculums.slice(0, 6).map((cur) => (
                  <div key={cur.program_id} className="program-item">
                    <span className="program-name">{cur.program_name}</span>
                    <span className="badge badge-indigo font-mono">
                      {cur.program_id}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </>
  );
}

/* ==========================================================================
   2. DASHBOARD GIẢNG VIÊN (TEACHER)
   ========================================================================== */

function TeacherDashboard() {
  const [data, setData] = useState({
    classes: [],
    assignments: [],
    studentsCount: null,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const loadTeacherData = async () => {
      setLoading(true);
      const [ttRes, tcMeRes, assignRes, svRes] = await Promise.allSettled([
        classesApi.getTeacherTimetable(),
        teachersApi.getMyInfo(),
        assignmentsApi.list(),
        fetchAllPaginated((page, size) => studentsApi.list(null, page, size)),
      ]);

      if (cancelled) return;

      const classes =
        ttRes.status === "fulfilled" && Array.isArray(ttRes.value.data)
          ? ttRes.value.data
          : [];
      const myTeacherId =
        tcMeRes.status === "fulfilled" ? tcMeRes.value.data?.teacher_id : null;
      const allAssignments =
        assignRes.status === "fulfilled" && Array.isArray(assignRes.value.data)
          ? assignRes.value.data
          : [];

      const myClassIds = new Set(classes.map((c) => c.class_id));
      const teacherAssignments = allAssignments.filter(
        (a) =>
          (myTeacherId && a.teacher_id === myTeacherId) ||
          myClassIds.has(a.class_id)
      );

      setData({
        classes,
        assignments: teacherAssignments,
        studentsCount: svRes.status === "fulfilled" ? svRes.value.length : null,
      });
      setLoading(false);
    };

    loadTeacherData();
    return () => {
      cancelled = true;
    };
  }, []);

  const todayCode = getTodayCode();
  const todayClasses = todayCode
    ? data.classes.filter((c) => c.day_of_week === todayCode)
    : [];

  const sortedSchedule = [...data.classes].sort((a, b) => {
    const dayA = Number(a.day_of_week || 99);
    const dayB = Number(b.day_of_week || 99);
    if (dayA !== dayB) return dayA - dayB;
    return Number(a.start_period || 99) - Number(b.start_period || 99);
  });

  const teacherLinks = [
    { icon: PenTool,       label: "Nhập điểm",         to: "/grading" },
    { icon: CheckSquare,   label: "Điểm danh lớp",     to: "/attendance", indigo: true },
    { icon: ClipboardList, label: "Quản lý bài tập",   to: "/assignments" },
    { icon: FileText,      label: "Tài liệu giảng dạy", to: "/documents", indigo: true },
    { icon: Calendar,      label: "Thời khóa biểu",    to: "/timetable" },
    { icon: School,        label: "Lớp học phần",      to: "/classes", indigo: true },
    { icon: GraduationCap, label: "Tra cứu sinh viên", to: "/students" },
    { icon: BookOpen,      label: "Chương trình ĐT",   to: "/curriculum", indigo: true },
  ];

  return (
    <>
      {loading ? (
        <div className="stats-grid" aria-busy="true" aria-label="Đang tải dữ liệu giảng dạy">
          {[1, 2, 3].map((n) => (
            <div key={n} className="skeleton skeleton-stat" />
          ))}
        </div>
      ) : (
        <section className="stats-grid" aria-label="Tổng quan giảng dạy">
          <StatCard
            label="Ca dạy hôm nay"
            value={todayClasses.length}
            meta={
              todayCode
                ? `Lịch ${DAY_LABELS[todayCode]}`
                : "Chủ nhật — Không có lịch cố định"
            }
            icon={Calendar}
            tone="brand"
            valueTone={todayClasses.length > 0 ? "is-brand" : ""}
          />
          <StatCard
            label="Lớp đang phụ trách"
            value={data.classes.length}
            meta="Lớp học phần được phân công"
            icon={School}
            tone="indigo"
          />
          <StatCard
            label="Bài tập đã giao"
            value={data.assignments.length}
            meta="Thuộc các lớp giảng dạy"
            icon={ClipboardList}
            tone="info"
          />
          {data.studentsCount !== null && (
            <StatCard
              label="Sinh viên hệ thống"
              value={data.studentsCount}
              meta="Tra cứu & quản lý học vụ"
              icon={GraduationCap}
              tone="success"
            />
          )}
        </section>
      )}

      <div className="bento-grid">
        <div className="bento-stack">
          {/* Lịch giảng dạy ưu tiên lên đầu */}
          <section className="bento-card">
            <div className="bento-card-header">
              <div className="card-title-group">
                <h2 className="card-title">Lịch giảng dạy của tôi</h2>
                <span className="card-subtitle">
                  Các lớp được gán giảng dạy theo thứ và tiết học
                </span>
              </div>
              <Link to="/timetable" className="btn btn-secondary btn-sm">
                <span>Xem lưới TKB</span>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>

            {loading ? (
              <div className="skeleton skeleton-block" />
            ) : sortedSchedule.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon" aria-hidden="true">
                  <Calendar size={22} />
                </div>
                <h3>Chưa có lớp giảng dạy nào</h3>
                <p>Lịch dạy sẽ tự động hiển thị sau khi Quản trị viên phân công lớp học phần.</p>
              </div>
            ) : (
              <div className="item-list">
                {sortedSchedule.map((cls) => {
                  const isToday = todayCode && cls.day_of_week === todayCode;
                  return (
                    <div
                      key={`${cls.course_id}-${cls.class_id}`}
                      className={`schedule-row ${isToday ? "is-today" : ""}`}
                    >
                      <div className="schedule-main">
                        <div className="schedule-title">
                          <span>{cls.course_name || cls.course_id}</span>
                          <span className="badge badge-primary font-mono">
                            {cls.class_id}
                          </span>
                          {isToday && (
                            <span className="badge badge-warning">Hôm nay</span>
                          )}
                        </div>
                        <div className="schedule-sub">
                          {cls.day_of_week
                            ? `${DAY_LABELS[cls.day_of_week]} · ${formatPeriodRange(
                                cls.start_period,
                                cls.end_period
                              )}`
                            : "Chưa cập nhật thứ/tiết"}
                          {cls.room ? ` · Phòng ${cls.room}` : ""}
                          {cls.semester ? ` · Kỳ ${cls.semester}` : ""}
                        </div>
                      </div>
                      <div className="schedule-meta">
                        <Link to="/attendance" className="btn btn-secondary btn-sm">
                          Điểm danh
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Bài tập đã giao */}
          <section className="bento-card">
            <div className="bento-card-header">
              <div className="card-title-group">
                <h2 className="card-title">Bài tập các lớp phụ trách</h2>
                <span className="card-subtitle">Theo dõi hạn nộp và chấm bài</span>
              </div>
              <Link to="/assignments" className="btn btn-ghost btn-sm">
                <span>Tất cả bài tập</span>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>

            {loading ? (
              <div className="skeleton skeleton-block" />
            ) : data.assignments.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon" aria-hidden="true">
                  <ClipboardList size={22} />
                </div>
                <h3>Chưa có bài tập nào</h3>
                <p>Tạo bài tập mới cho lớp học phần để sinh viên nộp bài trực tuyến.</p>
                <div className="empty-state-action">
                  <Link to="/assignments" className="btn btn-primary btn-sm">
                    Tạo bài tập
                  </Link>
                </div>
              </div>
            ) : (
              <div className="item-list">
                {data.assignments.slice(0, 5).map((asg) => (
                  <div key={asg.assignment_id} className="schedule-row">
                    <div className="schedule-main">
                      <div className="schedule-title">
                        <span>{asg.assignment_name}</span>
                        <span className="badge badge-indigo font-mono">
                          {asg.class_id}
                        </span>
                      </div>
                      <div className="schedule-sub">
                        Hạn nộp: {formatDateTimeVN(asg.deadline)}
                      </div>
                    </div>
                    <div className="schedule-meta">
                      <Link to="/assignments" className="btn btn-ghost btn-sm">
                        Xem bài nộp
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="bento-stack">
          <QuickLinksCard title="Công cụ giảng dạy" links={teacherLinks} />
        </div>
      </div>
    </>
  );
}

/* ==========================================================================
   3. DASHBOARD SINH VIÊN (STUDENT)
   ========================================================================== */

function StudentDashboard({ userId }) {
  const [data, setData] = useState({
    gpa: null,
    cpa: null,
    warning: "Bình thường",
    programId: "",
    studying: 0,
    passed: 0,
    failed: 0,
    totalEnrollments: 0,
    timetable: [],
    assignments: [],
    submissionsMap: {},
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    if (!userId) {
      setLoading(false);
      return undefined;
    }

    const loadStudentData = async () => {
      setLoading(true);
      const [svRes, enrollRes, ttRes, asgRes, subRes] = await Promise.allSettled([
        studentsApi.getById(userId),
        enrollmentsApi.list({ student_id: userId, page_size: 100 }),
        classesApi.getStudentTimetable(),
        assignmentsApi.list(),
        assignmentsApi.getMySubmissions(),
      ]);

      if (cancelled) return;

      const sv = svRes.status === "fulfilled" ? svRes.value.data : null;
      const enrolls =
        enrollRes.status === "fulfilled" && Array.isArray(enrollRes.value.data)
          ? enrollRes.value.data
          : [];
      const timetable =
        ttRes.status === "fulfilled" && Array.isArray(ttRes.value.data)
          ? ttRes.value.data
          : [];
      const allAssignments =
        asgRes.status === "fulfilled" && Array.isArray(asgRes.value.data)
          ? asgRes.value.data
          : [];
      const mySubs =
        subRes.status === "fulfilled" && Array.isArray(subRes.value.data)
          ? subRes.value.data
          : [];

      const enrolledClassIds = new Set([
        ...enrolls.map((e) => e.class_id),
        ...timetable.map((t) => t.class_id),
      ]);

      const myAssignments = allAssignments.filter((a) =>
        enrolledClassIds.has(a.class_id)
      );

      const submissionsMap = {};
      mySubs.forEach((s) => {
        if (s.assignment_id) submissionsMap[s.assignment_id] = s;
      });

      setData({
        gpa: sv?.GPA ?? sv?.gpa ?? null,
        cpa: sv?.CPA ?? sv?.cpa ?? null,
        warning: sv?.warning_level ?? sv?.warning ?? "Bình thường",
        programId: sv?.program_id || "",
        studying: enrolls.filter((e) => e.status === "STUDYING").length,
        passed: enrolls.filter((e) => e.status === "PASSED").length,
        failed: enrolls.filter((e) => e.status === "FAILED").length,
        totalEnrollments: enrolls.length,
        timetable,
        assignments: myAssignments,
        submissionsMap,
      });
      setLoading(false);
    };

    loadStudentData();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const todayCode = getTodayCode();
  const sortedTimetable = [...data.timetable].sort((a, b) => {
    const dayA = Number(a.day_of_week || 99);
    const dayB = Number(b.day_of_week || 99);
    if (dayA !== dayB) return dayA - dayB;
    return Number(a.start_period || 99) - Number(b.start_period || 99);
  });

  const warningTone =
    data.warning === "Bình thường"
      ? { cardTone: "success", valueTone: "is-success" }
      : data.warning === "Cảnh báo 1"
      ? { cardTone: "warning", valueTone: "is-warning" }
      : { cardTone: "danger", valueTone: "is-danger" };

  const getScoreTone = (score) => {
    if (score === null || score === undefined) return "";
    if (Number(score) >= 3.2) return "is-success";
    if (Number(score) >= 2.0) return "is-brand";
    return "is-warning";
  };

  const studentLinks = [
    { icon: UserCheck,     label: "Đăng ký học tập",  to: "/enrollments" },
    { icon: Calendar,      label: "Thời khóa biểu",   to: "/timetable", indigo: true },
    { icon: ClipboardList, label: "Bài tập của tôi",  to: "/assignments" },
    { icon: FileText,      label: "Tài liệu môn học", to: "/documents", indigo: true },
    { icon: CheckSquare,   label: "Lịch sử điểm danh",to: "/attendance" },
    { icon: BookOpen,      label: "Chương trình ĐT",  to: "/curriculum", indigo: true },
    { icon: Library,       label: "Danh mục môn học", to: "/courses" },
    { icon: School,        label: "Tra cứu lớp học",  to: "/classes", indigo: true },
  ];

  return (
    <>
      {/* Thông tin học vụ quan trọng nhất đặt ngay trên cùng */}
      {loading ? (
        <div className="stats-grid" aria-busy="true" aria-label="Đang tải kết quả học tập">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="skeleton skeleton-stat" />
          ))}
        </div>
      ) : (
        <>
          <section className="stats-grid" aria-label="Chỉ số kết quả học tập">
            <StatCard
              label="GPA học kỳ"
              value={data.gpa !== null ? Number(data.gpa).toFixed(2) : "Chưa có"}
              meta="Điểm trung bình học kỳ (thang 4)"
              icon={Award}
              tone="brand"
              valueTone={getScoreTone(data.gpa)}
              isTextValue={data.gpa === null}
            />
            <StatCard
              label="CPA tích lũy"
              value={data.cpa !== null ? Number(data.cpa).toFixed(2) : "Chưa có"}
              meta="Điểm trung bình tích lũy toàn khóa"
              icon={GraduationCap}
              tone="indigo"
              valueTone={getScoreTone(data.cpa)}
              isTextValue={data.cpa === null}
            />
            <StatCard
              label="Mức cảnh báo học vụ"
              value={data.warning}
              meta={
                data.programId
                  ? `Chương trình: ${data.programId}`
                  : "Theo quy chế đào tạo tín chỉ"
              }
              icon={ShieldAlert}
              tone={warningTone.cardTone}
              valueTone={warningTone.valueTone}
              isTextValue
            />
            <StatCard
              label="Học phần đang học"
              value={data.studying}
              meta={`Đã đạt: ${data.passed} · Tổng đăng ký: ${data.totalEnrollments}`}
              icon={BookOpen}
              tone="info"
            />
          </section>

          <section className="academic-banner" aria-label="Tổng hợp tiến độ học phần">
            <div>
              <div className="academic-banner-title">
                Tiến độ hoàn thành học phần đã đăng ký
              </div>
              <div className="academic-banner-sub">
                Tổng hợp trực tiếp từ hồ sơ đăng ký học tập cá nhân
              </div>
            </div>

            <div className="academic-pills">
              <span className="academic-pill">
                <span className="academic-pill-dot is-passed" aria-hidden="true" />
                <span>Đã qua:</span>
                <strong>{data.passed}</strong>
              </span>
              <span className="academic-pill">
                <span className="academic-pill-dot is-studying" aria-hidden="true" />
                <span>Đang học:</span>
                <strong>{data.studying}</strong>
              </span>
              <span className="academic-pill">
                <span className="academic-pill-dot is-failed" aria-hidden="true" />
                <span>Chưa qua:</span>
                <strong>{data.failed}</strong>
              </span>
              <span className="academic-pill">
                <span className="academic-pill-dot is-total" aria-hidden="true" />
                <span>Tổng cộng:</span>
                <strong>{data.totalEnrollments}</strong>
              </span>
            </div>
          </section>
        </>
      )}

      <div className="bento-grid">
        <div className="bento-stack">
          {/* Lịch học trong tuần */}
          <section className="bento-card">
            <div className="bento-card-header">
              <div className="card-title-group">
                <h2 className="card-title">Lịch học của tôi</h2>
                <span className="card-subtitle">
                  Các lớp học phần đã đăng ký trong kỳ
                </span>
              </div>
              <Link to="/timetable" className="btn btn-secondary btn-sm">
                <span>Thời khóa biểu</span>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>

            {loading ? (
              <div className="skeleton skeleton-block" />
            ) : sortedTimetable.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon" aria-hidden="true">
                  <Calendar size={22} />
                </div>
                <h3>Chưa có lớp học nào trong thời khóa biểu</h3>
                <p>Hãy truy cập mục Đăng ký học tập để chọn lớp học phần cho học kỳ này.</p>
                <div className="empty-state-action">
                  <Link to="/enrollments" className="btn btn-primary btn-sm">
                    Đăng ký học phần
                  </Link>
                </div>
              </div>
            ) : (
              <div className="item-list">
                {sortedTimetable.map((cls) => {
                  const isToday = todayCode && cls.day_of_week === todayCode;
                  return (
                    <div
                      key={`${cls.course_id}-${cls.class_id}`}
                      className={`schedule-row ${isToday ? "is-today" : ""}`}
                    >
                      <div className="schedule-main">
                        <div className="schedule-title">
                          <span>{cls.course_name || cls.course_id}</span>
                          <span className="badge badge-primary font-mono">
                            {cls.class_id}
                          </span>
                          {isToday && (
                            <span className="badge badge-warning">Hôm nay</span>
                          )}
                        </div>
                        <div className="schedule-sub">
                          {cls.day_of_week
                            ? `${DAY_LABELS[cls.day_of_week]} · ${formatPeriodRange(
                                cls.start_period,
                                cls.end_period
                              )}`
                            : "Chưa xếp thứ/tiết"}
                          {cls.room ? ` · Phòng ${cls.room}` : ""}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Bài tập các lớp đang theo học */}
          <section className="bento-card">
            <div className="bento-card-header">
              <div className="card-title-group">
                <h2 className="card-title">Bài tập & hạn nộp</h2>
                <span className="card-subtitle">
                  Trạng thái nộp bài của các lớp đã đăng ký
                </span>
              </div>
              <Link to="/assignments" className="btn btn-ghost btn-sm">
                <span>Xem bài tập</span>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>

            {loading ? (
              <div className="skeleton skeleton-block" />
            ) : data.assignments.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon" aria-hidden="true">
                  <Clock size={22} />
                </div>
                <h3>Hiện chưa có bài tập mới</h3>
                <p>Bài tập do giảng viên giao ở các lớp bạn đăng ký sẽ xuất hiện tại đây.</p>
              </div>
            ) : (
              <div className="item-list">
                {data.assignments.slice(0, 5).map((asg) => {
                  const sub = data.submissionsMap[asg.assignment_id];
                  const isSubmitted = Boolean(sub?.submit_date || sub?.link_url);
                  return (
                    <div key={asg.assignment_id} className="schedule-row">
                      <div className="schedule-main">
                        <div className="schedule-title">
                          <span>{asg.assignment_name}</span>
                          <span className="badge badge-muted font-mono">
                            {asg.class_id}
                          </span>
                        </div>
                        <div className="schedule-sub">
                          Hạn nộp: {formatDateTimeVN(asg.deadline)}
                        </div>
                      </div>
                      <div className="schedule-meta">
                        {sub?.grade !== null && sub?.grade !== undefined ? (
                          <span className="badge badge-success">
                            Điểm: {sub.grade}/10
                          </span>
                        ) : isSubmitted ? (
                          <span className="badge badge-info">Đã nộp</span>
                        ) : (
                          <span className="badge badge-warning">Chưa nộp</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <div className="bento-stack">
          <QuickLinksCard title="Tiện ích học tập" links={studentLinks} />
        </div>
      </div>
    </>
  );
}

/* ==========================================================================
   MAIN DASHBOARD ENTRY
   ========================================================================== */

export default function DashboardPage() {
  const { user, isAdmin, isTeacher, isStudent } = useAuth();

  const displayName = user?.name || user?.email || "bạn";

  let roleLabel = "Người dùng";
  let roleBadge = "badge-muted";
  let roleDescription = "Theo dõi thông tin học vụ và điều hướng nhanh.";
  if (isAdmin) {
    roleLabel = "Quản trị viên";
    roleBadge = "badge-admin";
    roleDescription =
      "Giám sát quy mô đào tạo, lớp học phần và hoạt động vận hành toàn trường.";
  } else if (isTeacher) {
    roleLabel = "Giảng viên";
    roleBadge = "badge-teacher";
    roleDescription =
      "Theo dõi ca giảng dạy trong ngày, quản lý điểm danh, bài tập và kết quả học phần.";
  } else if (isStudent) {
    roleLabel = "Sinh viên";
    roleBadge = "badge-student";
    roleDescription =
      "Nắm bắt kết quả GPA/CPA, tiến độ tích lũy học phần, lịch học và hạn nộp bài tập.";
  }

  const todayFormatted = new Date().toLocaleDateString("vi-VN", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  return (
    <div>
      <header className="dashboard-hero">
        <div>
          <div className="dashboard-hero-meta">
            <span className={`badge ${roleBadge}`}>{roleLabel}</span>
            <span className="dashboard-date">{todayFormatted}</span>
          </div>
          <h1 className="dashboard-greeting">Xin chào, {displayName}</h1>
          <p className="dashboard-subtext">{roleDescription}</p>
        </div>

        <div className="dashboard-hero-actions">
          {isAdmin && (
            <>
              <Link to="/classes" className="btn btn-primary">
                <School size={16} aria-hidden="true" />
                <span>Quản lý lớp học</span>
              </Link>
              <Link to="/users" className="btn btn-secondary">
                <Users size={16} aria-hidden="true" />
                <span>Người dùng</span>
              </Link>
            </>
          )}

          {isTeacher && (
            <>
              <Link to="/timetable" className="btn btn-primary">
                <Calendar size={16} aria-hidden="true" />
                <span>Lịch giảng dạy</span>
              </Link>
              <Link to="/grading" className="btn btn-secondary">
                <PenTool size={16} aria-hidden="true" />
                <span>Nhập điểm</span>
              </Link>
            </>
          )}

          {isStudent && (
            <>
              <Link to="/timetable" className="btn btn-primary">
                <Calendar size={16} aria-hidden="true" />
                <span>Thời khóa biểu</span>
              </Link>
              <Link to="/enrollments" className="btn btn-secondary">
                <UserCheck size={16} aria-hidden="true" />
                <span>Đăng ký học tập</span>
              </Link>
            </>
          )}
        </div>
      </header>

      {isAdmin && <AdminDashboard />}
      {!isAdmin && isTeacher && <TeacherDashboard />}
      {!isAdmin && !isTeacher && <StudentDashboard userId={user?.user_id} />}
    </div>
  );
}
