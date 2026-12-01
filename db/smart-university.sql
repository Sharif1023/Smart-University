-- SMART UNIVERSITY ERP -- COMPLETE DATABASE SCHEMA + DEMO SEED
-- Authoritative SQL source for direct import and db/setup.js.
-- Keep the five @campus-section markers: setup modes select these sections.
-- Select your target database in MySQL Workbench/phpMyAdmin before running.
-- Compatible with MySQL 8.0.16+ / MariaDB 10.11+; execute the WHOLE script.
-- No database is selected, created, dropped or reset by this file.
-- Includes demo accounts/data. Default demo password: CampusDemo2026!
-- Optional: set @campus_demo_password_hash to a precomputed scrypt hash first.
-- Custom .env DEMO_PASSWORD is hashed by the npm db:setup runner before seeding.
-- Windows local startup keeps existing accounts and applies each new demo release only once.
-- Existing databases: use a verified backup and db:migrate for schema-only upgrades.
-- Demo seeds can backfill missing metadata; import is not a production no-op.
-- MySQL DDL commits implicitly; the whole import is NOT an atomic transaction.

SET NAMES utf8mb4;
SET time_zone = '+06:00';

-- =====================================================================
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

-- @campus-section demo-seed
-- 4. Shared demo seed
-- =====================================================================
DELIMITER ;

