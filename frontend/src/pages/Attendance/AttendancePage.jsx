/**
 * Trang Điểm danh (AttendancePage)
 * - Sinh viên: Thống kê chuyên cần cá nhân, lọc theo lớp học phần, xem lịch sử điểm danh
 * - Giảng viên: Thực hiện điểm danh theo buổi học và tra cứu lịch sử chuyên cần
 * - Quản trị viên: Giám sát dữ liệu điểm danh toàn trường
 */
import { useState, useEffect, useCallback } from "react";
import {
  CheckSquare,
  UserCheck,
  UserX,
  Percent,
  Calendar,
  Search,
  RotateCcw,
  Save,
  X,
  ClipboardCheck,
} from "lucide-react";
import { attendanceApi, classesApi, enrollmentsApi } from "../../api";
import { useAuth } from "../../context/AuthContext";
import {
  PageHeader,
  DataTable,
  EmptyState,
  useToast,
} from "../../components/UI";

export default function AttendancePage() {
  const { isTeacher, isAdmin, isStudent, user } = useAuth();
  const toast = useToast();

  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Dữ liệu lọc cho Sinh viên
  const [myClasses, setMyClasses] = useState([]);
  const [selectedStudentClass, setSelectedStudentClass] = useState("");

  // Bộ lọc cho Giảng viên / Quản trị viên
  const [classes, setClasses] = useState([]);
  const [filterClass, setFilterClass] = useState("");
  const [filterStudent, setFilterStudent] = useState("");

  // Biểu mẫu thực hiện điểm danh (Giảng viên)
  const [showMarkForm, setShowMarkForm] = useState(false);
  const [selectedClass, setSelectedClass] = useState("");
  const [studentsInClass, setStudentsInClass] = useState([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [lessonId, setLessonId] = useState("");
  const [attendanceData, setAttendanceData] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const loadRecords = useCallback(async (filters = {}) => {
    setLoading(true);
    setError("");
    try {
      const res = await attendanceApi.list(filters);
      setRecords(Array.isArray(res.data) ? res.data : []);
    } catch {
      setError("Không thể tải lịch sử điểm danh.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecords();

    if (isStudent && user?.user_id) {
      enrollmentsApi
        .list({ student_id: user.user_id })
        .then((res) => {
          const list = Array.isArray(res.data) ? res.data : [];
          const seen = new Set();
          const unique = [];
          list.forEach((e) => {
            if (!seen.has(e.class_id)) {
              seen.add(e.class_id);
              unique.push({ class_id: e.class_id, course_id: e.course_id });
            }
          });
          setMyClasses(unique);
        })
        .catch(() => {});
    } else if (isTeacher || isAdmin) {
      classesApi
        .list(null, null, 1, 100)
        .then((res) => setClasses(Array.isArray(res.data) ? res.data : []))
        .catch(() => {});
    }
  }, [isStudent, isTeacher, isAdmin, user?.user_id, loadRecords]);

  const handleStudentClassChange = (e) => {
    const cls = e.target.value;
    setSelectedStudentClass(cls);
    if (cls) {
      loadRecords({ class_id: cls });
    } else {
      loadRecords();
    }
  };

  const handleFilterSubmit = (e) => {
    e.preventDefault();
    const filters = {};
    if (filterClass) filters.class_id = filterClass;
    if (filterStudent.trim()) filters.student_id = filterStudent.trim();
    loadRecords(filters);
  };

  const handleResetFilter = () => {
    setFilterClass("");
    setFilterStudent("");
    loadRecords();
  };

  const handleClassChange = async (e) => {
    const cid = e.target.value;
    setSelectedClass(cid);
    setStudentsInClass([]);
    if (!cid) return;

    const classObj = classes.find((c) => c.class_id === cid);
    if (!classObj) return;

    setLoadingStudents(true);
    try {
      const res = await classesApi.getStudents(classObj.course_id, cid);
      const svList = Array.isArray(res.data) ? res.data : [];
      setStudentsInClass(svList);
      const initialData = {};
      svList.forEach((s) => {
        initialData[s.student_id] = false;
      });
      setAttendanceData(initialData);
    } catch {
      toast.error("Không thể tải danh sách sinh viên của lớp đã chọn.");
    } finally {
      setLoadingStudents(false);
    }
  };

  const submitAttendance = async () => {
    if (!selectedClass || !lessonId.trim()) {
      toast.warning("Vui lòng chọn lớp học và nhập mã hoặc tên buổi học.");
      return;
    }
    const classObj = classes.find((c) => c.class_id === selectedClass);
    if (!classObj) return;

    setSubmitting(true);
    const payload = studentsInClass.map((s) => ({
      class_id: selectedClass,
      course_id: classObj.course_id,
      day: new Date().toISOString(),
      student_id: s.student_id,
      lesson_id: lessonId.trim(),
      absent: Boolean(attendanceData[s.student_id]),
      submit_assignment_status: false,
    }));

    try {
      await attendanceApi.mark(payload);
      toast.success(`Đã lưu điểm danh buổi "${lessonId.trim()}" cho lớp ${selectedClass}.`);
      setShowMarkForm(false);
      setSelectedClass("");
      setStudentsInClass([]);
      setLessonId("");
      loadRecords();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Lưu điểm danh thất bại.");
    } finally {
      setSubmitting(false);
    }
  };

  const totalSessions = records.length;
  const absentCount = records.filter((r) => r.absent).length;
  const presentCount = totalSessions - absentCount;
  const attendanceRate =
    totalSessions > 0 ? Math.round((presentCount / totalSessions) * 100) : 0;

  const columns = [];
  if (!isStudent) {
    columns.push({
      key: "student_id",
      header: "Mã sinh viên",
      render: (r) => <span className="badge badge-muted font-mono">{r.student_id}</span>,
    });
  }

  columns.push(
    {
      key: "class_id",
      header: "Mã lớp",
      render: (r) => <span className="badge badge-primary font-mono">{r.class_id}</span>,
    },
    {
      key: "course_id",
      header: "Mã học phần",
      render: (r) => <span className="code-chip">{r.course_id}</span>,
    },
    {
      key: "lesson_id",
      header: "Buổi học",
      render: (r) => <span className="table-cell-title">{r.lesson_id}</span>,
    },
    {
      key: "day",
      header: "Ngày điểm danh",
      render: (r) =>
        r.day
          ? new Date(r.day).toLocaleDateString("vi-VN", {
              day: "2-digit",
              month: "2-digit",
              year: "numeric",
            })
          : "—",
    },
    {
      key: "absent",
      header: "Trạng thái",
      align: "center",
      render: (r) =>
        r.absent ? (
          <span className="badge badge-danger">Vắng mặt</span>
        ) : (
          <span className="badge badge-success">Có mặt</span>
        ),
    },
    {
      key: "submit_assignment_status",
      header: "Bài tập buổi học",
      align: "center",
      render: (r) =>
        r.submit_assignment_status ? (
          <span className="badge badge-success">Đã nộp</span>
        ) : (
          <span className="badge badge-muted">Chưa nộp</span>
        ),
    }
  );

  return (
    <div>
      <PageHeader
        title="Điểm danh chuyên cần"
        subtitle={
          isStudent
            ? "Theo dõi tỷ lệ chuyên cần và lịch sử điểm danh từng buổi học"
            : isTeacher
            ? "Ghi nhận chuyên cần theo buổi học và tra cứu lịch sử lớp phụ trách"
            : "Giám sát lịch sử điểm danh các lớp học phần trên hệ thống"
        }
        actions={
          isTeacher && (
            <button
              type="button"
              className={`btn ${showMarkForm ? "btn-secondary" : "btn-primary"}`}
              onClick={() => setShowMarkForm((prev) => !prev)}
            >
              {showMarkForm ? (
                <>
                  <X size={16} aria-hidden="true" />
                  <span>Đóng biểu mẫu</span>
                </>
              ) : (
                <>
                  <ClipboardCheck size={16} aria-hidden="true" />
                  <span>Điểm danh lớp học</span>
                </>
              )}
            </button>
          )
        }
      />

      {/* Chỉ số chuyên cần dành cho Sinh viên */}
      {isStudent && !loading && !error && (
        <section className="stats-grid" aria-label="Thống kê chuyên cần cá nhân">
          <div className="stat-card">
            <div className="stat-content">
              <span className="stat-label">Tổng buổi ghi nhận</span>
              <div className="stat-value">{totalSessions}</div>
            </div>
            <div className="stat-icon" aria-hidden="true">
              <Calendar size={20} />
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-content">
              <span className="stat-label">Số buổi có mặt</span>
              <div className="stat-value is-success">{presentCount}</div>
            </div>
            <div className="stat-icon is-success" aria-hidden="true">
              <UserCheck size={20} />
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-content">
              <span className="stat-label">Số buổi vắng mặt</span>
              <div className={`stat-value ${absentCount > 0 ? "is-danger" : ""}`}>
                {absentCount}
              </div>
            </div>
            <div className="stat-icon is-danger" aria-hidden="true">
              <UserX size={20} />
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-content">
              <span className="stat-label">Tỷ lệ chuyên cần</span>
              <div
                className={`stat-value ${
                  totalSessions === 0
                    ? ""
                    : attendanceRate >= 80
                    ? "is-success"
                    : "is-warning"
                }`}
              >
                {attendanceRate}%
              </div>
            </div>
            <div className="stat-icon is-indigo" aria-hidden="true">
              <Percent size={20} />
            </div>
          </div>
        </section>
      )}

      {/* Bộ lọc lớp cho Sinh viên */}
      {isStudent && (
        <div className="toolbar">
          <div className="toolbar-group">
            <select
              className="form-select toolbar-select"
              value={selectedStudentClass}
              onChange={handleStudentClassChange}
              aria-label="Lọc lịch sử điểm danh theo lớp"
            >
              <option value="">Tất cả lớp đã đăng ký</option>
              {myClasses.map((c) => (
                <option key={c.class_id} value={c.class_id}>
                  {c.class_id} — Môn {c.course_id}
                </option>
              ))}
            </select>

            {selectedStudentClass && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setSelectedStudentClass("");
                  loadRecords();
                }}
              >
                <RotateCcw size={14} aria-hidden="true" />
                <span>Xem tất cả</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Biểu mẫu thực hiện điểm danh cho Giảng viên */}
      {showMarkForm && isTeacher && (
        <section className="card form-card" aria-label="Biểu mẫu điểm danh buổi học">
          <div className="card-header">
            <div className="card-title-group">
              <h2 className="card-title">Thực hiện điểm danh buổi học</h2>
              <span className="card-subtitle">
                Đánh dấu các sinh viên vắng mặt trong buổi học hôm nay
              </span>
            </div>
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="mark-class-select">
                Chọn lớp học phần *
              </label>
              <select
                id="mark-class-select"
                className="form-select"
                value={selectedClass}
                onChange={handleClassChange}
              >
                <option value="">Chọn lớp học phần</option>
                {classes.map((c) => (
                  <option key={`${c.course_id}-${c.class_id}`} value={c.class_id}>
                    {c.class_id} — {c.course_id}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="mark-lesson-id">
                Mã / Tên buổi học *
              </label>
              <input
                id="mark-lesson-id"
                className="form-input"
                placeholder="VD: Buổi 1, Tuần 4..."
                maxLength={10}
                value={lessonId}
                onChange={(e) => setLessonId(e.target.value)}
              />
            </div>
          </div>

          {loadingStudents ? (
            <div className="loading-page" role="status">
              <span className="spinner" aria-hidden="true" />
              <span>Đang tải danh sách sinh viên của lớp...</span>
            </div>
          ) : studentsInClass.length > 0 ? (
            <>
              <div className="table-container">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Mã sinh viên</th>
                      <th>Họ và tên</th>
                      <th className="text-center">Đánh dấu vắng mặt</th>
                    </tr>
                  </thead>
                  <tbody>
                    {studentsInClass.map((s) => {
                      const checkId = `absent-${s.student_id}`;
                      const isAbsent = Boolean(attendanceData[s.student_id]);
                      return (
                        <tr key={s.student_id}>
                          <td>
                            <span className="badge badge-muted font-mono">
                              {s.student_id}
                            </span>
                          </td>
                          <td className="table-cell-title">
                            <label htmlFor={checkId}>{s.student_name || "—"}</label>
                          </td>
                          <td className="text-center">
                            <input
                              id={checkId}
                              type="checkbox"
                              className="checkbox-input"
                              checked={isAbsent}
                              onChange={(e) =>
                                setAttendanceData({
                                  ...attendanceData,
                                  [s.student_id]: e.target.checked,
                                })
                              }
                              aria-label={`Vắng mặt: ${s.student_name || s.student_id}`}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="form-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={submitAttendance}
                  disabled={submitting}
                >
                  <Save size={16} aria-hidden="true" />
                  <span>{submitting ? "Đang lưu..." : "Lưu kết quả điểm danh"}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setShowMarkForm(false)}
                  disabled={submitting}
                >
                  Hủy
                </button>
              </div>
            </>
          ) : selectedClass ? (
            <EmptyState
              icon={CheckSquare}
              title="Lớp chưa có sinh viên đăng ký"
              description="Chưa có sinh viên nào trong danh sách lớp học phần này."
              compact
            />
          ) : null}
        </section>
      )}

      {/* Bộ lọc tra cứu cho Giảng viên / Quản trị viên */}
      {(isTeacher || isAdmin) && !showMarkForm && (
        <form className="filter-panel" onSubmit={handleFilterSubmit}>
          <div className="filter-panel-row">
            <div className="filter-field">
              <label className="form-label" htmlFor="filter-att-class">
                Lọc theo lớp học phần
              </label>
              <select
                id="filter-att-class"
                className="form-select"
                value={filterClass}
                onChange={(e) => setFilterClass(e.target.value)}
              >
                <option value="">Tất cả lớp học</option>
                {classes.map((c) => (
                  <option key={`${c.course_id}-${c.class_id}`} value={c.class_id}>
                    {c.course_id} · {c.class_id}
                  </option>
                ))}
              </select>
            </div>

            <div className="filter-field">
              <label className="form-label" htmlFor="filter-att-student">
                Mã sinh viên
              </label>
              <input
                id="filter-att-student"
                className="form-input"
                placeholder="VD: U004"
                value={filterStudent}
                onChange={(e) => setFilterStudent(e.target.value)}
              />
            </div>

            <div className="form-actions">
              <button type="submit" className="btn btn-primary">
                <Search size={15} aria-hidden="true" />
                <span>Tra cứu</span>
              </button>
              {(filterClass || filterStudent) && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleResetFilter}
                >
                  <RotateCcw size={15} aria-hidden="true" />
                  <span>Đặt lại</span>
                </button>
              )}
            </div>
          </div>
        </form>
      )}

      <DataTable
        columns={columns}
        data={records}
        rowKey={(r, i) => `${r.class_id}-${r.student_id}-${r.lesson_id}-${r.day || i}`}
        loading={loading}
        loadingText="Đang tải dữ liệu điểm danh..."
        error={error}
        onRetry={() => loadRecords()}
        emptyIcon={CheckSquare}
        emptyTitle="Chưa có dữ liệu điểm danh"
        emptyDescription={
          isStudent
            ? selectedStudentClass
              ? `Lớp ${selectedStudentClass} hiện chưa có buổi điểm danh nào được ghi nhận.`
              : "Lịch sử điểm danh sẽ hiển thị sau khi giảng viên điểm danh trên lớp."
            : "Chọn lớp học để điểm danh hoặc thay đổi điều kiện lọc."
        }
      />
    </div>
  );
}
