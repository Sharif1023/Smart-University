import type { Request } from "express";
import type { DatabaseExecutor, DatabaseConnection, SqlMutationResult, User, SqlParams } from "../../types.ts";

type AttemptType = 'Regular' | 'Retake' | 'Recourse';
interface CourseStudent { user_id: number; program_id: number; batch: string; status: string; student_active: number; program_active: number; credit_limit: number | null }
interface CourseSemester { id: number; code: string; name: string; semester_number: number; starts_on: string; ends_on: string; active: number }
interface CourseOffering { id: number; term: number; program: number; batch: string; course: number; code: string; title: string; credits: number; teacher_name: string; section: string; capacity: number; enrolled: number; course_active: number; teacher_active: number; section_status: string }
interface CourseRegistration { id: number; offering: number; course: number; term: number; code: string; credits: number; semester: string; term_start: string; status: string; attempt_type: AttemptType; previous_reg: number | null; points: number | null; letter: string | null; mark: number | null; has_grades: number }
interface CoursePrerequisite { course: number; required_course: number; code: string; minimum: number }
interface CourseMeeting { offering: number; term: number; starts_on: string; ends_on: string; weekday: number; start_time: string; end_time: string }
interface CourseState { student: CourseStudent; semester: CourseSemester; offers: CourseOffering[]; registrations: CourseRegistration[]; prerequisites: CoursePrerequisite[]; routine: CourseMeeting[] }
interface CourseReviewRequest { id: number; attempt_type?: AttemptType; previous_reg?: number | null }

// Student enrollment requests and validation reused by Advisor/Admin course approval.
import { Router } from "express";
import { pool, transaction } from "../../core/database.ts";
import { fail } from "../../core/security.ts";

export const studentCourses = Router();
const read = async <T extends object = Record<string, unknown>>(db: DatabaseExecutor, sql: string, args: SqlParams = []): Promise<T[]> => (await db.execute<T[]>(sql, args))[0];
const active = (registration: Pick<CourseRegistration, "status">) => ["Approved", "Pending"].includes(registration.status);
const id = (value: unknown) => {
  if ((typeof value !== "string" && typeof value !== "number") || !/^[1-9]\d{0,9}$/.test(String(value)) || Number(value) > 2147483647)
    fail(422, "INVALID_INPUT", "Choose a valid course or semester.");
  return Number(value);
};
const bodyFor = (body: unknown, fields: readonly string[]): Record<string, unknown> => {
  if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).some((key) => !fields.includes(key)))
    fail(422, "INVALID_INPUT", "Use the displayed course action and try again.");
  return body as Record<string, unknown>;
};
studentCourses.use((req, _res, next) => {
  if (req.user.role !== "STUDENT") fail(403, "FORBIDDEN", "A student account is required.");
  next();
});

