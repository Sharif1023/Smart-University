import { Router } from "express";
import { pool, transaction } from "../../core/database.ts";
import { fail, hashPassword } from "../../core/security.ts";
import { isIsoDate, isSupportedProfileImage } from "../../core/validation.ts";
import { readBlob, writeBlob } from "../../core/blob.ts";
import { visibleSemesters } from "../student/study-plan.ts";
import { hasStudentAcademicHistory } from "../student/history.ts";
import type { Request } from "express";
import type { DatabaseConnection, DatabaseExecutor, SqlMutationResult, SqlParams, SqlRow } from "../../types.ts";

interface ExistingStudent extends SqlRow {
  id: number;
  email: string;
  program_id: number;
  batch: string;
  admission: number | null;
  advisor: number | null;
}
interface PlanSemester extends SqlRow {
  id: number;
  name: string;
  starts_on: string;
  ends_on: string;
  semester_number?: number;
}
interface StudentIdentity {
  name: string;
  email: string;
  student_no: string;
  program_id: number;
  batch: string;
  status: string;
  active: boolean;
  admission: number | null;
  advisor: number | null;
}
type StudentValues = StudentIdentity & Record<keyof typeof profileFields, string | null>;

export const adminStudents = Router();
const read = async <T extends SqlRow = SqlRow>(db: DatabaseExecutor, sql: string, args: SqlParams = []): Promise<T[]> => (await db.execute<T[]>(sql, args))[0];
function invalid(message: string): never { return fail(422, "INVALID_INPUT", message); }
const statuses = ["ACTIVE", "ON_LEAVE", "GRADUATED", "SUSPENDED", "INACTIVE"];
const profileFields = { date_of_birth: 10, phone: 32, present_address: 250, permanent_address: 250, guardian_name: 100, guardian_phone: 32, emergency_name: 100, emergency_phone: 32 };
const fields = ["name", "email", "student_no", "program_id", "batch", "status", "active", "admission", "advisor", ...Object.keys(profileFields), "semester_ids", "photo", "remove_photo"];
const today = () => new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);
const id = (value: unknown) => {
  if ((typeof value !== "number" && typeof value !== "string") || !/^[1-9]\d{0,9}$/.test(String(value)) || Number(value) > 2147483647)
    invalid("Choose a valid student, program or semester.");
  return Number(value);
};
const nullableId = (value: unknown) => value === null || value === "" || value === undefined ? null : id(value);
function text(value: unknown, maximum: number): string;
function text(value: unknown, maximum: number, optional: true): string | null;
function text(value: unknown, maximum: number, optional = false): string | null {
  if (optional && (value === null || value === undefined || value === "")) return null;
  if (typeof value !== "string" || !value.trim() || value.length > maximum || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value))
    invalid("Enter valid information within the displayed field limits.");
  return value.trim();
}
function bodyFor(value: unknown, allowed: string[]): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value) || Object.keys(value).some((key) => !allowed.includes(key)))
    invalid("Use the displayed student management form.");
  return value as Record<string, unknown>;
}
function password(value: unknown) {
  if (typeof value !== "string" || value.length < 12 || value.length > 256 || /[\u0000-\u001f\u007f]/.test(value))
    invalid("Use a password containing 12–256 characters.");
  return value;
}
function photo(value: unknown) {
  if (value === undefined) return null;
  const input = bodyFor(value, ["mime", "data"]);
  if (typeof input.data !== "string" || input.data.length > 1398104 || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(input.data))
    invalid("Choose a JPG, PNG or WebP photo up to 1 MiB.");
  const bytes = Buffer.from(input.data, "base64");
  if (!isSupportedProfileImage(input.mime, bytes)) invalid("Choose a valid JPG, PNG or WebP photo up to 1 MiB.");
  return { mime: input.mime, bytes };
}
adminStudents.use((req, _res, next) => {
  if (req.user?.role !== "ADMIN") fail(403, "FORBIDDEN", "Administrator access is required to manage student records.");
  next();
});
const locked = <T>(fn: (db: DatabaseConnection) => Promise<T>): Promise<T> => transaction(async (db) => {
  const [lock] = await read(db, "SELECT id FROM workflow_lock WHERE id=1 FOR UPDATE");
  if (!lock) fail(503, "CONFIGURATION_REQUIRED", "Student management is unavailable until database setup is complete.");
  return fn(db);
});
const audit = (db: DatabaseExecutor, req: Request, action: string, studentId: number) => db.execute("INSERT INTO audit_logs(actor_id,action,resource,record_id) VALUES(?,?,'students',?)", [req.user.id, action, studentId]);
const notifyAcademic = (db: DatabaseExecutor, recipient: number, message: string) => db.execute("INSERT INTO notifications(recipient,message) SELECT u.id,? FROM users u LEFT JOIN notification_preferences p ON p.user_id=u.id WHERE u.id=? AND u.active=1 AND COALESCE(p.academic,1)=1", [message, recipient]);