-- Full development/demo dataset for this schema (MySQL 8.0.16+).
-- The file is repeatable: seed markers prevent duplicating the generated fixtures.
DELIMITER $$
DROP PROCEDURE IF EXISTS seed_campus_desk$$
CREATE PROCEDURE seed_campus_desk()
seed_main: BEGIN
  DECLARE v_hash VARCHAR(180) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT 'fd4c2e88e5e29cd1f6cacaefbc5af6d1.a2c20c840bf7c845517129bd00a51ab365d4daf5dea0f41509d36c232d04c32bfbedfc61a21b9e9feb06202162306bb9e5942d6257c1b094c29fe3d757fbc890';
  DECLARE v_admin INT;
  DECLARE v_student INT;
  DECLARE v_teacher INT;
  DECLARE v_advisor INT;
  DECLARE v_accounts INT;
  DECLARE v_librarian INT;
  DECLARE v_supervisor INT;
  DECLARE v_dept INT;
  DECLARE v_program INT;
  DECLARE v_base_course INT;
  DECLARE v_advanced_course INT;
  DECLARE v_lab_course INT;
  DECLARE v_year INT;
  DECLARE v_old_term INT;
  DECLARE v_current_term INT;
  DECLARE v_historical_offering INT;
  DECLARE v_current_offering INT;
  DECLARE v_student_id INT;
  DECLARE v_teacher_id INT;
  DECLARE v_advisor_id INT;
  DECLARE v_supervisor_id INT;
  DECLARE v_reg INT;
  DECLARE v_session INT;
  DECLARE v_bill INT;
  DECLARE v_invoice INT;
  DECLARE v_notice INT;
  DECLARE v_loan INT;
  DECLARE v_thesis INT;
  DECLARE v_submission INT;
  DECLARE v_audit INT;
  DECLARE v_book INT;
  DECLARE v_room INT;
  DECLARE v_fee INT;
  DECLARE v_i INT DEFAULT 0;
  DECLARE v_j INT DEFAULT 0;
  DECLARE v_n INT DEFAULT 0;
  DECLARE v_year_num INT;
  DECLARE v_subject VARCHAR(80) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE v_first VARCHAR(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE v_surname VARCHAR(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE v_code VARCHAR(8) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE v_batch VARCHAR(4) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE v_weekday VARCHAR(12) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE v_start TIME;
  DECLARE v_end TIME;

  SET v_hash=COALESCE(@campus_demo_password_hash,v_hash);

  -- Additive portal release data is deliberately applied before the legacy
  -- seed guard so an already-seeded development database receives new fixtures.
  INSERT IGNORE INTO role_permissions(role_name,permission_name) VALUES
    ('ADMIN','exam_schedule'),('ADMIN','exam_state'),('ADMIN','attendance_review'),
    ('TEACHER','attendance_review'),('ADMIN','document_review'),
    ('STUDENT','grade_review_request'),('ADMIN','grade_review'),('TEACHER','grade_review'),
    ('STUDENT','attendance_request'),('STUDENT','document_request'),
    ('STUDENT','support_ticket'),('ADMIN','ticket_reply'),('STUDENT','ticket_reply'),
    ('ADMIN','ticket_status'),('STUDENT','reserve_book'),('STUDENT','cancel_reservation'),
    ('ADMIN','reservation_review'),('LIBRARIAN','reservation_review'),
    ('STUDENT','renewal_request'),('ADMIN','renewal_review'),('LIBRARIAN','renewal_review'),
    ('ADMIN','career_opportunity'),('STUDENT','career_apply'),('ADMIN','career_review'),
    ('ADMIN','notification_preferences'),('STUDENT','notification_preferences'),
    ('TEACHER','notification_preferences'),('ADVISOR','notification_preferences'),
    ('ACCOUNTS_OFFICER','notification_preferences'),('LIBRARIAN','notification_preferences'),
    ('THESIS_SUPERVISOR','notification_preferences');
  INSERT IGNORE INTO student_profiles(student) SELECT user_id FROM students;
  INSERT IGNORE INTO notification_preferences(user_id) SELECT id FROM users;
  INSERT INTO career_opportunities(title,organization,opportunity_type,description,location,deadline,status,created_by)
    SELECT 'Campus software engineering internship','Campus Innovation Lab','Internship',
      'A fictional supervised internship for students interested in building university services.','Dhaka',DATE_ADD(CURRENT_DATE,INTERVAL 60 DAY),'Published',u.id
    FROM users u WHERE u.email='admin@campus.test'
      AND NOT EXISTS(SELECT 1 FROM career_opportunities WHERE title='Campus software engineering internship' AND organization='Campus Innovation Lab');
  INSERT IGNORE INTO exam_schedules(offering,title,exam_type,exam_date,starts_at,ends_at,room,state,created_by)
    SELECT o.id,'Algorithms final examination','Final',DATE_ADD(s.ends_on,INTERVAL 2 DAY),'09:00:00','12:00:00',rm.id,'Published',admin.id
    FROM offerings o JOIN courses c ON c.id=o.course JOIN semesters s ON s.id=o.term
    JOIN rooms rm ON rm.name='Lecture Hall A' JOIN users admin ON admin.email='admin@campus.test'
    WHERE c.code='CSE201' AND s.code='LAB-2';
  INSERT INTO student_document_requests(student,document_type,purpose)
    SELECT u.id,'Enrollment certificate','Demo request for the current semester.' FROM users u
    WHERE u.email='student@campus.test' AND NOT EXISTS(
      SELECT 1 FROM student_document_requests r WHERE r.student=u.id AND r.document_type='Enrollment certificate' AND r.purpose='Demo request for the current semester.');
  INSERT INTO support_tickets(student,category,subject,description)
    SELECT u.id,'Technical','Demo portal support request','Use this fictional ticket to review the student support workflow.' FROM users u
    WHERE u.email='student@campus.test' AND NOT EXISTS(
      SELECT 1 FROM support_tickets t WHERE t.student=u.id AND t.subject='Demo portal support request');

  IF EXISTS (SELECT 1 FROM audit_logs WHERE action='SEED_THIRTY_V1') THEN
    LEAVE seed_main;
  END IF;

  START TRANSACTION;
  INSERT IGNORE INTO workflow_lock(id) VALUES(1);
  INSERT IGNORE INTO campus_settings(id,timezone_name,currency_code,date_locale)
    VALUES(1,'Asia/Dhaka','BDT','en-GB');

  INSERT IGNORE INTO users(email,name,role,password_hash) VALUES
    ('admin@campus.test','Samira Rahman','ADMIN',v_hash),
    ('student@campus.test','Ayesha Islam','STUDENT',v_hash),
    ('teacher@campus.test','Farhan Ahmed','TEACHER',v_hash),
    ('advisor@campus.test','Nadia Karim','ADVISOR',v_hash),
    ('accounts_officer@campus.test','Reza Hasan','ACCOUNTS_OFFICER',v_hash),
    ('librarian@campus.test','Ishrat Ali','LIBRARIAN',v_hash),
    ('thesis_supervisor@campus.test','Arif Chowdhury','THESIS_SUPERVISOR',v_hash);

  -- Role permissions are seeded from the action matrix used by the API.
  INSERT IGNORE INTO role_permissions(role_name,permission_name) VALUES
    ('ADMIN','coauthor'),
    ('LIBRARIAN','coauthor'),
    ('ADMIN','settings'),
    ('ADMIN','book_metadata'),
    ('LIBRARIAN','book_metadata'),
    ('ADMIN','copy_condition'),
    ('LIBRARIAN','copy_condition'),
    ('ADMIN','room_metadata'),
    ('ADMIN','fee_rule'),
    ('ACCOUNTS_OFFICER','fee_rule'),
    ('ADMIN','course_summary'),
    ('ADMIN','min_grade'),
    ('ADMIN','policy'),
    ('ADMIN','grade_band'),
    ('ADMIN','change_role'),
    ('ADMIN','admission'),
    ('ADMIN','employee'),
    ('ADMIN','section_state'),
    ('ADMIN','class_session'),
    ('TEACHER','class_session'),
    ('TEACHER','assessment'),
    ('TEACHER','assessment_mark'),
    ('TEACHER','calculate'),
    ('ADMIN','lock_result'),
    ('TEACHER','lock_result'),
    ('ADMIN','reopen'),
    ('ADMIN','add_item'),
    ('ACCOUNTS_OFFICER','add_item'),
    ('ADMIN','waiver_review'),
    ('ADMIN','void_receipt'),
    ('ACCOUNTS_OFFICER','void_receipt'),
    ('ADMIN','notice_state'),
    ('ADMIN','acknowledge'),
    ('STUDENT','acknowledge'),
    ('TEACHER','acknowledge'),
    ('ADVISOR','acknowledge'),
    ('THESIS_SUPERVISOR','acknowledge'),
    ('ACCOUNTS_OFFICER','acknowledge'),
    ('LIBRARIAN','acknowledge'),
    ('ADMIN','copy'),
    ('LIBRARIAN','copy'),
    ('ADMIN','issue_copy'),
    ('LIBRARIAN','issue_copy'),
    ('ADMIN','fine'),
    ('LIBRARIAN','fine'),
    ('ADMIN','room_block'),
    ('ADMIN','move'),
    ('ADMIN','review_routine'),
    ('STUDENT','thesis_draft'),
    ('ADMIN','revision'),
    ('THESIS_SUPERVISOR','revision'),
    ('THESIS_SUPERVISOR','feedback'),
    ('STUDENT','final_submit'),
    ('THESIS_SUPERVISOR','viva'),
    ('THESIS_SUPERVISOR','outcome'),
    ('ADMIN','user'),
    ('ADMIN','account_status'),
    ('ADMIN','profile'),
    ('ADMIN','faculty'),
    ('ADMIN','advise'),
    ('ADMIN','prerequisite'),
    ('ADMIN','offering'),
    ('STUDENT','register'),
    ('ADMIN','review'),
    ('ADVISOR','review'),
    ('STUDENT','drop'),
    ('TEACHER','attendance'),
    ('TEACHER','marks'),
    ('ADMIN','publish'),
    ('TEACHER','publish'),
    ('ADMIN','weight'),
    ('TEACHER','weight'),
    ('TEACHER','material'),
    ('ADMIN','fee_type'),
    ('ACCOUNTS_OFFICER','fee_type'),
    ('ADMIN','standard_invoice'),
    ('ACCOUNTS_OFFICER','standard_invoice'),
    ('ADMIN','invoice'),
    ('ACCOUNTS_OFFICER','invoice'),
    ('ADMIN','payment'),
    ('ACCOUNTS_OFFICER','payment'),
    ('ADMIN','notice'),
    ('ADMIN','read'),
    ('STUDENT','read'),
    ('TEACHER','read'),
    ('ADVISOR','read'),
    ('THESIS_SUPERVISOR','read'),
    ('ACCOUNTS_OFFICER','read'),
    ('LIBRARIAN','read'),
    ('ADMIN','book'),
    ('LIBRARIAN','book'),
    ('ADMIN','issue'),
    ('LIBRARIAN','issue'),
    ('ADMIN','return'),
    ('LIBRARIAN','return'),
    ('ADMIN','room'),
    ('TEACHER','block'),
    ('TEACHER','unblock'),
    ('ADMIN','generate'),
    ('ADMIN','release'),
    ('STUDENT','topic'),
    ('ADMIN','allocate'),
    ('STUDENT','progress'),
    ('THESIS_SUPERVISOR','progress'),
    ('THESIS_SUPERVISOR','milestone');

  SET v_admin=(SELECT id FROM users WHERE email='admin@campus.test');
  SET v_student=(SELECT id FROM users WHERE email='student@campus.test');
  SET v_teacher=(SELECT id FROM users WHERE email='teacher@campus.test');
  SET v_advisor=(SELECT id FROM users WHERE email='advisor@campus.test');
  SET v_accounts=(SELECT id FROM users WHERE email='accounts_officer@campus.test');
  SET v_librarian=(SELECT id FROM users WHERE email='librarian@campus.test');
  SET v_supervisor=(SELECT id FROM users WHERE email='thesis_supervisor@campus.test');

  INSERT IGNORE INTO departments(code,name) VALUES
    ('CSE','Computer Science & Engineering'),
    ('EEE','Electrical & Electronic Engineering');
  SET v_dept=(SELECT id FROM departments WHERE code='CSE');
  INSERT IGNORE INTO programs(code,name,department_id,credits)
    VALUES('BCSE','B.Sc. in Computer Science & Engineering',v_dept,160);
  SET v_program=(SELECT id FROM programs WHERE code='BCSE');
  INSERT IGNORE INTO academic_years(code,name,starts_on,ends_on)
    VALUES('AY26','Academic year 2026–27','2026-07-01','2027-06-30');
  SET v_year=(SELECT id FROM academic_years WHERE code='AY26');
  INSERT IGNORE INTO semesters(code,name,year_id,starts_on,ends_on,opens_on,closes_on,drop_on)
    VALUES('F26','Fall 2026',v_year,'2026-09-01','2026-12-31','2026-08-01','2026-09-07','2026-09-15');
  INSERT IGNORE INTO courses(code,name,department_id,credits)
    VALUES('CSE101','Introduction to Computing',v_dept,3);
  SET v_base_course=(SELECT id FROM courses WHERE code='CSE101');
  INSERT IGNORE INTO students(user_id,student_no,program_id,batch)
    VALUES(v_student,'2026-CSE-001',v_program,'2026');

  INSERT IGNORE INTO academic_years(code,name,starts_on,ends_on)
    VALUES('LAB-YR','Demonstration academic year',DATE_SUB(CURRENT_DATE,INTERVAL 250 DAY),DATE_ADD(CURRENT_DATE,INTERVAL 100 DAY));
  SET v_year=(SELECT id FROM academic_years WHERE code='LAB-YR');
  INSERT IGNORE INTO semesters(code,name,year_id,starts_on,ends_on,opens_on,closes_on,drop_on)
    VALUES
    ('LAB-1','Previous demonstration term',v_year,DATE_SUB(CURRENT_DATE,INTERVAL 200 DAY),DATE_SUB(CURRENT_DATE,INTERVAL 80 DAY),DATE_SUB(CURRENT_DATE,INTERVAL 220 DAY),DATE_SUB(CURRENT_DATE,INTERVAL 198 DAY),DATE_SUB(CURRENT_DATE,INTERVAL 195 DAY)),
    ('LAB-2','Current demonstration term',v_year,DATE_SUB(CURRENT_DATE,INTERVAL 7 DAY),DATE_ADD(CURRENT_DATE,INTERVAL 90 DAY),DATE_SUB(CURRENT_DATE,INTERVAL 15 DAY),DATE_ADD(CURRENT_DATE,INTERVAL 30 DAY),DATE_ADD(CURRENT_DATE,INTERVAL 33 DAY));
  SET v_old_term=(SELECT id FROM semesters WHERE code='LAB-1');
  SET v_current_term=(SELECT id FROM semesters WHERE code='LAB-2');
  INSERT IGNORE INTO courses(code,name,department_id,credits) VALUES
    ('CSE201','Algorithms',v_dept,3),
    ('CSE202','Database systems lab',v_dept,1.5);
  SET v_advanced_course=(SELECT id FROM courses WHERE code='CSE201');
  SET v_lab_course=(SELECT id FROM courses WHERE code='CSE202');
  INSERT IGNORE INTO prerequisites(course,required_course)
    VALUES(v_advanced_course,v_base_course);
  INSERT IGNORE INTO advising(student,advisor) VALUES(v_student,v_advisor);
  INSERT IGNORE INTO faculty(user_id,department_id,designation) VALUES
    (v_teacher,v_dept,'Lecturer'),
    (v_advisor,v_dept,'Lecturer'),
    (v_supervisor,v_dept,'Lecturer');

  INSERT IGNORE INTO offerings(course,term,teacher,program,batch,section,capacity,kind)
    VALUES(v_base_course,v_old_term,v_teacher,v_program,'2026','A',30,'Classroom'),
          (v_advanced_course,v_current_term,v_teacher,v_program,'2026','A',30,'Classroom'),
          (v_lab_course,v_current_term,v_teacher,v_program,'2026','A',30,'Lab');
  SET v_historical_offering=(SELECT id FROM offerings WHERE course=v_base_course AND term=v_old_term AND section='A');
  SET v_current_offering=(SELECT id FROM offerings WHERE course=v_advanced_course AND term=v_current_term AND section='A');

  SET v_n=0;
  WHILE v_n<=5 DO
    IF v_n=0 THEN
      SET v_student_id=v_student;
    ELSE
      INSERT IGNORE INTO users(email,name,role,password_hash,active)
        VALUES(CONCAT('history',v_n,'@campus.test'),CONCAT('Demo graduate ',v_n),'STUDENT',v_hash,0);
      SET v_student_id=(SELECT id FROM users WHERE email=CONCAT('history',v_n,'@campus.test'));
      INSERT IGNORE INTO students(user_id,student_no,program_id,batch,status)
        VALUES(v_student_id,CONCAT('LAB-H',v_n),v_program,'2025','GRADUATED');
    END IF;
    INSERT IGNORE INTO registrations(student,offering,status)
      VALUES(v_student_id,v_historical_offering,'Approved');
    SET v_reg=(SELECT id FROM registrations WHERE student=v_student_id AND offering=v_historical_offering);
    INSERT IGNORE INTO results(reg,assessment,exam,published)
      VALUES(v_reg,IF(v_n=0,82,30+v_n*10),IF(v_n=0,78,31+v_n*11),1);
    SET v_j=0;
    WHILE v_j<5 DO
      INSERT IGNORE INTO attendance(reg,day,present)
        VALUES(v_reg,DATE_SUB(CURRENT_DATE,INTERVAL (95+v_j) DAY),IF(v_n=0 OR v_j<v_n,1,0));
      SET v_j=v_j+1;
    END WHILE;
    SET v_n=v_n+1;
  END WHILE;

  INSERT IGNORE INTO registrations(student,offering,status)
    VALUES(v_student,v_current_offering,'Approved');
  SET v_reg=(SELECT id FROM registrations WHERE student=v_student AND offering=v_current_offering);
  SET v_j=0;
  WHILE v_j<3 DO
    INSERT IGNORE INTO attendance(reg,day,present)
      VALUES(v_reg,DATE_SUB(CURRENT_DATE,INTERVAL v_j DAY),IF(v_j=1,0,1));
    SET v_j=v_j+1;
  END WHILE;
  INSERT IGNORE INTO results(reg,assessment,exam,published) VALUES(v_reg,62,0,0);

  INSERT IGNORE INTO invoices(student,label,amount,due)
    VALUES(v_student,'Semester tuition · demo',12000,DATE_ADD(CURRENT_DATE,INTERVAL 20 DAY));
  SET v_bill=(SELECT id FROM invoices WHERE student=v_student AND label='Semester tuition · demo');
  INSERT IGNORE INTO receipts(invoice,amount,kind,reference)
    VALUES(v_bill,3000,'Payment','DEMO-001');
  INSERT IGNORE INTO books(code,title,author,copies)
    VALUES('LIB-001','Database System Concepts','Silberschatz, Korth and Sudarshan',3);
  INSERT IGNORE INTO rooms(name,capacity,kind) VALUES
    ('Lecture Hall A',50,'Classroom'),('Computing Lab',32,'Lab');
  INSERT IGNORE INTO notices(title,body,audience,author)
    VALUES('Registration is open','Request an eligible section in Campus services → Registration. Your advisor can review it.','All',v_admin);
  INSERT IGNORE INTO audit_logs(actor_id,action,resource,record_id)
    VALUES(v_admin,'DEMO_WORKSPACE_SEED','demo',v_student);

  SET v_i=1;
  WHILE v_i<=30 DO
    SET v_code=CONCAT('U',LPAD(v_i,2,'0'));
    SET v_batch=CAST(1994+v_i AS CHAR);
    SET v_year_num=1994+v_i;
    SET v_subject=CASE v_i
      WHEN 1 THEN 'Computing' WHEN 2 THEN 'Electrical Engineering'
      WHEN 3 THEN 'Business' WHEN 4 THEN 'Mathematics' WHEN 5 THEN 'Physics'
      WHEN 6 THEN 'Chemistry' WHEN 7 THEN 'English' WHEN 8 THEN 'Economics'
      WHEN 9 THEN 'Architecture' WHEN 10 THEN 'Civil Engineering'
      WHEN 11 THEN 'Statistics' WHEN 12 THEN 'Mechanical Engineering'
      WHEN 13 THEN 'Sociology' WHEN 14 THEN 'Geography' WHEN 15 THEN 'Pharmacy'
      WHEN 16 THEN 'Biotechnology' WHEN 17 THEN 'History'
      WHEN 18 THEN 'Environmental Science' WHEN 19 THEN 'Public Administration'
      WHEN 20 THEN 'Finance' WHEN 21 THEN 'Accounting' WHEN 22 THEN 'Marketing'
      WHEN 23 THEN 'Law' WHEN 24 THEN 'Education' WHEN 25 THEN 'Journalism'
      WHEN 26 THEN 'Fine Arts' WHEN 27 THEN 'Anthropology' WHEN 28 THEN 'Oceanography'
      WHEN 29 THEN 'Geology' ELSE 'Urban Planning' END;
    SET v_first=ELT(MOD(v_i-1,10)+1,'Amina','Rafi','Nabila','Sami','Tasnim','Arif','Ishrat','Farhan','Nadia','Fahim');
    SET v_surname=ELT(FLOOR((v_i-1)/10)+1,'Rahman','Hasan','Karim');

    INSERT IGNORE INTO users(email,name,role,password_hash)
      SELECT CONCAT(LOWER(r.role_name),LPAD(v_i,2,'0'),'@demo.campus.test'),
        CONCAT(v_first,' ',v_surname,' · ',REPLACE(LOWER(r.role_name),'_',' ')),
        r.role_name,v_hash
      FROM (SELECT 'ADMIN' role_name UNION ALL SELECT 'STUDENT' UNION ALL
        SELECT 'TEACHER' UNION ALL SELECT 'ADVISOR' UNION ALL
        SELECT 'THESIS_SUPERVISOR' UNION ALL SELECT 'ACCOUNTS_OFFICER' UNION ALL
        SELECT 'LIBRARIAN') r;

    SET v_admin=(SELECT id FROM users WHERE email=CONCAT('admin',LPAD(v_i,2,'0'),'@demo.campus.test'));
    SET v_student_id=(SELECT id FROM users WHERE email=CONCAT('student',LPAD(v_i,2,'0'),'@demo.campus.test'));
    SET v_teacher_id=(SELECT id FROM users WHERE email=CONCAT('teacher',LPAD(v_i,2,'0'),'@demo.campus.test'));
    SET v_advisor_id=(SELECT id FROM users WHERE email=CONCAT('advisor',LPAD(v_i,2,'0'),'@demo.campus.test'));
    SET v_supervisor_id=(SELECT id FROM users WHERE email=CONCAT('thesis_supervisor',LPAD(v_i,2,'0'),'@demo.campus.test'));
    SET v_accounts=(SELECT id FROM users WHERE email=CONCAT('accounts_officer',LPAD(v_i,2,'0'),'@demo.campus.test'));

    INSERT IGNORE INTO departments(code,name) VALUES(v_code,v_subject);
    SET v_dept=(SELECT id FROM departments WHERE code=v_code);
    INSERT IGNORE INTO programs(code,name,department_id,credits)
      VALUES(CONCAT('P',LPAD(v_i,2,'0')),CONCAT('Bachelor of ',v_subject),v_dept,120+MOD(v_i-1,5)*6);
    SET v_program=(SELECT id FROM programs WHERE code=CONCAT('P',LPAD(v_i,2,'0')));
    INSERT IGNORE INTO academic_years(code,name,starts_on,ends_on)
      VALUES(CONCAT('H',v_year_num),CONCAT('Academic year ',v_year_num),STR_TO_DATE(CONCAT(v_year_num,'-01-01'),'%Y-%m-%d'),STR_TO_DATE(CONCAT(v_year_num,'-12-31'),'%Y-%m-%d'));
    SET v_year=(SELECT id FROM academic_years WHERE code=CONCAT('H',v_year_num));
    INSERT IGNORE INTO semesters(code,name,year_id,starts_on,ends_on,opens_on,closes_on,drop_on)
      VALUES(CONCAT('HIST',LPAD(v_i,2,'0')),CONCAT(v_subject,' historical spring ',v_year_num),v_year,
        STR_TO_DATE(CONCAT(v_year_num,'-01-15'),'%Y-%m-%d'),STR_TO_DATE(CONCAT(v_year_num,'-06-10'),'%Y-%m-%d'),
        STR_TO_DATE(CONCAT(v_year_num,'-01-01'),'%Y-%m-%d'),STR_TO_DATE(CONCAT(v_year_num,'-01-20'),'%Y-%m-%d'),STR_TO_DATE(CONCAT(v_year_num,'-01-31'),'%Y-%m-%d'));
    SET v_year=(SELECT id FROM semesters WHERE code=CONCAT('HIST',LPAD(v_i,2,'0')));
    INSERT IGNORE INTO courses(code,name,department_id,credits) VALUES
      (CONCAT(v_code,'101'),CONCAT('Foundations of ',v_subject),v_dept,3),
      (CONCAT(v_code,'201'),CONCAT('Applied ',v_subject),v_dept,3);
    SET v_base_course=(SELECT id FROM courses WHERE code=CONCAT(v_code,'101'));
    SET v_advanced_course=(SELECT id FROM courses WHERE code=CONCAT(v_code,'201'));
    INSERT IGNORE INTO prerequisites(course,required_course) VALUES(v_advanced_course,v_base_course);
    INSERT IGNORE INTO students(user_id,student_no,program_id,batch,status)
      VALUES(v_student_id,CONCAT('DEMO-',LPAD(v_i,2,'0')),v_program,v_batch,'ACTIVE');
    INSERT IGNORE INTO student_details(student,admission) VALUES(v_student_id,v_year);
    INSERT IGNORE INTO faculty(user_id,department_id,designation) VALUES
      (v_teacher_id,v_dept,'Lecturer'),(v_advisor_id,v_dept,'Lecturer'),(v_supervisor_id,v_dept,'Lecturer');
    INSERT IGNORE INTO faculty_details(teacher,employee_no) VALUES
      (v_teacher_id,CONCAT('EMP-TEACHER-',LPAD(v_i,2,'0'))),
      (v_advisor_id,CONCAT('EMP-ADVISOR-',LPAD(v_i,2,'0'))),
      (v_supervisor_id,CONCAT('EMP-THESIS_SUPERVISOR-',LPAD(v_i,2,'0')));
    INSERT IGNORE INTO advising(student,advisor) VALUES(v_student_id,v_advisor_id);
    INSERT IGNORE INTO advisor_history(student,advisor,effective,actor)
      VALUES(v_student_id,v_advisor_id,STR_TO_DATE(CONCAT(v_year_num,'-01-02'),'%Y-%m-%d'),v_admin);

    INSERT IGNORE INTO offerings(course,term,teacher,program,batch,section,capacity,kind)
      VALUES(v_base_course,v_year,v_teacher_id,v_program,v_batch,'A',24,'Classroom');
    SET v_historical_offering=(SELECT id FROM offerings WHERE course=v_base_course AND term=v_year AND section='A');
    INSERT IGNORE INTO registrations(student,offering,status) VALUES(v_student_id,v_historical_offering,'Approved');
    SET v_reg=(SELECT id FROM registrations WHERE student=v_student_id AND offering=v_historical_offering);
    INSERT IGNORE INTO class_sessions(offering,day,status,actor)
      VALUES(v_historical_offering,STR_TO_DATE(CONCAT(v_year_num,'-02-01'),'%Y-%m-%d'),'Held',v_teacher_id);
    SET v_session=(SELECT id FROM class_sessions WHERE offering=v_historical_offering AND day=STR_TO_DATE(CONCAT(v_year_num,'-02-01'),'%Y-%m-%d'));
    INSERT IGNORE INTO attendance(reg,day,present) VALUES(v_reg,STR_TO_DATE(CONCAT(v_year_num,'-02-01'),'%Y-%m-%d'),1);
    INSERT IGNORE INTO attendance_notes(session_id,reg,actor,reason,previous_status,new_status)
      VALUES(v_session,v_reg,v_teacher_id,'Signed register verified','Absent','Present');
    INSERT IGNORE INTO assessments(offering,title,category,maximum,weight,due) VALUES
      (v_historical_offering,'Seminar','Seminar',100,40,STR_TO_DATE(CONCAT(v_year_num,'-05-20'),'%Y-%m-%d')),
      (v_historical_offering,'Final examination','Final examination',100,60,STR_TO_DATE(CONCAT(v_year_num,'-05-20'),'%Y-%m-%d'));
    INSERT IGNORE INTO assessment_marks(assessment_id,reg,mark,actor)
      SELECT a.id,v_reg,65+MOD(v_i-1,25),v_teacher_id FROM assessments a
      WHERE a.offering=v_historical_offering AND a.title IN ('Seminar','Final examination');
    INSERT IGNORE INTO results(reg,assessment,exam,published)
      VALUES(v_reg,65+MOD(v_i-1,25),65+MOD(v_i-1,25),1);
    INSERT IGNORE INTO marking_policy(offering,coursework_weight) VALUES(v_historical_offering,40);
    INSERT IGNORE INTO materials(offering,title,url)
      VALUES(v_historical_offering,CONCAT(v_subject,' reading list'),CONCAT('https://example.org/course/',v_code));
    INSERT IGNORE INTO fee_types(label,amount) VALUES(CONCAT(v_subject,' laboratory fee'),500+(v_i-1)*10);
    SET v_fee=(SELECT id FROM fee_types WHERE label=CONCAT(v_subject,' laboratory fee'));
    INSERT IGNORE INTO invoices(student,label,amount,due)
      VALUES(v_student_id,CONCAT(v_subject,' semester tuition'),10000+(v_i-1)*100,STR_TO_DATE(CONCAT(v_year_num,'-03-01'),'%Y-%m-%d'));
    SET v_invoice=(SELECT id FROM invoices WHERE student=v_student_id AND label=CONCAT(v_subject,' semester tuition'));
    INSERT IGNORE INTO receipts(invoice,amount,kind,reference) VALUES
      (v_invoice,3500,'Payment',CONCAT('UNI-Payment-',LPAD(v_i,2,'0'))),
      (v_invoice,500,'Waiver',CONCAT('UNI-Waiver-',LPAD(v_i,2,'0')));
    INSERT IGNORE INTO receipt_details(receipt,state,method,reason,actor,reviewer)
      SELECT r.id,'Valid','Office','Recorded at finance desk',v_accounts,v_admin
      FROM receipts r WHERE r.invoice=v_invoice AND r.reference IN (CONCAT('UNI-Payment-',LPAD(v_i,2,'0')),CONCAT('UNI-Waiver-',LPAD(v_i,2,'0')));

    INSERT IGNORE INTO notices(title,body,audience,target,author)
      VALUES(CONCAT(v_subject,' orientation'),'Programme induction and registration briefing.','Program',v_program,v_admin);
    SET v_notice=(SELECT id FROM notices WHERE title=CONCAT(v_subject,' orientation'));
    INSERT IGNORE INTO notice_details(notice,state,starts,filename,document)
      VALUES(v_notice,'Published',DATE_SUB(CURRENT_DATE,INTERVAL 1 DAY),CONCAT('orientation-',LPAD(v_i,2,'0'),'.pdf'),UNHEX('255044462d312e340a312030206f626a0a3c3c202f54797065202f436174616c6f67202f5061676573203220302052203e3e0a656e646f626a0a322030206f626a0a3c3c202f54797065202f5061676573202f4b696473205b33203020525d202f436f756e742031203e3e0a656e646f626a0a332030206f626a0a3c3c202f54797065202f50616765202f506172656e74203220302052202f4d65646961426f78205b30203020353935203834325d202f5265736f7572636573203c3c202f466f6e74203c3c202f4631203420302052203e3e203e3e202f436f6e74656e7473203520302052203e3e0a656e646f626a0a342030206f626a0a3c3c202f54797065202f466f6e74202f53756274797065202f5479706531202f42617365466f6e74202f48656c766574696361203e3e0a656e646f626a0a352030206f626a0a3c3c202f4c656e677468203630203e3e0a73747265616d0a4254202f463120313420546620343020373630205464202843616d707573204465736b2064656d6f6e7374726174696f6e205044462920546a2045540a656e6473747265616d0a656e646f626a0a787265660a3020360a303030303030303030302036353533352066200a30303030303030303039203030303030206e200a30303030303030303538203030303030206e200a30303030303030313135203030303030206e200a30303030303030323431203030303030206e200a30303030303030333131203030303030206e200a747261696c65720a3c3c202f53697a652036202f526f6f74203120302052203e3e0a7374617274787265660a3432310a2525454f46'));
    INSERT IGNORE INTO notice_reads(notice,reader) VALUES(v_notice,v_student_id);
    INSERT IGNORE INTO books(code,title,author,copies)
      VALUES(CONCAT('REF-',LPAD(v_i,2,'0')),CONCAT('Introduction to ',v_subject),CONCAT(v_first,' Ahmed'),2);
    SET v_book=(SELECT id FROM books WHERE code=CONCAT('REF-',LPAD(v_i,2,'0')));
    INSERT IGNORE INTO loans(book,student,issued,due,returned,fine)
      VALUES(v_book,v_student_id,STR_TO_DATE(CONCAT(v_year_num,'-02-01'),'%Y-%m-%d'),STR_TO_DATE(CONCAT(v_year_num,'-02-15'),'%Y-%m-%d'),STR_TO_DATE(CONCAT(v_year_num,'-02-17'),'%Y-%m-%d'),10);
    SET v_loan=(SELECT id FROM loans WHERE book=v_book AND student=v_student_id ORDER BY id DESC LIMIT 1);
    INSERT IGNORE INTO fine_events(loan,actor,status,amount,reason)
      VALUES(v_loan,(SELECT id FROM users WHERE email=CONCAT('librarian',LPAD(v_i,2,'0'),'@demo.campus.test')),'Paid',10,'Collected at return desk');
    INSERT IGNORE INTO rooms(name,capacity,kind) VALUES(CONCAT('Hall ',LPAD(v_i,2,'0')),35,'Classroom');
    SET v_room=(SELECT id FROM rooms WHERE name=CONCAT('Hall ',LPAD(v_i,2,'0')));
    INSERT IGNORE INTO room_blocks(room,slot,reason) VALUES(v_room,25,'Room maintenance');
    INSERT IGNORE INTO unavailable(teacher,slot) VALUES(v_teacher_id,24);
    INSERT IGNORE INTO timetable(offering,room,slot,published) VALUES(v_historical_offering,v_room,1+MOD(v_i-1,20),1);
    INSERT IGNORE INTO routine_reviews(term,state,actor) VALUES(v_year,'Published',v_admin);

    INSERT IGNORE INTO theses(student,title,proposal,supervisor,status)
      VALUES(v_student_id,CONCAT('Field study in ',v_subject),CONCAT('A supervised study of local applications of ',v_subject,'.'),v_supervisor_id,'Defended');
    SET v_thesis=(SELECT id FROM theses WHERE student=v_student_id);
    INSERT IGNORE INTO thesis_assignments(thesis,supervisor,actor) VALUES(v_thesis,v_supervisor_id,v_admin);
    INSERT IGNORE INTO thesis_updates(thesis,actor,note,filename,document)
      VALUES(v_thesis,v_student_id,'Final revised submission',CONCAT('final-',LPAD(v_i,2,'0'),'.pdf'),UNHEX('255044462d312e340a312030206f626a0a3c3c202f54797065202f436174616c6f67202f5061676573203220302052203e3e0a656e646f626a0a322030206f626a0a3c3c202f54797065202f5061676573202f4b696473205b33203020525d202f436f756e742031203e3e0a656e646f626a0a332030206f626a0a3c3c202f54797065202f50616765202f506172656e74203220302052202f4d65646961426f78205b30203020353935203834325d202f5265736f7572636573203c3c202f466f6e74203c3c202f4631203420302052203e3e203e3e202f436f6e74656e7473203520302052203e3e0a656e646f626a0a342030206f626a0a3c3c202f54797065202f466f6e74202f53756274797065202f5479706531202f42617365466f6e74202f48656c766574696361203e3e0a656e646f626a0a352030206f626a0a3c3c202f4c656e677468203630203e3e0a73747265616d0a4254202f463120313420546620343020373630205464202843616d707573204465736b2064656d6f6e7374726174696f6e205044462920546a2045540a656e6473747265616d0a656e646f626a0a787265660a3020360a303030303030303030302036353533352066200a30303030303030303039203030303030206e200a30303030303030303538203030303030206e200a30303030303030313135203030303030206e200a30303030303030323431203030303030206e200a30303030303030333131203030303030206e200a747261696c65720a3c3c202f53697a652036202f526f6f74203120302052203e3e0a7374617274787265660a3432310a2525454f46'));
    SET v_submission=(SELECT id FROM thesis_updates WHERE thesis=v_thesis ORDER BY id DESC LIMIT 1);
    INSERT IGNORE INTO thesis_feedback(submission,actor,note)
      VALUES(v_submission,v_supervisor_id,'Methods and revisions approved.');
    INSERT IGNORE INTO thesis_vivas(thesis,day,room,outcome)
      VALUES(v_thesis,STR_TO_DATE(CONCAT(v_year_num,'-06-05'),'%Y-%m-%d'),CONCAT('Hall ',LPAD(v_i,2,'0')),'Passed');
    INSERT IGNORE INTO notifications(recipient,message)
      VALUES(v_student_id,CONCAT(v_subject,' result published.'));
    INSERT IGNORE INTO audit_logs(actor_id,action,resource,record_id)
      VALUES(v_teacher_id,'RESULT_PUBLISHED','results',v_reg);
    SET v_audit=LAST_INSERT_ID();
    INSERT IGNORE INTO event_details(audit_id,reason,change_data)
      VALUES(v_audit,'Demo publication','Published');

    SET v_i=v_i+1;
  END WHILE;

  INSERT IGNORE INTO program_rules(program)
    SELECT id FROM programs;
  INSERT IGNORE INTO grade_bands(program,minimum,letter,points)
    SELECT p.id,b.minimum,b.letter,b.points
    FROM programs p CROSS JOIN (
      SELECT 80 minimum,'A+' letter,4.00 points UNION ALL
      SELECT 75,'A',3.75 UNION ALL SELECT 70,'A-',3.50 UNION ALL
      SELECT 65,'B+',3.25 UNION ALL SELECT 60,'B',3.00 UNION ALL
      SELECT 55,'B-',2.75 UNION ALL SELECT 50,'C+',2.50 UNION ALL
      SELECT 45,'C',2.25 UNION ALL SELECT 40,'D',2.00 UNION ALL
      SELECT 0,'F',0.00
    ) b;
  INSERT IGNORE INTO class_sessions(offering,day,status)
    SELECT DISTINCT r.offering,a.day,'Held'
    FROM attendance a JOIN registrations r ON r.id=a.reg;
  INSERT IGNORE INTO receipt_details(receipt,state,method)
    SELECT id,'Valid','Recorded' FROM receipts;
  INSERT IGNORE INTO student_profiles(student) SELECT user_id FROM students;
  INSERT IGNORE INTO notification_preferences(user_id) SELECT id FROM users;
  INSERT INTO career_opportunities(title,organization,opportunity_type,description,location,deadline,status,created_by)
    SELECT 'Campus software engineering internship','Campus Innovation Lab','Internship',
      'A fictional supervised internship for students interested in building university services.','Dhaka',DATE_ADD(CURRENT_DATE,INTERVAL 60 DAY),'Published',u.id
    FROM users u WHERE u.email='admin@campus.test'
      AND NOT EXISTS(SELECT 1 FROM career_opportunities WHERE title='Campus software engineering internship' AND organization='Campus Innovation Lab');
  INSERT IGNORE INTO exam_schedules(offering,title,exam_type,exam_date,starts_at,ends_at,room,state,created_by)
    SELECT o.id,'Algorithms final examination','Final',DATE_ADD(s.ends_on,INTERVAL 2 DAY),'09:00:00','12:00:00',rm.id,'Published',admin.id
    FROM offerings o JOIN courses c ON c.id=o.course JOIN semesters s ON s.id=o.term
    JOIN rooms rm ON rm.name='Lecture Hall A' JOIN users admin ON admin.email='admin@campus.test'
    WHERE c.code='CSE201' AND s.code='LAB-2';
  INSERT INTO student_document_requests(student,document_type,purpose)
    SELECT u.id,'Enrollment certificate','Demo request for the current semester.' FROM users u
    WHERE u.email='student@campus.test' AND NOT EXISTS(
      SELECT 1 FROM student_document_requests r WHERE r.student=u.id AND r.document_type='Enrollment certificate' AND r.purpose='Demo request for the current semester.');
  INSERT INTO support_tickets(student,category,subject,description)
    SELECT u.id,'Technical','Demo portal support request','Use this fictional ticket to review the student support workflow.' FROM users u
    WHERE u.email='student@campus.test' AND NOT EXISTS(
      SELECT 1 FROM support_tickets t WHERE t.student=u.id AND t.subject='Demo portal support request');
  INSERT IGNORE INTO invoice_items(invoice,label,amount)
    SELECT i.id,i.label,i.amount FROM invoices i
    WHERE NOT EXISTS (SELECT 1 FROM invoice_items x WHERE x.invoice=i.id);
  INSERT IGNORE INTO section_details(offering,status)
    SELECT id,'Active' FROM offerings;

  INSERT IGNORE INTO book_copies(book,accession)
    SELECT b.id,CONCAT('BK-',b.id,'-',n.copy_no)
    FROM books b CROSS JOIN (
      SELECT 1 copy_no UNION ALL SELECT 2 UNION ALL SELECT 3
    ) n WHERE n.copy_no<=b.copies;
  INSERT IGNORE INTO authors(name)
    SELECT DISTINCT TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(REPLACE(b.author,' and ',','),',',n.part),',',-1))
    FROM books b JOIN (SELECT 1 part UNION ALL SELECT 2 UNION ALL SELECT 3) n
      ON n.part<=1+LENGTH(REPLACE(b.author,' and ',','))-LENGTH(REPLACE(REPLACE(b.author,' and ',','),',',''));
  INSERT IGNORE INTO book_authors(book,author)
    SELECT b.id,a.id
    FROM books b JOIN (SELECT 1 part UNION ALL SELECT 2 UNION ALL SELECT 3) n
      ON n.part<=1+LENGTH(REPLACE(b.author,' and ',','))-LENGTH(REPLACE(REPLACE(b.author,' and ',','),',',''))
    JOIN authors a ON a.name=TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(REPLACE(b.author,' and ',','),',',n.part),',',-1));
  INSERT IGNORE INTO loan_copies(loan,copy_id)
    SELECT l.id,(SELECT MIN(c.id) FROM book_copies c WHERE c.book=l.book)
    FROM loans l WHERE NOT EXISTS (SELECT 1 FROM loan_copies x WHERE x.loan=l.id);
  INSERT IGNORE INTO invoice_details(invoice,issued)
    SELECT id,due FROM invoices;

  INSERT IGNORE INTO book_editions(book,isbn,category,edition,publisher,published_year)
    SELECT b.id,NULL,c.name,'1st','Campus Press',YEAR(s.starts_on)
    FROM offerings o JOIN courses c ON c.id=o.course JOIN semesters s ON s.id=o.term
    JOIN departments d ON d.id=c.department_id JOIN books b ON b.code=CONCAT('REF-',RIGHT(d.code,2))
    WHERE c.code LIKE 'U__101';
  INSERT IGNORE INTO room_details(room,code,building,department,active)
    SELECT r.id,CONCAT('H-',RIGHT(d.code,2)),CONCAT('Academic building ',CEIL(CAST(RIGHT(d.code,2) AS UNSIGNED)/5)),d.id,1
    FROM offerings o JOIN courses c ON c.id=o.course JOIN departments d ON d.id=c.department_id
    JOIN rooms r ON r.name=CONCAT('Hall ',RIGHT(d.code,2)) WHERE c.code LIKE 'U__101';
  INSERT IGNORE INTO fee_rules(fee,program,term,category,active)
    SELECT f.id,o.program,o.term,'Laboratory',1
    FROM offerings o JOIN courses c ON c.id=o.course JOIN departments d ON d.id=c.department_id
    JOIN fee_types f ON f.label=CONCAT(d.name,' laboratory fee') WHERE c.code LIKE 'U__101';
  INSERT IGNORE INTO course_descriptions(course,description)
    SELECT c.id,CONCAT(c.name,' introduces core methods and practical applications.')
    FROM offerings o JOIN courses c ON c.id=o.course WHERE c.code LIKE 'U__101';
  INSERT IGNORE INTO prerequisite_grades(course,required_course,minimum)
    SELECT p.course,p.required_course,2 FROM prerequisites p
    JOIN courses c ON c.id=p.course WHERE c.code LIKE 'U__201';
  INSERT IGNORE INTO attendance_status(reg,day,status,actor)
    SELECT a.reg,a.day,IF(a.present=1,'Present','Absent'),o.teacher
    FROM attendance a JOIN registrations r ON r.id=a.reg
    JOIN offerings o ON o.id=r.offering;

  SET v_i=1;
  WHILE v_i<=30 DO
    SET v_weekday=IF(v_i<=25,ELT(FLOOR((v_i-1)/5)+1,'Sun','Mon','Tue','Wed','Thu'),ELT(v_i-25,'Sun','Mon','Tue','Wed','Thu'));
    SET v_j=IF(v_i<=25,MOD(v_i-1,5)+1,6);
    SET v_start=ELT(v_j,'09:00:00','10:30:00','12:00:00','14:00:00','15:30:00','17:00:00');
    SET v_end=ELT(v_j,'10:30:00','12:00:00','13:30:00','15:30:00','17:00:00','18:30:00');
    INSERT IGNORE INTO time_slots(id,weekday,start_time,end_time) VALUES(v_i,v_weekday,v_start,v_end);
    SET v_i=v_i+1;
  END WHILE;

  INSERT IGNORE INTO authors(name)
    SELECT CONCAT(d.name,' Editorial Board') FROM books b
    JOIN departments d ON d.code=CONCAT('U',RIGHT(b.code,2)) WHERE b.code LIKE 'REF-%';
  INSERT IGNORE INTO book_authors(book,author)
    SELECT b.id,a.id FROM books b JOIN departments d ON d.code=CONCAT('U',RIGHT(b.code,2))
    JOIN authors a ON a.name=CONCAT(d.name,' Editorial Board') WHERE b.code LIKE 'REF-%';
  INSERT IGNORE INTO registration_events(reg,actor,state,comment_text)
    SELECT r.id,a.advisor,r.status,'Advising completed' FROM registrations r
    JOIN advising a ON a.student=r.student JOIN users u ON u.id=r.student
    WHERE u.email LIKE '%@demo.campus.test';
  INSERT IGNORE INTO thesis_events(thesis,actor,state,note)
    SELECT t.id,t.supervisor,t.status,'Defense recorded' FROM theses t
    JOIN users u ON u.id=t.student WHERE u.email LIKE '%@demo.campus.test';
  INSERT IGNORE INTO routine_conflicts(term,actor,reason)
    SELECT rv.term,rv.actor,'Historical demo: room maintenance required a different slot before publication.'
    FROM routine_reviews rv JOIN semesters s ON s.id=rv.term WHERE s.code LIKE 'HIST%';
  UPDATE invoice_details d
    JOIN invoices i ON i.id=d.invoice
    JOIN registrations r ON r.student=i.student
    JOIN offerings o ON o.id=r.offering
    JOIN users u ON u.id=i.student
    JOIN semesters s ON s.id=o.term
    SET d.term=o.term,d.issued=s.starts_on
    WHERE u.email LIKE '%@demo.campus.test';
  INSERT IGNORE INTO grade_publications(reg,letter,points,mark,state)
    SELECT g.reg,b.letter,b.points,g.mark,'Locked'
    FROM (
      SELECT r.reg,o.program,ROUND((r.assessment*COALESCE(mp.coursework_weight,40)+r.exam*(100-COALESCE(mp.coursework_weight,40)))/100,2) mark
      FROM results r JOIN registrations e ON e.id=r.reg JOIN offerings o ON o.id=e.offering
      LEFT JOIN marking_policy mp ON mp.offering=o.id WHERE r.published=1
    ) g JOIN grade_bands b ON b.program=g.program
      AND b.minimum=(SELECT MAX(k.minimum) FROM grade_bands k WHERE k.program=g.program AND k.minimum<=g.mark);

  INSERT IGNORE INTO release_seeds(version) VALUES('catalog-details-1'),('histories-1');
  SET v_admin=(SELECT id FROM users WHERE email='admin@campus.test');
  INSERT IGNORE INTO audit_logs(actor_id,action,resource,record_id)
    VALUES(v_admin,'SEED_THIRTY_V1','demo',v_admin);
  COMMIT;