async function loadState(db: DatabaseExecutor, user: Pick<User, "id">, requestedSemester: unknown): Promise<CourseState> {
  const [student] = await read<CourseStudent>(db, "SELECT s.*,u.active student_active,pr.active program_active,p.credit_limit FROM students s JOIN users u ON u.id=s.user_id JOIN programs pr ON pr.id=s.program_id LEFT JOIN program_rules p ON p.program=s.program_id WHERE s.user_id=?", [user.id]);
  if (!student) fail(404, "NOT_FOUND", "Your student record is unavailable.");
  const semesters = await read<CourseSemester>(db, "SELECT t.id,t.code,t.name,p.semester_number,t.starts_on,t.ends_on,t.active FROM study_plan_semesters p JOIN semesters t ON t.id=p.term WHERE p.program=? AND p.batch=? ORDER BY p.semester_number", [student.program_id,student.batch]);
  if (!semesters.length) fail(409, "STUDY_PLAN_REQUIRED", "Your semester plan has not been assigned. Contact university administration.");
  const today = new Date(Date.now()+6*3600000).toISOString().slice(0,10);
  const semester = requestedSemester == null || requestedSemester === ""
    ? semesters.find((term) => term.starts_on <= today && term.ends_on >= today) ?? semesters.find((term) => term.active) ?? semesters[0]
    : semesters.find((term) => term.id === id(requestedSemester));
  if (!semester) fail(404, "NOT_FOUND", "That semester is not part of your study plan.");
  const offers = await read<CourseOffering>(db, "SELECT o.*,c.code,c.name title,c.credits,c.active course_active,u.name teacher_name,u.active teacher_active,COALESCE(sd.status,'Active') section_status,(SELECT COUNT(*) FROM registrations r WHERE r.offering=o.id AND r.status='Approved') enrolled FROM offerings o JOIN courses c ON c.id=o.course JOIN users u ON u.id=o.teacher LEFT JOIN section_details sd ON sd.offering=o.id WHERE o.term=? AND o.program=? AND o.batch=? ORDER BY c.code,o.section", [semester.id,student.program_id,student.batch]);
  const registrations = await read<CourseRegistration>(db, "SELECT r.*,o.course,o.term,c.code,c.credits,t.name semester,t.starts_on term_start,COALESCE(d.attempt_type,'Regular') attempt_type,d.previous_reg,g.letter,g.points,g.mark,(EXISTS(SELECT 1 FROM results z WHERE z.reg=r.id) OR EXISTS(SELECT 1 FROM grade_publications z WHERE z.reg=r.id) OR EXISTS(SELECT 1 FROM assessment_marks z WHERE z.reg=r.id)) has_grades FROM registrations r JOIN offerings o ON o.id=r.offering JOIN courses c ON c.id=o.course JOIN semesters t ON t.id=o.term LEFT JOIN registration_details d ON d.reg=r.id LEFT JOIN results z ON z.reg=r.id AND z.published=1 LEFT JOIN grade_publications g ON g.reg=r.id AND z.reg IS NOT NULL AND g.state IN ('Published','Locked') WHERE r.student=? ORDER BY t.starts_on DESC,r.id DESC", [user.id]);
  const prerequisites = await read<CoursePrerequisite>(db, "SELECT p.course,p.required_course,c.code,COALESCE(g.minimum,0) minimum FROM prerequisites p JOIN courses c ON c.id=p.required_course LEFT JOIN prerequisite_grades g ON g.course=p.course AND g.required_course=p.required_course");
  const routine = await read<CourseMeeting>(db, "SELECT tt.offering,o.term,t.starts_on,t.ends_on,s.weekday,s.start_time,s.end_time FROM timetable tt JOIN offerings o ON o.id=tt.offering JOIN semesters t ON t.id=o.term JOIN time_slots s ON s.id=tt.slot WHERE tt.published=1");
  return {student,semester,offers,registrations,prerequisites,routine};
}

function restriction(state: CourseState, offer: CourseOffering) {
  const {student,semester,registrations,prerequisites,routine} = state;
  if (student.status !== "ACTIVE" || !student.student_active) return "Enrollment is available for active students only.";
  if (!student.program_active) return "Your program is not currently accepting course enrollment.";
  if (!offer.course_active || !offer.teacher_active || offer.section_status === "Closed") return "This course section is not currently available.";
  if (registrations.some((r) => r.term === semester.id && r.course === offer.course && active(r))) return "This course already has an enrollment or a request awaiting advisor approval for the selected semester.";
  if (registrations.some((r) => r.offering === offer.id && r.has_grades)) return "A recorded result already belongs to this attempt. Choose a later semester to repeat the course.";
  if (Number(offer.enrolled) >= Number(offer.capacity)) return "This section is full. Choose another section if available.";
  if (student.credit_limit == null) return "Your program's semester credit limit has not been configured.";
  const credits = registrations.filter((r) => r.term === semester.id && active(r)).reduce((sum,r) => sum+Number(r.credits),0);
  if (credits+Number(offer.credits)>Number(student.credit_limit)) return "Adding this course would exceed your semester credit limit.";
  const missing = prerequisites.filter((p) => p.course === offer.course).filter((p) => !registrations.some((r) => r.course === p.required_course && r.status === "Approved" && r.term_start < semester.starts_on && r.points != null && Number(r.points)>0 && Number(r.points)>=Number(p.minimum)));
  if (missing.length) return "Complete the prerequisite first: "+missing.map((p) => p.code).join(", ")+".";
  const selectedTimes = routine.filter((time) => time.offering === offer.id);
  const registered = new Set(registrations.filter(active).map((r) => r.offering));
  const conflict = selectedTimes.some((selected) => routine.some((other) => other.offering !== offer.id && registered.has(other.offering) && selected.starts_on <= other.ends_on && selected.ends_on >= other.starts_on && selected.weekday === other.weekday && selected.start_time < other.end_time && selected.end_time > other.start_time));
  if (conflict) return "This section overlaps another class in your timetable.";
  return null;
}