const studentQuery = `SELECT s.user_id id,u.name,u.email,u.active,s.student_no,s.program_id,p.name program,p.department_id,d.name department,s.batch,s.status,
  details.admission,a.advisor,staff.name advisor_name,profile.date_of_birth,profile.phone,profile.present_address,profile.permanent_address,
  profile.guardian_name,profile.guardian_phone,profile.emergency_name,profile.emergency_phone,(profile.photo_data IS NOT NULL) has_photo
  FROM students s JOIN users u ON u.id=s.user_id AND u.role='STUDENT' JOIN programs p ON p.id=s.program_id JOIN departments d ON d.id=p.department_id
  LEFT JOIN student_details details ON details.student=s.user_id LEFT JOIN advising a ON a.student=s.user_id LEFT JOIN users staff ON staff.id=a.advisor
  LEFT JOIN student_profiles profile ON profile.student=s.user_id`;
async function existingStudent(db: DatabaseExecutor, studentId: number) {
  const [student] = await read<ExistingStudent>(db, studentQuery + " WHERE s.user_id=?", [studentId]);
  if (!student) fail(404, "NOT_FOUND", "Student record is unavailable.");
  return student;
}

adminStudents.get("/options", async (_req, res) => {
  const programs = await read(pool, "SELECT id,code,name,department_id,active FROM programs ORDER BY code");
  const semesters = await read(pool, "SELECT id,code,name,starts_on,ends_on,active FROM semesters ORDER BY starts_on,id");
  const planRows = await read(pool, "SELECT p.program program_id,p.batch,p.semester_number,t.id,t.code,t.name,t.starts_on,t.ends_on FROM study_plan_semesters p JOIN semesters t ON t.id=p.term ORDER BY p.program,p.batch,p.semester_number");
  const plans: { program_id: number; batch: string; semesters: SqlRow[] }[] = [];
  for (const row of planRows) {
    let plan = plans.find((value) => value.program_id === row.program_id && value.batch === row.batch);
    if (!plan) { plan = { program_id: row.program_id, batch: row.batch, semesters: [] }; plans.push(plan); }
    const { program_id, batch, ...semester } = row;
    plan.semesters.push(semester);
  }
  const advisors = await read(pool, "SELECT id,name,email,active FROM users WHERE role='ADVISOR' ORDER BY active DESC,name");
  res.json({ data: { programs, semesters, plans, advisors, statuses } });
});