END seed_main$$
DELIMITER ;

CALL seed_campus_desk();
DROP PROCEDURE seed_campus_desk;

-- =====================================================================
-- 5. Semester demo seed
-- =====================================================================
DELIMITER ;

-- Repeat-safe demo records for the semester portal workflows.
-- Designed to add sample records without truncating or replacing user data.

INSERT IGNORE INTO role_permissions(role_name,permission_name) VALUES
  ('STUDENT','request_payment'),
  ('ADMIN','payment_request_review'),
  ('ACCOUNTS_OFFICER','payment_request_review');

-- Existing portal requests receive a semester from the student's latest
-- registered term; rows without registration use the currently active term.
UPDATE student_document_requests r
SET semester_id=COALESCE(
  (SELECT o.term FROM registrations x JOIN offerings o ON o.id=x.offering
   JOIN semesters t ON t.id=o.term WHERE x.student=r.student
   ORDER BY t.starts_on DESC LIMIT 1),
  (SELECT id FROM semesters WHERE starts_on<=CURRENT_DATE AND ends_on>=CURRENT_DATE
   ORDER BY starts_on DESC LIMIT 1),
  (SELECT id FROM semesters ORDER BY starts_on DESC LIMIT 1)
)
WHERE semester_id IS NULL;

UPDATE support_tickets r
SET semester_id=COALESCE(
  (SELECT o.term FROM registrations x JOIN offerings o ON o.id=x.offering
   JOIN semesters t ON t.id=o.term WHERE x.student=r.student
   ORDER BY t.starts_on DESC LIMIT 1),
  (SELECT id FROM semesters WHERE starts_on<=CURRENT_DATE AND ends_on>=CURRENT_DATE
   ORDER BY starts_on DESC LIMIT 1),
  (SELECT id FROM semesters ORDER BY starts_on DESC LIMIT 1)
)
WHERE semester_id IS NULL;

