import type { Request } from "express";
import type { DatabaseExecutor, SqlMutationResult, User, SqlParams } from "../../types.ts";
interface ReportIdentity { name: string; student_no: string; program: string; department?: string | null; batch?: string | null; admission_session?: string | null; advisor?: string | null }
interface StudentIdentity extends ReportIdentity { user_id: number; status: string; active: number; required_credits: number }
type IdentityField = 'name' | 'student_no' | 'program' | 'status';
interface ServicePolicy { institution_name: string; identity_enabled: number; identity_fields: string | unknown[]; identity_ttl_minutes: number }
interface AcademicGrade { registration_id: number; offering: number; course_id: number; course: number; code: string; title: string; credits: number; semester_id: number; semester: string; semester_starts_on: string; semester_number: number | null; section: string; teacher: string; attempt_type: string; mark: number; letter: string; grade_points: number; result_state: string; assessment: number; exam: number; coursework_weight: number; published: number }
interface AssessmentMark { reg: number; id: number; title: string; category: string; maximum: number; weight: number; mark: number | null }
interface RoutineOffering { id: number; term: number; teacher: number; program: number; batch: string; section: string; capacity: number; kind: string; code: string; course_name: string; semester: string; teacher_name: string; room: number | null; slot: number | null; published: number | null; starts_on: string; ends_on: string; course_active: number; teacher_active: number; section_status: string }
interface RoutineRoom { id: number; name: string; capacity: number; kind: string; active: number; building: string | null }
interface RoutineSlot { id: number; weekday: number; start_time: string; end_time: string }
interface RoutineConflict { room: number; teacher: number; program: number; batch: string; code: string; shared_student: number }
interface ReportCourseRow { code: string; title: string; credits: string; mark: string; letter: string; points: string }
interface ReportColumn { key: keyof ReportCourseRow; label: string; width: number; align?: PDFKit.Mixins.TextOptions['align'] }
interface StudentReportOptions { title: string; institution: string; identity: ReportIdentity; subtitle: string; lines: string[]; reference: string; courseTable?: ReportCourseRow[] | null }
interface InvoiceReport { id: number; label: string; amount: number; due: string; semester: string | null; balance: number }
interface ReceiptReport { reference: string; label: string; amount: number; method: string | null; recorded: string }
interface EnrollmentReport { code: string; name: string; credits: number; section: string; instructor: string; status: string; attempt_type: string }
interface ExamReport { code: string; exam_type: string; title: string; exam_date: string; starts_at: string; ends_at: string; room: string }
// Student reports, identity and materials; authorized staff maintain these same records.
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { randomBytes, randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import PDFDocument from "pdfkit";
import QRCode from "qrcode";
import { pool, transaction } from "../../core/database.ts";
import { digest, fail } from "../../core/security.ts";
import { performance } from "../staff/operations/records.ts";
import { writeBlob, readBlob } from "../../core/blob.ts";
import { visibleSemesters, selectSemester } from "./study-plan.ts";

export const studentServices = Router();
export const publicStudentIdentity = Router();
const rows = async <T extends object = Record<string, unknown>>(db: DatabaseExecutor, sql: string, args: SqlParams = []): Promise<T[]> => (await db.execute<T[]>(sql, args))[0];
const positive = (value: unknown, label = "record") => {
  if (!/^[1-9]\d{0,9}$/.test(String(value)) || Number(value) > 2147483647)
    fail(422, "INVALID_INPUT", `Choose a valid ${label}.`);
  return Number(value);
};
const requireRole = (req: Request, ...roles: User["role"][]) => {
  if (!roles.includes(req.user.role))
    fail(403, "FORBIDDEN", "This service is unavailable for your role.");
};
const audit = (db: DatabaseExecutor, actor: number, action: string, resource: string, id: number) =>
  db.execute<SqlMutationResult>(
    "INSERT INTO audit_logs(actor_id,action,resource,record_id) VALUES(?,?,?,?)",
    [actor, action, resource, id],
  );
const identityFields = ["name", "student_no", "program", "status"];
const policyFields = (policy: ServicePolicy): IdentityField[] => {
  const value =
    typeof policy.identity_fields === "string"
      ? JSON.parse(policy.identity_fields)
      : policy.identity_fields;
  return Array.isArray(value)
    ? value.filter((field: unknown): field is IdentityField => identityFields.includes(field as string))
    : [];
};
const identityQuery =
  "SELECT s.user_id,s.student_no,s.status,u.active,u.name,p.name program FROM students s JOIN users u ON u.id=s.user_id JOIN programs p ON p.id=s.program_id WHERE s.user_id=?";
const policy = async (db: DatabaseExecutor) =>
  (await rows<ServicePolicy>(db, "SELECT * FROM student_service_policy WHERE id=1"))[0];

async function academicRecords(db: DatabaseExecutor,user: Pick<User, "id" | "role">,requestedSemester?: unknown) {
  const [identity] = await rows<StudentIdentity>(db,"SELECT s.user_id,s.student_no,s.status,s.batch,u.name,p.name program,p.credits required_credits,d.name department,staff.name advisor,admission.name admission_session FROM students s JOIN users u ON u.id=s.user_id JOIN programs p ON p.id=s.program_id JOIN departments d ON d.id=p.department_id LEFT JOIN advising a ON a.student=s.user_id LEFT JOIN users staff ON staff.id=a.advisor LEFT JOIN student_details details ON details.student=s.user_id LEFT JOIN semesters admission ON admission.id=details.admission WHERE s.user_id=?",[user.id]);
  if (!identity) fail(404,"NOT_FOUND","Student record unavailable.");
  const semesters=await visibleSemesters(db,user);
  const chosen=requestedSemester == null || requestedSemester === "" ? null : positive(requestedSemester,"semester");
  if (chosen!==null && !semesters.some((term) => term.id===chosen)) fail(404,"NOT_FOUND","That semester is unavailable for your study plan.");
  const semester=selectSemester(semesters,chosen ?? undefined) ?? null;
  const grades=await rows<AcademicGrade>(db,"SELECT r.id registration_id,r.offering,o.course course_id,o.course,c.code,c.name title,c.credits,o.term semester_id,t.name semester,t.starts_on semester_starts_on,plan.semester_number,o.section,teacher.name teacher,COALESCE(detail.attempt_type,'Regular') attempt_type,g.mark,g.letter,g.points grade_points,g.state result_state,result.assessment,result.exam,COALESCE(mp.coursework_weight,40) coursework_weight,1 published FROM registrations r JOIN offerings o ON o.id=r.offering JOIN courses c ON c.id=o.course JOIN semesters t ON t.id=o.term JOIN users teacher ON teacher.id=o.teacher JOIN students student ON student.user_id=r.student LEFT JOIN study_plan_semesters plan ON plan.program=student.program_id AND plan.batch=student.batch AND plan.term=o.term LEFT JOIN registration_details detail ON detail.reg=r.id LEFT JOIN marking_policy mp ON mp.offering=o.id JOIN results result ON result.reg=r.id AND result.published=1 JOIN grade_publications g ON g.reg=r.id AND g.state IN ('Published','Locked') WHERE r.student=? AND r.status='Approved' ORDER BY t.starts_on,c.code,r.id",[user.id]);
  const marks=await rows<AssessmentMark>(db,"SELECT m.reg,a.id,a.title,a.category,a.maximum,a.weight,m.mark FROM assessment_marks m JOIN assessments a ON a.id=m.assessment_id JOIN registrations r ON r.id=m.reg AND r.offering=a.offering JOIN results result ON result.reg=r.id AND result.published=1 JOIN grade_publications g ON g.reg=r.id AND g.state IN ('Published','Locked') WHERE r.student=? AND r.status='Approved' ORDER BY a.id",[user.id]);
  const results=grades.map((grade) => ({...grade,status:Number(grade.grade_points)>0 ? "Passed" : "Failed",assessments:marks.filter((mark) => mark.reg===grade.registration_id).map(({reg,...mark}) => ({...mark,weighted_mark:Number(mark.maximum)>0 ? Math.round(Number(mark.mark)/Number(mark.maximum)*Number(mark.weight)*100)/100 : null}))}));
  const semesterResults=results.filter((grade) => grade.semester_id===semester?.id),summary=performance(semesterResults);
  const cumulative=performance(results.filter((grade) => !semester || grade.semester_starts_on<=semester.starts_on));
  return {institution_name:(await policy(db))?.institution_name ?? "Smart University",identity,semester,semesters,results,semester_results:semesterResults,semester_summary:{gpa:summary.cgpa,attempted:summary.attempted,earned:summary.earned,courses:semesterResults.length,passed:semesterResults.filter((grade) => grade.status==="Passed").length,failed:semesterResults.filter((grade) => grade.status==="Failed").length},cumulative:{cgpa:cumulative.cgpa,attempted:cumulative.attempted,earned:cumulative.earned,remaining:Math.max(0,Number(identity.required_credits)-cumulative.earned)},grading_scale:await rows(db,"SELECT minimum,letter,points FROM grade_bands WHERE program=(SELECT program_id FROM students WHERE user_id=?) ORDER BY minimum DESC",[user.id]),generated_at:new Date().toISOString()};
}

studentServices.get("/academic-records",async (req,res) => {
  requireRole(req,"STUDENT");
  const data=await transaction((db) => academicRecords(db,req.user,req.query.semester));
  res.json({data});
});

studentServices.get("/routine-options", async (req, res) => {
  requireRole(req, "ADMIN");
  const semester = req.query.semester
    ? positive(req.query.semester, "semester")
    : null;
  const offerings = await rows<RoutineOffering>(
    pool,
    `SELECT o.id,o.term,o.teacher,o.program,o.batch,o.section,o.capacity,o.kind,c.code,c.name course_name,t.name semester,u.name teacher_name,tt.room,tt.slot,tt.published FROM offerings o JOIN courses c ON c.id=o.course JOIN semesters t ON t.id=o.term JOIN users u ON u.id=o.teacher LEFT JOIN timetable tt ON tt.offering=o.id${semester ? " WHERE o.term=?" : ""} ORDER BY t.starts_on DESC,c.code,o.section`,
    semester ? [semester] : [],
  );
  const rooms = await rows<RoutineRoom>(
    pool,
    "SELECT r.id,r.name,r.capacity,r.kind,COALESCE(d.active,1) active,d.building FROM rooms r LEFT JOIN room_details d ON d.room=r.id ORDER BY r.name",
  );
  const slots = await rows<RoutineSlot>(
    pool,
    "SELECT id,weekday,start_time,end_time FROM time_slots ORDER BY id",
  );
  res.json({
    data: {
      offerings,
      rooms,
      slots,
      timezone: "Asia/Dhaka",
      limitation:
        "One weekly meeting per offering is supported by the existing timetable model.",
    },
  });
});
studentServices.put("/routine", async (req, res) => {
  requireRole(req, "ADMIN");
  const b = req.body ?? {},
    offering = positive(b.offering, "course offering"),
    room = positive(b.room, "room"),
    slot = positive(b.slot, "time slot");
  if (typeof b.published !== "boolean")
    fail(422, "INVALID_INPUT", "Choose whether the schedule is published.");
  await transaction(async (db) => {
    const [lock] = await rows(
      db,
      "SELECT id FROM workflow_lock WHERE id=1 FOR UPDATE",
    );
    if (!lock)
      fail(
        503,
        "CONFIGURATION_REQUIRED",
        "Scheduling is unavailable until database setup is complete.",
      );
    const [o] = await rows<RoutineOffering>(
      db,
      "SELECT o.*,s.starts_on,s.ends_on,c.active course_active,u.active teacher_active,COALESCE(sd.status,'Active') section_status FROM offerings o JOIN semesters s ON s.id=o.term JOIN courses c ON c.id=o.course JOIN users u ON u.id=o.teacher LEFT JOIN section_details sd ON sd.offering=o.id WHERE o.id=?",
      [offering],
    );
    const [r] = await rows<RoutineRoom>(
      db,
      "SELECT r.*,COALESCE(d.active,1) active FROM rooms r LEFT JOIN room_details d ON d.room=r.id WHERE r.id=?",
      [room],
    );
    const [time] = await rows<RoutineSlot>(db, "SELECT * FROM time_slots WHERE id=?", [
      slot,
    ]);
    if (!o || !r || !time)
      fail(404, "NOT_FOUND", "The offering, room or time slot is unavailable.");
    if (!o.course_active || !o.teacher_active || o.section_status === "Closed")
      fail(422, "INVALID_INPUT", "Use an active course, teacher and section.");
    if (
      !r.active ||
      r.kind !== o.kind ||
      Number(r.capacity) < Number(o.capacity)
    )
      fail(
        422,
        "INVALID_ROOM",
        "Choose an active room of the required type with enough seats for the section capacity.",
      );
    if (time.start_time >= time.end_time)
      fail(422, "INVALID_TIME_SLOT", "The time slot must end after it starts.");
    const overlapArgs = [time.weekday, time.end_time, time.start_time];
    if (
      (
        await rows(
          db,
          "SELECT 1 FROM unavailable u JOIN time_slots t ON t.id=u.slot WHERE u.teacher=? AND t.weekday=? AND t.start_time<? AND t.end_time>? LIMIT 1",
          [o.teacher, ...overlapArgs],
        )
      ).length
    )
      fail(
        409,
        "TEACHER_UNAVAILABLE",
        "The assigned teacher is unavailable during this time.",
      );
    if (
      (
        await rows(
          db,
          "SELECT 1 FROM room_blocks b JOIN time_slots t ON t.id=b.slot WHERE b.room=? AND t.weekday=? AND t.start_time<? AND t.end_time>? LIMIT 1",
          [room, ...overlapArgs],
        )
      ).length
    )
      fail(409, "ROOM_UNAVAILABLE", "The room is blocked during this time.");
    const conflicts = await rows<RoutineConflict>(
      db,
      "SELECT tt.room,o.teacher,o.program,o.batch,c.code,EXISTS(SELECT 1 FROM registrations a JOIN registrations b ON b.student=a.student WHERE a.offering=? AND b.offering=o.id AND a.status IN ('Pending','Approved') AND b.status IN ('Pending','Approved')) shared_student FROM timetable tt JOIN offerings o ON o.id=tt.offering JOIN semesters s ON s.id=o.term JOIN courses c ON c.id=o.course JOIN time_slots t ON t.id=tt.slot WHERE tt.offering<>? AND s.starts_on<=? AND s.ends_on>=? AND t.weekday=? AND t.start_time<? AND t.end_time>?",
      [offering, offering, o.ends_on, o.starts_on, ...overlapArgs],
    );
    for (const conflict of conflicts) {
      if (conflict.room === room)
        fail(
          409,
          "ROOM_CONFLICT",
          "This room is already scheduled for " +
            conflict.code +
            " during overlapping semester dates.",
        );
      if (conflict.teacher === o.teacher)
        fail(
          409,
          "TEACHER_CONFLICT",
          "The assigned teacher already has " +
            conflict.code +
            " during this time.",
        );
      if (conflict.program === o.program && conflict.batch === o.batch)
        fail(
          409,
          "COHORT_CONFLICT",
          "This program and batch already have " +
            conflict.code +
            " during this time.",
        );
      if (conflict.shared_student)
        fail(
          409,
          "STUDENT_CONFLICT",
          "An enrolled student has another class during this time.",
        );
    }
    await db.execute<SqlMutationResult>(
      "INSERT INTO timetable(offering,room,slot,published) VALUES(?,?,?,?) ON DUPLICATE KEY UPDATE room=VALUES(room),slot=VALUES(slot),published=VALUES(published)",
      [offering, room, slot, b.published],
    );
    await db.execute<SqlMutationResult>(
      "INSERT INTO routine_reviews(term,state,actor) VALUES(?,?,?)",
      [o.term, b.published ? "Published" : "Draft", req.user.id],
    );
    await audit(db, req.user.id, "MANUAL_ROUTINE_SAVED", "offerings", offering);
    if (b.published)
      await db.execute<SqlMutationResult>(
        "INSERT INTO notifications(recipient,message) SELECT DISTINCT r.student,? FROM registrations r LEFT JOIN notification_preferences p ON p.user_id=r.student WHERE r.offering=? AND r.status='Approved' AND COALESCE(p.academic,1)=1",
        [
          "Your published class routine has been updated. Check the weekly schedule.",
          offering,
        ],
      );
  });
  res.json({ data: { updated: true } });
});

studentServices.get("/policy", async (req, res) => {
  requireRole(req, "ADMIN");
  const p = await policy(pool);
  res.json({ data: { ...p, identity_fields: policyFields(p) } });
});
studentServices.put("/policy", async (req, res) => {
  requireRole(req, "ADMIN");
  const b = req.body ?? {};
  if (
    typeof b.identity_enabled !== "boolean" ||
    !Array.isArray(b.identity_fields) ||
    b.identity_fields.some((f: unknown) => !identityFields.includes(f as string)) ||
    new Set(b.identity_fields).size !== b.identity_fields.length ||
    (b.identity_enabled && !b.identity_fields.length) ||
    !Number.isInteger(b.identity_ttl_minutes) ||
    b.identity_ttl_minutes < 1 ||
    b.identity_ttl_minutes > 1440 ||
    typeof b.institution_name !== "string" ||
    !b.institution_name.trim() ||
    b.institution_name.trim().length > 140
  )
    fail(
      422,
      "INVALID_INPUT",
      "Set the institution name, approved ID fields and validity of 1–1440 minutes.",
    );
  await transaction(async (db) => {
    await db.execute<SqlMutationResult>(
      "UPDATE student_service_policy SET institution_name=?,identity_enabled=?,identity_fields=?,identity_ttl_minutes=?,updated_by=? WHERE id=1",
      [
        b.institution_name.trim(),
        b.identity_enabled,
        JSON.stringify(b.identity_fields),
        b.identity_ttl_minutes,
        req.user.id,
      ],
    );
    // A policy change invalidates previously shared references, including changes in public disclosure.
    await db.execute<SqlMutationResult>(
      "UPDATE student_identity_references SET revoked_at=CURRENT_TIMESTAMP WHERE revoked_at IS NULL",
    );
    await audit(
      db,
      req.user.id,
      "ID_POLICY_UPDATE",
      "student_service_policy",
      1,
    );
  });
  res.json({ data: { updated: true } });
});

studentServices.get("/digital-id", async (req, res) => {
  requireRole(req, "STUDENT");
  const p = await policy(pool),
    [identity] = await rows<StudentIdentity>(pool, identityQuery, [req.user.id]);
  if (!identity) fail(404, "NOT_FOUND", "Student identity unavailable.");
  const active = identity.active === 1 && identity.status === "ACTIVE";
  const [reference] = await rows<{ expires_at: string }>(
    pool,
    "SELECT expires_at FROM student_identity_references WHERE student=? AND revoked_at IS NULL AND expires_at>CURRENT_TIMESTAMP ORDER BY id DESC LIMIT 1",
    [req.user.id],
  );
  res.json({
    data: {
      available: Boolean(p.identity_enabled && active),
      identity: {
        name: identity.name,
        student_no: identity.student_no,
        program: identity.program,
        status: identity.status,
      },
      card: reference ? { expires_at: reference.expires_at } : null,
      message: !p.identity_enabled
        ? "The university has not enabled digital ID verification yet."
        : !active
          ? "Digital ID is available only for an active student account."
          : "Create a temporary verification QR code. Creating another code replaces your previous code.",
    },
  });
});
studentServices.post(
  "/digital-id",
  rateLimit({ windowMs: 60000, limit: 10 }),
  async (req, res) => {
    requireRole(req, "STUDENT");
    const origin = process.env.APP_ORIGIN;
    let verification_url;
    const token = randomBytes(32).toString("hex");
    try {
      const parsed = new URL(origin as string);
      if (
        !["http:", "https:"].includes(parsed.protocol) ||
        parsed.username ||
        parsed.password
      )
        throw Error("Invalid portal origin");
      verification_url = new URL(
        "/#verify-student-id?token=" + token,
        parsed.origin,
      ).href;
    } catch {
      fail(
        503,
        "CONFIGURATION_REQUIRED",
        "The portal address must be configured before an ID can be shared.",
      );
    }
    const qr_data_url = await QRCode.toDataURL(verification_url, {
      width: 256,
      margin: 4,
      errorCorrectionLevel: "M",
    });
    const card = await transaction(async (db) => {
      const [p] = await rows<ServicePolicy>(
        db,
        "SELECT * FROM student_service_policy WHERE id=1 FOR UPDATE",
      );
      const [identity] = await rows<StudentIdentity>(db, identityQuery + " FOR UPDATE", [
        req.user.id,
      ]);
      if (!p.identity_enabled)
        fail(
          409,
          "POLICY_REQUIRED",
          "The university has not enabled digital ID verification yet.",
        );
      if (!identity || identity.active !== 1 || identity.status !== "ACTIVE")
        fail(403, "INACTIVE_STUDENT", "An active student account is required.");
      await db.execute<SqlMutationResult>(
        "UPDATE student_identity_references SET revoked_at=CURRENT_TIMESTAMP WHERE student=? AND revoked_at IS NULL",
        [req.user.id],
      );
      const [created] = await db.execute<SqlMutationResult>(
        "INSERT INTO student_identity_references(student,token_hash,expires_at) VALUES(?,?,TIMESTAMPADD(MINUTE,?,CURRENT_TIMESTAMP))",
        [req.user.id, digest(token), p.identity_ttl_minutes],
      );
      const [reference] = await rows<{ expires_at: string }>(
        db,
        "SELECT expires_at FROM student_identity_references WHERE id=?",
        [created.insertId],
      );
      await audit(
        db,
        req.user.id,
        "DIGITAL_ID_ISSUED",
        "student_identity_references",
        created.insertId,
      );
      return reference;
    });
    // The browser page is the scan destination. The token contains no student information.
    res
      .status(201)
      .json({ data: { ...card, token, verification_url, qr_data_url } });
  },
);
studentServices.delete("/digital-id", async (req, res) => {
  requireRole(req, "STUDENT");
  await transaction(async (db) => {
    await db.execute<SqlMutationResult>(
      "UPDATE student_identity_references SET revoked_at=CURRENT_TIMESTAMP WHERE student=? AND revoked_at IS NULL",
      [req.user.id],
    );
    await audit(db, req.user.id, "DIGITAL_ID_REVOKED", "students", req.user.id);
  });
  res.json({ data: { revoked: true } });
});
publicStudentIdentity.get(
  "/student-id/verify",
  rateLimit({ windowMs: 60000, limit: 30 }),
  async (req, res) => {
    const token = req.query.token;
    if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token))
      fail(
        404,
        "INVALID_ID",
        "This student ID is invalid or no longer available.",
      );
    const p = await policy(pool);
    const [reference] = await rows<{ id: number; student: number; expires_at: string }>(
      pool,
      "SELECT id,student,expires_at FROM student_identity_references WHERE token_hash=? AND revoked_at IS NULL AND expires_at>CURRENT_TIMESTAMP",
      [digest(token)],
    );
    if (!p.identity_enabled || !reference)
      fail(
        404,
        "INVALID_ID",
        "This student ID is invalid or no longer available.",
      );
    const [identity] = await rows<StudentIdentity>(pool, identityQuery, [reference.student]);
    if (!identity || identity.active !== 1 || identity.status !== "ACTIVE")
      fail(
        404,
        "INVALID_ID",
        "This student ID is invalid or no longer available.",
      );
    await audit(
      pool,
      reference.student,
      "DIGITAL_ID_VERIFIED",
      "student_identity_references",
      reference.id,
    );
    res.setHeader("Referrer-Policy", "no-referrer");
    res.json({
      data: {
        valid: true,
        institution: p.institution_name,
        expires_at: reference.expires_at,
        identity: Object.fromEntries(
          policyFields(p).map((key) => [key, identity[key]]),
        ),
      },
    });
  },
);