adminStudents.get("/", async (req, res) => {
  const page = Number(req.query.page ?? 1), pageSize = Number(req.query.pageSize ?? 20);
  if (!Number.isSafeInteger(page) || page < 1 || page > 100000 || !Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 100) invalid("Choose a valid page and page size from 1 to 100.");
  const filters = ["1=1"], args: unknown[] = [];
  const query = text(req.query.q ?? "", 140, true);
  if (query) { filters.push("(u.name LIKE ? OR u.email LIKE ? OR s.student_no LIKE ? OR s.batch LIKE ?)"); args.push(...Array(4).fill("%" + query + "%")); }
  if (req.query.status) { if (!statuses.includes(req.query.status as string)) invalid("Choose a valid academic status."); filters.push("s.status=?"); args.push(req.query.status); }
  if (req.query.program_id) { filters.push("s.program_id=?"); args.push(id(req.query.program_id)); }
  if (req.query.batch) { filters.push("s.batch=?"); args.push(text(req.query.batch, 30)); }
  const where = " WHERE " + filters.join(" AND ");
  const [count] = await read(pool, "SELECT COUNT(*) total FROM students s JOIN users u ON u.id=s.user_id AND u.role='STUDENT'" + where, args);
  const students = await read(pool, studentQuery + where + " ORDER BY u.name,s.user_id LIMIT " + pageSize + " OFFSET " + ((page - 1) * pageSize), args);
  for (const student of students) {
    const [totals] = await read(pool, "SELECT (SELECT COUNT(*) FROM registrations WHERE student=? AND status='Pending') pending_enrollments,(SELECT COALESCE(SUM(i.amount-(SELECT COALESCE(SUM(CASE WHEN COALESCE(rd.state,'Valid')='Valid' THEN r.amount ELSE 0 END),0) FROM receipts r LEFT JOIN receipt_details rd ON rd.receipt=r.id WHERE r.invoice=i.id)),0) FROM invoices i WHERE i.student=?) balance", [student.id, student.id]);
    Object.assign(student, totals);
  }
  res.json({ data: { students, total: Number(count.total), page, pageSize } });
});

function normalized(body: Record<string, unknown>, existing: ExistingStudent | null = null): StudentValues {
  const values = { name: text(body.name, 100), email: text(body.email, 180).toLowerCase(), student_no: text(body.student_no, 32), program_id: id(body.program_id), batch: text(body.batch, 30), status: body.status, active: body.active,
    admission: body.admission === undefined ? existing?.admission ?? null : nullableId(body.admission), advisor: body.advisor === undefined ? existing?.advisor ?? null : nullableId(body.advisor) } as StudentValues;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) invalid("Enter a valid student login email address.");
  if (!statuses.includes(values.status) || typeof values.active !== "boolean") invalid("Choose the student's academic status and account access.");
  for (const [key, maximum] of Object.entries(profileFields)) values[key as keyof typeof profileFields] = text(body[key] === undefined ? existing?.[key] : body[key], maximum, true);
  if (values.date_of_birth && (!isIsoDate(values.date_of_birth) || values.date_of_birth < "1900-01-01" || values.date_of_birth >= today())) invalid("Choose a valid date of birth in the past.");
  for (const key of ["phone", "guardian_phone", "emergency_phone"] as const) if (values[key] && !/^[+\d() .-]{7,32}$/.test(values[key])) invalid("Enter valid contact phone numbers.");
  return values;
}

async function preserveCohortHistory(db: DatabaseExecutor, values: StudentValues, semesters: PlanSemester[]) {
  const terms = await read(db, `SELECT DISTINCT history.semester_id,t.name FROM (
    SELECT r.student,o.term semester_id FROM registrations r JOIN offerings o ON o.id=r.offering
    UNION ALL SELECT i.student,d.term FROM invoices i JOIN invoice_details d ON d.invoice=i.id
    UNION ALL SELECT student,semester_id FROM loans
    UNION ALL SELECT student,semester_id FROM theses
    UNION ALL SELECT student,semester_id FROM support_tickets
    UNION ALL SELECT student,semester_id FROM student_document_requests
    UNION ALL SELECT student,semester_id FROM library_reservations
  ) history JOIN students s ON s.user_id=history.student JOIN semesters t ON t.id=history.semester_id
  WHERE s.program_id=? AND s.batch=?`, [values.program_id, values.batch]);
  const selected = new Set(semesters.map((semester) => semester.id));
  const missing = terms.filter((term) => !selected.has(term.semester_id));
  if (missing.length) fail(409, "COHORT_HISTORY_EXISTS", "This program and batch already have recorded student history. Include the recorded semesters in the shared plan: " + missing.map((term) => term.name).join(", ") + ".");
  const meetings = await read(db, "SELECT m.requested_at FROM advising_meetings m JOIN students s ON s.user_id=m.student WHERE s.program_id=? AND s.batch=?", [values.program_id, values.batch]);
  const outside = meetings.find((meeting) => !semesters.some((semester) => meeting.requested_at.slice(0, 10) >= semester.starts_on && meeting.requested_at.slice(0, 10) <= semester.ends_on));
  if (outside) fail(409, "COHORT_HISTORY_EXISTS", "The shared semester plan must also cover the existing advising meeting on " + outside.requested_at.slice(0, 10) + ".");
}

