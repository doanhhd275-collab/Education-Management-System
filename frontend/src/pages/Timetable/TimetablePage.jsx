/**
 * Trang Thời khóa biểu (TimetablePage)
 * - Giảng viên: Lịch giảng dạy của bản thân
 * - Sinh viên: Lịch học các lớp đã đăng ký
 * - Quản trị viên: Tổng quan lịch học toàn hệ thống
 * - Desktop: Lưới Thứ × Tiết (mỗi môn một màu cố định) + chế độ xem Theo ngày
 * - Mobile (< 768px): Tự động chuyển sang danh sách nhóm theo từng ngày trong tuần
 */
import { useState, useEffect, useCallback, useMemo } from "react";
import {
  Calendar,
  LayoutGrid,
  List,
  Clock,
  MapPin,
  RefreshCw,
  AlertCircle,
} from "lucide-react";
import { classesApi } from "../../api";
import { useAuth } from "../../context/AuthContext";
import { PageHeader, EmptyState } from "../../components/UI";

const DAYS = ["2", "3", "4", "5", "6", "7"];

const DAY_LABELS = {
  "2": "Thứ Hai",
  "3": "Thứ Ba",
  "4": "Thứ Tư",
  "5": "Thứ Năm",
  "6": "Thứ Sáu",
  "7": "Thứ Bảy",
};

const DAY_SHORT = {
  "2": "T2",
  "3": "T3",
  "4": "T4",
  "5": "T5",
  "6": "T6",
  "7": "T7",
};

const MORNING_PERIODS = [1, 2, 3, 4, 5, 6];
const AFTERNOON_PERIODS = [7, 8, 9, 10, 11, 12];

const PERIOD_TIMES = {
  1: "07:00 – 07:50",
  2: "07:50 – 08:40",
  3: "08:40 – 09:30",
  4: "09:40 – 10:30",
  5: "10:30 – 11:20",
  6: "11:20 – 12:10",
  7: "13:00 – 13:50",
  8: "13:50 – 14:40",
  9: "14:40 – 15:30",
  10: "15:40 – 16:30",
  11: "16:30 – 17:20",
  12: "17:20 – 18:10",
};

const TONE_COUNT = 6;

function buildCourseToneMap(classes) {
  const map = {};
  let index = 0;
  classes.forEach((cls) => {
    const key = cls.course_id || cls.class_id;
    if (key && map[key] === undefined) {
      map[key] = `course-tone-${index % TONE_COUNT}`;
      index += 1;
    }
  });
  return map;
}

function getPeriodTimeRange(startPeriod, endPeriod) {
  if (!startPeriod) return "";
  const startStr = PERIOD_TIMES[startPeriod]?.split("–")[0]?.trim();
  const endStr = PERIOD_TIMES[endPeriod || startPeriod]?.split("–")[1]?.trim();
  return startStr && endStr ? `${startStr} – ${endStr}` : "";
}

