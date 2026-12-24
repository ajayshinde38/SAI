-- Consciousness Map PostgreSQL Schema Migration (Next Archer)

CREATE TABLE IF NOT EXISTS cm_departments (
  id SERIAL PRIMARY KEY,
  code VARCHAR(32) NOT NULL UNIQUE,
  name VARCHAR(200) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cm_classes (
  id SERIAL PRIMARY KEY,
  department_id INTEGER NOT NULL REFERENCES cm_departments(id) ON DELETE CASCADE,
  code VARCHAR(64) NOT NULL,
  name VARCHAR(200) NOT NULL,
  academic_year VARCHAR(32) NOT NULL DEFAULT '2025-26',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_cm_class_dept_code UNIQUE (department_id, code)
);

CREATE TABLE IF NOT EXISTS cm_students (
  id SERIAL PRIMARY KEY,
  prn VARCHAR(64) NOT NULL UNIQUE,
  roll_number VARCHAR(64) NOT NULL,
  full_name VARCHAR(200) NOT NULL,
  class_id INTEGER NOT NULL REFERENCES cm_classes(id) ON DELETE CASCADE,
  department_id INTEGER NOT NULL REFERENCES cm_departments(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_cm_students_dept_class ON cm_students(department_id, class_id);

CREATE TABLE IF NOT EXISTS cm_users (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  full_name VARCHAR(200) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(32) NOT NULL CHECK (role IN ('admin', 'department_head', 'faculty', 'student')),
  department_id INTEGER REFERENCES cm_departments(id) ON DELETE SET NULL,
  student_id INTEGER REFERENCES cm_students(id) ON DELETE SET NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cm_faculty_class_assignments (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES cm_users(id) ON DELETE CASCADE,
  class_id INTEGER NOT NULL REFERENCES cm_classes(id) ON DELETE CASCADE,
  CONSTRAINT uq_cm_faculty_class UNIQUE (user_id, class_id)
);

CREATE TABLE IF NOT EXISTS cm_courses (
  id SERIAL PRIMARY KEY,
  code VARCHAR(64) NOT NULL UNIQUE,
  name VARCHAR(255) NOT NULL,
  course_type VARCHAR(8) NOT NULL CHECK (course_type IN ('TH', 'PR', 'TUT')),
  max_marks DOUBLE PRECISION NOT NULL DEFAULT 100.0
);

CREATE TABLE IF NOT EXISTS cm_results (
  id SERIAL PRIMARY KEY,
  student_id INTEGER NOT NULL REFERENCES cm_students(id) ON DELETE CASCADE,
  course_id INTEGER NOT NULL REFERENCES cm_courses(id) ON DELETE CASCADE,
  semester VARCHAR(32) NOT NULL,
  marks_obtained DOUBLE PRECISION NOT NULL,
  max_marks DOUBLE PRECISION NOT NULL,
  percentage DOUBLE PRECISION NOT NULL,
  printed_grade VARCHAR(16) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_cm_result_student_course_sem UNIQUE (student_id, course_id, semester)
);

CREATE TABLE IF NOT EXISTS cm_semester_summaries (
  id SERIAL PRIMARY KEY,
  student_id INTEGER NOT NULL REFERENCES cm_students(id) ON DELETE CASCADE,
  semester VARCHAR(32) NOT NULL,
  total_marks DOUBLE PRECISION NOT NULL,
  max_total_marks DOUBLE PRECISION NOT NULL,
  average_percentage DOUBLE PRECISION NOT NULL,
  sgpa DOUBLE PRECISION,
  theory_pct DOUBLE PRECISION,
  practical_pct DOUBLE PRECISION,
  tutorial_pct DOUBLE PRECISION,
  triangle_x DOUBLE PRECISION,
  triangle_y DOUBLE PRECISION,
  dominant_type VARCHAR(8),
  class_rank INTEGER,
  university_rank INTEGER,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_cm_summary_student_sem UNIQUE (student_id, semester)
);

CREATE TABLE IF NOT EXISTS cm_e_inputs (
  id SERIAL PRIMARY KEY,
  student_id INTEGER NOT NULL REFERENCES cm_students(id) ON DELETE CASCADE,
  semester VARCHAR(32) NOT NULL,
  ti DOUBLE PRECISION,
  tw DOUBLE PRECISION,
  tk DOUBLE PRECISION,
  ci DOUBLE PRECISION,
  cm DOUBLE PRECISION,
  cx DOUBLE PRECISION,
  source VARCHAR(120) NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_cm_e_input_student_sem UNIQUE (student_id, semester)
);

CREATE TABLE IF NOT EXISTS cm_e_scores (
  id SERIAL PRIMARY KEY,
  student_id INTEGER NOT NULL REFERENCES cm_students(id) ON DELETE CASCADE,
  semester VARCHAR(32) NOT NULL,
  e_input_id INTEGER NOT NULL REFERENCES cm_e_inputs(id) ON DELETE CASCADE,
  truth DOUBLE PRECISION,
  consciousness DOUBLE PRECISION,
  e_value DOUBLE PRECISION,
  formula_version VARCHAR(32) NOT NULL,
  calculated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_cm_e_score_student_sem UNIQUE (student_id, semester)
);

CREATE TABLE IF NOT EXISTS cm_audit_events (
  id SERIAL PRIMARY KEY,
  actor_user_id INTEGER REFERENCES cm_users(id) ON DELETE SET NULL,
  actor_role VARCHAR(32) NOT NULL,
  action VARCHAR(64) NOT NULL,
  resource_type VARCHAR(64) NOT NULL,
  resource_id VARCHAR(128),
  scope_summary VARCHAR(255),
  status VARCHAR(32) NOT NULL DEFAULT 'success',
  details_json TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cm_presentation_jobs (
  id SERIAL PRIMARY KEY,
  requested_by_user_id INTEGER NOT NULL REFERENCES cm_users(id) ON DELETE CASCADE,
  scope_type VARCHAR(32) NOT NULL CHECK (scope_type IN ('university', 'department', 'class')),
  scope_id INTEGER,
  semester VARCHAR(32) NOT NULL,
  purpose VARCHAR(255) NOT NULL,
  slide_count INTEGER NOT NULL DEFAULT 8,
  theme VARCHAR(16) NOT NULL CHECK (theme IN ('light', 'dark')),
  include_e BOOLEAN NOT NULL DEFAULT FALSE,
  include_student_records BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(24) NOT NULL CHECK (status IN ('queued', 'generating', 'completed', 'failed')),
  idempotency_key VARCHAR(128) NOT NULL UNIQUE,
  snapshot_ref VARCHAR(128) NOT NULL,
  model_used VARCHAR(128),
  escalated_to_opus BOOLEAN NOT NULL DEFAULT FALSE,
  escalation_reason VARCHAR(500),
  formula_version VARCHAR(32) NOT NULL,
  token_usage_json TEXT,
  estimated_cost_usd DOUBLE PRECISION,
  file_path VARCHAR(500),
  error_message TEXT,
  retry_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);