UPDATE theses r
SET semester_id=COALESCE(
  (SELECT o.term FROM registrations x JOIN offerings o ON o.id=x.offering
   JOIN semesters t ON t.id=o.term WHERE x.student=r.student
   ORDER BY t.starts_on DESC LIMIT 1),
  (SELECT id FROM semesters WHERE starts_on<=CURRENT_DATE AND ends_on>=CURRENT_DATE
   ORDER BY starts_on DESC LIMIT 1),
  (SELECT id FROM semesters ORDER BY starts_on DESC LIMIT 1)
)
WHERE semester_id IS NULL;

UPDATE loans r
SET semester_id=COALESCE(
  (SELECT t.id FROM semesters t WHERE r.issued BETWEEN t.starts_on AND t.ends_on
   ORDER BY t.starts_on DESC LIMIT 1),
  (SELECT o.term FROM registrations x JOIN offerings o ON o.id=x.offering
   JOIN semesters t ON t.id=o.term WHERE x.student=r.student
   ORDER BY t.starts_on DESC LIMIT 1),
  (SELECT id FROM semesters WHERE starts_on<=CURRENT_DATE AND ends_on>=CURRENT_DATE
   ORDER BY starts_on DESC LIMIT 1),
  (SELECT id FROM semesters ORDER BY starts_on DESC LIMIT 1)
)
WHERE semester_id IS NULL;

UPDATE library_reservations r
SET semester_id=COALESCE(
  (SELECT o.term FROM registrations x JOIN offerings o ON o.id=x.offering
   JOIN semesters t ON t.id=o.term WHERE x.student=r.student
   ORDER BY t.starts_on DESC LIMIT 1),
  (SELECT id FROM semesters WHERE starts_on<=CURRENT_DATE AND ends_on>=CURRENT_DATE
   ORDER BY starts_on DESC LIMIT 1),
  (SELECT id FROM semesters ORDER BY starts_on DESC LIMIT 1)
)
WHERE semester_id IS NULL;

UPDATE loan_renewal_requests r
JOIN loans l ON l.id=r.loan
SET r.semester_id=COALESCE(
  l.semester_id,
  (SELECT id FROM semesters WHERE starts_on<=CURRENT_DATE AND ends_on>=CURRENT_DATE
   ORDER BY starts_on DESC LIMIT 1),
  (SELECT id FROM semesters ORDER BY starts_on DESC LIMIT 1)
)
WHERE r.semester_id IS NULL;