async function studyPlan(db: DatabaseExecutor, values: StudentValues, suppliedIds: unknown, existing: ExistingStudent | null) {
  const changing = existing && (existing.program_id !== values.program_id || existing.batch !== values.batch);
  const [program] = await read(db, "SELECT p.id,p.active,d.active department_active FROM programs p JOIN departments d ON d.id=p.department_id WHERE p.id=?", [values.program_id]);
  if (!program || ((!existing || changing) && (!program.active || !program.department_active))) invalid("Choose an active program and department for this student.");
  const recorded = existing ? await hasStudentAcademicHistory(db, existing.id) : false;
  if (changing && recorded) fail(409, "ACADEMIC_HISTORY_EXISTS", "This student already has academic, financial or service history. Keep the recorded program and batch so that history remains connected.");
  const mapped = await read<PlanSemester>(db, "SELECT p.semester_number,t.id,t.name,t.starts_on,t.ends_on FROM study_plan_semesters p JOIN semesters t ON t.id=p.term WHERE p.program=? AND p.batch=? ORDER BY p.semester_number", [values.program_id, values.batch]);
  if (suppliedIds !== undefined) {
    if (!Array.isArray(suppliedIds) || suppliedIds.length !== 8) invalid("Select exactly eight semesters in study order.");
    const selected = suppliedIds.map(id);
    if (new Set(selected).size !== 8) invalid("Each of the eight semesters must be different.");
    if (mapped.length && (mapped.length !== 8 || mapped.some((term, index) => term.id !== selected[index])))
      fail(409, "SHARED_PLAN_EXISTS", "This program and batch already have a shared semester plan. Keep that plan to preserve the other students' records.");
    if (!mapped.length) {
      let previousEnd: string | null = null;
      for (const [index, termId] of selected.entries()) {
        const [term] = await read<PlanSemester>(db, "SELECT id,name,starts_on,ends_on FROM semesters WHERE id=?", [termId]);
        if (!term || (previousEnd && term.starts_on <= previousEnd)) invalid("Select eight existing, non-overlapping semesters in chronological order.");
        previousEnd = term.ends_on;
        mapped.push({ ...term, semester_number: index + 1 });
      }
      await preserveCohortHistory(db, values, mapped);
      for (const term of mapped) await db.execute("INSERT INTO study_plan_semesters(program,batch,semester_number,term) VALUES(?,?,?,?)", [values.program_id, values.batch, term.semester_number, term.id]);
    }
  }
  if ((!existing || changing) && mapped.length !== 8) invalid("Choose a program and batch with an eight-semester plan, or assign all eight semesters in this form.");
  if (!existing && values.admission === null) values.admission = mapped[0].id;
  if (values.admission !== null) {
    const [admission] = await read(db, "SELECT id FROM semesters WHERE id=?", [values.admission]);
    if (!admission || (mapped.length && !mapped.some((term) => term.id === values.admission) && values.admission !== existing?.admission)) invalid("Choose an admission semester from the assigned study plan.");
  }
  if (values.advisor !== null) {
    const [advisor] = await read(db, "SELECT id,active FROM users WHERE id=? AND role='ADVISOR'", [values.advisor]);
    if (!advisor || (!advisor.active && values.advisor !== existing?.advisor)) invalid("Choose an active academic advisor.");
  }
  return mapped;
}