const materialScope = (req: Request): [string, number[]] =>
  req.user.role === "ADMIN"
    ? ["1=1", []]
    : req.user.role === "TEACHER"
      ? ["o.teacher=?", [req.user.id]]
      : [
          "EXISTS(SELECT 1 FROM registrations r WHERE r.offering=o.id AND r.student=? AND r.status='Approved')",
          [req.user.id],
        ];
studentServices.get("/materials", async (req, res) => {
  requireRole(req, "STUDENT", "TEACHER", "ADMIN");
  const [scope, args] = materialScope(req);
  const semester = req.query.semester
    ? positive(req.query.semester, "semester")
    : null;
  const data = await rows(
    pool,
    `SELECT m.id,m.offering,m.title,m.url,c.code,c.name course_name,c.credits,o.section,o.term term_id,t.name semester,(SELECT plan.semester_number FROM study_plan_semesters plan WHERE plan.program=o.program AND plan.batch=o.batch AND plan.term=o.term) semester_number,teacher.name teacher,p.kind,p.filename,p.created_at,(p.material IS NOT NULL) has_file FROM materials m JOIN offerings o ON o.id=m.offering JOIN courses c ON c.id=o.course JOIN semesters t ON t.id=o.term JOIN users teacher ON teacher.id=o.teacher LEFT JOIN protected_material_files p ON p.material=m.id WHERE ${scope}${semester ? " AND o.term=?" : ""} ORDER BY p.created_at DESC,m.id DESC`,
    semester ? [...args, semester] : args,
  );
  res.json({ data });
});
studentServices.post("/materials", async (req, res) => {
  requireRole(req, "TEACHER", "ADMIN");
  const b = req.body ?? {},
    offering = positive(b.offering, "course offering");
  if (
    typeof b.title !== "string" ||
    !b.title.trim() ||
    b.title.trim().length > 140 ||
    !["Syllabus", "Notes", "Material"].includes(b.kind) ||
    typeof b.data !== "string" ||
    b.data.length > 1400000 ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(b.data)
  )
    fail(
      422,
      "INVALID_INPUT",
      "Choose a course, material type, title and a PDF up to 1 MiB.",
    );
  const bytes = Buffer.from(b.data, "base64");
  if (
    !bytes.length ||
    bytes.length > 1048576 ||
    bytes.subarray(0, 5).toString() !== "%PDF-"
  )
    fail(422, "INVALID_FILE", "Choose a valid PDF up to 1 MiB.");
  const id = await transaction(async (db) => {
    const [o] = await rows(
      db,
      "SELECT teacher FROM offerings WHERE id=? FOR UPDATE",
      [offering],
    );
    if (!o || (req.user.role !== "ADMIN" && o.teacher !== req.user.id))
      fail(404, "NOT_FOUND", "Course offering unavailable.");
    const [created] = await db.execute<SqlMutationResult>(
      "INSERT INTO materials(offering,title,url) VALUES(?,?,'')",
      [offering, b.title.trim()],
    );
    await db.execute<SqlMutationResult>(
      "INSERT INTO protected_material_files(material,kind,filename,document,uploaded_by) VALUES(?,?,?,?,?)",
      [created.insertId, b.kind, randomUUID() + ".pdf", Buffer.alloc(0), req.user.id],
    );
    await writeBlob(db, { table: "protected_material_files", column: "document", key: "material", id: created.insertId, data: bytes });
    await audit(
      db,
      req.user.id,
      "MATERIAL_UPLOADED",
      "materials",
      created.insertId,
    );
    return created.insertId;
  });
  res.status(201).json({ data: { id } });
});
studentServices.get("/materials/:id/file", async (req, res) => {
  requireRole(req, "STUDENT", "TEACHER", "ADMIN");
  const id = positive(req.params.id),
    [scope, args] = materialScope(req);
  const [file] = await rows<{ filename: string }>(
    pool,
    `SELECT p.filename FROM protected_material_files p JOIN materials m ON m.id=p.material JOIN offerings o ON o.id=m.offering WHERE m.id=? AND ${scope}`,
    [id, ...args],
  );
  if (!file) fail(404, "NOT_FOUND", "Material unavailable for this account.");
  const document = await readBlob(pool, { table: "protected_material_files", column: "document", key: "material", id });
  if (!document) fail(404, "NOT_FOUND", "Material unavailable for this account.");
  await audit(pool, req.user.id, "MATERIAL_DOWNLOADED", "materials", id);
  res.attachment(file.filename).type("application/pdf").send(document);
});