UPDATE career_applications r
SET semester_id=COALESCE(
  (SELECT o.term FROM registrations x JOIN offerings o ON o.id=x.offering
   JOIN semesters t ON t.id=o.term WHERE x.student=r.student
   ORDER BY t.starts_on DESC LIMIT 1),
  (SELECT id FROM semesters WHERE starts_on<=CURRENT_DATE AND ends_on>=CURRENT_DATE
   ORDER BY starts_on DESC LIMIT 1),
  (SELECT id FROM semesters ORDER BY starts_on DESC LIMIT 1)
)
WHERE semester_id IS NULL;

-- Ensure the core demo student can explore fees and the pending verification flow.
INSERT IGNORE INTO invoices(student,label,amount,due)
SELECT u.id,'Semester portal demo fee',3200,DATE_ADD(CURRENT_DATE,INTERVAL 30 DAY)
FROM users u WHERE u.email='student@campus.test';

INSERT IGNORE INTO invoice_details(invoice,term,issued)
SELECT i.id,t.id,t.starts_on
FROM invoices i
JOIN users u ON u.id=i.student AND u.email='student@campus.test'
JOIN semesters t ON t.id=COALESCE(
  (SELECT id FROM semesters WHERE starts_on<=CURRENT_DATE AND ends_on>=CURRENT_DATE ORDER BY starts_on DESC LIMIT 1),
  (SELECT id FROM semesters ORDER BY starts_on DESC LIMIT 1)
)
WHERE i.label='Semester portal demo fee';

UPDATE invoice_details d
JOIN invoices i ON i.id=d.invoice
JOIN users u ON u.id=i.student AND u.email='student@campus.test'
JOIN semesters t ON t.id=COALESCE(
  (SELECT id FROM semesters WHERE starts_on<=CURRENT_DATE AND ends_on>=CURRENT_DATE ORDER BY starts_on DESC LIMIT 1),
  (SELECT id FROM semesters ORDER BY starts_on DESC LIMIT 1)
)
SET d.term=t.id,d.issued=t.starts_on
WHERE i.label='Semester portal demo fee';

INSERT IGNORE INTO invoice_items(invoice,label,amount)
SELECT i.id,'Semester portal fee',i.amount FROM invoices i
JOIN users u ON u.id=i.student AND u.email='student@campus.test'
WHERE i.label='Semester portal demo fee'
  AND NOT EXISTS (
    SELECT 1 FROM invoice_items x
    WHERE x.invoice=i.id AND x.label='Semester portal fee'
  );

INSERT IGNORE INTO student_payment_requests(student,invoice,semester_id,amount,method,reference,student_note)
SELECT u.id,i.id,d.term,1200,'bKash','CAMPUS-DEMO-PAYMENT-2026-01',
  'Sample pending request. No external payment was collected.'
FROM users u
JOIN invoices i ON i.student=u.id AND i.label='Semester portal demo fee'
JOIN invoice_details d ON d.invoice=i.id
WHERE u.email='student@campus.test';

-- Ensure the demo student has a thesis proposal linked to a sample semester.
INSERT IGNORE INTO theses(student,title,proposal,status,semester_id)
SELECT u.id,'Smart campus service improvement',
  'A demo proposal for reviewing milestones, feedback, and thesis progress.',
  'Submitted',
  COALESCE(
    (SELECT o.term FROM registrations r JOIN offerings o ON o.id=r.offering
     JOIN semesters t ON t.id=o.term WHERE r.student=u.id ORDER BY t.starts_on DESC LIMIT 1),
    (SELECT id FROM semesters WHERE starts_on<=CURRENT_DATE AND ends_on>=CURRENT_DATE ORDER BY starts_on DESC LIMIT 1),
    (SELECT id FROM semesters ORDER BY starts_on DESC LIMIT 1)
  )
FROM users u WHERE u.email='student@campus.test';

-- An existing published result and held class provide safe review examples.
INSERT INTO grade_review_requests(reg,student,reason)
SELECT r.id,r.student,'Demo request: please explain the published grade calculation.'
FROM registrations r
JOIN users u ON u.id=r.student AND u.email='student@campus.test'
JOIN results g ON g.reg=r.id AND g.published=1
JOIN offerings o ON o.id=r.offering
JOIN semesters s ON s.id=o.term
WHERE NOT EXISTS (
  SELECT 1 FROM grade_review_requests x
  WHERE x.student=r.student AND x.reason='Demo request: please explain the published grade calculation.'
)
ORDER BY s.starts_on DESC
LIMIT 1;

INSERT INTO attendance_correction_requests(reg,student,day,requested_status,reason)
SELECT r.id,r.student,cs.day,
  CASE WHEN COALESCE(a.present,0)=1 THEN 'Absent' ELSE 'Present' END,
  'Demo request for exploring attendance review.'
FROM registrations r
JOIN users u ON u.id=r.student AND u.email='student@campus.test'
JOIN class_sessions cs ON cs.offering=r.offering AND cs.status='Held'
LEFT JOIN attendance a ON a.reg=r.id AND a.day=cs.day
WHERE r.status='Approved'
  AND cs.day<=CURRENT_DATE
  AND NOT EXISTS (
    SELECT 1 FROM attendance_correction_requests x
    WHERE x.student=r.student AND x.reason='Demo request for exploring attendance review.'
  )
ORDER BY cs.day DESC
LIMIT 1;

INSERT INTO support_replies(ticket,author,message)
SELECT t.id,a.id,'Demo reply: your request is in the student support queue.'
FROM support_tickets t
JOIN users s ON s.id=t.student AND s.email='student@campus.test'
JOIN users a ON a.email='admin@campus.test'
WHERE t.subject='Demo portal support request'
  AND NOT EXISTS (
    SELECT 1 FROM support_replies r
    WHERE r.ticket=t.id AND r.message='Demo reply: your request is in the student support queue.'
  );

INSERT IGNORE INTO career_applications(opportunity,student,cover_note,semester_id)
SELECT o.id,s.id,'Demo application for the semester career workspace.',
  COALESCE(
    (SELECT x.term FROM registrations r JOIN offerings x ON x.id=r.offering
     JOIN semesters t ON t.id=x.term WHERE r.student=s.id ORDER BY t.starts_on DESC LIMIT 1),
    (SELECT id FROM semesters WHERE starts_on<=CURRENT_DATE AND ends_on>=CURRENT_DATE ORDER BY starts_on DESC LIMIT 1),
    (SELECT id FROM semesters ORDER BY starts_on DESC LIMIT 1)
  )
FROM career_opportunities o
JOIN users s ON s.email='student@campus.test'
WHERE o.title='Campus software engineering internship'
  AND o.status='Published'
  AND (o.deadline IS NULL OR o.deadline>=CURRENT_DATE);

-- Demo copies show both a pending reservation and a renewal request.
INSERT IGNORE INTO books(code,title,author,copies)
VALUES ('DEMO-RESERVE-26','Semester Portal Reservation Demo','Campus Library Demo',1),
       ('DEMO-RENEW-26','Semester Portal Renewal Demo','Campus Library Demo',1);
INSERT IGNORE INTO book_copies(book,accession)
SELECT id,CONCAT(code,'-COPY-1') FROM books WHERE code IN ('DEMO-RESERVE-26','DEMO-RENEW-26');

INSERT INTO loans(book,student,issued,due,semester_id)
SELECT b.id,s.id,CURRENT_DATE,DATE_ADD(CURRENT_DATE,INTERVAL 7 DAY),
  COALESCE(
    (SELECT id FROM semesters WHERE starts_on<=CURRENT_DATE AND ends_on>=CURRENT_DATE ORDER BY starts_on DESC LIMIT 1),
    (SELECT id FROM semesters ORDER BY starts_on DESC LIMIT 1)
  )
FROM books b
JOIN users s ON s.email='student@campus.test'
WHERE b.code='DEMO-RENEW-26'
  AND NOT EXISTS (SELECT 1 FROM loans l WHERE l.book=b.id AND l.student=s.id AND l.returned IS NULL);

INSERT IGNORE INTO loan_copies(loan,copy_id)
SELECT l.id,c.id FROM loans l
JOIN books b ON b.id=l.book AND b.code='DEMO-RENEW-26'
JOIN users s ON s.id=l.student AND s.email='student@campus.test'
JOIN book_copies c ON c.book=b.id
WHERE NOT EXISTS (SELECT 1 FROM loan_copies x WHERE x.loan=l.id);

INSERT INTO loans(book,student,issued,due,semester_id)
SELECT b.id,s.id,CURRENT_DATE,DATE_ADD(CURRENT_DATE,INTERVAL 7 DAY),
  COALESCE(
    (SELECT id FROM semesters WHERE starts_on<=CURRENT_DATE AND ends_on>=CURRENT_DATE ORDER BY starts_on DESC LIMIT 1),
    (SELECT id FROM semesters ORDER BY starts_on DESC LIMIT 1)
  )
FROM books b
JOIN users s ON s.email='student01@demo.campus.test'
WHERE b.code='DEMO-RESERVE-26'
  AND NOT EXISTS (SELECT 1 FROM loans l WHERE l.book=b.id AND l.student=s.id AND l.returned IS NULL);

INSERT IGNORE INTO loan_copies(loan,copy_id)
SELECT l.id,c.id FROM loans l
JOIN books b ON b.id=l.book AND b.code='DEMO-RESERVE-26'
JOIN users s ON s.id=l.student AND s.email='student01@demo.campus.test'
JOIN book_copies c ON c.book=b.id
WHERE NOT EXISTS (SELECT 1 FROM loan_copies x WHERE x.loan=l.id);

INSERT INTO loan_renewal_requests(loan,student,requested_due,semester_id)
SELECT l.id,l.student,DATE_ADD(l.due,INTERVAL 7 DAY),l.semester_id
FROM loans l JOIN books b ON b.id=l.book AND b.code='DEMO-RENEW-26'
JOIN users u ON u.id=l.student AND u.email='student@campus.test'
WHERE l.returned IS NULL
  AND NOT EXISTS (SELECT 1 FROM loan_renewal_requests r WHERE r.loan=l.id AND r.status IN ('Pending','Approved'));

INSERT INTO library_reservations(book,student,semester_id)
SELECT b.id,u.id,
  COALESCE(
    (SELECT id FROM semesters WHERE starts_on<=CURRENT_DATE AND ends_on>=CURRENT_DATE ORDER BY starts_on DESC LIMIT 1),
    (SELECT id FROM semesters ORDER BY starts_on DESC LIMIT 1)
  )
FROM books b JOIN users u ON u.email='student@campus.test'
WHERE b.code='DEMO-RESERVE-26'
  AND NOT EXISTS (SELECT 1 FROM library_reservations r WHERE r.book=b.id AND r.student=u.id AND r.status IN ('Pending','Ready'));

DELIMITER ;
-- Legacy demo seed complete; the current student demonstration follows.