/* ── Chú giải màu môn học ──────────────────────────────────────── */
function CourseLegend({ classes, toneMap }) {
  const uniqueClasses = useMemo(() => {
    const seen = new Set();
    return classes.filter((c) => {
      const k = `${c.course_id}-${c.class_id}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }, [classes]);

  if (uniqueClasses.length === 0) return null;

  return (
    <section className="card" aria-label="Danh sách lớp học phần">
      <div className="card-header">
        <div className="card-title-group">
          <h2 className="card-title">Danh sách học phần ({uniqueClasses.length})</h2>
          <span className="card-subtitle">Mỗi môn học được phân biệt bằng một màu riêng</span>
        </div>
      </div>

      <div className="timetable-legend-list">
        {uniqueClasses.map((cls) => {
          const toneClass = toneMap[cls.course_id || cls.class_id] || "course-tone-0";
          return (
            <div
              key={`${cls.course_id}-${cls.class_id}`}
              className={`timetable-legend-chip ${toneClass}`}
            >
              <span className="timetable-legend-dot" aria-hidden="true" />
              <div>
                <div className="timetable-legend-name">
                  {cls.course_name || cls.course_id} ({cls.class_id})
                </div>
                <div className="timetable-legend-meta">
                  {cls.day_of_week && cls.start_period
                    ? `${DAY_SHORT[cls.day_of_week] || cls.day_of_week} · Tiết ${cls.start_period}–${
                        cls.end_period || cls.start_period
                      }`
                    : "Chưa xếp lịch"}
                  {cls.room ? ` · Phòng ${cls.room}` : ""}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* ── Dạng lưới Thứ × Tiết (Desktop) ────────────────────────────── */
function TimetableGrid({ classes, toneMap }) {
  const scheduled = classes.filter((c) => c.day_of_week && c.start_period);

  if (scheduled.length === 0) {
    return (
      <EmptyState
        icon={Calendar}
        title="Chưa có lịch học được xếp tiết"
        description="Các lớp học phần sẽ hiển thị trên lưới ngay sau khi Quản trị viên thiết lập thứ và tiết học."
      />
    );
  }

  const getMatches = (day, period) =>
    scheduled.filter((c) => {
      const start = Number(c.start_period);
      const end = Number(c.end_period || c.start_period);
      return String(c.day_of_week) === day && start <= period && end >= period;
    });

  const renderSessionRows = (periods) =>
    periods.map((period) => (
      <tr key={period}>
        <td className="timetable-period-cell">
          <div className="timetable-period-name">Tiết {period}</div>
          <div className="timetable-period-time">{PERIOD_TIMES[period]}</div>
        </td>

        {DAYS.map((day) => {
          const matches = getMatches(day, period);
          const starters = matches.filter((c) => Number(c.start_period) === period);
          const primary = matches[0];
          const toneClass = primary
            ? toneMap[primary.course_id || primary.class_id] || "course-tone-0"
            : "";

          return (
            <td
              key={day}
              className={`timetable-slot-td ${
                matches.length > 0 ? `is-occupied ${toneClass}` : ""
              }`}
            >
              {starters.map((cls) => {
                const itemTone =
                  toneMap[cls.course_id || cls.class_id] || "course-tone-0";
                const endP = cls.end_period || cls.start_period;
                return (
                  <div
                    key={`${cls.course_id}-${cls.class_id}`}
                    className={`timetable-class-block ${itemTone}`}
                  >
                    <div className="timetable-class-title">
                      {cls.course_name || cls.course_id}
                    </div>
                    <div className="timetable-class-code">{cls.class_id}</div>
                    <div className="timetable-class-meta">
                      Tiết {cls.start_period}
                      {endP !== cls.start_period ? `–${endP}` : ""}
                      {cls.room ? ` · ${cls.room}` : ""}
                    </div>
                  </div>
                );
              })}
            </td>
          );
        })}
      </tr>
    ));

  return (
    <div className="timetable-grid-card">
      <div className="timetable-scroll">
        <table className="timetable-table" aria-label="Bảng thời khóa biểu theo thứ và tiết">
          <thead>
            <tr>
              <th scope="col">Tiết / Thứ</th>
              {DAYS.map((day) => (
                <th key={day} scope="col">
                  {DAY_LABELS[day]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="timetable-session-banner is-morning">
              <td colSpan={DAYS.length + 1}>Buổi sáng — Tiết 1 đến Tiết 6</td>
            </tr>
            {renderSessionRows(MORNING_PERIODS)}

            <tr className="timetable-session-banner is-afternoon">
              <td colSpan={DAYS.length + 1}>Buổi chiều — Tiết 7 đến Tiết 12</td>
            </tr>
            {renderSessionRows(AFTERNOON_PERIODS)}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ── Danh sách theo ngày (Mặc định trên Mobile & Chế độ danh sách) ── */
function DayScheduleList({ classes, toneMap }) {
  if (classes.length === 0) {
    return (
      <EmptyState
        icon={Calendar}
        title="Chưa có lớp học nào"
        description="Thời khóa biểu của bạn hiện đang trống."
      />
    );
  }

  const groupedByDay = DAYS.map((day) => ({
    day,
    label: DAY_LABELS[day],
    items: classes
      .filter((c) => String(c.day_of_week) === day)
      .sort((a, b) => Number(a.start_period || 99) - Number(b.start_period || 99)),
  })).filter((g) => g.items.length > 0);

  const unscheduled = classes.filter((c) => !c.day_of_week || !c.start_period);

  return (
    <div className="day-schedule-stack">
      {groupedByDay.map((group) => (
        <section key={group.day} className="day-schedule-card">
          <div className="day-schedule-header">
            <h3 className="day-schedule-title">
              <Calendar size={16} aria-hidden="true" />
              <span>{group.label}</span>
            </h3>
            <span className="badge badge-muted">{group.items.length} lớp</span>
          </div>

          <div className="day-schedule-items">
            {group.items.map((cls) => {
              const toneClass =
                toneMap[cls.course_id || cls.class_id] || "course-tone-0";
              const endP = cls.end_period || cls.start_period;
              const timeStr = getPeriodTimeRange(cls.start_period, endP);

              return (
                <div
                  key={`${cls.course_id}-${cls.class_id}`}
                  className={`day-class-card ${toneClass}`}
                >
                  <div>
                    <div className="day-class-name">
                      {cls.course_name || cls.course_id}
                    </div>
                    <div className="day-class-sub">
                      <span>
                        <Clock size={13} aria-hidden="true" />
                      </span>
                      <span>
                        Tiết {cls.start_period}
                        {endP !== cls.start_period ? `–${endP}` : ""}
                        {timeStr ? ` (${timeStr})` : ""}
                      </span>
                      {cls.room && (
                        <span>
                          · <MapPin size={13} aria-hidden="true" /> Phòng {cls.room}
                        </span>
                      )}
                      {cls.semester && <span>· Học kỳ {cls.semester}</span>}
                    </div>
                  </div>
                  <span className="code-chip">{cls.class_id}</span>
                </div>
              );
            })}
          </div>
        </section>
      ))}

      {unscheduled.length > 0 && (
        <section className="day-schedule-card">
          <div className="day-schedule-header">
            <h3 className="day-schedule-title">Lớp chưa xếp thứ / tiết</h3>
            <span className="badge badge-warning">{unscheduled.length} lớp</span>
          </div>
          <div className="day-schedule-items">
            {unscheduled.map((cls) => {
              const toneClass =
                toneMap[cls.course_id || cls.class_id] || "course-tone-0";
              return (
                <div
                  key={`${cls.course_id}-${cls.class_id}`}
                  className={`day-class-card ${toneClass}`}
                >
                  <div>
                    <div className="day-class-name">
                      {cls.course_name || cls.course_id}
                    </div>
                    <div className="day-class-sub">
                      <span>Mã học phần: {cls.course_id}</span>
                      {cls.semester && <span>· Học kỳ {cls.semester}</span>}
                    </div>
                  </div>
                  <span className="code-chip">{cls.class_id}</span>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

/* ── Main TimetablePage ────────────────────────────────────────── */
export default function TimetablePage() {
  const { isTeacher, isStudent, isAdmin } = useAuth();
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [viewMode, setViewMode] = useState("grid"); // "grid" | "days"

  const fetchTimetable = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      let res;
      if (isTeacher) {
        res = await classesApi.getTeacherTimetable();
      } else if (isStudent) {
        res = await classesApi.getStudentTimetable();
      } else if (isAdmin) {
        res = await classesApi.list(null, null, 1, 100);
      }
      setClasses(Array.isArray(res?.data) ? res.data : []);
    } catch {
      setError("Không thể tải dữ liệu thời khóa biểu. Vui lòng thử lại sau.");
    } finally {
      setLoading(false);
    }
  }, [isTeacher, isStudent, isAdmin]);

  useEffect(() => {
    fetchTimetable();
  }, [fetchTimetable]);

  const toneMap = useMemo(() => buildCourseToneMap(classes), [classes]);

  const title = isTeacher
    ? "Lịch giảng dạy của tôi"
    : isStudent
    ? "Lịch học của tôi"
    : "Thời khóa biểu toàn trường";

  const subtitle = isTeacher
    ? "Theo dõi lịch giảng dạy theo thứ, tiết và phòng học"
    : isStudent
    ? "Theo dõi lịch học các lớp học phần đã đăng ký trong kỳ"
    : "Tổng hợp lịch học của tất cả các lớp học phần trên hệ thống";

  return (
    <div>
      <PageHeader
        title={title}
        subtitle={subtitle}
        actions={
          <div
            className="segmented-control timetable-view-toggle"
            role="group"
            aria-label="Chế độ hiển thị thời khóa biểu"
          >
            <button
              type="button"
              className={`segmented-btn ${viewMode === "grid" ? "is-active" : ""}`}
              onClick={() => setViewMode("grid")}
            >
              <LayoutGrid size={15} aria-hidden="true" />
              <span>Dạng lưới</span>
            </button>
            <button
              type="button"
              className={`segmented-btn ${viewMode === "days" ? "is-active" : ""}`}
              onClick={() => setViewMode("days")}
            >
              <List size={15} aria-hidden="true" />
              <span>Theo ngày</span>
            </button>
          </div>
        }
      />

      {loading ? (
        <div className="loading-page" role="status" aria-live="polite">
          <span className="spinner" aria-hidden="true" />
          <span>Đang tải thời khóa biểu...</span>
        </div>
      ) : error ? (
        <div className="data-table-card">
          <div className="data-table-error" role="alert">
            <div className="data-table-error-icon" aria-hidden="true">
              <AlertCircle size={22} />
            </div>
            <h3>Lỗi tải thời khóa biểu</h3>
            <p>{error}</p>
            <button type="button" className="btn btn-secondary btn-sm" onClick={fetchTimetable}>
              <RefreshCw size={14} aria-hidden="true" />
              <span>Thử lại</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          <CourseLegend classes={classes} toneMap={toneMap} />

          {/* Desktop: Hiển thị lưới hoặc theo ngày tùy lựa chọn */}
          <div className="timetable-desktop-grid">
            {viewMode === "grid" ? (
              <TimetableGrid classes={classes} toneMap={toneMap} />
            ) : (
              <DayScheduleList classes={classes} toneMap={toneMap} />
            )}
          </div>

          {/* Mobile (< 768px): Luôn hiển thị danh sách nhóm theo ngày */}
          <div className="timetable-mobile-days">
            <DayScheduleList classes={classes} toneMap={toneMap} />
          </div>
        </>
      )}
    </div>
  );
}