// Advisor review rechecks the same plan, repeat, prerequisite, credit and seat
// rules as the student request, excluding only the request being reviewed.
export async function planCourseRequestCheck(db: DatabaseExecutor, studentId: number, offeringId: number, request: CourseReviewRequest | null = null) {
  const [mapped] = await read(db, "SELECT 1 present FROM students s JOIN offerings o ON o.id=? JOIN study_plan_semesters p ON p.program=s.program_id AND p.batch=s.batch AND p.term=o.term WHERE s.user_id=?", [offeringId,studentId]);
  if (!mapped) return {mapped:false};
  const [offering] = await read<Pick<CourseOffering, "term">>(db,"SELECT term FROM offerings WHERE id=?",[offeringId]);
  const state = await loadState(db,{id:studentId},offering.term);
  const offer = state.offers.find((row) => row.id === offeringId);
  if (!offer) return {mapped:true,reason:"This course is unavailable for the student's program and batch."};
  if (request) {
    const current = state.registrations.find((row) => row.id === request.id && row.offering === offeringId);
    if (!current || current.status !== "Pending") return {mapped:true,reason:"Only a pending enrollment request can be reviewed."};
    if (current.has_grades) return {mapped:true,reason:"A recorded grade belongs to this attempt. Its academic history must be preserved."};
    state.registrations = state.registrations.filter((row) => row.id !== request.id);
  }
  const course = courseView(state,offer), attempt = request?.attempt_type ?? "Regular";
  const allowed = {Regular:course.can_enroll,Retake:course.can_retake,Recourse:course.can_recourse}[attempt];
  if (!allowed) return {mapped:true,reason:course.reason ?? "The requested course attempt is no longer academically eligible."};
  const previous = attempt === "Retake" ? course.retake_registration : attempt === "Recourse" ? course.previous_registration : null;
  if (request && (request.previous_reg ?? null) !== previous) return {mapped:true,reason:"The earlier course attempt no longer matches this request. Cancel it and submit the appropriate repeat request."};
  return {mapped:true,reason:null};
}

function courseView(state: CourseState, offer: CourseOffering) {
  const registration = state.registrations.find((r) => r.offering === offer.id);
  const prior = state.registrations.filter((r) => r.course === offer.course && r.status === "Approved" && r.term_start < state.semester.starts_on);
  const official = prior.find((r) => r.points != null);
  const previousResult = official ? {semester:official.semester,grade:official.letter,points:Number(official.points),mark:Number(official.mark),status:Number(official.points)>0 ? "Passed" : "Failed"} : null;
  const blocked = restriction(state,offer);
  const canRegular = !blocked && !prior.length;
  const canRetake = !blocked && Boolean(official && Number(official.points) === 0 && !prior.some((r) => r.points != null && Number(r.points)>0));
  const canRecourse = !blocked && prior.length>0;
  const canDrop = Boolean(state.student.status === "ACTIVE" && registration && active(registration) && !registration.has_grades);
  return {
    offering:offer.id,code:offer.code,title:offer.title,credits:Number(offer.credits),teacher:offer.teacher_name,section:offer.section,
    registration_id:registration?.id ?? null,status:registration?.status ?? "Available",attempt_type:registration?.attempt_type ?? null,
    can_enroll:Boolean(canRegular),can_retake:Boolean(canRetake),can_recourse:Boolean(canRecourse),can_drop:canDrop,
    reason:blocked ?? (prior.length ? previousResult?.status === "Failed" ? "You previously failed this course. Choose Retake or Recourse." : "You have taken this course before. Choose Recourse to take it again." : null),
    previous_result:previousResult,
    drop_reason:registration && active(registration) && registration.has_grades ? "A recorded grade belongs to this attempt, so it cannot be dropped." : null,
    previous_registration:prior[0]?.id ?? null,
    retake_registration:official?.id ?? null,
  };
}