async function saveDetails(db: DatabaseExecutor, req: Request, studentId: number, values: StudentValues, body: Record<string, unknown>, existing: ExistingStudent | null) {
  await db.execute("INSERT INTO student_profiles(student,date_of_birth,phone,present_address,permanent_address,guardian_name,guardian_phone,emergency_name,emergency_phone) VALUES(?,?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE date_of_birth=VALUES(date_of_birth),phone=VALUES(phone),present_address=VALUES(present_address),permanent_address=VALUES(permanent_address),guardian_name=VALUES(guardian_name),guardian_phone=VALUES(guardian_phone),emergency_name=VALUES(emergency_name),emergency_phone=VALUES(emergency_phone)", [studentId, ...Object.keys(profileFields).map((key) => values[key as keyof typeof profileFields])]);
  if (values.admission !== null) await db.execute("INSERT INTO student_details(student,admission) VALUES(?,?) ON DUPLICATE KEY UPDATE admission=VALUES(admission)", [studentId, values.admission]);
  else await db.execute("DELETE FROM student_details WHERE student=?", [studentId]);
  if (values.advisor !== null) {
    await db.execute("INSERT INTO advising(student,advisor) VALUES(?,?) ON DUPLICATE KEY UPDATE advisor=VALUES(advisor)", [studentId, values.advisor]);
    if (values.advisor !== existing?.advisor) {
      await db.execute("INSERT INTO advisor_history(student,advisor,effective,actor) VALUES(?,?,?,?)", [studentId, values.advisor, today(), req.user.id]);
      await notifyAcademic(db, values.advisor, "A student has been assigned to you for academic advising.");
    }
  } else await db.execute("DELETE FROM advising WHERE student=?", [studentId]);
  if (body.remove_photo !== undefined && typeof body.remove_photo !== "boolean") invalid("Choose a valid photo removal option.");
  if (body.photo !== undefined && body.remove_photo) invalid("Choose either a new photo or removal of the current photo.");
  const upload = photo(body.photo);
  if (upload) {
    // Both fields change together to satisfy the paired-photo constraint.
    await db.execute("UPDATE student_profiles SET photo_mime=?,photo_data=? WHERE student=?", [upload.mime, Buffer.alloc(0), studentId]);
    await writeBlob(db, { table: "student_profiles", column: "photo_data", key: "student", id: studentId, data: upload.bytes });
  } else if (body.remove_photo) await db.execute("UPDATE student_profiles SET photo_mime=NULL,photo_data=NULL WHERE student=?", [studentId]);
  if (!values.active || values.status !== "ACTIVE") await db.execute("UPDATE student_identity_references SET revoked_at=CURRENT_TIMESTAMP WHERE student=? AND revoked_at IS NULL", [studentId]);
}

adminStudents.post("/", async (req, res) => {
  const body = bodyFor(req.body, [...fields, "password"]), values = normalized(body), passwordHash = await hashPassword(password(body.password));
  const studentId = await locked(async (db) => {
    await studyPlan(db, values, body.semester_ids, null);
    if ((await read(db, "SELECT id FROM users WHERE email=?", [values.email])).length) fail(409, "EMAIL_EXISTS", "That login email address is already assigned to an account.");
    if ((await read(db, "SELECT user_id FROM students WHERE student_no=?", [values.student_no])).length) fail(409, "STUDENT_NUMBER_EXISTS", "That student ID is already assigned.");
    const [created] = await db.execute<SqlMutationResult>("INSERT INTO users(name,email,password_hash,role,active) VALUES(?,?,?,'STUDENT',?)", [values.name, values.email, passwordHash, values.active]);
    await db.execute("INSERT INTO students(user_id,student_no,program_id,batch,status) VALUES(?,?,?,?,?)", [created.insertId, values.student_no, values.program_id, values.batch, values.status]);
    await saveDetails(db, req, created.insertId, values, body, null);
    await audit(db, req, "ADMIN_STUDENT_CREATE", created.insertId);
    return created.insertId;
  });
  res.status(201).json({ data: { id: studentId, message: "Student account, profile and semester access were created together." } });
});