studentServices.put("/admit-card-permissions", async (req, res) => {
  requireRole(req, "ADMIN");
  const b = req.body ?? {},
    student = positive(b.student, "student"),
    semester = positive(b.semester, "semester");
  if (
    typeof b.approved !== "boolean" ||
    typeof b.note !== "string" ||
    !b.note.trim() ||
    b.note.length > 500
  )
    fail(
      422,
      "INVALID_INPUT",
      "Record an eligibility decision and its reason.",
    );
  await transaction(async (db) => {
    if (
      !(
        await rows(db, "SELECT user_id FROM students WHERE user_id=?", [
          student,
        ])
      ).length ||
      !(await rows(db, "SELECT id FROM semesters WHERE id=?", [semester]))
        .length
    )
      fail(404, "NOT_FOUND", "Student or semester unavailable.");
    await db.execute<SqlMutationResult>(
      "INSERT INTO admit_card_permissions(student,semester,approved,note,decided_by) VALUES(?,?,?,?,?) ON DUPLICATE KEY UPDATE approved=VALUES(approved),note=VALUES(note),decided_by=VALUES(decided_by)",
      [student, semester, b.approved, b.note.trim(), req.user.id],
    );
    await audit(
      db,
      req.user.id,
      "ADMIT_ELIGIBILITY_DECIDED",
      "students",
      student,
    );
  });
  res.json({ data: { updated: true } });
});