-- =====================================================================
-- @campus-section student-demo
-- 6. Coherent local demonstration: 100 students, 100 courses and eight semesters.
-- These are explicitly sample academic records, not university production policies.
-- This release seeds once; normal local startup never recreates completed requests.
-- =====================================================================
DELIMITER ;
DELIMITER $$
DROP PROCEDURE IF EXISTS seed_campus_student_demo_100$$
CREATE PROCEDURE seed_campus_student_demo_100()
seed_100: BEGIN
 DECLARE v_program INT; DECLARE v_department INT; DECLARE v_batch VARCHAR(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
 DECLARE v_admin INT; DECLARE v_teacher INT; DECLARE v_advisor INT; DECLARE v_librarian INT;
 DECLARE v_core INT; DECLARE v_student INT; DECLARE v_year INT; DECLARE v_term INT;
 DECLARE v_course INT; DECLARE v_offer INT; DECLARE v_reg INT; DECLARE v_previous INT;
 DECLARE v_room INT; DECLARE v_book INT; DECLARE v_copy INT; DECLARE v_loan INT;
 DECLARE v_invoice INT; DECLARE v_receipt INT; DECLARE v_ticket INT; DECLARE v_period INT;
 DECLARE v_material INT; DECLARE v_curriculum INT; DECLARE v_assessment INT;
 DECLARE v_i INT DEFAULT 1; DECLARE v_s INT; DECLARE v_j INT; DECLARE v_k INT;
 DECLARE v_start DATE; DECLARE v_end DATE; DECLARE v_day DATE; DECLARE v_current INT;
 DECLARE v_mark DECIMAL(5,2); DECLARE v_points DECIMAL(3,2); DECLARE v_letter VARCHAR(12) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
 DECLARE v_name VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci; DECLARE v_title VARCHAR(140) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci; DECLARE v_email VARCHAR(180) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
 DECLARE v_hash VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci; DECLARE v_pdf LONGBLOB; DECLARE v_attempt VARCHAR(16) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
 DECLARE EXIT HANDLER FOR SQLEXCEPTION BEGIN ROLLBACK; RESIGNAL; END;

 IF EXISTS(SELECT 1 FROM release_seeds WHERE version='student-demo-100-eight-v1') THEN LEAVE seed_100; END IF;
 SELECT id INTO v_core FROM users WHERE email='student@campus.test' LIMIT 1;
 IF v_core IS NULL THEN LEAVE seed_100; END IF;
 SELECT program_id,batch INTO v_program,v_batch FROM students WHERE user_id=v_core;
 SELECT department_id INTO v_department FROM programs WHERE id=v_program;
 SELECT id INTO v_admin FROM users WHERE email='admin@campus.test' LIMIT 1;
 SELECT id INTO v_teacher FROM users WHERE email='teacher@campus.test' LIMIT 1;
 SELECT id INTO v_advisor FROM users WHERE email='advisor@campus.test' LIMIT 1;
 SELECT id INTO v_librarian FROM users WHERE email='librarian@campus.test' LIMIT 1;
 IF v_program IS NULL OR v_admin IS NULL OR v_teacher IS NULL OR v_advisor IS NULL OR v_librarian IS NULL THEN
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='The local 100-student demo requires the core seeded university accounts.';
 END IF;
 SET v_hash=COALESCE(@campus_demo_password_hash,(SELECT password_hash FROM users WHERE id=v_core));
 SET v_pdf=UNHEX('255044462d312e340a312030206f626a0a3c3c202f54797065202f436174616c6f67202f5061676573203220302052203e3e0a656e646f626a0a322030206f626a0a3c3c202f54797065202f5061676573202f4b696473205b33203020525d202f436f756e742031203e3e0a656e646f626a0a332030206f626a0a3c3c202f54797065202f50616765202f506172656e74203220302052202f4d65646961426f78205b30203020353935203834325d202f5265736f7572636573203c3c202f466f6e74203c3c202f4631203420302052203e3e203e3e202f436f6e74656e7473203520302052203e3e0a656e646f626a0a342030206f626a0a3c3c202f54797065202f466f6e74202f53756274797065202f5479706531202f42617365466f6e74202f48656c766574696361203e3e0a656e646f626a0a352030206f626a0a3c3c202f4c656e677468203630203e3e0a73747265616d0a4254202f463120313420546620343020373630205464202843616d707573204465736b2064656d6f6e7374726174696f6e205044462920546a2045540a656e6473747265616d0a656e646f626a0a787265660a3020360a303030303030303030302036353533352066200a30303030303030303039203030303030206e200a30303030303030303538203030303030206e200a30303030303030313135203030303030206e200a30303030303030323431203030303030206e200a30303030303030333131203030303030206e200a747261696c65720a3c3c202f53697a652036202f526f6f74203120302052203e3e0a7374617274787265660a3432310a2525454f46');
 START TRANSACTION;
 SELECT id FROM workflow_lock WHERE id=1 FOR UPDATE;

 INSERT IGNORE INTO academic_years(code,name,starts_on,ends_on) VALUES
 ('STUDY-2024','Demo study year 1','2024-07-01','2025-06-30'),
 ('STUDY-2025','Demo study year 2','2025-07-01','2026-06-30'),
 ('STUDY-2026','Demo study year 3','2026-07-01','2027-06-30'),
 ('STUDY-2027','Demo study year 4','2027-07-01','2028-06-30');
 SET v_s=1;
 WHILE v_s<=8 DO
  SET v_start=DATE_ADD('2024-07-01',INTERVAL ((v_s-1)*6) MONTH);
  SET v_end=DATE_SUB(DATE_ADD(v_start,INTERVAL 6 MONTH),INTERVAL 1 DAY);
  SELECT id INTO v_year FROM academic_years WHERE code=CONCAT('STUDY-',YEAR(DATE_SUB(v_start,INTERVAL IF(MONTH(v_start)=1,6,0) MONTH)));
  INSERT IGNORE INTO semesters(code,name,year_id,starts_on,ends_on,opens_on,closes_on,drop_on,active)
    VALUES(CONCAT('STUDY-S',v_s),CONCAT('Semester ',v_s),v_year,v_start,v_end,v_start,v_end,v_end,1);
  SELECT id INTO v_term FROM semesters WHERE code=CONCAT('STUDY-S',v_s);
  INSERT IGNORE INTO study_plan_semesters(program,batch,semester_number,term) VALUES(v_program,v_batch,v_s,v_term);
  SET v_s=v_s+1;
 END WHILE;
 SELECT term INTO v_current FROM study_plan_semesters WHERE program=v_program AND batch=v_batch AND semester_number=5;
 INSERT IGNORE INTO rooms(name,capacity,kind) VALUES('Demo CSE Lecture Hall',160,'Classroom');
 SELECT id INTO v_room FROM rooms WHERE name='Demo CSE Lecture Hall';
 INSERT IGNORE INTO room_details(room,code,building,department,active) VALUES(v_room,'STUDY-CSE-HALL','Academic Building',v_department,1);
 INSERT IGNORE INTO courses(code,name,department_id,credits) VALUES
  ('STU001','Introduction to Programming',v_department,3),
  ('STU002','Programming Laboratory',v_department,3),
  ('STU003','Discrete Mathematics',v_department,3),
  ('STU004','Calculus I',v_department,3),
  ('STU005','English Communication',v_department,3),
  ('STU006','Physics for Computing',v_department,3),
  ('STU007','Physics Laboratory',v_department,3),
  ('STU008','Digital Logic Design',v_department,3),
  ('STU009','Digital Logic Laboratory',v_department,3),
  ('STU010','Computer Fundamentals',v_department,3),
  ('STU011','Academic Writing',v_department,3),
  ('STU012','Linear Algebra',v_department,3),
  ('STU013','Problem Solving Workshop',v_department,3),
  ('STU014','Object Oriented Programming',v_department,3),
  ('STU015','Object Oriented Programming Laboratory',v_department,3),
  ('STU016','Data Structures',v_department,3),
  ('STU017','Data Structures Laboratory',v_department,3),
  ('STU018','Calculus II',v_department,3),
  ('STU019','Probability and Statistics',v_department,3),
  ('STU020','Electronic Circuits',v_department,3),
  ('STU021','Electronic Circuits Laboratory',v_department,3),
  ('STU022','Bangladesh Studies',v_department,3),
  ('STU023','Technical Communication',v_department,3),
  ('STU024','Numerical Methods',v_department,3),
  ('STU025','Numerical Methods Laboratory',v_department,3),
  ('STU026','Algorithm Design',v_department,3),
  ('STU027','Algorithms Laboratory',v_department,3),
  ('STU028','Database Management Systems',v_department,3),
  ('STU029','Database Laboratory',v_department,3),
  ('STU030','Computer Architecture',v_department,3),
  ('STU031','Theory of Computation',v_department,3),
  ('STU032','Software Engineering',v_department,3),
  ('STU033','Software Engineering Laboratory',v_department,3),
  ('STU034','Signals and Systems',v_department,3),
  ('STU035','Signals Laboratory',v_department,3),
  ('STU036','Professional Ethics',v_department,3),
  ('STU037','Web Development',v_department,3),
  ('STU038','Web Development Laboratory',v_department,3),
  ('STU039','Operating Systems',v_department,3),
  ('STU040','Operating Systems Laboratory',v_department,3),
  ('STU041','Computer Networks',v_department,3),
  ('STU042','Computer Networks Laboratory',v_department,3),
  ('STU043','Microprocessors',v_department,3),
  ('STU044','Microprocessors Laboratory',v_department,3),
  ('STU045','System Analysis and Design',v_department,3),
  ('STU046','System Analysis Laboratory',v_department,3),
  ('STU047','Human Computer Interaction',v_department,3),
  ('STU048','User Interface Laboratory',v_department,3),
  ('STU049','Applied Statistics',v_department,3),
  ('STU050','Research Methods',v_department,3),
  ('STU051','Advanced Database Systems',v_department,3),
  ('STU052','Advanced Database Laboratory',v_department,3),
  ('STU053','Internet Programming',v_department,3),
  ('STU054','Internet Programming Laboratory',v_department,3),
  ('STU055','Information Security',v_department,3),
  ('STU056','Information Security Laboratory',v_department,3),
  ('STU057','Compiler Design',v_department,3),
  ('STU058','Compiler Laboratory',v_department,3),
  ('STU059','Embedded Systems',v_department,3),
  ('STU060','Embedded Systems Laboratory',v_department,3),
  ('STU061','Software Quality Assurance',v_department,3),
  ('STU062','Software Testing Laboratory',v_department,3),
  ('STU063','Project Management',v_department,3),
  ('STU064','Distributed Systems',v_department,3),
  ('STU065','Distributed Systems Laboratory',v_department,3),
  ('STU066','Mobile Application Development',v_department,3),
  ('STU067','Mobile Application Laboratory',v_department,3),
  ('STU068','Computer Graphics',v_department,3),
  ('STU069','Computer Graphics Laboratory',v_department,3),
  ('STU070','Digital Image Processing',v_department,3),
  ('STU071','Image Processing Laboratory',v_department,3),
  ('STU072','Data Communication',v_department,3),
  ('STU073','Data Communication Laboratory',v_department,3),
  ('STU074','IT Service Management',v_department,3),
  ('STU075','Requirements Engineering',v_department,3),
  ('STU076','Cloud Computing Foundations',v_department,3),
  ('STU077','Cloud Computing Laboratory',v_department,3),
  ('STU078','Network Administration',v_department,3),
  ('STU079','Network Administration Laboratory',v_department,3),
  ('STU080','Database Administration',v_department,3),
  ('STU081','Database Administration Laboratory',v_department,3),
  ('STU082','Parallel Computing',v_department,3),
  ('STU083','Parallel Computing Laboratory',v_department,3),
  ('STU084','Multimedia Systems',v_department,3),
  ('STU085','Multimedia Laboratory',v_department,3),
  ('STU086','Cryptography',v_department,3),
  ('STU087','Cryptography Laboratory',v_department,3),
  ('STU088','Enterprise Application Development',v_department,3),
  ('STU089','Enterprise Application Laboratory',v_department,3),
  ('STU090','Advanced Software Architecture',v_department,3),
  ('STU091','Advanced Architecture Laboratory',v_department,3),
  ('STU092','Information Systems Management',v_department,3),
  ('STU093','Business Process Management',v_department,3),
  ('STU094','Technology Entrepreneurship',v_department,3),
  ('STU095','Technical Documentation',v_department,3),
  ('STU096','Engineering Economics',v_department,3),
  ('STU097','Operations Research',v_department,3),
  ('STU098','Operations Research Laboratory',v_department,3),
  ('STU099','Computational Mathematics',v_department,3),
  ('STU100','Software Maintenance',v_department,3);
 SET v_i=1;
 WHILE v_i<=100 DO
  SET v_s=FLOOR((v_i-1)*8/100)+1;
  SELECT term INTO v_term FROM study_plan_semesters WHERE program=v_program AND batch=v_batch AND semester_number=v_s;
  SELECT id,name INTO v_course,v_title FROM courses WHERE code=CONCAT('STU',LPAD(v_i,3,'0'));
  SELECT starts_on,ends_on INTO v_start,v_end FROM semesters WHERE id=v_term;
  INSERT IGNORE INTO course_descriptions(course,description) VALUES(v_course,CONCAT('Sample syllabus for ',v_title,'. Learning outcomes, weekly study topics and assessment guidance are provided for the local demonstration.'));
  INSERT IGNORE INTO offerings(course,term,teacher,program,batch,section,capacity,kind) VALUES(v_course,v_term,v_teacher,v_program,v_batch,'A',160,'Classroom');
  SELECT id INTO v_offer FROM offerings WHERE course=v_course AND term=v_term AND section='A';
  INSERT IGNORE INTO section_details(offering,status) VALUES(v_offer,'Active');
  INSERT IGNORE INTO marking_policy(offering,coursework_weight) VALUES(v_offer,40);
  SET v_k=v_i-CEIL((v_s-1)*100/8);
  INSERT IGNORE INTO timetable(offering,room,slot,published) VALUES(v_offer,v_room,MOD((v_k-1)*6,25)+1,1);
  INSERT IGNORE INTO assessments(offering,title,category,maximum,weight,due) VALUES(v_offer,'Semester coursework','Coursework',100,40,DATE_SUB(v_end,INTERVAL 30 DAY));
  SET v_j=0;
  WHILE v_j<4 DO
   SET v_day=DATE_ADD(v_start,INTERVAL (14+v_j*7) DAY);
   INSERT IGNORE INTO class_sessions(offering,day,status,actor) VALUES(v_offer,v_day,IF(v_s<=5,'Held','Planned'),v_teacher);
   SET v_j=v_j+1;
  END WHILE;
  INSERT INTO materials(offering,title,url) VALUES(v_offer,CONCAT(v_title,' - sample syllabus'),'');
  SET v_material=LAST_INSERT_ID();
  INSERT INTO protected_material_files(material,kind,filename,document,uploaded_by) VALUES(v_material,IF(MOD(v_i,3)=0,'Notes','Syllabus'),CONCAT('study-',LPAD(v_i,3,'0'),'.pdf'),v_pdf,v_teacher);
  INSERT IGNORE INTO exam_schedules(offering,title,exam_type,exam_date,starts_at,ends_at,room,state,created_by) VALUES(v_offer,CONCAT(v_title,' final exam'),'Final',DATE_SUB(v_end,INTERVAL (1+MOD(v_i,20)) DAY),'09:00:00','11:00:00',v_room,'Published',v_admin);
  INSERT IGNORE INTO course_evaluation_periods(offering,opens_at,closes_at,created_by) VALUES(v_offer,CONCAT(DATE_SUB(v_end,INTERVAL 60 DAY),' 00:00:00'),CONCAT(DATE_ADD(v_end,INTERVAL 15 DAY),' 23:59:59'),v_admin);
  INSERT INTO notices(title,body,audience,target,author) VALUES(CONCAT('Semester ',v_s,': ',v_title,' study update'),CONCAT('Sample announcement: review the syllabus, class timetable and assessment dates for ',v_title,'.'),IF(MOD(v_i,4)=0,'Department','Semester'),IF(MOD(v_i,4)=0,v_department,v_term),v_admin);
  SET v_k=LAST_INSERT_ID();
  INSERT INTO notice_details(notice,state,starts,ends) VALUES(v_k,'Published',v_start,DATE_ADD(v_end,INTERVAL 30 DAY));
  INSERT IGNORE INTO books(code,title,author,copies) VALUES(CONCAT('STUDY-B',LPAD(v_i,3,'0')),CONCAT(v_title,' Handbook'),CONCAT(ELT(MOD(v_i-1,10)+1,'Amina Rahman','Nadia Karim','Farhan Ahmed','Rafi Hasan','Sami Islam','Tasnim Akter','Nabila Sultana','Arif Chowdhury','Ishrat Jahan','Fahim Hossain'),' (Demo Edition)'),3);
  SELECT id INTO v_book FROM books WHERE code=CONCAT('STUDY-B',LPAD(v_i,3,'0'));
  SET v_j=1; WHILE v_j<=3 DO
   INSERT IGNORE INTO book_copies(book,accession) VALUES(v_book,CONCAT('STUDY-B',LPAD(v_i,3,'0'),'-',v_j));
   SET v_j=v_j+1;
  END WHILE;
  INSERT IGNORE INTO book_editions(book,isbn,category,edition,publisher,published_year) VALUES(v_book,CONCAT('978-00-',LPAD(v_i,6,'0')),'Computer Science','Sample first edition','Campus Demo Press',2026);
  SET v_i=v_i+1;
 END WHILE;
 -- Repeat offerings use the same course identity, not duplicate academic courses.
 SET v_i=1; WHILE v_i<=2 DO
  SELECT id,name INTO v_course,v_title FROM courses WHERE code=CONCAT('STU',LPAD(v_i,3,'0'));
  INSERT IGNORE INTO offerings(course,term,teacher,program,batch,section,capacity,kind) VALUES(v_course,v_current,v_teacher,v_program,v_batch,'A',160,'Classroom');
  SELECT id INTO v_offer FROM offerings WHERE course=v_course AND term=v_current AND section='A';
  INSERT IGNORE INTO section_details(offering,status) VALUES(v_offer,'Active');
  INSERT IGNORE INTO marking_policy(offering,coursework_weight) VALUES(v_offer,40);
  INSERT IGNORE INTO timetable(offering,room,slot,published) VALUES(v_offer,v_room,25+v_i,1);
  INSERT INTO materials(offering,title,url) VALUES(v_offer,CONCAT(v_title,' - repeat course study guide'),'');
  SET v_material=LAST_INSERT_ID();
  INSERT INTO protected_material_files(material,kind,filename,document,uploaded_by) VALUES(v_material,'Notes',CONCAT('study-repeat-',v_i,'.pdf'),v_pdf,v_teacher);
  SET v_i=v_i+1;
 END WHILE;
 -- All mapped courses are sample curriculum entries; existing real curriculum versions are never replaced.
 INSERT IGNORE INTO program_curricula(program,batch,version,total_credits,approved,created_by) VALUES(v_program,v_batch,'Demo CSE 8-semester curriculum (sample)',(SELECT credits FROM programs WHERE id=v_program),IF(EXISTS(SELECT 1 FROM program_curricula c WHERE c.program=v_program AND c.batch=v_batch AND c.approved=1),0,1),v_admin);
 SELECT id INTO v_curriculum FROM program_curricula WHERE program=v_program AND batch=v_batch AND version='Demo CSE 8-semester curriculum (sample)';
 INSERT IGNORE INTO curriculum_requirements(curriculum,course,minimum_points,required)
 SELECT v_curriculum,id,2,CAST(SUBSTRING(code,4) AS UNSIGNED)<=48 FROM courses WHERE code REGEXP '^STU[0-9]{3}$';

 SET v_i=0;
 WHILE v_i<=100 DO
  IF v_i=0 THEN SET v_student=v_core; ELSE
   SET v_email=CONCAT('student',LPAD(v_i,3,'0'),'@demo.campus.test');
   SET v_name=CONCAT(ELT(MOD(v_i-1,20)+1,'Amina','Rafi','Nabila','Sami','Tasnim','Arif','Ishrat','Farhan','Nadia','Fahim','Sumaiya','Tanvir','Maliha','Saif','Nusrat','Raihan','Sadika','Hasib','Anika','Rakib'),' ',ELT(MOD(FLOOR((v_i-1)/20),5)+1,'Rahman','Hasan','Karim','Islam','Ahmed'));
   INSERT IGNORE INTO users(email,name,password_hash,role,active) VALUES(v_email,v_name,v_hash,'STUDENT',1);
   SELECT id INTO v_student FROM users WHERE email=v_email;
   INSERT IGNORE INTO students(user_id,student_no,program_id,batch,status) VALUES(v_student,CONCAT('2026-DEMO-',LPAD(v_i,3,'0')),v_program,v_batch,'ACTIVE');
  END IF;
  INSERT IGNORE INTO student_profiles(student,date_of_birth,phone,present_address,permanent_address,guardian_name,guardian_phone,emergency_name,emergency_phone)
   VALUES(v_student,DATE_ADD('2003-01-01',INTERVAL MOD(v_i*17,700) DAY),CONCAT('017',LPAD(v_i,8,'0')),CONCAT('Demo student residence ',v_i,', Dhaka'),CONCAT('Sample home address ',v_i,', Bangladesh'),CONCAT('Guardian of demo student ',v_i),CONCAT('018',LPAD(v_i,8,'0')),CONCAT('Emergency contact ',v_i),CONCAT('019',LPAD(v_i,8,'0')));
  INSERT IGNORE INTO notification_preferences(user_id) VALUES(v_student);
  INSERT IGNORE INTO advising(student,advisor) VALUES(v_student,v_advisor);
  INSERT IGNORE INTO student_details(student,admission) SELECT v_student,term FROM study_plan_semesters WHERE program=v_program AND batch=v_batch AND semester_number=1;
  INSERT INTO advisor_history(student,advisor,effective,actor) VALUES(v_student,v_advisor,'2024-07-01',v_admin);
  INSERT IGNORE INTO university_email_accounts(student,address,status,updated_by) VALUES(v_student,CONCAT('student',LPAD(v_i,3,'0'),'@students.campus.test'),'Active',v_admin);
  INSERT INTO profile_update_requests(student,changes_json,reason,status,reviewer,review_note,reviewed_at)
   VALUES(v_student,JSON_OBJECT('guardian_name',CONCAT('Guardian of demo student ',v_i)),'Sample guardian record review',IF(v_i=0,'Approved','Pending'),IF(v_i=0,v_admin,NULL),IF(v_i=0,'Sample request already matches the displayed record.',NULL),IF(v_i=0,NOW(),NULL));
  SET v_s=1;
  WHILE v_s<=8 DO
   SELECT term INTO v_term FROM study_plan_semesters WHERE program=v_program AND batch=v_batch AND semester_number=v_s;
   SELECT starts_on,ends_on INTO v_start,v_end FROM semesters WHERE id=v_term;
   IF v_s<=5 THEN
    SET v_j=0;
    WHILE v_j<4 DO
     SET v_k=CEIL((v_s-1)*100/8)+1+v_j;
     SELECT id INTO v_course FROM courses WHERE code=CONCAT('STU',LPAD(v_k,3,'0'));
     SELECT id INTO v_offer FROM offerings WHERE course=v_course AND term=v_term AND section='A';
     INSERT IGNORE INTO registrations(student,offering,status) VALUES(v_student,v_offer,'Approved');
     SELECT id INTO v_reg FROM registrations WHERE student=v_student AND offering=v_offer;
     INSERT IGNORE INTO registration_details(reg,attempt_type) VALUES(v_reg,'Regular');
     INSERT INTO registration_events(reg,actor,state,comment_text) VALUES(v_reg,v_advisor,'Approved','Demo eight-semester course enrollment');
     IF v_s<5 THEN
      SET v_mark=IF(v_s=1 AND v_j=0,30,55+MOD(v_i*3+v_s*7+v_j*4,35));
      SELECT letter,points INTO v_letter,v_points FROM grade_bands WHERE program=v_program AND minimum<=v_mark ORDER BY minimum DESC LIMIT 1;
      INSERT IGNORE INTO results(reg,assessment,exam,published) VALUES(v_reg,v_mark,v_mark,1);
      INSERT IGNORE INTO grade_publications(reg,letter,points,mark,state,actor) VALUES(v_reg,v_letter,v_points,v_mark,'Locked',v_teacher);
      SELECT id INTO v_assessment FROM assessments WHERE offering=v_offer AND title='Semester coursework';
      INSERT IGNORE INTO assessment_marks(assessment_id,reg,mark,actor) VALUES(v_assessment,v_reg,v_mark,v_teacher);
     END IF;
     SET v_k=0; WHILE v_k<4 DO
      SET v_day=DATE_ADD(v_start,INTERVAL (14+v_k*7) DAY);
      INSERT IGNORE INTO attendance(reg,day,present) VALUES(v_reg,v_day,IF(MOD(v_i+v_k+v_j,7)=0,0,1));
      INSERT IGNORE INTO attendance_status(reg,day,status,actor) VALUES(v_reg,v_day,IF(MOD(v_i+v_k+v_j,7)=0,'Absent','Present'),v_teacher);
      SET v_k=v_k+1;
     END WHILE;
     SET v_j=v_j+1;
    END WHILE;
   END IF;
   INSERT IGNORE INTO invoices(student,label,amount,due) VALUES(v_student,CONCAT('Demo Semester ',v_s,' tuition and registration'),13500,DATE_ADD(v_start,INTERVAL 30 DAY));
   SELECT id INTO v_invoice FROM invoices WHERE student=v_student AND label=CONCAT('Demo Semester ',v_s,' tuition and registration');
   INSERT IGNORE INTO invoice_details(invoice,term,issued) VALUES(v_invoice,v_term,LEAST(v_start,CURRENT_DATE));
   INSERT INTO invoice_items(invoice,label,amount) VALUES(v_invoice,'Tuition fee',12000),(v_invoice,'Semester registration',1500);
   IF v_s<=5 THEN
    INSERT IGNORE INTO receipts(invoice,amount,kind,reference) VALUES(v_invoice,IF(v_s<5,13500,4500),'Payment',CONCAT('STUDY-',LPAD(v_i,3,'0'),'-S',v_s));
    SELECT id INTO v_receipt FROM receipts WHERE reference=CONCAT('STUDY-',LPAD(v_i,3,'0'),'-S',v_s);
    INSERT IGNORE INTO receipt_details(receipt,state,method,actor) VALUES(v_receipt,'Valid','Bank transfer',v_admin);
   END IF;
   IF v_s=5 THEN
    INSERT IGNORE INTO student_payment_requests(student,invoice,semester_id,amount,method,reference,student_note) VALUES(v_student,v_invoice,v_term,1500,'Bank transfer',CONCAT('STUDY-PENDING-',LPAD(v_i,3,'0')),'Sample payment reference awaiting Accounts verification; not a confirmed payment.');
   END IF;
   SET v_s=v_s+1;
  END WHILE;
  IF v_i>0 THEN
   SET v_k=IF(MOD(v_i,2)=0,1,2); SET v_attempt=IF(v_k=1,'Retake','Recourse');
   SELECT id INTO v_course FROM courses WHERE code=CONCAT('STU',LPAD(v_k,3,'0'));
   SELECT id INTO v_offer FROM offerings WHERE course=v_course AND term=v_current AND section='A';
   SELECT r.id INTO v_previous FROM registrations r JOIN offerings o ON o.id=r.offering JOIN study_plan_semesters p ON p.term=o.term AND p.program=v_program AND p.batch=v_batch WHERE r.student=v_student AND o.course=v_course AND p.semester_number=1;
   INSERT IGNORE INTO registrations(student,offering,status) VALUES(v_student,v_offer,'Approved');
   SELECT id INTO v_reg FROM registrations WHERE student=v_student AND offering=v_offer;
   INSERT IGNORE INTO registration_details(reg,attempt_type,previous_reg) VALUES(v_reg,v_attempt,v_previous);
  END IF;
  SELECT r.id INTO v_reg FROM registrations r JOIN offerings o ON o.id=r.offering JOIN courses c ON c.id=o.course WHERE r.student=v_student AND o.term=v_current AND c.code='STU051';
  SELECT starts_on INTO v_start FROM semesters WHERE id=v_current;
  INSERT INTO attendance_correction_requests(reg,student,day,requested_status,reason) VALUES(v_reg,v_student,DATE_ADD(v_start,INTERVAL 14 DAY),'Present','Sample request to verify the recorded attendance.');
  SELECT r.id INTO v_previous FROM registrations r JOIN offerings o ON o.id=r.offering JOIN courses c ON c.id=o.course JOIN study_plan_semesters p ON p.term=o.term AND p.program=v_program AND p.batch=v_batch WHERE r.student=v_student AND c.code='STU001' AND p.semester_number=1;
  INSERT INTO grade_review_requests(reg,student,reason) VALUES(v_previous,v_student,'Sample request for feedback on the unsuccessful first attempt.');
  INSERT INTO student_document_requests(student,document_type,purpose,semester_id,status) VALUES(v_student,'Enrollment certificate','Sample semester enrollment confirmation',v_current,'Pending');
  INSERT INTO support_tickets(student,category,subject,description,status,assigned_to,semester_id) VALUES(v_student,'Academic',CONCAT('Semester 5 course guidance - demo ',v_i),'Sample support request about selecting a course or understanding semester services.','In progress',v_admin,v_current);
  SET v_ticket=LAST_INSERT_ID();
  INSERT INTO support_replies(ticket,author,message) VALUES(v_ticket,v_admin,'Your demo request is in review. You can manage courses from My Semester and view published records from Results.');
  INSERT INTO advising_meetings(student,advisor,requested_at,subject,message,status,review_note,reviewed_at)
   VALUES(v_student,v_advisor,CONCAT(IF(MOD(v_i,4)=0,DATE_ADD('2026-11-01',INTERVAL MOD(v_i,25) DAY),DATE_ADD('2026-12-01',INTERVAL MOD(v_i,25) DAY)),' ',LPAD(9+MOD(FLOOR(v_i/25),4),2,'0'),':00:00'),'Semester 5 course planning','Sample request to discuss study progress and course choices.',IF(MOD(v_i,4)=0,'Completed',IF(MOD(v_i,3)=0,'Accepted','Pending')),'Demo advising record',NOW());
  SELECT p.id INTO v_period FROM course_evaluation_periods p JOIN offerings o ON o.id=p.offering JOIN courses c ON c.id=o.course WHERE c.code='STU039' AND o.term=(SELECT term FROM study_plan_semesters WHERE program=v_program AND batch=v_batch AND semester_number=4);
  IF v_i>0 THEN
   INSERT IGNORE INTO course_evaluation_responses(period_id,student,teacher_rating,course_rating,comment_text) VALUES(v_period,v_student,3+MOD(v_i,3),3+MOD(v_i+1,3),'Sample confidential feedback for a completed semester course.');
  END IF;
  SELECT id INTO v_book FROM books WHERE code=CONCAT('STUDY-B',LPAD(GREATEST(v_i,1),3,'0'));
  SELECT id INTO v_copy FROM book_copies WHERE book=v_book AND accession=CONCAT('STUDY-B',LPAD(GREATEST(v_i,1),3,'0'),'-',IF(v_i=0,2,1));
  INSERT INTO loans(book,student,issued,due,returned,fine,semester_id) VALUES(v_book,v_student,DATE_SUB(CURRENT_DATE,INTERVAL 14 DAY),IF(MOD(v_i,10)=0,DATE_SUB(CURRENT_DATE,INTERVAL 3 DAY),DATE_ADD(CURRENT_DATE,INTERVAL 7 DAY)),IF(MOD(v_i,5)=0,DATE_SUB(CURRENT_DATE,INTERVAL 1 DAY),NULL),IF(MOD(v_i,5)=0,10,0),v_current);
  SET v_loan=LAST_INSERT_ID();
  INSERT INTO loan_copies(loan,copy_id) VALUES(v_loan,v_copy);
  INSERT INTO fine_events(loan,actor,status,amount,reason) VALUES(v_loan,v_librarian,IF(MOD(v_i,5)=0,'Paid','Waived'),IF(MOD(v_i,5)=0,10,0),'Sample circulation review record');
  INSERT INTO loan_renewal_requests(loan,student,requested_due,status,reviewed_by,review_reason,semester_id) SELECT v_loan,v_student,DATE_ADD(due,INTERVAL 7 DAY),IF(returned IS NULL,'Pending','Rejected'),IF(returned IS NULL,NULL,v_librarian),IF(returned IS NULL,NULL,'This sample loan was already returned.'),v_current FROM loans WHERE id=v_loan;
  SELECT id INTO v_book FROM books WHERE code=CONCAT('STUDY-B',LPAD(MOD(v_i+10,100)+1,3,'0'));
  INSERT INTO library_reservations(book,student,semester_id) VALUES(v_book,v_student,v_current);
  INSERT INTO notifications(recipient,message) VALUES(v_student,'Semester 5 courses, fee information and class materials are available in your student portal.'),(v_student,'Your sample payment request is pending Accounts verification.'),(v_student,'Review your upcoming academic advising request from Campus Services.');
  SET v_i=v_i+1;
 END WHILE;
 -- A dropped choice demonstrates submitting a new enrollment request.
 SELECT id INTO v_course FROM courses WHERE code='STU056';
 SELECT id INTO v_offer FROM offerings WHERE course=v_course AND term=v_current AND section='A';
 INSERT IGNORE INTO registrations(student,offering,status) VALUES(v_core,v_offer,'Dropped');
 SELECT id INTO v_reg FROM registrations WHERE student=v_core AND offering=v_offer;
 INSERT IGNORE INTO registration_details(reg,attempt_type) VALUES(v_reg,'Regular');
 INSERT IGNORE INTO university_email_policy(id,recovery_url,instructions,updated_by) VALUES(1,NULL,'Local demo addresses use the reserved .test domain and do not create real mailboxes. Contact Helpdesk for institution-approved email recovery instructions.',v_admin);
 INSERT INTO audit_logs(actor_id,action,resource,record_id) VALUES(v_admin,'SEED_STUDENT_DEMO_100','demo',v_core);
 INSERT INTO release_seeds(version) VALUES('student-demo-100-eight-v1');
 COMMIT;
END$$
CALL seed_campus_student_demo_100()$$
DROP PROCEDURE seed_campus_student_demo_100$$
DELIMITER ;
-- Complete local database and eight-semester demonstration import finished.

-- @campus-section main-features-demo
-- Additive examples for the main-feature release; existing student work is preserved.
DELIMITER $$
DROP PROCEDURE IF EXISTS seed_campus_main_features_demo$$
CREATE PROCEDURE seed_campus_main_features_demo()
main_demo: BEGIN
 DECLARE v_i INT DEFAULT 1; DECLARE v_student INT; DECLARE v_admin INT; DECLARE v_supervisor INT;
 DECLARE v_term INT; DECLARE v_thesis INT; DECLARE v_offer INT; DECLARE v_reg INT;
 DECLARE v_status VARCHAR(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
 DECLARE v_pdf LONGBLOB;
 DECLARE EXIT HANDLER FOR SQLEXCEPTION BEGIN ROLLBACK; RESIGNAL; END;
 IF EXISTS(SELECT 1 FROM release_seeds WHERE version='student-main-features-demo-v1') THEN LEAVE main_demo; END IF;
 IF NOT EXISTS(SELECT 1 FROM release_seeds WHERE version='student-demo-100-eight-v1') THEN LEAVE main_demo; END IF;
 SELECT id INTO v_admin FROM users WHERE email='admin@campus.test';
 SELECT id INTO v_supervisor FROM users WHERE email='thesis_supervisor@campus.test';
 IF v_admin IS NULL OR v_supervisor IS NULL THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='The main-feature demonstration requires seeded administrator and supervisor accounts.'; END IF;
 SET v_pdf=UNHEX('255044462d312e330a25ffffffff0a372030206f626a0a3c3c0a2f54797065202f506167650a2f506172656e742031203020520a2f4d65646961426f78205b302030203539352e3238203834312e38395d0a2f436f6e74656e74732035203020520a2f5265736f75726365732036203020520a2f55736572556e697420310a3e3e0a656e646f626a0a362030206f626a0a3c3c0a2f50726f63536574205b2f504446202f54657874202f496d61676542202f496d61676543202f496d616765495d0a2f466f6e74203c3c0a2f46312038203020520a3e3e0a2f436f6c6f725370616365203c3c0a3e3e0a3e3e0a656e646f626a0a352030206f626a0a3c3c0a2f4c656e677468203339340a2f46696c746572202f466c6174654465636f64650a3e3e0a73747265616d0a789c9d93b98edc400c44737d057f6065368fa21a1014185807ce0c28331c183ab20df6ff13833dd26076b581319124f6c1aa57542126a697424c83957ea8b4bc75ef5df9aafc7d3eea85dc28427b579adfba6f3f0a09d3bc77bf475714acc158e0c21339d3e886011e8a1a2a6c163251611a5180b089f80fcd3fbbd7b9fbf59f9d557b563b5b17b9b536a042c350b16343c1222963871eef06c79a6ba1f120e23c21db1352d87ba99f95b834bb8e1202c5201c863d38f5e9df1b14612b5068ee4c349029218e3770e1d850031389d3080f69f82caa7053efcdcd1696dfb93ed18b328dd120e4a51315a7f1195388e8dd70719531b608e113b566c363d8a92814dab464ef3495256114e1e010ec0d84450d6e363f5b61ecedb8e5edd6725b8ee31f062b2e84b1c22315eeb03c812d9f4f9887f688cb70853701828ae50ce28ee18ca960097f182846606fd587347086bfb4a1d43690770207e0af46f9b08415e5e89b1ae48e23d1e44879ee8a48950d4cb9727e028bd57e60b960d17008d694dda6f8fa1ffd03a910ec120a656e6473747265616d0a656e646f626a0a31302030206f626a0a285044464b6974290a656e646f626a0a31312030206f626a0a285044464b6974290a656e646f626a0a31322030206f626a0a28443a32303236313230313035333233325a290a656e646f626a0a31332030206f626a0a2846696374696f6e616c2073747564656e74207468657369732064656d6f6e7374726174696f6e290a656e646f626a0a31342030206f626a0a28536d61727420556e69766572736974792044656d6f290a656e646f626a0a392030206f626a0a3c3c0a2f50726f6475636572203130203020520a2f43726561746f72203131203020520a2f4372656174696f6e44617465203132203020520a2f5469746c65203133203020520a2f417574686f72203134203020520a3e3e0a656e646f626a0a382030206f626a0a3c3c0a2f54797065202f466f6e740a2f42617365466f6e74202f48656c7665746963610a2f53756274797065202f54797065310a2f456e636f64696e67202f57696e416e7369456e636f64696e670a3e3e0a656e646f626a0a342030206f626a0a3c3c0a3e3e0a656e646f626a0a332030206f626a0a3c3c0a2f54797065202f436174616c6f670a2f50616765732031203020520a2f4e616d65732032203020520a3e3e0a656e646f626a0a312030206f626a0a3c3c0a2f54797065202f50616765730a2f436f756e7420310a2f4b696473205b37203020525d0a3e3e0a656e646f626a0a322030206f626a0a3c3c0a2f4465737473203c3c0a20202f4e616d6573205b0a5d0a3e3e0a3e3e0a656e646f626a0a787265660a302031350a303030303030303030302036353533352066200a30303030303031313737203030303030206e200a30303030303031323334203030303030206e200a30303030303031313135203030303030206e200a30303030303031303934203030303030206e200a30303030303030323434203030303030206e200a30303030303030313337203030303030206e200a30303030303030303135203030303030206e200a30303030303030393937203030303030206e200a30303030303030383933203030303030206e200a30303030303030373130203030303030206e200a30303030303030373335203030303030206e200a30303030303030373630203030303030206e200a30303030303030373936203030303030206e200a30303030303030383533203030303030206e200a747261696c65720a3c3c0a2f53697a652031350a2f526f6f742033203020520a2f496e666f2039203020520a2f4944205b3c65306638633130376265633239623331666661663461613763313238336630633e203c65306638633130376265633239623331666661663461613763313238336630633e5d0a3e3e0a7374617274787265660a313238310a2525454f460a');
 START TRANSACTION;
 SELECT id FROM workflow_lock WHERE id=1 FOR UPDATE;
 WHILE v_i<=100 DO
  SET v_student=NULL; SET v_thesis=NULL; SET v_term=NULL; SET v_offer=NULL; SET v_reg=NULL;
  SELECT s.user_id,p.term INTO v_student,v_term FROM students s JOIN users u ON u.id=s.user_id JOIN study_plan_semesters p ON p.program=s.program_id AND p.batch=s.batch AND p.semester_number=5 WHERE u.email=CONCAT('student',LPAD(v_i,3,'0'),'@demo.campus.test');
  IF v_student IS NOT NULL THEN
   SET v_status=ELT(MOD(v_i-1,3)+1,'Draft','Submitted','In progress');
   IF NOT EXISTS(SELECT 1 FROM theses WHERE student=v_student) THEN
    INSERT INTO theses(student,title,proposal,supervisor,status,semester_id) VALUES(v_student,CONCAT('Demo thesis ',LPAD(v_i,3,'0'),': Accessible university student services'),'Sample research proposal: investigate student needs, design a clear university service workflow, implement a prototype and evaluate usability with fictional study data.',IF(v_status='In progress',v_supervisor,NULL),v_status,v_term);
    SET v_thesis=LAST_INSERT_ID();
    INSERT INTO thesis_events(thesis,actor,state,note) VALUES(v_thesis,v_student,v_status,'Sample thesis topic and proposal for the local demonstration.');
    IF v_status='In progress' THEN
     INSERT INTO thesis_assignments(thesis,supervisor,actor) VALUES(v_thesis,v_supervisor,v_admin);
     INSERT INTO thesis_updates(thesis,actor,note,filename,document) VALUES(v_thesis,v_student,'Sample draft submission for supervisor review.','demo-thesis-draft.pdf',v_pdf);
     INSERT INTO thesis_feedback(submission,actor,note) VALUES(LAST_INSERT_ID(),v_supervisor,'Sample supervisor feedback: clarify the research question, explain the study method and include accessible interface evaluation criteria.');
    END IF;
   END IF;
   SELECT o.id INTO v_offer FROM offerings o JOIN students s ON s.user_id=v_student JOIN courses c ON c.id=o.course WHERE o.program=s.program_id AND o.batch=s.batch AND o.term=v_term AND c.code='STU055' AND o.section='A';
   IF v_offer IS NOT NULL AND NOT EXISTS(SELECT 1 FROM registrations WHERE student=v_student AND offering=v_offer) THEN
    INSERT INTO registrations(student,offering,status) VALUES(v_student,v_offer,'Pending');
    SET v_reg=LAST_INSERT_ID();
    INSERT INTO registration_details(reg,attempt_type) VALUES(v_reg,'Regular');
    INSERT INTO registration_events(reg,actor,state,comment_text) VALUES(v_reg,v_student,'Pending','Sample course request awaiting advisor review.');
   END IF;
  END IF;
  SET v_i=v_i+1;
 END WHILE;
 INSERT INTO audit_logs(actor_id,action,resource) VALUES(v_admin,'SEED_MAIN_FEATURES_DEMO','demo');
 INSERT INTO release_seeds(version) VALUES('student-main-features-demo-v1');
 COMMIT;
END$$
CALL seed_campus_main_features_demo()$$
DROP PROCEDURE seed_campus_main_features_demo$$
DELIMITER ;