adminStudents.put("/:id", async (req, res) => {
  const studentId = id(req.params.id), body = bodyFor(req.body, fields);
  await locked(async (db) => {
    const existing = await existingStudent(db, studentId), values = normalized(body, existing);
    await studyPlan(db, values, body.semester_ids, existing);
    if ((await read(db, "SELECT id FROM users WHERE email=? AND id<>?", [values.email, studentId])).length) fail(409, "EMAIL_EXISTS", "That login email address is already assigned to another account.");
    if ((await read(db, "SELECT user_id FROM students WHERE student_no=? AND user_id<>?", [values.student_no, studentId])).length) fail(409, "STUDENT_NUMBER_EXISTS", "That student ID is already assigned to another student.");
    await db.execute("UPDATE users SET name=?,email=?,active=? WHERE id=? AND role='STUDENT'", [values.name, values.email, values.active, studentId]);
    await db.execute("UPDATE students SET student_no=?,program_id=?,batch=?,status=? WHERE user_id=?", [values.student_no, values.program_id, values.batch, values.status, studentId]);
    await saveDetails(db, req, studentId, values, body, existing);
    if (!values.active || existing.email !== values.email) await db.execute("DELETE FROM sessions WHERE user_id=?", [studentId]);
    await audit(db, req, "ADMIN_STUDENT_UPDATE", studentId);
    if (values.active) await notifyAcademic(db, studentId, "University administration updated your student record. Review your profile for the current information.");
  });
  res.json({ data: { id: studentId, message: "Student information updated across the connected portal records." } });
});

adminStudents.post("/:id/password", async (req, res) => {
  const studentId = id(req.params.id), body = bodyFor(req.body, ["password"]), passwordHash = await hashPassword(password(body.password));
  await locked(async (db) => {
    await existingStudent(db, studentId);
    await db.execute("UPDATE users SET password_hash=? WHERE id=? AND role='STUDENT'", [passwordHash, studentId]);
    await db.execute("DELETE FROM sessions WHERE user_id=?", [studentId]);
    await audit(db, req, "ADMIN_STUDENT_PASSWORD_RESET", studentId);
  });
  res.json({ data: { id: studentId, message: "Password reset. Previous sign-in sessions have been ended." } });
});

adminStudents.get("/:id/photo", async (req, res) => {
  const studentId = id(req.params.id);
  const file = await transaction(async (db) => {
    await existingStudent(db, studentId);
    const [metadata] = await read(db, "SELECT photo_mime FROM student_profiles WHERE student=? AND photo_data IS NOT NULL", [studentId]);
    if (!metadata) fail(404, "NOT_FOUND", "This student has no profile photo.");
    return { mime: metadata.photo_mime, bytes: await readBlob(db, { table: "student_profiles", column: "photo_data", key: "student", id: studentId }) };
  });
  res.type(file.mime).set("Cache-Control", "private, no-store").send(file.bytes);
});

