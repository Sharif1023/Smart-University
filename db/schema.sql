-- SMART UNIVERSITY ERP -- DATABASE SCHEMA
-- Authoritative base schema and guarded schema updates.
-- Apply this file before db/seed.sql; select your target database first.
-- Compatible with MySQL 8.0.16+ / MariaDB 10.11+; execute the WHOLE file.
-- No database is selected, created, dropped or reset by this file.
-- Keep both @campus-section markers: db/setup.ts uses them for setup modes.
-- MySQL DDL commits implicitly; the whole import is NOT an atomic transaction.

SET NAMES utf8mb4;
SET time_zone = '+06:00';
-- @campus-section base-schema
-- 1. Shared ERP base schema
-- =====================================================================
DELIMITER ;

-- Smart University ERP schema for MySQL 8.0.16+
-- Use InnoDB and utf8mb4 so foreign keys and multilingual data work correctly.

CREATE TABLE IF NOT EXISTS users (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, email VARCHAR(180) NOT NULL UNIQUE,
 name VARCHAR(100) NOT NULL, password_hash VARCHAR(255) NOT NULL,
 role VARCHAR(32) NOT NULL CHECK (role IN ('ADMIN','STUDENT','TEACHER','ADVISOR','ACCOUNTS_OFFICER','LIBRARIAN','THESIS_SUPERVISOR')),
 active SMALLINT NOT NULL DEFAULT 1 CHECK (active IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sessions (
 token_hash CHAR(64) PRIMARY KEY, user_id INT NOT NULL, expires_at DATETIME NOT NULL,
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE, INDEX sessions_expires_at_idx (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS departments (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, code VARCHAR(24) NOT NULL UNIQUE, name VARCHAR(140) NOT NULL,
 active SMALLINT NOT NULL DEFAULT 1 CHECK (active IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS programs (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, code VARCHAR(24) NOT NULL UNIQUE, name VARCHAR(140) NOT NULL,
 department_id INT NOT NULL, credits DECIMAL(5,1) NOT NULL, active SMALLINT NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
 FOREIGN KEY(department_id) REFERENCES departments(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS academic_years (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, code VARCHAR(24) NOT NULL UNIQUE, name VARCHAR(140) NOT NULL,
 starts_on DATE NOT NULL, ends_on DATE NOT NULL, active SMALLINT NOT NULL DEFAULT 1 CHECK (active IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS semesters (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, code VARCHAR(24) NOT NULL UNIQUE, name VARCHAR(140) NOT NULL,
 year_id INT NOT NULL, starts_on DATE NOT NULL, ends_on DATE NOT NULL,
 opens_on DATE NOT NULL, closes_on DATE NOT NULL, drop_on DATE NOT NULL,
 active SMALLINT NOT NULL DEFAULT 1 CHECK (active IN (0, 1)), FOREIGN KEY(year_id) REFERENCES academic_years(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS courses (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, code VARCHAR(24) NOT NULL UNIQUE, name VARCHAR(140) NOT NULL,
 department_id INT NOT NULL, credits DECIMAL(4,1) NOT NULL, active SMALLINT NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
 FOREIGN KEY(department_id) REFERENCES departments(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS students (
 user_id INT PRIMARY KEY, student_no VARCHAR(32) UNIQUE NOT NULL, program_id INT NOT NULL, batch VARCHAR(30) NOT NULL,
 status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','ON_LEAVE','GRADUATED','SUSPENDED','INACTIVE')),
 FOREIGN KEY(user_id) REFERENCES users(id), FOREIGN KEY(program_id) REFERENCES programs(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_logs (
 id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY, actor_id INT NOT NULL, action VARCHAR(60) NOT NULL,
 resource VARCHAR(40) NOT NULL, record_id INT NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(actor_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS faculty (
user_id INT PRIMARY KEY, department_id INT NOT NULL, designation VARCHAR(100) NOT NULL,
 FOREIGN KEY(user_id) REFERENCES users(id), FOREIGN KEY(department_id) REFERENCES departments(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS advising (
student INT PRIMARY KEY, advisor INT NOT NULL,
 FOREIGN KEY(student) REFERENCES students(user_id), FOREIGN KEY(advisor) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS prerequisites (
course INT NOT NULL, required_course INT NOT NULL, PRIMARY KEY(course,required_course),
 FOREIGN KEY(course) REFERENCES courses(id), FOREIGN KEY(required_course) REFERENCES courses(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS offerings (
id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, course INT NOT NULL, term INT NOT NULL,
 teacher INT NOT NULL, program INT NOT NULL, batch VARCHAR(30) NOT NULL,
 section VARCHAR(20) NOT NULL, capacity INT NOT NULL, kind VARCHAR(12) NOT NULL, UNIQUE(course,term,section),
 FOREIGN KEY(course) REFERENCES courses(id), FOREIGN KEY(term) REFERENCES semesters(id), FOREIGN KEY(teacher) REFERENCES users(id), FOREIGN KEY(program) REFERENCES programs(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS registrations (
id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, student INT NOT NULL, offering INT NOT NULL,
 status VARCHAR(12) NOT NULL DEFAULT 'Pending', UNIQUE(student,offering),
 FOREIGN KEY(student) REFERENCES students(user_id), FOREIGN KEY(offering) REFERENCES offerings(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS attendance (
reg INT NOT NULL, day DATE NOT NULL, present SMALLINT NOT NULL CHECK (present IN (0, 1)), PRIMARY KEY(reg,day),
 FOREIGN KEY(reg) REFERENCES registrations(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS results (
reg INT PRIMARY KEY, assessment DECIMAL(5,2) NOT NULL, exam DECIMAL(5,2) NOT NULL, published SMALLINT NOT NULL DEFAULT 0 CHECK (published IN (0, 1)),
 FOREIGN KEY(reg) REFERENCES registrations(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS invoices (
id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, student INT NOT NULL, label VARCHAR(120) NOT NULL,
 amount DECIMAL(12,2) NOT NULL, due DATE NOT NULL, UNIQUE(student,label),
 FOREIGN KEY(student) REFERENCES students(user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS receipts (
id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, invoice INT NOT NULL, amount DECIMAL(12,2) NOT NULL,
 kind VARCHAR(10) NOT NULL, reference VARCHAR(100) NOT NULL UNIQUE, recorded TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(invoice) REFERENCES invoices(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notices (
id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, title VARCHAR(140) NOT NULL, body TEXT NOT NULL, audience VARCHAR(40) NOT NULL,
 target INT NOT NULL DEFAULT 0, author INT NOT NULL, created TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(author) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notice_reads (
notice INT NOT NULL, reader INT NOT NULL, PRIMARY KEY(notice,reader),
 FOREIGN KEY(notice) REFERENCES notices(id), FOREIGN KEY(reader) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS books (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, code VARCHAR(32) NOT NULL UNIQUE, title VARCHAR(150) NOT NULL, author VARCHAR(100) NOT NULL, copies INT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS loans (
id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, book INT NOT NULL, student INT NOT NULL, issued DATE NOT NULL,
 due DATE NOT NULL, returned DATE, fine DECIMAL(10,2) NOT NULL DEFAULT 0,
 FOREIGN KEY(book) REFERENCES books(id), FOREIGN KEY(student) REFERENCES students(user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS rooms (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, name VARCHAR(50) NOT NULL UNIQUE, capacity INT NOT NULL, kind VARCHAR(12) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS unavailable (
teacher INT NOT NULL, slot INT NOT NULL, PRIMARY KEY(teacher,slot),
 FOREIGN KEY(teacher) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS timetable (
offering INT PRIMARY KEY, room INT NOT NULL, slot INT NOT NULL, published SMALLINT NOT NULL DEFAULT 0 CHECK (published IN (0, 1)),
 FOREIGN KEY(offering) REFERENCES offerings(id), FOREIGN KEY(room) REFERENCES rooms(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS theses (
id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, student INT NOT NULL UNIQUE, title VARCHAR(160) NOT NULL, proposal TEXT NOT NULL,
 supervisor INT, status VARCHAR(30) NOT NULL DEFAULT 'Submitted',
 FOREIGN KEY(student) REFERENCES students(user_id), FOREIGN KEY(supervisor) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS thesis_updates (
id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, thesis INT NOT NULL, actor INT NOT NULL, note TEXT NOT NULL,
 filename VARCHAR(150), document LONGBLOB, created TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(thesis) REFERENCES theses(id), FOREIGN KEY(actor) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS workflow_lock (id INT PRIMARY KEY) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fee_types (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, label VARCHAR(120) NOT NULL UNIQUE, amount DECIMAL(12,2) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS materials (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, offering INT NOT NULL, title VARCHAR(140) NOT NULL, url VARCHAR(1200) NOT NULL,
 FOREIGN KEY(offering) REFERENCES offerings(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS marking_policy (
 offering INT PRIMARY KEY, coursework_weight INT NOT NULL, FOREIGN KEY(offering) REFERENCES offerings(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS program_rules (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 program INT NOT NULL,
 credit_limit DECIMAL(5,1) NOT NULL DEFAULT 24,
 loan_limit INT NOT NULL DEFAULT 3,
 fine_rate DECIMAL(8,2) NOT NULL DEFAULT 5,
 block_overdue SMALLINT NOT NULL DEFAULT 1 CHECK (block_overdue IN (0, 1)),
 degree VARCHAR(60),
 duration INT,
 FOREIGN KEY(program) REFERENCES programs(id),
 UNIQUE(program)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS grade_bands (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 program INT NOT NULL,
 minimum DECIMAL(5,2) NOT NULL,
 letter VARCHAR(12) NOT NULL,
 points DECIMAL(3,2) NOT NULL,
 UNIQUE(program,minimum),
 FOREIGN KEY(program) REFERENCES programs(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS grade_publications (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 reg INT NOT NULL,
 letter VARCHAR(12) NOT NULL,
 points DECIMAL(3,2) NOT NULL,
 mark DECIMAL(5,2) NOT NULL,
 state VARCHAR(20) NOT NULL,
 actor INT,
 created TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(reg) REFERENCES registrations(id),
 FOREIGN KEY(actor) REFERENCES users(id),
 UNIQUE(reg)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS class_sessions (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 offering INT NOT NULL,
 day DATE NOT NULL,
 status VARCHAR(16) NOT NULL,
 actor INT,
 UNIQUE(offering,day),
 FOREIGN KEY(offering) REFERENCES offerings(id),
 FOREIGN KEY(actor) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS attendance_notes (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 session_id INT NOT NULL,
 reg INT NOT NULL,
 actor INT NOT NULL,
 reason VARCHAR(140) NOT NULL,
 previous_status VARCHAR(16),
 new_status VARCHAR(16) NOT NULL,
 created TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(session_id) REFERENCES class_sessions(id),
 FOREIGN KEY(reg) REFERENCES registrations(id),
 FOREIGN KEY(actor) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS assessments (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 offering INT NOT NULL,
 title VARCHAR(140) NOT NULL,
 category VARCHAR(30) NOT NULL,
 maximum DECIMAL(8,2) NOT NULL,
 weight DECIMAL(5,2) NOT NULL,
 due DATE,
 UNIQUE(offering,title),
 FOREIGN KEY(offering) REFERENCES offerings(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS assessment_marks (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 assessment_id INT NOT NULL,
 reg INT NOT NULL,
 mark DECIMAL(8,2) NOT NULL,
 actor INT NOT NULL,
 UNIQUE(assessment_id,reg),
 FOREIGN KEY(assessment_id) REFERENCES assessments(id),
 FOREIGN KEY(reg) REFERENCES registrations(id),
 FOREIGN KEY(actor) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS invoice_items (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 invoice INT NOT NULL,
 label VARCHAR(140) NOT NULL,
 amount DECIMAL(12,2) NOT NULL,
 FOREIGN KEY(invoice) REFERENCES invoices(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS receipt_details (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 receipt INT NOT NULL,
 state VARCHAR(20) NOT NULL,
 method VARCHAR(30),
 reason VARCHAR(140),
 actor INT,
 reviewer INT,
 FOREIGN KEY(receipt) REFERENCES receipts(id),
 FOREIGN KEY(actor) REFERENCES users(id),
 FOREIGN KEY(reviewer) REFERENCES users(id),
 UNIQUE(receipt)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS book_copies (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 book INT NOT NULL,
 accession VARCHAR(70) UNIQUE NOT NULL,
 condition_label VARCHAR(30) NOT NULL DEFAULT 'Good',
 FOREIGN KEY(book) REFERENCES books(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS loan_copies (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 loan INT NOT NULL,
 copy_id INT NOT NULL,
 FOREIGN KEY(loan) REFERENCES loans(id),
 FOREIGN KEY(copy_id) REFERENCES book_copies(id),
 UNIQUE(loan)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fine_events (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 loan INT NOT NULL,
 actor INT NOT NULL,
 status VARCHAR(20) NOT NULL,
 amount DECIMAL(10,2) NOT NULL,
 reason VARCHAR(140) NOT NULL,
 created TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(loan) REFERENCES loans(id),
 FOREIGN KEY(actor) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS room_blocks (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 room INT NOT NULL,
 slot INT NOT NULL,
 reason VARCHAR(140) NOT NULL,
 UNIQUE(room,slot),
 FOREIGN KEY(room) REFERENCES rooms(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS routine_reviews (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 term INT NOT NULL,
 state VARCHAR(20) NOT NULL,
 actor INT NOT NULL,
 created TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(term) REFERENCES semesters(id),
 FOREIGN KEY(actor) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notifications (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 recipient INT NOT NULL,
 message VARCHAR(250) NOT NULL,
 seen SMALLINT NOT NULL DEFAULT 0 CHECK (seen IN (0, 1)),
 created TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(recipient) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS thesis_feedback (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 submission INT NOT NULL,
 actor INT NOT NULL,
 note TEXT NOT NULL,
 created TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(submission) REFERENCES thesis_updates(id),
 FOREIGN KEY(actor) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS thesis_vivas (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 thesis INT NOT NULL,
 day DATE NOT NULL,
 room VARCHAR(80) NOT NULL,
 outcome VARCHAR(60) NOT NULL,
 FOREIGN KEY(thesis) REFERENCES theses(id),
 UNIQUE(thesis)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS thesis_assignments (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 thesis INT NOT NULL,
 supervisor INT NOT NULL,
 actor INT NOT NULL,
 created TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(thesis) REFERENCES theses(id),
 FOREIGN KEY(supervisor) REFERENCES users(id),
 FOREIGN KEY(actor) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS advisor_history (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 student INT NOT NULL,
 advisor INT NOT NULL,
 effective DATE NOT NULL,
 actor INT NOT NULL,
 FOREIGN KEY(student) REFERENCES users(id),
 FOREIGN KEY(advisor) REFERENCES users(id),
 FOREIGN KEY(actor) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notice_details (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 notice INT NOT NULL,
 state VARCHAR(20) NOT NULL,
 starts DATE,
 ends DATE,
 filename VARCHAR(150),
 document LONGBLOB,
 FOREIGN KEY(notice) REFERENCES notices(id),
 UNIQUE(notice)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS student_details (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 student INT NOT NULL,
 admission INT NOT NULL,
 FOREIGN KEY(student) REFERENCES users(id),
 FOREIGN KEY(admission) REFERENCES semesters(id),
 UNIQUE(student)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS faculty_details (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 teacher INT NOT NULL,
 employee_no VARCHAR(32) UNIQUE NOT NULL,
 FOREIGN KEY(teacher) REFERENCES users(id),
 UNIQUE(teacher)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS section_details (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 offering INT NOT NULL,
 status VARCHAR(20) NOT NULL,
 FOREIGN KEY(offering) REFERENCES offerings(id),
 UNIQUE(offering)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS event_details (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 audit_id BIGINT NOT NULL,
 request_id VARCHAR(64),
 reason VARCHAR(160),
 change_data TEXT,
 FOREIGN KEY(audit_id) REFERENCES audit_logs(id),
 UNIQUE(audit_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS book_editions (
 book INT PRIMARY KEY, isbn VARCHAR(17) UNIQUE, category VARCHAR(80), edition VARCHAR(40), publisher VARCHAR(120), published_year INT,
 FOREIGN KEY(book) REFERENCES books(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS room_details (
 room INT PRIMARY KEY, code VARCHAR(32) UNIQUE NOT NULL, building VARCHAR(80), department INT, active SMALLINT NOT NULL CHECK (active IN (0, 1)),
 FOREIGN KEY(room) REFERENCES rooms(id), FOREIGN KEY(department) REFERENCES departments(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fee_rules (
 fee INT PRIMARY KEY, program INT NOT NULL, term INT NOT NULL, category VARCHAR(60) NOT NULL, active SMALLINT NOT NULL CHECK (active IN (0, 1)),
 FOREIGN KEY(fee) REFERENCES fee_types(id), FOREIGN KEY(program) REFERENCES programs(id), FOREIGN KEY(term) REFERENCES semesters(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS course_descriptions (course INT PRIMARY KEY,description TEXT NOT NULL,FOREIGN KEY(course) REFERENCES courses(id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS prerequisite_grades (
 course INT NOT NULL,required_course INT NOT NULL, minimum DECIMAL(3,2) NOT NULL,PRIMARY KEY(course,required_course),
 FOREIGN KEY(course,required_course) REFERENCES prerequisites(course,required_course)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS attendance_status (
 reg INT NOT NULL, day DATE NOT NULL, status VARCHAR(16) NOT NULL,actor INT NOT NULL,
 PRIMARY KEY(reg,day), FOREIGN KEY(reg,day) REFERENCES attendance(reg,day),FOREIGN KEY(actor) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS campus_settings (
 id INT PRIMARY KEY, timezone_name VARCHAR(80) NOT NULL, currency_code VARCHAR(3) NOT NULL, date_locale VARCHAR(30) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS role_permissions (role_name VARCHAR(32) NOT NULL, permission_name VARCHAR(60) NOT NULL, PRIMARY KEY(role_name,permission_name)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS release_seeds(version VARCHAR(40) PRIMARY KEY, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS time_slots(id INT PRIMARY KEY, weekday VARCHAR(12) NOT NULL,start_time TIME NOT NULL,end_time TIME NOT NULL,UNIQUE(weekday,start_time)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS authors(id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,name VARCHAR(140) NOT NULL UNIQUE) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS book_authors(book INT NOT NULL,author INT NOT NULL, PRIMARY KEY(book,author),FOREIGN KEY(book) REFERENCES books(id), FOREIGN KEY(author) REFERENCES authors(id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS invoice_details(invoice INT PRIMARY KEY,term INT,issued DATE NOT NULL,FOREIGN KEY(invoice) REFERENCES invoices(id),FOREIGN KEY(term) REFERENCES semesters(id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS registration_events(id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,reg INT NOT NULL,actor INT NOT NULL,state VARCHAR(20) NOT NULL,comment_text VARCHAR(140),created TIMESTAMP DEFAULT CURRENT_TIMESTAMP,FOREIGN KEY(reg) REFERENCES registrations(id),FOREIGN KEY(actor) REFERENCES users(id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS thesis_events(id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,thesis INT NOT NULL,actor INT NOT NULL,state VARCHAR(30) NOT NULL,note VARCHAR(140),created TIMESTAMP DEFAULT CURRENT_TIMESTAMP,FOREIGN KEY(thesis) REFERENCES theses(id),FOREIGN KEY(actor) REFERENCES users(id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS routine_conflicts(id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,term INT NOT NULL,actor INT NOT NULL,reason VARCHAR(250) NOT NULL,created TIMESTAMP DEFAULT CURRENT_TIMESTAMP,FOREIGN KEY(term) REFERENCES semesters(id),FOREIGN KEY(actor) REFERENCES users(id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Student self-service records extend the existing student identity; they do not duplicate it.
CREATE TABLE IF NOT EXISTS student_profiles (
 student INT PRIMARY KEY,
 date_of_birth DATE,
 phone VARCHAR(32),
 present_address VARCHAR(250),
 permanent_address VARCHAR(250),
 guardian_name VARCHAR(100),
 guardian_phone VARCHAR(32),
 emergency_name VARCHAR(100),
 emergency_phone VARCHAR(32),
 photo_mime VARCHAR(32),
 photo_data MEDIUMBLOB,
 updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 FOREIGN KEY(student) REFERENCES students(user_id) ON DELETE CASCADE,
 CHECK ((photo_mime IS NULL AND photo_data IS NULL) OR (photo_mime IS NOT NULL AND photo_data IS NOT NULL))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS exam_schedules (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 offering INT NOT NULL,
 title VARCHAR(140) NOT NULL,
 exam_type VARCHAR(30) NOT NULL,
 exam_date DATE NOT NULL,
 starts_at TIME NOT NULL,
 ends_at TIME NOT NULL,
 room INT NOT NULL,
 state VARCHAR(16) NOT NULL DEFAULT 'Draft' CHECK (state IN ('Draft','Published','Cancelled')),
 created_by INT NOT NULL,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 FOREIGN KEY(offering) REFERENCES offerings(id),
 FOREIGN KEY(room) REFERENCES rooms(id),
 FOREIGN KEY(created_by) REFERENCES users(id),
 UNIQUE(offering,exam_type),
 CHECK (ends_at > starts_at),
 INDEX exam_schedules_date_state_idx (exam_date,state)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS attendance_correction_requests (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 reg INT NOT NULL,
 student INT NOT NULL,
 day DATE NOT NULL,
 requested_status VARCHAR(16) NOT NULL CHECK (requested_status IN ('Present','Absent','Late','Excused')),
 reason VARCHAR(500) NOT NULL,
 status VARCHAR(16) NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending','Approved','Rejected')),
 reviewer INT,
 review_reason VARCHAR(500),
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 FOREIGN KEY(reg) REFERENCES registrations(id),
 FOREIGN KEY(student) REFERENCES students(user_id),
 FOREIGN KEY(reviewer) REFERENCES users(id),
 INDEX attendance_correction_scope_idx (student,status,day)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS grade_review_requests (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 reg INT NOT NULL,
 student INT NOT NULL,
 reason VARCHAR(1000) NOT NULL,
 status VARCHAR(16) NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending','Under review','Resolved','Rejected')),
 response VARCHAR(500),
 reviewer INT,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 FOREIGN KEY(reg) REFERENCES registrations(id),
 FOREIGN KEY(student) REFERENCES students(user_id),
 FOREIGN KEY(reviewer) REFERENCES users(id),
 INDEX grade_review_student_idx (student,status,created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS student_document_requests (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 student INT NOT NULL,
 document_type VARCHAR(40) NOT NULL,
 purpose VARCHAR(1000) NOT NULL,
 status VARCHAR(16) NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending','Approved','Rejected','Ready')),
 response VARCHAR(500),
 reviewer INT,
 requested_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 FOREIGN KEY(student) REFERENCES students(user_id),
 FOREIGN KEY(reviewer) REFERENCES users(id),
 INDEX student_document_status_idx (student,status,requested_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS support_tickets (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 student INT NOT NULL,
 category VARCHAR(40) NOT NULL,
 subject VARCHAR(140) NOT NULL,
 description TEXT NOT NULL,
 status VARCHAR(16) NOT NULL DEFAULT 'Open' CHECK (status IN ('Open','In progress','Resolved','Closed')),
 assigned_to INT,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 FOREIGN KEY(student) REFERENCES students(user_id),
 FOREIGN KEY(assigned_to) REFERENCES users(id),
 INDEX support_ticket_scope_idx (student,status,updated_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS support_replies (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 ticket INT NOT NULL,
 author INT NOT NULL,
 message TEXT NOT NULL,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(ticket) REFERENCES support_tickets(id) ON DELETE CASCADE,
 FOREIGN KEY(author) REFERENCES users(id),
 INDEX support_reply_ticket_idx (ticket,created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS library_reservations (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 book INT NOT NULL,
 student INT NOT NULL,
 status VARCHAR(16) NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending','Ready','Rejected','Cancelled','Fulfilled')),
 reviewed_by INT,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 FOREIGN KEY(book) REFERENCES books(id),
 FOREIGN KEY(student) REFERENCES students(user_id),
 FOREIGN KEY(reviewed_by) REFERENCES users(id),
 INDEX library_reservation_scope_idx (student,status,created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS loan_renewal_requests (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 loan INT NOT NULL,
 student INT NOT NULL,
 requested_due DATE NOT NULL,
 status VARCHAR(16) NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending','Approved','Rejected')),
 reviewed_by INT,
 review_reason VARCHAR(500),
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 FOREIGN KEY(loan) REFERENCES loans(id),
 FOREIGN KEY(student) REFERENCES students(user_id),
 FOREIGN KEY(reviewed_by) REFERENCES users(id),
 INDEX loan_renewal_scope_idx (student,status,created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notification_preferences (
 user_id INT PRIMARY KEY,
 academic SMALLINT NOT NULL DEFAULT 1 CHECK (academic IN (0,1)),
 finance SMALLINT NOT NULL DEFAULT 1 CHECK (finance IN (0,1)),
 library SMALLINT NOT NULL DEFAULT 1 CHECK (library IN (0,1)),
 thesis SMALLINT NOT NULL DEFAULT 1 CHECK (thesis IN (0,1)),
 notices SMALLINT NOT NULL DEFAULT 1 CHECK (notices IN (0,1)),
 updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS career_opportunities (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 title VARCHAR(140) NOT NULL,
 organization VARCHAR(140) NOT NULL,
 opportunity_type VARCHAR(30) NOT NULL,
 description TEXT NOT NULL,
 location VARCHAR(120),
 deadline DATE,
 application_url VARCHAR(1200),
 status VARCHAR(16) NOT NULL DEFAULT 'Published' CHECK (status IN ('Draft','Published','Archived')),
 created_by INT NOT NULL,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(created_by) REFERENCES users(id),
 UNIQUE(title,organization),
 INDEX career_opportunity_status_idx (status,deadline)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS career_applications (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 opportunity INT NOT NULL,
 student INT NOT NULL,
 cover_note VARCHAR(1000),
 status VARCHAR(20) NOT NULL DEFAULT 'Submitted' CHECK (status IN ('Submitted','Under review','Shortlisted','Rejected','Withdrawn')),
 submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 FOREIGN KEY(opportunity) REFERENCES career_opportunities(id),
 FOREIGN KEY(student) REFERENCES students(user_id),
 UNIQUE(opportunity,student),
 INDEX career_application_student_idx (student,submitted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE OR REPLACE VIEW course_offerings AS SELECT course,term,COUNT(*) section_count FROM offerings GROUP BY course,term;

CREATE OR REPLACE VIEW academic_sections AS SELECT o.*,COALESCE(d.status,'Active') availability FROM offerings o LEFT JOIN section_details d ON d.offering=o.id;

CREATE OR REPLACE VIEW user_roles AS SELECT id user_id,role role_name FROM users;

CREATE OR REPLACE VIEW roles AS SELECT DISTINCT role_name FROM role_permissions;

CREATE OR REPLACE VIEW permissions AS SELECT DISTINCT permission_name FROM role_permissions;

CREATE OR REPLACE VIEW payments AS SELECT r.*,COALESCE(d.state,'Valid') state,d.method,d.actor recorded_by FROM receipts r LEFT JOIN receipt_details d ON d.receipt=r.id WHERE r.kind='Payment';

CREATE OR REPLACE VIEW waivers AS SELECT r.*,COALESCE(d.state,'Valid') state,d.reason,d.reviewer approved_by FROM receipts r LEFT JOIN receipt_details d ON d.receipt=r.id WHERE r.kind='Waiver';

-- =====================================================================
-- @campus-section schema-updates
-- 2. Semester schema update
-- =====================================================================
DELIMITER ;

-- Additive, repeat-safe semester portal upgrade.
-- Keep these additive schema updates before the Student Portal migrations.
DELIMITER $$
DROP PROCEDURE IF EXISTS ensure_semester_portal_columns$$
CREATE PROCEDURE ensure_semester_portal_columns()
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='loans' AND column_name='semester_id') THEN
    ALTER TABLE loans ADD COLUMN semester_id INT NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='theses' AND column_name='semester_id') THEN
    ALTER TABLE theses ADD COLUMN semester_id INT NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='student_document_requests' AND column_name='semester_id') THEN
    ALTER TABLE student_document_requests ADD COLUMN semester_id INT NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='support_tickets' AND column_name='semester_id') THEN
    ALTER TABLE support_tickets ADD COLUMN semester_id INT NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='library_reservations' AND column_name='semester_id') THEN
    ALTER TABLE library_reservations ADD COLUMN semester_id INT NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='loan_renewal_requests' AND column_name='semester_id') THEN
    ALTER TABLE loan_renewal_requests ADD COLUMN semester_id INT NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='career_applications' AND column_name='semester_id') THEN
    ALTER TABLE career_applications ADD COLUMN semester_id INT NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.key_column_usage WHERE table_schema=DATABASE() AND table_name='loans' AND column_name='semester_id' AND referenced_table_name='semesters') THEN
    ALTER TABLE loans ADD CONSTRAINT loans_semester_id_fk FOREIGN KEY(semester_id) REFERENCES semesters(id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.key_column_usage WHERE table_schema=DATABASE() AND table_name='theses' AND column_name='semester_id' AND referenced_table_name='semesters') THEN
    ALTER TABLE theses ADD CONSTRAINT theses_semester_id_fk FOREIGN KEY(semester_id) REFERENCES semesters(id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.key_column_usage WHERE table_schema=DATABASE() AND table_name='student_document_requests' AND column_name='semester_id' AND referenced_table_name='semesters') THEN
    ALTER TABLE student_document_requests ADD CONSTRAINT document_requests_semester_id_fk FOREIGN KEY(semester_id) REFERENCES semesters(id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.key_column_usage WHERE table_schema=DATABASE() AND table_name='support_tickets' AND column_name='semester_id' AND referenced_table_name='semesters') THEN
    ALTER TABLE support_tickets ADD CONSTRAINT support_tickets_semester_id_fk FOREIGN KEY(semester_id) REFERENCES semesters(id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.key_column_usage WHERE table_schema=DATABASE() AND table_name='library_reservations' AND column_name='semester_id' AND referenced_table_name='semesters') THEN
    ALTER TABLE library_reservations ADD CONSTRAINT library_reservations_semester_id_fk FOREIGN KEY(semester_id) REFERENCES semesters(id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.key_column_usage WHERE table_schema=DATABASE() AND table_name='loan_renewal_requests' AND column_name='semester_id' AND referenced_table_name='semesters') THEN
    ALTER TABLE loan_renewal_requests ADD CONSTRAINT loan_renewals_semester_id_fk FOREIGN KEY(semester_id) REFERENCES semesters(id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.key_column_usage WHERE table_schema=DATABASE() AND table_name='career_applications' AND column_name='semester_id' AND referenced_table_name='semesters') THEN
    ALTER TABLE career_applications ADD CONSTRAINT career_applications_semester_id_fk FOREIGN KEY(semester_id) REFERENCES semesters(id);
  END IF;
END$$
DELIMITER ;
CALL ensure_semester_portal_columns();
DROP PROCEDURE ensure_semester_portal_columns;

CREATE TABLE IF NOT EXISTS student_payment_requests (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  student INT NOT NULL,
  invoice INT NOT NULL,
  semester_id INT NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  method VARCHAR(30) NOT NULL,
  reference VARCHAR(100) NOT NULL UNIQUE,
  student_note VARCHAR(500),
  status VARCHAR(16) NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending','Approved','Rejected')),
  reviewer INT,
  review_note VARCHAR(500),
  receipt_id INT UNIQUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY(student) REFERENCES students(user_id),
  FOREIGN KEY(invoice) REFERENCES invoices(id),
  FOREIGN KEY(semester_id) REFERENCES semesters(id),
  FOREIGN KEY(reviewer) REFERENCES users(id),
  FOREIGN KEY(receipt_id) REFERENCES receipts(id),
  CHECK (amount > 0),
  INDEX student_payment_semester_idx (student,semester_id,status),
  INDEX student_payment_review_idx (status,semester_id,created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================================
-- 3. Student Portal migrations and guarded checksum ledger
-- =====================================================================
DELIMITER ;

CREATE TABLE IF NOT EXISTS schema_migrations (
 filename VARCHAR(160) PRIMARY KEY,
 checksum CHAR(64) NOT NULL,
 applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DELIMITER $$
DROP PROCEDURE IF EXISTS apply_campus_bundle_migrations$$
CREATE PROCEDURE apply_campus_bundle_migrations()
BEGIN
  DECLARE migration_lock VARCHAR(64);
  DECLARE acquired INT DEFAULT 0;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    IF acquired=1 THEN DO RELEASE_LOCK(migration_lock); END IF;
    RESIGNAL;
  END;
  SET migration_lock=CONCAT('campus-migrate-',LEFT(SHA2(DATABASE(),256),32));
  SELECT GET_LOCK(migration_lock,30) INTO acquired;
  IF acquired IS NULL OR acquired<>1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Another database migration is still running.';
  END IF;
  IF EXISTS (SELECT 1 FROM schema_migrations WHERE filename='2026-student-portal.sql' AND checksum<>'cfeba056777a507b36f05d11d11c99f35c57abe6d17fc7156c6cb9e12ea14164') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Applied migration checksum differs: 2026-student-portal.sql';
  END IF;
  IF EXISTS (SELECT 1 FROM schema_migrations WHERE filename='2026-student-services.sql' AND checksum<>'f6a3394ce1757064e86b4e581fe714f9e054b3708bd323d6b03e717ea3831c11') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Applied migration checksum differs: 2026-student-services.sql';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM schema_migrations WHERE filename='2026-student-portal.sql') THEN
    -- Additive Student Portal workflows. Existing university records remain authoritative.
    CREATE TABLE IF NOT EXISTS profile_update_requests (
     id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
     student INT NOT NULL, changes_json TEXT NOT NULL, reason VARCHAR(1000) NOT NULL,
     status VARCHAR(16) NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending','Approved','Rejected')),
     reviewer INT, review_note VARCHAR(1000), created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
     reviewed_at DATETIME,
     FOREIGN KEY(student) REFERENCES students(user_id), FOREIGN KEY(reviewer) REFERENCES users(id),
     INDEX profile_request_student_status (student,status,created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    
    CREATE TABLE IF NOT EXISTS course_evaluation_periods (
     id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, offering INT NOT NULL UNIQUE,
     opens_at DATETIME NOT NULL, closes_at DATETIME NOT NULL, created_by INT NOT NULL,
     created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
     FOREIGN KEY(offering) REFERENCES offerings(id), FOREIGN KEY(created_by) REFERENCES users(id),
     CHECK (closes_at > opens_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    
    -- Responses are confidential, immutable and deliberately absent from teacher APIs.
    CREATE TABLE IF NOT EXISTS course_evaluation_responses (
     id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, period_id INT NOT NULL, student INT NOT NULL,
     teacher_rating SMALLINT NOT NULL CHECK (teacher_rating BETWEEN 1 AND 5),
     course_rating SMALLINT NOT NULL CHECK (course_rating BETWEEN 1 AND 5),
     comment_text VARCHAR(3000), submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
     UNIQUE(period_id,student), FOREIGN KEY(period_id) REFERENCES course_evaluation_periods(id),
     FOREIGN KEY(student) REFERENCES students(user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    
    CREATE TABLE IF NOT EXISTS university_email_policy (
     id INT PRIMARY KEY, recovery_url VARCHAR(1200), instructions VARCHAR(3000),
     updated_by INT NOT NULL, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
     FOREIGN KEY(updated_by) REFERENCES users(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    
    CREATE TABLE IF NOT EXISTS university_email_accounts (
     student INT PRIMARY KEY, address VARCHAR(180) NOT NULL UNIQUE,
     status VARCHAR(16) NOT NULL CHECK (status IN ('Active','Suspended','Pending')),
     updated_by INT NOT NULL, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
     FOREIGN KEY(student) REFERENCES students(user_id), FOREIGN KEY(updated_by) REFERENCES users(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    
    CREATE TABLE IF NOT EXISTS advising_meetings (
     id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, student INT NOT NULL, advisor INT NOT NULL,
     requested_at DATETIME NOT NULL, subject VARCHAR(140) NOT NULL, message VARCHAR(3000) NOT NULL,
     status VARCHAR(16) NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending','Accepted','Rejected','Completed')),
     review_note VARCHAR(1000), reviewed_at DATETIME,
     created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
     FOREIGN KEY(student) REFERENCES students(user_id), FOREIGN KEY(advisor) REFERENCES users(id),
     INDEX advising_meeting_scope (student,advisor,status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    
    CREATE TABLE IF NOT EXISTS program_curricula (
     id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, program INT NOT NULL, batch VARCHAR(30) NOT NULL,
     version VARCHAR(80) NOT NULL, total_credits DECIMAL(5,1) NOT NULL CHECK (total_credits > 0),
     approved SMALLINT NOT NULL DEFAULT 0 CHECK (approved IN (0,1)),
     created_by INT NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
     UNIQUE(program,batch,version), FOREIGN KEY(program) REFERENCES programs(id),
     FOREIGN KEY(created_by) REFERENCES users(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    
    CREATE TABLE IF NOT EXISTS curriculum_requirements (
     curriculum INT NOT NULL, course INT NOT NULL,
     minimum_points DECIMAL(3,2) NOT NULL CHECK (minimum_points > 0 AND minimum_points <= 4),
     required SMALLINT NOT NULL CHECK (required IN (0,1)),
     PRIMARY KEY(curriculum,course), FOREIGN KEY(curriculum) REFERENCES program_curricula(id),
     FOREIGN KEY(course) REFERENCES courses(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    
    INSERT IGNORE INTO release_seeds(version) VALUES('2026-student-portal-schema');
    INSERT INTO schema_migrations(filename,checksum) VALUES('2026-student-portal.sql','cfeba056777a507b36f05d11d11c99f35c57abe6d17fc7156c6cb9e12ea14164');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM schema_migrations WHERE filename='2026-student-services.sql') THEN
    -- Additive SP06/SP09/SP11/SP19 extensions. Shared identities and file BLOB pattern are reused.
    CREATE TABLE IF NOT EXISTS protected_material_files (
     material INT PRIMARY KEY,
     kind VARCHAR(20) NOT NULL CHECK(kind IN ('Syllabus','Notes','Material')),
     filename VARCHAR(100) NOT NULL,
     document MEDIUMBLOB NOT NULL,
     uploaded_by INT NOT NULL,
     created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
     FOREIGN KEY(material) REFERENCES materials(id) ON DELETE CASCADE,
     FOREIGN KEY(uploaded_by) REFERENCES users(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    
    CREATE TABLE IF NOT EXISTS student_service_policy (
     id INT PRIMARY KEY CHECK(id=1),
     institution_name VARCHAR(140) NOT NULL DEFAULT 'Smart University',
     identity_enabled BOOLEAN NOT NULL DEFAULT FALSE,
     identity_fields JSON NOT NULL,
     identity_ttl_minutes INT NOT NULL DEFAULT 30 CHECK(identity_ttl_minutes BETWEEN 1 AND 1440),
     updated_by INT,
     updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
     FOREIGN KEY(updated_by) REFERENCES users(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    INSERT IGNORE INTO student_service_policy(id,identity_fields) VALUES(1,'[]');
    
    CREATE TABLE IF NOT EXISTS student_identity_references (
     id INT AUTO_INCREMENT PRIMARY KEY,
     student INT NOT NULL,
     token_hash CHAR(64) NOT NULL UNIQUE,
     expires_at DATETIME NOT NULL,
     revoked_at DATETIME,
     created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
     FOREIGN KEY(student) REFERENCES students(user_id),
     INDEX identity_student_idx(student,revoked_at,expires_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    
    CREATE TABLE IF NOT EXISTS admit_card_permissions (
     student INT NOT NULL,
     semester INT NOT NULL,
     approved BOOLEAN NOT NULL DEFAULT FALSE,
     note VARCHAR(500) NOT NULL,
     decided_by INT NOT NULL,
     updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
     PRIMARY KEY(student,semester),
     FOREIGN KEY(student) REFERENCES students(user_id),
     FOREIGN KEY(semester) REFERENCES semesters(id),
     FOREIGN KEY(decided_by) REFERENCES users(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    INSERT INTO schema_migrations(filename,checksum) VALUES('2026-student-services.sql','f6a3394ce1757064e86b4e581fe714f9e054b3708bd323d6b03e717ea3831c11');
  END IF;
  DO RELEASE_LOCK(migration_lock);
END$$
CALL apply_campus_bundle_migrations()$$
DROP PROCEDURE apply_campus_bundle_migrations$$
DELIMITER ;

-- =====================================================================

-- Eight-semester course management: additive only; previous migration checksums stay unchanged.
DELIMITER $
DROP PROCEDURE IF EXISTS apply_campus_study_plan_migration$
CREATE PROCEDURE apply_campus_study_plan_migration()
BEGIN
 DECLARE lock_name VARCHAR(64); DECLARE acquired INT DEFAULT 0;
 DECLARE EXIT HANDLER FOR SQLEXCEPTION BEGIN
   IF acquired=1 THEN DO RELEASE_LOCK(lock_name); END IF;
   RESIGNAL;
 END;
 SET lock_name=CONCAT('campus-migrate-',LEFT(SHA2(DATABASE(),256),32));
 SELECT GET_LOCK(lock_name,30) INTO acquired;
 IF acquired IS NULL OR acquired<>1 THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Another database migration is still running.'; END IF;
 IF EXISTS(SELECT 1 FROM schema_migrations WHERE filename='2026-eight-semester-study-plan.sql' AND checksum<>'d9116946538c5152d5242d3141fe0d9ef99db94f47150a98d11ec9fd7c58add7') THEN
   SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Applied migration checksum differs: 2026-eight-semester-study-plan.sql';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM schema_migrations WHERE filename='2026-eight-semester-study-plan.sql') THEN
  CREATE TABLE IF NOT EXISTS study_plan_semesters (
   program INT NOT NULL, batch VARCHAR(30) NOT NULL,
   semester_number INT NOT NULL CHECK(semester_number BETWEEN 1 AND 8), term INT NOT NULL,
   PRIMARY KEY(program,batch,semester_number), UNIQUE(program,batch,term),
   FOREIGN KEY(program) REFERENCES programs(id), FOREIGN KEY(term) REFERENCES semesters(id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  CREATE TABLE IF NOT EXISTS registration_details (
   reg INT PRIMARY KEY, attempt_type VARCHAR(16) NOT NULL DEFAULT 'Regular'
   CHECK(attempt_type IN ('Regular','Retake','Recourse')), previous_reg INT,
   FOREIGN KEY(reg) REFERENCES registrations(id), FOREIGN KEY(previous_reg) REFERENCES registrations(id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  INSERT INTO schema_migrations(filename,checksum) VALUES('2026-eight-semester-study-plan.sql','d9116946538c5152d5242d3141fe0d9ef99db94f47150a98d11ec9fd7c58add7');
 END IF;
 DO RELEASE_LOCK(lock_name);
END$
CALL apply_campus_study_plan_migration()$
DROP PROCEDURE apply_campus_study_plan_migration$
DELIMITER ;

-- Main Student Portal publishing permissions; old migration checksums remain intact.
DELIMITER $$
DROP PROCEDURE IF EXISTS apply_campus_main_features_migration$$
CREATE PROCEDURE apply_campus_main_features_migration()
BEGIN
 DECLARE lock_name VARCHAR(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
 DECLARE acquired INT DEFAULT 0;
 DECLARE EXIT HANDLER FOR SQLEXCEPTION BEGIN
  IF acquired=1 THEN DO RELEASE_LOCK(lock_name); END IF;
  RESIGNAL;
 END;
 SET lock_name=CONCAT('campus-migrate-',LEFT(SHA2(DATABASE(),256),32));
 SELECT GET_LOCK(lock_name,30) INTO acquired;
 IF acquired IS NULL OR acquired<>1 THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Another database migration is still running.'; END IF;
 IF EXISTS(SELECT 1 FROM schema_migrations WHERE filename='2026-student-main-features.sql' AND checksum<>'1e09d63254f1e8133f35596041120cffec65350535e8ffe00ec72c07061019cb') THEN
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Applied migration checksum differs: 2026-student-main-features.sql';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM schema_migrations WHERE filename='2026-student-main-features.sql') THEN
  INSERT IGNORE INTO role_permissions(role_name,permission_name) VALUES('TEACHER','notice');
  INSERT INTO schema_migrations(filename,checksum) VALUES('2026-student-main-features.sql','1e09d63254f1e8133f35596041120cffec65350535e8ffe00ec72c07061019cb');
 END IF;
 DO RELEASE_LOCK(lock_name);
END$$
CALL apply_campus_main_features_migration()$$
DROP PROCEDURE apply_campus_main_features_migration$$
DELIMITER ;

-- Connected student maintenance uses the same validated academic actions as teaching staff.
DELIMITER $$
DROP PROCEDURE IF EXISTS apply_campus_connected_workflows_migration$$
CREATE PROCEDURE apply_campus_connected_workflows_migration()
BEGIN
 DECLARE lock_name VARCHAR(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
 DECLARE acquired INT DEFAULT 0;
 DECLARE EXIT HANDLER FOR SQLEXCEPTION BEGIN
  ROLLBACK;
  IF acquired=1 THEN DO RELEASE_LOCK(lock_name); END IF;
  RESIGNAL;
 END;
 SET lock_name=CONCAT('campus-migrate-',LEFT(SHA2(DATABASE(),256),32));
 SELECT GET_LOCK(lock_name,30) INTO acquired;
 IF acquired IS NULL OR acquired<>1 THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Another database migration is still running.'; END IF;
 IF EXISTS(SELECT 1 FROM schema_migrations WHERE filename='2026-student-connected-workflows.sql' AND checksum<>'f850ab9ba2fe016a910e4637094c23c7fa4b7b843137acd4c74b9ef62593ef63') THEN
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Applied migration checksum differs: 2026-student-connected-workflows.sql';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM schema_migrations WHERE filename='2026-student-connected-workflows.sql') THEN
  START TRANSACTION;
  INSERT IGNORE INTO role_permissions(role_name,permission_name) VALUES('ADMIN','attendance'),('ADMIN','marks'),('ADMIN','assessment'),('ADMIN','assessment_mark'),('ADMIN','calculate'),('ADMIN','material');
  INSERT INTO schema_migrations(filename,checksum) VALUES('2026-student-connected-workflows.sql','f850ab9ba2fe016a910e4637094c23c7fa4b7b843137acd4c74b9ef62593ef63');
  COMMIT;
 END IF;
 DO RELEASE_LOCK(lock_name);
END$$
CALL apply_campus_connected_workflows_migration()$$
DROP PROCEDURE apply_campus_connected_workflows_migration$$
DELIMITER ;