const locked = <T>(fn: (db: DatabaseConnection) => Promise<T>): Promise<T> => transaction(async (db) => {
  const [lock] = await read(db,"SELECT id FROM workflow_lock WHERE id=1 FOR UPDATE");
  if (!lock) fail(503,"CONFIGURATION_REQUIRED","Course actions are unavailable until database setup is complete.");
  return fn(db);
});
async function event(db: DatabaseExecutor,user: Pick<User, "id">,registration: number,state: string,comment: string) {
  await db.execute<SqlMutationResult>("INSERT INTO registration_events(reg,actor,state,comment_text) VALUES(?,?,?,?)",[registration,user.id,state,comment]);
  await db.execute<SqlMutationResult>("INSERT INTO audit_logs(actor_id,action,resource,record_id) VALUES(?,?,?,?)",[user.id,state === "Pending" ? "STUDENT_ENROLLMENT_REQUEST" : "STUDENT_COURSE_DROP","registrations",registration]);
}

studentCourses.get("/",async (req,res) => {
  const state = await loadState(pool,req.user,req.query.semester);
  const courses = state.offers.map((offer) => courseView(state,offer));
  const enrolled = courses.filter((course) => course.status === "Approved"), pending = courses.filter((course) => course.status === "Pending");
  res.json({data:{semester:state.semester,courses,summary:{available:courses.filter((course) => course.can_enroll || course.can_retake || course.can_recourse).length,enrolled:enrolled.length,credits:enrolled.reduce((sum,course) => sum+course.credits,0),pending:pending.length,pending_credits:pending.reduce((sum,course) => sum+course.credits,0),credit_limit:state.student.credit_limit}}});
});

const courseSelection = (value: unknown) => {
  const body = bodyFor(value,["offering","attempt_type"]),offeringId=id(body.offering),attempt=body.attempt_type;
  if (!["Regular","Retake","Recourse"].includes(attempt as string)) fail(422,"INVALID_INPUT","Choose Enroll, Retake or Recourse for this course.");
  return {offeringId,attempt} as { offeringId: number; attempt: AttemptType };
};

async function requestCourse(db: DatabaseExecutor,user: Pick<User, "id">,offeringId: number,attempt: AttemptType,semesterId: number | null = null): Promise<{ registration_id: number; offering: number; attempt_type: AttemptType; status: string; message?: string }> {
    const [offering] = await read<Pick<CourseOffering, "term">>(db,"SELECT term FROM offerings WHERE id=?",[offeringId]);
    if (!offering) fail(404,"NOT_FOUND","This course offering is unavailable.");
    if (semesterId !== null && offering.term !== semesterId) fail(422,"SEMESTER_MISMATCH","Select courses from the chosen semester only.");
    const state = await loadState(db,user,offering.term),offer=state.offers.find((candidate) => candidate.id === offeringId);
    if (!offer) fail(404,"NOT_FOUND","This course offering is unavailable for your program and batch.");
    const course = courseView(state,offer);
    const allowed = {Regular:course.can_enroll,Retake:course.can_retake,Recourse:course.can_recourse}[attempt];
    if (!allowed) fail(409,"ENROLLMENT_UNAVAILABLE",course.reason ?? (attempt === "Retake" ? "Retake requires a previous published failed result." : attempt === "Recourse" ? "Recourse requires a previous course attempt." : "Choose the appropriate repeat action for this previously taken course."));
    let registration = course.registration_id;
    if (registration) await db.execute<SqlMutationResult>("UPDATE registrations SET status='Pending' WHERE id=? AND student=?",[registration,user.id]);
    else {
      const [created] = await db.execute<SqlMutationResult>("INSERT INTO registrations(student,offering,status) VALUES(?,?,'Pending')",[user.id,offeringId]);
      registration=created.insertId;
    }
    await db.execute<SqlMutationResult>("INSERT INTO registration_details(reg,attempt_type,previous_reg) VALUES(?,?,?) ON DUPLICATE KEY UPDATE attempt_type=VALUES(attempt_type),previous_reg=VALUES(previous_reg)",[registration,attempt,attempt === "Regular" ? null : attempt === "Retake" ? course.retake_registration : course.previous_registration]);
    await event(db,user,registration,"Pending",attempt+" enrollment requested; awaiting advisor approval");
    const [assigned] = await read<{ advisor: number }>(db,"SELECT a.advisor FROM advising a JOIN users u ON u.id=a.advisor AND u.role='ADVISOR' AND u.active=1 WHERE a.student=?",[user.id]);
    if (assigned) await db.execute<SqlMutationResult>("INSERT INTO notifications(recipient,message) SELECT u.id,? FROM users u LEFT JOIN notification_preferences p ON p.user_id=u.id WHERE u.id=? AND COALESCE(p.academic,1)=1",[offer.code+" · "+attempt+" enrollment request awaits your review",assigned.advisor]);
    else await db.execute<SqlMutationResult>("INSERT INTO notifications(recipient,message) SELECT u.id,? FROM users u LEFT JOIN notification_preferences p ON p.user_id=u.id WHERE u.role='ADMIN' AND u.active=1 AND COALESCE(p.academic,1)=1",[offer.code+" enrollment request needs approval; this student has no active advisor."]);
    return {registration_id:registration,offering:offeringId,attempt_type:attempt,status:"Pending"};
}