studentServices.get("/admit-card-status", async (req, res) => {
  requireRole(req, "STUDENT");
  const semester = positive(req.query.semester, "semester");
  const [decision] = await rows<{ approved: number }>(
    pool,
    "SELECT approved FROM admit_card_permissions WHERE student=? AND semester=?",
    [req.user.id, semester],
  );
  const [{ count }] = await rows<{ count: number }>(
    pool,
    "SELECT COUNT(*) count FROM exam_schedules x JOIN offerings o ON o.id=x.offering WHERE o.term=? AND x.state='Published' AND EXISTS(SELECT 1 FROM registrations r WHERE r.offering=o.id AND r.student=? AND r.status='Approved')",
    [semester, req.user.id],
  );
  res.json({
    data: {
      approved: Boolean(decision?.approved && count),
      exam_count: count,
      message: !decision?.approved
        ? "Admit-card eligibility is awaiting university approval for this semester."
        : !count
          ? "No published examination schedule is available yet."
          : "Your admit card is approved and available for download.",
    },
  });
});

export async function renderStudentReport({
  title,
  institution,
  identity,
  subtitle,
  lines,
  reference,
  courseTable = null,
}: StudentReportOptions): Promise<Buffer> {
  const doc = new PDFDocument({
    size: "A4",
    margins: { top: 52, bottom: 58, left: 48, right: 48 },
    bufferPages: true,
    info: { Title: title, Author: institution },
  });
  const chunks: Buffer[] = [];
  const finished = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
  doc.registerFont(
    "Bengali",
    fileURLToPath(
      new URL("../../assets/fonts/NotoSansBengali-Regular.ttf", import.meta.url),
    ),
  );
  const safe = (text: unknown) =>
    String(text ?? "Unavailable").replace(
      /[\u0000-\u0008\u000B-\u001F\u007F]/g,
      "",
    );
  // Keep institutional Bangla names intact and shape them using the bundled OFL font.
  const write = (value: unknown, bold = false) => {
    const segments = safe(value)
      .split(/([\u0980-\u09FF\u200C\u200D]+)/)
      .filter(Boolean);
    segments.forEach((segment, index) =>
      doc
        .font(
          /[\u0980-\u09FF]/.test(segment)
            ? "Bengali"
            : bold
              ? "Helvetica-Bold"
              : "Helvetica",
        )
        .text(segment, {
          width: 499,
          continued: index < segments.length - 1,
          lineGap: 3,
        }),
    );
  };
  doc.fillColor("#173f35").fontSize(20);
  write(institution, true);
  doc.moveDown(0.5).fillColor("#172d27").fontSize(17);
  write(title, true);
  doc.moveDown(0.5).fontSize(10).fillColor("#42564f");
  write(subtitle);
  doc.moveDown().fontSize(11).fillColor("#172d27");
  write(identity.name, true);
  doc.fontSize(10);
  write(`Student ID: ${identity.student_no}    Program: ${identity.program}`);
  if (identity.department || identity.batch)
    write(`Department: ${identity.department ?? "Unavailable"}    Batch: ${identity.batch ?? "Unavailable"}`);
  if (identity.admission_session || identity.advisor)
    write(`Admission: ${identity.admission_session ?? "Unavailable"}    Advisor: ${identity.advisor ?? "Unavailable"}`);
  doc.moveDown();
  if (courseTable?.length) {
    const columns: ReportColumn[] = [
      {key:"code",label:"Course code",width:62},
      {key:"title",label:"Course title / semester",width:214},
      {key:"credits",label:"Credits",width:48,align:"right"},
      {key:"mark",label:"Mark",width:56,align:"right"},
      {key:"letter",label:"Grade",width:49,align:"center"},
      {key:"points",label:"Points",width:70,align:"right"},
    ];
    const cellFont=(value: unknown,bold=false) => /[\u0980-\u09FF]/.test(String(value)) ? "Bengali" : bold ? "Helvetica-Bold" : "Helvetica";
    const cellHeight=(value: unknown,width: number,bold=false) => {
      const text=safe(value),bengali=/[\u0980-\u09FF]/.test(text);
      const height=doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(9).heightOfString(text.replace(/[\u0980-\u09FF]/g,"W"),{width:width-12,lineGap:2});
      return height+(bengali ? doc.font("Bengali").currentLineHeight(true) : 0)+14;
    };
    const drawCell=(value: unknown,x: number,y: number,column: ReportColumn,bold=false) => {
      const segments=safe(value).split(/([\u0980-\u09FF\u200C\u200D]+)/).filter(Boolean);
      segments.forEach((segment,index) => {
        doc.font(cellFont(segment,bold)).fontSize(9).fillColor("#172d3b");
        const settings={width:column.width-12,lineGap:2,align:column.align ?? "left",continued:index<segments.length-1};
        if (index===0) doc.text(segment,x+6,y+7,settings); else doc.text(segment,settings);
      });
    };
    const drawRow=(row: Partial<ReportCourseRow>,header: boolean,index=0) => {
      const height=Math.max(header ? 32 : 34,...columns.map((column) => {
        const value=header ? column.label : safe(row[column.key]);
        return cellHeight(value,column.width,header);
      }));
      const top=doc.y;
      doc.rect(48,top,499,height).fill(header ? "#e8edf2" : index%2 ? "#f6f8fa" : "#ffffff");
      let x=48;
      for (const column of columns) {
        const value=header ? column.label : safe(row[column.key]);
        drawCell(value,x,top,column,header);
        doc.moveTo(x,top).lineTo(x,top+height).strokeColor("#d4dce3").lineWidth(0.5).stroke();
        x+=column.width;
      }
      doc.moveTo(547,top).lineTo(547,top+height).stroke();
      doc.moveTo(48,top+height).lineTo(547,top+height).stroke();
      doc.x=48;doc.y=top+height;
      return height;
    };
    const continuation=() => {
      doc.addPage();doc.font("Helvetica-Bold").fontSize(12).fillColor("#173f35");
      write(`${title} - continued`,true);doc.fontSize(9).fillColor("#42564f");
      write(`${identity.name} | ${identity.student_no}`);doc.moveDown();drawRow({},true);
    };
    if (doc.y>690) continuation(); else drawRow({},true);
    courseTable.forEach((row,index) => {
      const height=Math.max(34,...columns.map((column) => cellHeight(row[column.key],column.width)));
      if (doc.y+height>742) continuation();
      drawRow(row,false,index);
    });
    doc.y+=16;
  }
  for (const line of lines) {
    const height =
      doc
        .font("Helvetica")
        .heightOfString(safe(line).replace(/[\u0980-\u09FF]/g, "W"), {
          width: 499,
          lineGap: 3,
        }) + 10;
    if (doc.y + height > 760) doc.addPage();
    const y = doc.y;
    doc.fillColor("#172d27").fontSize(10);
    write(line);
    doc
      .moveTo(48, doc.y + 4)
      .lineTo(547, doc.y + 4)
      .strokeColor("#e2e9e6")
      .stroke();
    doc.y = Math.max(doc.y + 12, y + 26);
  }
  const range = doc.bufferedPageRange();
  for (let page = 0; page < range.count; page++) {
    doc.switchToPage(page);
    const bottom = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    doc
      .font("Helvetica")
      .fontSize(8)
      .fillColor("#51685d")
      .text(
        safe(`Portal copy | ${reference} | Page ${page + 1} of ${range.count}`),
        48,
        799,
        { width: 499, lineBreak: false },
      );
    doc.page.margins.bottom = bottom;
  }
  doc.end();
  return finished;
}