adminStudents.get("/:id", async (req, res) => {
  const studentId = id(req.params.id);
  const data = await transaction(async (db) => {
    const student = await existingStudent(db, studentId);
    const [emailAccount] = await read(db, "SELECT address,status,updated_at FROM university_email_accounts WHERE student=?", [studentId]);
    student.institutional_email = emailAccount ?? null;
    const semesters = await visibleSemesters(db, { id: studentId, role: "STUDENT" });
    const registrations = await read(db, "SELECT r.id,r.offering,c.code,c.name course_name,c.credits,o.term,t.name semester,o.section,teacher.name teacher,r.status,COALESCE(detail.attempt_type,'Regular') attempt_type,z.assessment,z.exam,COALESCE(z.published,0) published,g.mark,g.letter,g.points grade_points,g.state result_state FROM registrations r JOIN offerings o ON o.id=r.offering JOIN courses c ON c.id=o.course JOIN semesters t ON t.id=o.term JOIN users teacher ON teacher.id=o.teacher LEFT JOIN registration_details detail ON detail.reg=r.id LEFT JOIN results z ON z.reg=r.id LEFT JOIN grade_publications g ON g.reg=r.id WHERE r.student=? ORDER BY t.starts_on DESC,c.code,r.id", [studentId]);
    const attendance = await read(db, "SELECT a.reg,c.code,a.day,COALESCE(ast.status,IF(a.present=1,'Present','Absent')) status,COALESCE(cs.status,'Held') session_status FROM attendance a JOIN registrations r ON r.id=a.reg JOIN offerings o ON o.id=r.offering JOIN courses c ON c.id=o.course LEFT JOIN attendance_status ast ON ast.reg=a.reg AND ast.day=a.day LEFT JOIN class_sessions cs ON cs.offering=o.id AND cs.day=a.day WHERE r.student=? ORDER BY a.day DESC,c.code", [studentId]);
    const invoices = await read(db, "SELECT i.*,d.term,t.name semester,d.issued,i.amount-(SELECT COALESCE(SUM(CASE WHEN COALESCE(rd.state,'Valid')='Valid' THEN r.amount ELSE 0 END),0) FROM receipts r LEFT JOIN receipt_details rd ON rd.receipt=r.id WHERE r.invoice=i.id) balance FROM invoices i LEFT JOIN invoice_details d ON d.invoice=i.id LEFT JOIN semesters t ON t.id=d.term WHERE i.student=? ORDER BY i.id DESC", [studentId]);
    const payments = await read(db, "SELECT r.id,r.invoice,i.label,d.term,t.name semester,r.amount,r.kind,r.reference,r.recorded,COALESCE(rd.state,'Valid') state,rd.method FROM receipts r JOIN invoices i ON i.id=r.invoice LEFT JOIN invoice_details d ON d.invoice=i.id LEFT JOIN semesters t ON t.id=d.term LEFT JOIN receipt_details rd ON rd.receipt=r.id WHERE i.student=? ORDER BY r.id DESC", [studentId]);
    const paymentRequests = await read(db, "SELECT id,invoice,semester_id,amount,method,reference,status,review_note,created_at FROM student_payment_requests WHERE student=? ORDER BY id DESC", [studentId]);
    const helpdesk = await read(db, "SELECT id,category,subject,description,status,semester_id,created_at,updated_at FROM support_tickets WHERE student=? ORDER BY id DESC", [studentId]);
    const replies = await read(db, "SELECT r.id,r.ticket,r.message,r.created_at,u.name author FROM support_replies r JOIN support_tickets t ON t.id=r.ticket JOIN users u ON u.id=r.author WHERE t.student=? ORDER BY r.id", [studentId]);
    for (const ticket of helpdesk) ticket.replies = replies.filter((reply) => reply.ticket === ticket.id);
    const advising = await read(db, "SELECT m.id,u.name advisor_name,m.requested_at,m.subject,m.message,m.status,m.review_note FROM advising_meetings m JOIN users u ON u.id=m.advisor WHERE m.student=? ORDER BY m.requested_at DESC", [studentId]);
    const library = await read(db, "SELECT l.id,b.title,l.issued,l.due,l.returned,CASE WHEN l.returned IS NULL THEN GREATEST(DATEDIFF(CURRENT_DATE,l.due),0)*COALESCE(pr.fine_rate,5) ELSE l.fine END fine,t.name semester FROM loans l JOIN books b ON b.id=l.book JOIN students s ON s.user_id=l.student LEFT JOIN program_rules pr ON pr.program=s.program_id LEFT JOIN semesters t ON t.id=l.semester_id WHERE l.student=? ORDER BY l.id DESC", [studentId]);
    const libraryReservations = await read(db, "SELECT r.id,b.title,r.status,r.semester_id,t.name semester,r.created_at,r.updated_at FROM library_reservations r JOIN books b ON b.id=r.book LEFT JOIN semesters t ON t.id=r.semester_id WHERE r.student=? ORDER BY r.id DESC", [studentId]);
    const libraryRenewals = await read(db, "SELECT r.id,r.loan,b.title,l.due current_due,r.requested_due,r.status,r.review_reason,r.semester_id,t.name semester,r.created_at,r.updated_at FROM loan_renewal_requests r JOIN loans l ON l.id=r.loan JOIN books b ON b.id=l.book LEFT JOIN semesters t ON t.id=r.semester_id WHERE r.student=? ORDER BY r.id DESC", [studentId]);
    const thesis = await read(db, "SELECT t.id,t.title,t.proposal,t.status,t.semester_id,u.name supervisor_name FROM theses t LEFT JOIN users u ON u.id=t.supervisor WHERE t.student=? ORDER BY t.id DESC", [studentId]);
    const submissions = await read(db, "SELECT e.id,e.thesis,e.note,e.filename,e.created,(e.document IS NOT NULL) has_document,u.name author FROM thesis_updates e JOIN theses t ON t.id=e.thesis JOIN users u ON u.id=e.actor WHERE t.student=? ORDER BY e.id DESC", [studentId]);
    const feedback = await read(db, "SELECT f.id,f.submission,f.note,f.created,u.name author FROM thesis_feedback f JOIN thesis_updates e ON e.id=f.submission JOIN theses t ON t.id=e.thesis JOIN users u ON u.id=f.actor WHERE t.student=? ORDER BY f.id", [studentId]);
    for (const project of thesis) project.submissions = submissions.filter((submission) => submission.thesis === project.id).map((submission) => ({ ...submission, feedback: feedback.filter((review) => review.submission === submission.id) }));
    const documents = await read(db, "SELECT id,document_type,purpose,status,response,requested_at,semester_id FROM student_document_requests WHERE student=? ORDER BY id DESC", [studentId]);
    const profileRequests = await read(db, "SELECT id,changes_json,reason,status,review_note,created_at,reviewed_at FROM profile_update_requests WHERE student=? ORDER BY id DESC", [studentId]);
    const attendanceRequests = await read(db, "SELECT id,reg,day,requested_status,reason,status,review_reason,created_at FROM attendance_correction_requests WHERE student=? ORDER BY id DESC", [studentId]);
    const gradeReviews = await read(db, "SELECT id,reg,reason,status,response,created_at FROM grade_review_requests WHERE student=? ORDER BY id DESC", [studentId]);
    const advisorHistory = await read(db, "SELECT h.id,u.name advisor_name,h.effective FROM advisor_history h JOIN users u ON u.id=h.advisor WHERE h.student=? ORDER BY h.effective DESC,h.id DESC", [studentId]);
    const admitCards = await read(db, "SELECT a.semester,t.name semester_name,a.approved,a.note FROM admit_card_permissions a JOIN semesters t ON t.id=a.semester WHERE a.student=? ORDER BY t.starts_on DESC", [studentId]);
    // Confidential ratings and comments never enter the student maintenance view.
    const [evaluations] = await read(db, "SELECT COUNT(*) submitted FROM course_evaluation_responses WHERE student=?", [studentId]);
    const [rule] = await read(db, "SELECT credit_limit FROM program_rules WHERE program=?", [student.program_id]);
    const [curriculum] = await read(db, "SELECT COUNT(*) approved FROM program_curricula WHERE program=? AND batch=? AND approved=1", [student.program_id, student.batch]);
    const setup = [];
    if (semesters.length !== 8 || !semesters.every((semester) => semester.semester_number)) setup.push("Assign the program and batch's eight-semester study plan before course enrollment.");
    if (!student.advisor) setup.push("Assign an academic advisor to review enrollment and meeting requests.");
    if (!rule?.credit_limit) setup.push("Configure the program's semester credit limit before course requests.");
    if (!curriculum.approved) setup.push("Approve the program and batch curriculum to enable the graduation tracker.");
    if (!emailAccount) setup.push("Assign the student's university email account in portal management.");
    return { student, semesters, setup, access: { academic_identity_locked: await hasStudentAcademicHistory(db, studentId) }, counts: { registrations: registrations.length, pending_enrollments: registrations.filter((row) => row.status === "Pending").length, published_results: registrations.filter((row) => row.published && ["Published", "Locked"].includes(row.result_state)).length, balance: invoices.reduce((sum, row) => sum + Number(row.balance), 0), open_tickets: helpdesk.filter((row) => ["Open", "In progress"].includes(row.status)).length, submitted_evaluations: Number(evaluations.submitted) }, linked: { registrations, attendance, invoices, payments, payment_requests: paymentRequests, helpdesk, advising, library, library_reservations: libraryReservations, library_renewals: libraryRenewals, thesis, documents, profile_requests: profileRequests.map(({ changes_json, ...request }) => ({ ...request, changes: typeof changes_json === "string" ? JSON.parse(changes_json) : changes_json })), attendance_requests: attendanceRequests, grade_reviews: gradeReviews, advisor_history: advisorHistory, admit_cards: admitCards } };
  });
  res.json({ data });
});