studentCourses.post("/enroll",async (req,res) => {
  const {offeringId,attempt} = courseSelection(req.body);
  const result = await locked((db) => requestCourse(db,req.user,offeringId,attempt));
  result.message="Request submitted for academic approval. The course will appear in My Courses after approval.";
  res.json({data:result});
});

studentCourses.post("/enroll-batch",async (req,res) => {
  const body=bodyFor(req.body,["semester","selected"]),semester=id(body.semester);
  if (!Array.isArray(body.selected) || !body.selected.length || body.selected.length>24)
    fail(422,"INVALID_INPUT","Select between 1 and 24 courses before submitting enrollment.");
  const selected=body.selected.map(courseSelection);
  if (new Set(selected.map((course) => course.offeringId)).size!==selected.length)
    fail(422,"DUPLICATE_SELECTION","Select each course section once.");
  const requests=await locked(async (db) => {
    await loadState(db,req.user,semester);
    const completed=[];
    for (const {offeringId,attempt} of selected)
      completed.push(await requestCourse(db,req.user,offeringId,attempt,semester));
    return completed;
  });
  res.json({data:{status:"Pending",requests,message:`${requests.length} course request${requests.length===1 ? "" : "s"} submitted for academic approval. Courses appear in My Courses after approval.`}});
});

studentCourses.post("/:registration/drop",async (req,res) => {
  const registrationId=id(req.params.registration),body=bodyFor(req.body,["semester"]),semesterId=id(body.semester);
  const result = await locked(async (db) => {
    const state = await loadState(db,req.user,semesterId);
    if (state.student.status !== "ACTIVE") fail(403,"INACTIVE_STUDENT","Course changes are available for active students only.");
    const registration=state.registrations.find((r) => r.id === registrationId && r.term === state.semester.id);
    if (!registration) fail(404,"NOT_FOUND","This registration is unavailable for your selected semester.");
    if (!active(registration)) fail(409,"DROP_UNAVAILABLE","Only an enrolled or pending course can be dropped.");
    if (registration.has_grades) fail(409,"GRADE_RECORDED","This attempt has a recorded grade and must remain in your academic history.");
    await db.execute<SqlMutationResult>("UPDATE registrations SET status='Dropped' WHERE id=? AND student=?",[registrationId,req.user.id]);
    const pending = registration.status === "Pending";
    await event(db,req.user,registrationId,"Dropped",pending ? "Student cancelled pending enrollment request" : "Student self-service course drop");
    return {registration_id:registrationId,status:"Dropped",message:pending ? "Enrollment request cancelled." : "Course dropped. Your earlier academic history has been preserved."};
  });
  res.json({data:result});
});