studentServices.get(
  "/reports/:kind",
  rateLimit({ windowMs: 60000, limit: 20 }),
  async (req, res) => {
    requireRole(req, "STUDENT");
    const titles: Record<string, string> = {
      transcript: "Academic Transcript",
      enrollment: "Enrollment Confirmation",
      "new-enrollment": "Enrollment Request Form",
      "admit-card": "Examination Admit Card",
      gradesheet: "Semester Gradesheet",
      receipt: "Payment Receipt",
      "history-full": "Full Academic History",
      "history-passed": "Passed Course History",
      "history-failed": "Failed Course History",
      "payment-status": "Student Payment Status",
      "course-gradesheet": "Course Gradesheet",
    };
    const kind = req.params.kind as string;
    if (!Object.hasOwn(titles, kind))
      fail(404, "NOT_FOUND", "Report unavailable.");
    const semester = req.query.semester
      ? positive(req.query.semester, "semester")
      : null;
    if (["enrollment", "new-enrollment", "admit-card", "gradesheet"].includes(kind) && !semester)
      fail(
        422,
        "SEMESTER_REQUIRED",
        "Select a semester before downloading this report.",
      );
    const report = await transaction(async (db) => {
      // All report queries share a consistent transaction snapshot.
      const [identity] = await rows<StudentIdentity>(db, identityQuery, [req.user.id]);
      if (!identity) fail(404, "NOT_FOUND", "Student record unavailable.");
      const p = await policy(db);
      const [term] = semester
        ? await rows<{ name: string }>(db, "SELECT name FROM semesters WHERE id=?", [semester])
        : [];
      if (semester && !term) fail(404, "NOT_FOUND", "Semester unavailable.");
      let lines: string[] = [],courseTable: ReportCourseRow[] | null = null,reportIdentity: ReportIdentity = identity;
      if (["transcript","gradesheet","history-full","history-passed","history-failed","course-gradesheet"].includes(kind)) {
        const academic=await academicRecords(db,req.user);
        reportIdentity=academic.identity;
        let grades=academic.results.filter((grade) => !semester || grade.semester_id===semester);
        if (kind==="history-passed") grades=grades.filter((grade) => grade.status==="Passed");
        if (kind==="history-failed") grades=grades.filter((grade) => grade.status==="Failed");
        if (kind==="course-gradesheet") {
          const offering=positive(req.query.offering,"course offering");
          grades=grades.filter((grade) => grade.offering===offering);
          if (!grades.length) fail(404,"NOT_FOUND","Published course gradesheet unavailable for this account.");
        }
        courseTable=grades.map((grade) => ({code:grade.code,title:`${grade.title}\n${grade.semester} | ${grade.attempt_type}`,credits:Number(grade.credits).toFixed(1),mark:Number(grade.mark).toFixed(2),letter:grade.letter,points:Number(grade.grade_points).toFixed(2)}));
        lines=[];
        if (grades.length) {
          const summary = performance(grades);
          lines.push(`Published courses: ${grades.length}   Attempted credits: ${summary.attempted}   Earned credits: ${summary.earned}`);
          if (kind==="course-gradesheet") {
            const grade=grades[0];
            lines.push(`Course: ${grade.code} - ${grade.title}\nSection: ${grade.section}   Instructor: ${grade.teacher}   Result: ${grade.status}`);
            lines.push(`Recorded component marks: Coursework ${grade.assessment} / 100 (${grade.coursework_weight}% weight); Examination ${grade.exam} / 100 (${100-Number(grade.coursework_weight)}% weight).`);
            lines.push(...grade.assessments.map((assessment) => `${assessment.title} | ${assessment.category}\nMark: ${assessment.mark} / ${assessment.maximum}   Weight: ${assessment.weight}%   Weighted mark: ${assessment.weighted_mark}`));
            lines.push("The published final mark and grade are the authoritative result.");
          }
          if (kind === "gradesheet") {
            const selected=academic.semesters.find((item) => item.id===semester),cumulative=performance(academic.results.filter((grade) => !selected || grade.semester_starts_on<=selected.starts_on));
            lines.push(
              `Semester GPA: ${summary.cgpa!.toFixed(2)}   Cumulative CGPA: ${cumulative.cgpa!.toFixed(2)}`,
            );
          } else if (kind==="transcript" || kind==="history-full")
            lines.push(
              `${semester ? "Semester GPA" : "Cumulative CGPA"}: ${summary.cgpa!.toFixed(2)}   Earned credits: ${summary.earned}`,
            );
          lines.push(
            "This portal copy includes published academic results only.",
          );
        }
      } else if (kind === "enrollment" || kind === "new-enrollment") {
        const regs = await rows<EnrollmentReport>(
          db,
          "SELECT c.code,c.name,c.credits,o.section,u.name instructor,r.status,COALESCE(details.attempt_type,'Regular') attempt_type FROM registrations r JOIN offerings o ON o.id=r.offering JOIN courses c ON c.id=o.course JOIN users u ON u.id=o.teacher LEFT JOIN registration_details details ON details.reg=r.id WHERE r.student=? AND o.term=? AND (r.status='Approved' OR (?=1 AND r.status='Pending')) ORDER BY c.code",
          [req.user.id, semester,kind==="new-enrollment" ? 1 : 0],
        );
        lines = regs.map(
          (r) =>
            `${r.code} - ${r.name}\nCredits: ${r.credits}   Section: ${r.section}   Instructor: ${r.instructor}\nAttempt: ${r.attempt_type}   Status: ${r.status}`,
        );
        if (kind==="new-enrollment" && regs.length) lines.push("Pending course requests require advisor approval and are not confirmed enrollments.");
      } else if (kind === "admit-card") {
        const [permission] = await rows<{ approved: number }>(
          db,
          "SELECT approved FROM admit_card_permissions WHERE student=? AND semester=?",
          [req.user.id, semester],
        );
        if (!permission?.approved)
          fail(
            409,
            "ELIGIBILITY_PENDING",
            "Admit-card eligibility has not been approved by the university for this semester.",
          );
        const exams = await rows<ExamReport>(
          db,
          "SELECT x.*,c.code,rm.name room FROM exam_schedules x JOIN offerings o ON o.id=x.offering JOIN courses c ON c.id=o.course JOIN rooms rm ON rm.id=x.room WHERE o.term=? AND x.state='Published' AND EXISTS(SELECT 1 FROM registrations r WHERE r.offering=o.id AND r.student=? AND r.status='Approved') ORDER BY x.exam_date,x.starts_at",
          [semester, req.user.id],
        );
        lines = exams.map(
          (e) =>
            `${e.code} | ${e.exam_type} | ${e.title}\n${e.exam_date}   ${e.starts_at} - ${e.ends_at}   Venue: ${e.room}`,
        );
      } else if (kind==="payment-status") {
        const bills=await rows<InvoiceReport>(db,`SELECT i.id,i.label,i.amount,i.due,t.name semester,i.amount-COALESCE((SELECT SUM(payment.amount) FROM receipts payment LEFT JOIN receipt_details detail ON detail.receipt=payment.id WHERE payment.invoice=i.id AND COALESCE(detail.state,'Valid')='Valid'),0) balance FROM invoices i LEFT JOIN invoice_details detail ON detail.invoice=i.id LEFT JOIN semesters t ON t.id=detail.term WHERE i.student=?${semester ? " AND detail.term=?" : ""} ORDER BY t.starts_on,i.id`,semester ? [req.user.id,semester] : [req.user.id]);
        lines=bills.map((bill) => `${bill.semester ?? "University account"} | ${bill.label}\nBilled: BDT ${Number(bill.amount).toFixed(2)}   Verified payments/waivers: BDT ${(Number(bill.amount)-Number(bill.balance)).toFixed(2)}\nDue: BDT ${Number(bill.balance).toFixed(2)}   Payment deadline: ${bill.due}`);
        if (bills.length) lines.push(`Total billed: BDT ${bills.reduce((sum,bill) => sum+Number(bill.amount),0).toFixed(2)}   Outstanding: BDT ${bills.reduce((sum,bill) => sum+Number(bill.balance),0).toFixed(2)}\nUnverified payment requests are excluded from confirmed payments.`);
      } else {
        const receipt = positive(req.query.receipt, "receipt");
        const [payment] = await rows<ReceiptReport>(
          db,
          "SELECT p.*,i.label,rd.method FROM receipts p JOIN invoices i ON i.id=p.invoice LEFT JOIN receipt_details rd ON rd.receipt=p.id WHERE p.id=? AND i.student=? AND p.kind='Payment' AND COALESCE(rd.state,'Valid')='Valid'",
          [receipt, req.user.id],
        );
        if (!payment)
          fail(
            404,
            "NOT_FOUND",
            "Verified receipt unavailable for this account.",
          );
        lines = [
          `Receipt reference: ${payment.reference}`,
          `Invoice: ${payment.label}`,
          `Verified amount: BDT ${Number(payment.amount).toFixed(2)}`,
          `Payment method: ${payment.method ?? "Recorded by Accounts"}`,
          `Recorded: ${payment.recorded}`,
        ];
      }
      if (!lines.length)
        fail(
          409,
          "DATA_UNAVAILABLE",
          "Verified information for this report is not yet available.",
        );
      const reference = randomUUID();
      const buffer = await renderStudentReport({
        title: titles[kind],
        institution: p.institution_name,
        identity:reportIdentity,
        subtitle: `${term?.name ?? "Published academic history"} | Generated ${new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", dateStyle: "medium", timeStyle: "short" }).format(new Date())} (Asia/Dhaka)`,
        lines,
        reference,
        courseTable,
      });
      await audit(db, req.user.id, "REPORT_GENERATED", kind, req.user.id);
      return buffer;
    });
    res
      .attachment(`${kind}-${req.user.id}.pdf`)
      .type("application/pdf")
      .send(report);
  },
);
