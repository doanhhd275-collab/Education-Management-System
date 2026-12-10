"""Initial baseline schema for all 19 EMS tables

Revision ID: 0001_initial_baseline
Revises:
Create Date: 2026-12-10 09:00:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0001_initial_baseline"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "courses",
        sa.Column("CourseID", sa.String(length=10), nullable=False),
        sa.Column("CourseName", sa.String(length=30), nullable=False),
        sa.PrimaryKeyConstraint("CourseID"),
    )
    op.create_table(
        "curriculums",
        sa.Column("ProgramID", sa.String(length=10), nullable=False),
        sa.Column("ProgramName", sa.String(length=30), nullable=False),
        sa.PrimaryKeyConstraint("ProgramID"),
    )
    op.create_table(
        "roles",
        sa.Column("RoleID", sa.String(length=10), nullable=False),
        sa.Column("RoleName", sa.String(length=30), nullable=False),
        sa.PrimaryKeyConstraint("RoleID"),
    )
    op.create_table(
        "users",
        sa.Column("UserID", sa.String(length=10), nullable=False),
        sa.Column("Email", sa.String(length=50), nullable=False),
        sa.Column("Password", sa.String(length=255), nullable=False),
        sa.Column("Contact", sa.String(length=15), nullable=True),
        sa.Column("BirthDate", sa.DateTime(), nullable=True),
        sa.Column("Name", sa.String(length=30), nullable=False),
        sa.PrimaryKeyConstraint("UserID"),
        sa.UniqueConstraint("Email"),
    )
    op.create_table(
        "classes",
        sa.Column("CourseID", sa.String(length=10), nullable=False),
        sa.Column("ClassID", sa.String(length=10), nullable=False),
        sa.Column("Semester", sa.String(length=10), nullable=True),
        sa.Column("Capacity", sa.Integer(), nullable=True),
        sa.Column("DayOfWeek", sa.String(length=5), nullable=True),
        sa.Column("StartPeriod", sa.Integer(), nullable=True),
        sa.Column("EndPeriod", sa.Integer(), nullable=True),
        sa.Column("Room", sa.String(length=20), nullable=True),
        sa.ForeignKeyConstraint(["CourseID"], ["courses.CourseID"]),
        sa.PrimaryKeyConstraint("CourseID", "ClassID"),
    )
    op.create_table(
        "course_prerequisites",
        sa.Column("CourseID", sa.String(length=10), nullable=False),
        sa.Column("PrerequisiteCourseID", sa.String(length=10), nullable=False),
        sa.ForeignKeyConstraint(["CourseID"], ["courses.CourseID"]),
        sa.ForeignKeyConstraint(["PrerequisiteCourseID"], ["courses.CourseID"]),
        sa.PrimaryKeyConstraint("CourseID", "PrerequisiteCourseID"),
    )
    op.create_table(
        "curriculum_courses",
        sa.Column("ProgramID", sa.String(length=10), nullable=False),
        sa.Column("CourseID", sa.String(length=10), nullable=False),
        sa.ForeignKeyConstraint(["CourseID"], ["courses.CourseID"]),
        sa.ForeignKeyConstraint(["ProgramID"], ["curriculums.ProgramID"]),
        sa.PrimaryKeyConstraint("ProgramID", "CourseID"),
    )
    op.create_table(
        "report_logs",
        sa.Column("LogID", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("UserID", sa.String(length=10), nullable=False),
        sa.Column("IP", sa.String(length=20), nullable=True),
        sa.Column("Content", sa.String(length=1000), nullable=True),
        sa.Column("TimeLog", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["UserID"], ["users.UserID"]),
        sa.PrimaryKeyConstraint("LogID"),
    )
    op.create_table(
        "students",
        sa.Column("UserID", sa.String(length=10), nullable=False),
        sa.Column("ProgramID", sa.String(length=10), nullable=True),
        sa.Column("CPA", sa.Float(), nullable=True),
        sa.Column("GPA", sa.Float(), nullable=True),
        sa.Column("WarningLevel", sa.Integer(), nullable=True),
        sa.Column("GraduationCondition", sa.Boolean(), nullable=True),
        sa.ForeignKeyConstraint(["ProgramID"], ["curriculums.ProgramID"]),
        sa.ForeignKeyConstraint(["UserID"], ["users.UserID"]),
        sa.PrimaryKeyConstraint("UserID"),
    )
    op.create_table(
        "system_logs",
        sa.Column("LogID", sa.String(length=10), nullable=False),
        sa.Column("IP", sa.String(length=20), nullable=True),
        sa.Column("Action", sa.String(length=10), nullable=True),
        sa.Column("UserID", sa.String(length=10), nullable=True),
        sa.Column("Content", sa.String(length=1000), nullable=True),
        sa.Column("TimeLog", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["UserID"], ["users.UserID"]),
        sa.PrimaryKeyConstraint("LogID"),
    )
    op.create_table(
        "teachers",
        sa.Column("TeacherID", sa.String(length=10), nullable=False),
        sa.Column("UserID", sa.String(length=10), nullable=True),
        sa.ForeignKeyConstraint(["UserID"], ["users.UserID"]),
        sa.PrimaryKeyConstraint("TeacherID"),
        sa.UniqueConstraint("UserID"),
    )
    op.create_table(
        "user_roles",
        sa.Column("UserID", sa.String(length=10), nullable=False),
        sa.Column("RoleID", sa.String(length=10), nullable=False),
        sa.ForeignKeyConstraint(["RoleID"], ["roles.RoleID"]),
        sa.ForeignKeyConstraint(["UserID"], ["users.UserID"]),
        sa.PrimaryKeyConstraint("UserID", "RoleID"),
    )
    op.create_table(
        "course_teachers",
        sa.Column("CourseID", sa.String(length=10), nullable=False),
        sa.Column("TeacherID", sa.String(length=10), nullable=False),
        sa.ForeignKeyConstraint(["CourseID"], ["courses.CourseID"]),
        sa.ForeignKeyConstraint(["TeacherID"], ["teachers.TeacherID"]),
        sa.PrimaryKeyConstraint("CourseID", "TeacherID"),
    )
    op.create_table(
        "documents",
        sa.Column("DocumentID", sa.String(length=10), nullable=False),
        sa.Column("DocumentName", sa.String(length=50), nullable=False),
        sa.Column("Deadline", sa.DateTime(), nullable=True),
        sa.Column("TeacherID", sa.String(length=10), nullable=True),
        sa.Column("LinkURL", sa.String(length=500), nullable=True),
        sa.Column("CourseID", sa.String(length=10), nullable=True),
        sa.Column("ClassID", sa.String(length=10), nullable=True),
        sa.ForeignKeyConstraint(["TeacherID"], ["teachers.TeacherID"]),
        sa.PrimaryKeyConstraint("DocumentID"),
    )
    op.create_table(
        "enrollments",
        sa.Column("ClassID", sa.String(length=10), nullable=False),
        sa.Column("CourseID", sa.String(length=10), nullable=False),
        sa.Column("StudentID", sa.String(length=10), nullable=False),
        sa.Column("MidTermScore", sa.Float(), nullable=True),
        sa.Column("FinalTermScore", sa.Float(), nullable=True),
        sa.Column("Grade", sa.String(length=1), nullable=True),
        sa.Column("Status", sa.String(length=10), nullable=True),
        sa.ForeignKeyConstraint(
            ["CourseID", "ClassID"], ["classes.CourseID", "classes.ClassID"]
        ),
        sa.ForeignKeyConstraint(["StudentID"], ["students.UserID"]),
        sa.PrimaryKeyConstraint("ClassID", "StudentID"),
    )
    op.create_index(
        "idx_enrollment_class", "enrollments", ["CourseID", "ClassID"], unique=False
    )
    op.create_index(
        "idx_enrollment_class_score",
        "enrollments",
        ["CourseID", "ClassID", "FinalTermScore"],
        unique=False,
    )
    op.create_index("idx_enrollment_status", "enrollments", ["Status"], unique=False)
    op.create_index(
        "idx_enrollment_student", "enrollments", ["StudentID"], unique=False
    )
    op.create_index(
        "idx_enrollment_student_status",
        "enrollments",
        ["StudentID", "Status"],
        unique=False,
    )
    op.create_table(
        "lesson_reports",
        sa.Column("ClassID", sa.String(length=10), nullable=False),
        sa.Column("CourseID", sa.String(length=10), nullable=False),
        sa.Column("Day", sa.DateTime(), nullable=False),
        sa.Column("StudentID", sa.String(length=10), nullable=False),
        sa.Column("LessonID", sa.String(length=10), nullable=False),
        sa.Column("Absent", sa.Boolean(), nullable=False),
        sa.Column("SubmitAssignmentStatus", sa.Boolean(), nullable=False),
        sa.ForeignKeyConstraint(
            ["CourseID", "ClassID"], ["classes.CourseID", "classes.ClassID"]
        ),
        sa.ForeignKeyConstraint(["StudentID"], ["students.UserID"]),
        sa.PrimaryKeyConstraint("ClassID", "Day", "StudentID", "LessonID"),
    )
    op.create_index(
        "idx_lesson_report_class",
        "lesson_reports",
        ["CourseID", "ClassID"],
        unique=False,
    )
    op.create_index(
        "idx_lesson_report_student", "lesson_reports", ["StudentID"], unique=False
    )
    op.create_table(
        "teacher_classes",
        sa.Column("TeacherID", sa.String(length=10), nullable=False),
        sa.Column("Semester", sa.String(length=10), nullable=False),
        sa.Column("ClassID", sa.String(length=10), nullable=False),
        sa.Column("CourseID", sa.String(length=10), nullable=False),
        sa.ForeignKeyConstraint(
            ["CourseID", "ClassID"], ["classes.CourseID", "classes.ClassID"]
        ),
        sa.ForeignKeyConstraint(["TeacherID"], ["teachers.TeacherID"]),
        sa.PrimaryKeyConstraint("TeacherID", "Semester", "ClassID"),
    )
    op.create_table(
        "assignments",
        sa.Column("AssignmentID", sa.String(length=10), nullable=False),
        sa.Column("AssignmentName", sa.String(length=50), nullable=False),
        sa.Column("Deadline", sa.DateTime(), nullable=True),
        sa.Column("ClassID", sa.String(length=10), nullable=False),
        sa.Column("CourseID", sa.String(length=10), nullable=False),
        sa.Column("TeacherID", sa.String(length=10), nullable=True),
        sa.Column("Semester", sa.String(length=10), nullable=True),
        sa.Column("LinkURL", sa.String(length=500), nullable=True),
        sa.ForeignKeyConstraint(
            ["CourseID", "ClassID"], ["classes.CourseID", "classes.ClassID"]
        ),
        sa.ForeignKeyConstraint(
            ["TeacherID", "Semester", "ClassID"],
            [
                "teacher_classes.TeacherID",
                "teacher_classes.Semester",
                "teacher_classes.ClassID",
            ],
        ),
        sa.PrimaryKeyConstraint("AssignmentID"),
    )
    op.create_index(
        "idx_assignment_class", "assignments", ["CourseID", "ClassID"], unique=False
    )
    op.create_table(
        "assignment_reports",
        sa.Column("AssignmentID", sa.String(length=10), nullable=False),
        sa.Column("ClassID", sa.String(length=10), nullable=False),
        sa.Column("SubmitDate", sa.DateTime(), nullable=True),
        sa.Column("StudentID", sa.String(length=10), nullable=False),
        sa.Column("LessonID", sa.String(length=10), nullable=True),
        sa.Column("LinkURL", sa.String(length=500), nullable=True),
        sa.Column("Grade", sa.Float(), nullable=True),
        sa.Column("Feedback", sa.String(length=500), nullable=True),
        sa.ForeignKeyConstraint(["AssignmentID"], ["assignments.AssignmentID"]),
        sa.ForeignKeyConstraint(["StudentID"], ["students.UserID"]),
        sa.PrimaryKeyConstraint("AssignmentID", "StudentID"),
    )
    op.create_index(
        "idx_assignment_report_class",
        "assignment_reports",
        ["ClassID"],
        unique=False,
    )
    op.create_index(
        "idx_assignment_report_student",
        "assignment_reports",
        ["StudentID"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index("idx_assignment_report_student", table_name="assignment_reports")
    op.drop_index("idx_assignment_report_class", table_name="assignment_reports")
    op.drop_table("assignment_reports")
    op.drop_index("idx_assignment_class", table_name="assignments")
    op.drop_table("assignments")
    op.drop_table("teacher_classes")
    op.drop_index("idx_lesson_report_student", table_name="lesson_reports")
    op.drop_index("idx_lesson_report_class", table_name="lesson_reports")
    op.drop_table("lesson_reports")
    op.drop_index("idx_enrollment_student_status", table_name="enrollments")
    op.drop_index("idx_enrollment_student", table_name="enrollments")
    op.drop_index("idx_enrollment_status", table_name="enrollments")
    op.drop_index("idx_enrollment_class_score", table_name="enrollments")
    op.drop_index("idx_enrollment_class", table_name="enrollments")
    op.drop_table("enrollments")
    op.drop_table("documents")
    op.drop_table("course_teachers")
    op.drop_table("user_roles")
    op.drop_table("teachers")
    op.drop_table("system_logs")
    op.drop_table("students")
    op.drop_table("report_logs")
    op.drop_table("curriculum_courses")
    op.drop_table("course_prerequisites")
    op.drop_table("classes")
    op.drop_table("users")
    op.drop_table("roles")
    op.drop_table("curriculums")
    op.drop_table("courses")
