import type { Request } from "express";
import type { DatabaseExecutor, DatabaseConnection, SqlMutationResult, User, SqlParams } from "../../types.ts";
interface PortalStudent { user_id: number; program_id: number; batch: string; status: string; configured_credits: number }
interface ProfileRequest { id: number; student: number; student_name: string; changes_json: string | Record<string, unknown>; status: string; reason: string; review_note: string | null; created_at: string; reviewed_at: string | null }
interface EvaluationPeriod { id: number; is_open: number }
interface EmailAccount { address: string; status: string }
interface EmailPolicy { recovery_url: string | null; instructions: string }
interface SupportTicket { id: number; description: string; status: string; created_at: string; updated_at: string }
interface SupportReply { id: number; ticket: number; message: string; created_at: string; author: string }
interface AdvisingMeeting { id: number; student: number; advisor: number; current_advisor: number | null; requested_at: string; status: string }
interface Curriculum { id: number; version: string; total_credits: number; approved: number }
interface CurriculumRequirement { course: number; code: string; name: string; credits: number; minimum_points: number; required: number; points: number | null; in_progress: number; status?: string }
// Student profile requests, evaluations, advising, email and graduation services.
import { Router } from "express";
import { pool, transaction } from "../../core/database.ts";
import { fail } from "../../core/security.ts";
import { isIsoDate } from "../../core/validation.ts";
import { visibleSemesters, selectSemester } from "./study-plan.ts";

export const studentPortal = Router();
const read = async <T extends object = Record<string, unknown>>(db: DatabaseExecutor, sql: string, values: SqlParams = []): Promise<T[]> => (await db.execute<T[]>(sql, values))[0];
const invalid: (message: string) => never = (message) => fail(422, "INVALID_INPUT", message);
const role = (req: Request, ...roles: User["role"][]) => {
  if (!roles.includes(req.user.role))
    fail(403, "FORBIDDEN", "This service is unavailable for your role.");
};
const number = (value: unknown) => {
  if (
    (typeof value !== "string" && typeof value !== "number") ||
    (typeof value === "string" && !/^[1-9]\d*$/.test(value as string))
  )
    invalid("Choose a valid record.");
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < 1) invalid("Choose a valid record.");
  return n;
};
const text = (value: unknown, max: number, optional = false) => {
  if (
    typeof value !== "string" ||
    (!optional && !value.trim()) ||
    value.length > max ||
    /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value)
  )
    invalid("Enter a valid value within the displayed length limit.");
  return value.trim();
};
const datetime = (value: unknown) => {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d\d-\d\d[T ]\d\d:\d\d(?::\d\d)?$/.test(value) ||
    !isIsoDate(value.slice(0, 10))
  )
    invalid(
      "Enter a valid date and time in the university timezone (Asia/Dhaka).",
    );
  if (
    Number(value.slice(11, 13)) > 23 ||
    Number(value.slice(14, 16)) > 59 ||
    Number(value.slice(17, 19) || 0) > 59
  )
    invalid("Enter a valid time.");
  return value.replace("T", " ").padEnd(19, ":00");
};
const locked = <T>(fn: (db: DatabaseConnection) => Promise<T>): Promise<T> =>
  transaction(async (db) => {
    await db.execute("SELECT id FROM workflow_lock WHERE id=1 FOR UPDATE");
    return fn(db);
  });
const audit = (db: DatabaseExecutor, req: Request, action: string, resource: string, id: number) =>
  db.execute<SqlMutationResult>(
    "INSERT INTO audit_logs(actor_id,action,resource,record_id) VALUES(?,?,?,?)",
    [req.user.id, action, resource, id],
  );
const notify = async (db: DatabaseExecutor, recipient: number, message: string) => {
  const [preference] = await read<{ academic: number }>(
    db,
    "SELECT academic FROM notification_preferences WHERE user_id=?",
    [recipient],
  );
  if (preference?.academic !== 0)
    await db.execute<SqlMutationResult>(
      "INSERT INTO notifications(recipient,message) VALUES(?,?)",
      [recipient, message],
    );
};
const ownStudent = async (db: DatabaseExecutor, req: Request) => {
  role(req, "STUDENT");
  const [student] = await read<PortalStudent>(
    db,
    "SELECT s.*,p.credits configured_credits FROM students s JOIN programs p ON p.id=s.program_id WHERE s.user_id=?",
    [req.user.id],
  );
  if (!student) fail(404, "NOT_FOUND", "Student record is unavailable.");
  return student;
};

studentPortal.get("/profile-requests", async (req, res) => {
  role(req, "STUDENT", "ADMIN");
  const data = await read<ProfileRequest>(
    pool,
    `SELECT r.id,r.student,u.name student_name,r.changes_json,r.reason,r.status,r.review_note,r.created_at,r.reviewed_at FROM profile_update_requests r JOIN users u ON u.id=r.student ${req.user.role === "ADMIN" ? "" : "WHERE r.student=?"} ORDER BY r.id DESC LIMIT 200`,
    req.user.role === "ADMIN" ? [] : [req.user.id],
  );
  res.json({
    data: data.map(({ changes_json, ...r }) => ({
      ...r,
      changes: typeof changes_json === "string" ? JSON.parse(changes_json) : changes_json,
    })),
  });
});
studentPortal.post("/profile-requests", async (req, res) => {
  role(req, "STUDENT");
  const body = req.body ?? {},
    changes = body.changes;
  if (
    !changes ||
    Array.isArray(changes) ||
    typeof changes !== "object" ||
    !Object.keys(changes).length
  )
    invalid("Choose at least one profile field to correct.");
  const normalized: Record<string, string> = {};
  for (const [key, value] of Object.entries(changes)) {
    if (!["date_of_birth", "guardian_name", "guardian_phone"].includes(key))
      invalid("That field cannot be changed through this request.");
    normalized[key] = text(value, key === "guardian_name" ? 100 : 32);
    if (
      key === "date_of_birth" &&
      (!isIsoDate(value) || (value as string) > new Date().toISOString().slice(0, 10))
    )
      invalid("Enter a valid date of birth.");
    if (key === "guardian_phone" && !/^\+?[0-9 ()-]{6,32}$/.test(value as string))
      invalid("Enter a valid guardian phone number.");
  }
  const reason = text(body.reason, 1000);
  const id = await locked(async (db) => {
    await ownStudent(db, req);
    if (
      (
        await read<ProfileRequest>(
          db,
          "SELECT id FROM profile_update_requests WHERE student=? AND status='Pending'",
          [req.user.id],
        )
      ).length
    )
      fail(
        409,
        "PENDING_REQUEST",
        "Your previous profile request is awaiting review.",
      );
    const [result] = await db.execute<SqlMutationResult>(
      "INSERT INTO profile_update_requests(student,changes_json,reason) VALUES(?,?,?)",
      [req.user.id, JSON.stringify(normalized), reason],
    );
    await audit(
      db,
      req,
      "PROFILE_REQUEST",
      "profile_update_requests",
      result.insertId,
    );
    return result.insertId;
  });
  res.status(201).json({ data: { id } });
});
studentPortal.post("/profile-requests/:id/decision", async (req, res) => {
  role(req, "ADMIN");
  const id = number(req.params.id),
    decision = req.body?.decision,
    note = text(req.body?.note ?? "", 1000, true);
  if (!["Approved", "Rejected"].includes(decision) || !note)
    invalid("Choose a decision and provide a review note.");
  await locked(async (db) => {
    const [request] = await read<ProfileRequest>(
      db,
      "SELECT * FROM profile_update_requests WHERE id=? FOR UPDATE",
      [id],
    );
    if (!request) fail(404, "NOT_FOUND", "Profile request unavailable.");
    if (request.status !== "Pending")
      fail(409, "ALREADY_REVIEWED", "This request has already been reviewed.");
    if (decision === "Approved") {
      await db.execute<SqlMutationResult>(
        "INSERT IGNORE INTO student_profiles(student) VALUES(?)",
        [request.student],
      );
      for (const [key, value] of Object.entries(
        typeof request.changes_json === "string" ? JSON.parse(request.changes_json) : request.changes_json,
      )) {
        if (!["date_of_birth", "guardian_name", "guardian_phone"].includes(key))
          fail(
            409,
            "INVALID_REQUEST",
            "Stored request needs administrative correction.",
          );
        await db.execute(
          `UPDATE student_profiles SET ${key}=? WHERE student=?`,
          [value, request.student],
        );
      }
    }
    await db.execute<SqlMutationResult>(
      "UPDATE profile_update_requests SET status=?,reviewer=?,review_note=?,reviewed_at=NOW() WHERE id=?",
      [decision, req.user.id, note, id],
    );
    await audit(
      db,
      req,
      "PROFILE_" + decision.toUpperCase(),
      "profile_update_requests",
      id,
    );
    await notify(
      db,
      request.student,
      "Your profile correction request was " + decision.toLowerCase() + ".",
    );
  });
  res.json({ data: true });
});

studentPortal.get("/evaluations", async (req, res) => {
  await ownStudent(pool, req);
  const semester =
    req.query.semester === undefined || req.query.semester === ""
      ? null
      : number(req.query.semester);
  const data = await read(
    pool,
    "SELECT p.id,p.offering,c.code course,c.name course_name,c.credits,o.section,s.name semester,u.name instructor,p.opens_at,p.closes_at,EXISTS(SELECT 1 FROM course_evaluation_responses e WHERE e.period_id=p.id AND e.student=?) submitted,(NOW() BETWEEN p.opens_at AND p.closes_at) AS `open` FROM course_evaluation_periods p JOIN offerings o ON o.id=p.offering JOIN courses c ON c.id=o.course JOIN semesters s ON s.id=o.term JOIN users u ON u.id=o.teacher WHERE EXISTS(SELECT 1 FROM registrations r WHERE r.offering=o.id AND r.student=? AND r.status='Approved') AND (? IS NULL OR o.term=?) ORDER BY p.closes_at DESC",
    [req.user.id, req.user.id, semester, semester],
  );
  res.json({ data });
});
studentPortal.post("/evaluations/:id", async (req, res) => {
  role(req, "STUDENT");
  const id = number(req.params.id),
    body = req.body ?? {},
    ratings = [body.teacher_rating, body.course_rating];
  if (ratings.some((n) => !Number.isInteger(n) || n < 1 || n > 5))
    invalid("Choose both ratings from 1 to 5.");
  const comment = text(body.comment ?? "", 3000, true);
  await locked(async (db) => {
    const [period] = await read<EvaluationPeriod>(
      db,
      "SELECT p.id,(NOW() BETWEEN p.opens_at AND p.closes_at) is_open FROM course_evaluation_periods p WHERE p.id=? AND EXISTS(SELECT 1 FROM registrations r WHERE r.offering=p.offering AND r.student=? AND r.status='Approved') FOR UPDATE",
      [id, req.user.id],
    );
    if (!period)
      fail(
        404,
        "NOT_FOUND",
        "Evaluation unavailable for your registered courses.",
      );
    if (!period.is_open)
      fail(409, "EVALUATION_CLOSED", "This evaluation period is closed.");
    if (
      (
        await read(
          db,
          "SELECT id FROM course_evaluation_responses WHERE period_id=? AND student=?",
          [id, req.user.id],
        )
      ).length
    )
      fail(
        409,
        "ALREADY_SUBMITTED",
        "Your confidential evaluation has already been submitted.",
      );
    await db.execute<SqlMutationResult>(
      "INSERT INTO course_evaluation_responses(period_id,student,teacher_rating,course_rating,comment_text) VALUES(?,?,?,?,?)",
      [id, req.user.id, ...ratings, comment || null],
    );
    // Do not store ratings, comments or response IDs in the general audit trail.
    await audit(db, req, "EVALUATION_SUBMITTED", "evaluation_periods", id);
  });
  res.status(201).json({ data: true });
});

studentPortal.get("/email", async (req, res) => {
  await ownStudent(pool, req);
  const [account] = await read<EmailAccount>(
    pool,
    "SELECT address,status FROM university_email_accounts WHERE student=?",
    [req.user.id],
  );
  const [policy] = await read<EmailPolicy>(
    pool,
    "SELECT recovery_url,instructions FROM university_email_policy WHERE id=1",
  );
  const recoveryRequests = await read<SupportTicket>(pool, "SELECT id,description,status,created_at,updated_at FROM support_tickets WHERE student=? AND category='Technical' AND subject='University email recovery' ORDER BY id DESC LIMIT 50", [req.user.id]);
  const replies = await read<SupportReply>(pool, "SELECT r.id,r.ticket,r.message,r.created_at,u.name author FROM support_replies r JOIN support_tickets t ON t.id=r.ticket JOIN users u ON u.id=r.author WHERE t.student=? AND t.category='Technical' AND t.subject='University email recovery' ORDER BY r.id", [req.user.id]);
  res.json({
    data: {
      address: account?.address ?? null,
      status: account?.status ?? "Not assigned",
      recovery_url: policy?.recovery_url ?? null,
      instructions:
        policy?.instructions ??
        "University email provisioning and recovery instructions have not been configured. Contact university administration through Helpdesk.",
      configured: Boolean(account && policy),
      recovery_requests: recoveryRequests.map((request) => ({ ...request, replies: replies.filter((reply) => reply.ticket === request.id) })),
    },
  });
});

studentPortal.post("/email/recovery", async (req, res) => {
  role(req, "STUDENT");
  const body = req.body;
  if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).some((key) => !["reason", "semester"].includes(key)))
    invalid("Use the email recovery request form.");
  const reason = text(body.reason, 2000);
  const requestedSemester = body.semester === undefined || body.semester === "" ? null : number(body.semester);
  const ticket = await locked(async (db) => {
    await ownStudent(db, req);
    const [permission] = await read(db, "SELECT permission_name FROM role_permissions WHERE role_name='STUDENT' AND permission_name='support_ticket'");
    if (!permission) fail(403, "FORBIDDEN", "Your account is not authorized to open support requests.");
    const semesters = await visibleSemesters(db, req.user);
    if (requestedSemester !== null && !semesters.some((semester) => semester.id === requestedSemester))
      fail(404, "NOT_FOUND", "Choose a semester from your study plan.");
    const semester = selectSemester(semesters, requestedSemester ?? undefined);
    const [open] = await read(db, "SELECT id FROM support_tickets WHERE student=? AND category='Technical' AND subject='University email recovery' AND status IN ('Open','In progress') LIMIT 1", [req.user.id]);
    if (open) fail(409, "RECOVERY_PENDING", "Your email recovery request is already awaiting a response. Follow ticket #" + open.id + " below.");
    const [account] = await read<EmailAccount>(db, "SELECT address FROM university_email_accounts WHERE student=?", [req.user.id]);
    const [created] = await db.execute<SqlMutationResult>("INSERT INTO support_tickets(student,category,subject,description,semester_id) VALUES(?,'Technical','University email recovery',?,?)", [req.user.id, "University email: " + (account?.address || "Not assigned") + "\nRecovery request: " + reason, semester?.id ?? null]);
    await audit(db, req, "EMAIL_RECOVERY_REQUEST", "support_tickets", created.insertId);
    const admins = await read<{ id: number }>(db, "SELECT id FROM users WHERE role='ADMIN' AND active=1");
    for (const admin of admins) await notify(db, admin.id, "A student requested university email recovery. Review support ticket #" + created.insertId + ".");
    return created.insertId;
  });
  res.status(201).json({ data: { id: ticket, message: "Recovery request sent to university support. Follow the ticket status and reply below." } });
});

studentPortal.get("/advising", async (req, res) => {
  role(req, "STUDENT", "ADVISOR", "ADMIN");
  const student = req.user.role === "STUDENT";
  const term = student && req.query.semester
    ? selectSemester(await visibleSemesters(pool, req.user), req.query.semester)
    : null;
  const [advisor] = student
    ? await read(
        pool,
        "SELECT u.id,u.name,u.email,f.designation FROM advising a JOIN users u ON u.id=a.advisor LEFT JOIN faculty f ON f.user_id=u.id WHERE a.student=?",
        [req.user.id],
      )
    : [];
  const meetings = await read(
    pool,
    `SELECT m.*,u.name student_name,a.name advisor_name FROM advising_meetings m JOIN users u ON u.id=m.student JOIN users a ON a.id=m.advisor WHERE ${student ? "m.student=?" : req.user.role === "ADMIN" ? "1=1" : "m.advisor=? AND EXISTS(SELECT 1 FROM advising v WHERE v.student=m.student AND v.advisor=?)"}${term ? " AND m.requested_at>=? AND m.requested_at<DATE_ADD(CAST(? AS DATE),INTERVAL 1 DAY)" : ""} ORDER BY m.requested_at DESC LIMIT 200`,
    student
      ? term ? [req.user.id, term.starts_on, term.ends_on] : [req.user.id]
      : req.user.role === "ADMIN"
        ? []
        : [req.user.id, req.user.id],
  );
  const approvals = student
    ? await read(
        pool,
        `SELECT c.code,t.name semester,o.section,r.status FROM registrations r JOIN offerings o ON o.id=r.offering JOIN courses c ON c.id=o.course JOIN semesters t ON t.id=o.term WHERE r.student=?${term ? " AND o.term=?" : ""} ORDER BY t.starts_on DESC,c.code`,
        term ? [req.user.id, term.id] : [req.user.id],
      )
    : [];
  const history = student
    ? await read(
        pool,
        "SELECT h.effective,u.name advisor_name FROM advisor_history h JOIN users u ON u.id=h.advisor WHERE h.student=? ORDER BY h.effective DESC",
        [req.user.id],
      )
    : [];
  res.json({
    data: { advisor: advisor ?? null, meetings, approvals, history },
  });
});
studentPortal.post("/meetings", async (req, res) => {
  role(req, "STUDENT");
  const requested = datetime(req.body?.requested_at),
    subject = text(req.body?.subject, 140),
    message = text(req.body?.message, 3000);
  const id = await locked(async (db) => {
    const student = await ownStudent(db, req);
    if (student.status !== "ACTIVE")
      invalid("Meeting requests require an active student record.");
    const [advisor] = await read<{ advisor: number }>(
      db,
      "SELECT a.advisor FROM advising a JOIN users u ON u.id=a.advisor AND u.active=1 WHERE a.student=?",
      [req.user.id],
    );
    if (!advisor)
      fail(
        409,
        "NO_ADVISOR",
        "An academic advisor has not been assigned. Contact administration.",
      );
    if (
      !(await read<{ is_future: number }>(db, "SELECT ? > NOW() is_future", [requested]))[0].is_future
    )
      invalid("Choose a future meeting time in Asia/Dhaka.");
    if (
      (
        await read(
          db,
          "SELECT id FROM advising_meetings WHERE student=? AND requested_at=? AND status IN ('Pending','Accepted')",
          [req.user.id, requested],
        )
      ).length
    )
      fail(
        409,
        "DUPLICATE_REQUEST",
        "You already have a meeting request for this time.",
      );
    const [result] = await db.execute<SqlMutationResult>(
      "INSERT INTO advising_meetings(student,advisor,requested_at,subject,message) VALUES(?,?,?,?,?)",
      [req.user.id, advisor.advisor, requested, subject, message],
    );
    await audit(
      db,
      req,
      "ADVISING_REQUEST",
      "advising_meetings",
      result.insertId,
    );
    await notify(
      db,
      advisor.advisor,
      "A student has requested an academic advising meeting.",
    );
    return result.insertId;
  });
  res.status(201).json({ data: { id } });
});
studentPortal.post("/meetings/:id/decision", async (req, res) => {
  role(req, "ADVISOR", "ADMIN");
  const id = number(req.params.id),
    decision = req.body?.decision,
    note = text(req.body?.note ?? "", 1000, true);
  if (!["Accepted", "Rejected", "Completed"].includes(decision))
    invalid("Choose an advising decision.");
  await locked(async (db) => {
    const [meeting] = await read<AdvisingMeeting>(
      db,
      "SELECT m.*,a.advisor current_advisor FROM advising_meetings m LEFT JOIN advising a ON a.student=m.student WHERE m.id=? FOR UPDATE",
      [id],
    );
    if (
      !meeting ||
      (req.user.role !== "ADMIN" &&
        (meeting.advisor !== req.user.id ||
          meeting.current_advisor !== req.user.id))
    )
      fail(404, "NOT_FOUND", "Meeting request unavailable.");
    if (
      (meeting.status !== "Pending" && decision !== "Completed") ||
      (decision === "Completed" && meeting.status !== "Accepted")
    )
      fail(
        409,
        "INVALID_STATE",
        "That meeting decision is unavailable in its current state.",
      );
    if (
      decision === "Accepted" &&
      (
        await read(
          db,
          "SELECT id FROM advising_meetings WHERE advisor=? AND requested_at=? AND status='Accepted' AND id<>?",
          [meeting.advisor, meeting.requested_at, id],
        )
      ).length
    )
      fail(
        409,
        "TIME_CONFLICT",
        "Another advising meeting is already accepted at this time.",
      );
    await db.execute<SqlMutationResult>(
      "UPDATE advising_meetings SET status=?,review_note=?,reviewed_at=NOW() WHERE id=?",
      [decision, note || null, id],
    );
    await audit(
      db,
      req,
      "ADVISING_" + decision.toUpperCase(),
      "advising_meetings",
      id,
    );
    await notify(
      db,
      meeting.student,
      "Your advising meeting request is " + decision.toLowerCase() + ".",
    );
  });
  res.json({ data: true });
});

studentPortal.get("/graduation", async (req, res) => {
  const student = await ownStudent(pool, req);
  const curricula = await read<Curriculum>(
    pool,
    "SELECT id,version,total_credits,approved FROM program_curricula WHERE program=? AND batch=? AND approved=1 ORDER BY id DESC",
    [student.program_id, student.batch],
  );
  const curriculum = curricula[0];
  const inProgress = await read(
    pool,
    "SELECT DISTINCT c.code,c.name course_name,c.credits FROM registrations r JOIN offerings o ON o.id=r.offering JOIN courses c ON c.id=o.course WHERE r.student=? AND r.status='Approved' AND NOT EXISTS(SELECT 1 FROM grade_publications g WHERE g.reg=r.id AND g.state IN ('Published','Locked'))",
    [req.user.id],
  );
  if (!curriculum)
    return res.json({
      data: {
        configured: false,
        warning:
          "An approved curriculum has not been configured for your program and batch. Graduation requirements cannot yet be verified.",
        curriculum: null,
        requirements: [],
        completed_credits: null,
        remaining_credits: null,
        in_progress: inProgress,
        ready: false,
        pending_verification: true,
      },
    });
  const requirements = await read<CurriculumRequirement>(
    pool,
    "SELECT cr.course,c.code,c.name,c.credits,cr.minimum_points,cr.required,(SELECT MAX(g.points) FROM grade_publications g JOIN results z ON z.reg=g.reg AND z.published=1 JOIN registrations r ON r.id=g.reg AND r.status='Approved' JOIN offerings o ON o.id=r.offering WHERE r.student=? AND o.course=cr.course AND g.state IN ('Published','Locked')) points,EXISTS(SELECT 1 FROM registrations r JOIN offerings o ON o.id=r.offering WHERE r.student=? AND r.status='Approved' AND o.course=cr.course AND NOT EXISTS(SELECT 1 FROM grade_publications g WHERE g.reg=r.id AND g.state IN ('Published','Locked'))) in_progress FROM curriculum_requirements cr JOIN courses c ON c.id=cr.course WHERE cr.curriculum=? ORDER BY cr.required DESC,c.code",
    [req.user.id, req.user.id, curriculum.id],
  );
  let completed = 0;
  for (const requirement of requirements) {
    requirement.status =
      requirement.points !== null &&
      Number(requirement.points) >= Number(requirement.minimum_points)
        ? "Completed"
        : requirement.in_progress
          ? "In progress"
          : "Remaining";
    if (requirement.status === "Completed")
      completed += Number(requirement.credits);
  }
  const totalMapped = requirements.reduce(
    (sum, r) => sum + Number(r.credits),
    0,
  );
  const incomplete =
    !requirements.length ||
    totalMapped < Number(curriculum.total_credits) ||
    curricula.length > 1;
  res.json({
    data: {
      configured: true,
      warning: incomplete
        ? "Curriculum data is incomplete or more than one approved version applies. Administrative verification is required."
        : "This tracker shows recorded academic requirements. Final graduation approval and institutional clearance require university verification.",
      curriculum,
      requirements,
      completed_credits: completed,
      remaining_credits: Math.max(
        0,
        Number(curriculum.total_credits) - completed,
      ),
      in_progress: inProgress,
      ready: false,
      pending_verification: true,
    },
  });
});

studentPortal.get("/admin/evaluation-periods", async (req, res) => {
  role(req, "ADMIN");
  res.json({
    data: await read(
      pool,
      "SELECT p.*,c.code,o.section,t.code semester FROM course_evaluation_periods p JOIN offerings o ON o.id=p.offering JOIN courses c ON c.id=o.course JOIN semesters t ON t.id=o.term ORDER BY p.id DESC",
    ),
  });
});
studentPortal.post("/admin/evaluation-periods", async (req, res) => {
  role(req, "ADMIN");
  const offering = number(req.body?.offering),
    opens = datetime(req.body?.opens_at),
    closes = datetime(req.body?.closes_at);
  if (closes <= opens)
    invalid("Evaluation closing time must follow its opening time.");
  await locked(async (db) => {
    if (
      !(await read(db, "SELECT id FROM offerings WHERE id=?", [offering]))
        .length
    )
      invalid("Choose an existing course offering.");
    const [existing] = await read<{ id: number }>(
      db,
      "SELECT id FROM course_evaluation_periods WHERE offering=?",
      [offering],
    );
    if (
      existing &&
      (
        await read(
          db,
          "SELECT id FROM course_evaluation_responses WHERE period_id=? LIMIT 1",
          [existing.id],
        )
      ).length
    )
      fail(
        409,
        "RESPONSES_EXIST",
        "Evaluation dates cannot change after responses have been submitted.",
      );
    const [result] = await db.execute<SqlMutationResult>(
      "INSERT INTO course_evaluation_periods(offering,opens_at,closes_at,created_by) VALUES(?,?,?,?) ON DUPLICATE KEY UPDATE opens_at=VALUES(opens_at),closes_at=VALUES(closes_at)",
      [offering, opens, closes, req.user.id],
    );
    await audit(
      db,
      req,
      "EVALUATION_PERIOD",
      "evaluation_periods",
      existing?.id ?? result.insertId,
    );
  });
  res.json({ data: true });
});
studentPortal.get("/admin/email-policy", async (req, res) => {
  role(req, "ADMIN");
  res.json({
    data: (
      await read<EmailPolicy>(
        pool,
        "SELECT recovery_url,instructions FROM university_email_policy WHERE id=1",
      )
    )[0] ?? { recovery_url: "", instructions: "" },
  });
});
studentPortal.put("/admin/email-policy", async (req, res) => {
  role(req, "ADMIN");
  const url = text(req.body?.recovery_url ?? "", 1200, true),
    instructions = text(req.body?.instructions, 3000);
  if (url) {
    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      invalid("Enter a valid HTTPS recovery URL.");
    }
    if (parsed.protocol !== "https:" || parsed.username || parsed.password)
      invalid("Use an HTTPS recovery URL without credentials.");
  }
  await locked(async (db) => {
    await db.execute<SqlMutationResult>(
      "INSERT INTO university_email_policy(id,recovery_url,instructions,updated_by) VALUES(1,?,?,?) ON DUPLICATE KEY UPDATE recovery_url=VALUES(recovery_url),instructions=VALUES(instructions),updated_by=VALUES(updated_by)",
      [url || null, instructions, req.user.id],
    );
    await audit(db, req, "EMAIL_POLICY", "university_email_policy", 1);
  });
  res.json({ data: true });
});
studentPortal.put("/admin/student-email/:id", async (req, res) => {
  role(req, "ADMIN");
  const id = number(req.params.id),
    address = text(req.body?.address, 180).toLowerCase(),
    status = req.body?.status;
  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) ||
    !["Active", "Suspended", "Pending"].includes(status)
  )
    invalid("Enter an institutional email address and valid status.");
  await locked(async (db) => {
    if (
      !(await read(db, "SELECT user_id FROM students WHERE user_id=?", [id]))
        .length
    )
      invalid("Student record unavailable.");
    if (
      (
        await read(
          db,
          "SELECT student FROM university_email_accounts WHERE address=? AND student<>?",
          [address, id],
        )
      ).length
    )
      fail(
        409,
        "EMAIL_ASSIGNED",
        "This institutional address is already assigned.",
      );
    await db.execute<SqlMutationResult>(
      "INSERT INTO university_email_accounts(student,address,status,updated_by) VALUES(?,?,?,?) ON DUPLICATE KEY UPDATE address=VALUES(address),status=VALUES(status),updated_by=VALUES(updated_by)",
      [id, address, status, req.user.id],
    );
    await audit(db, req, "STUDENT_EMAIL", "email_accounts", id);
  });
  res.json({ data: true });
});
studentPortal.get("/admin/curricula", async (req, res) => {
  role(req, "ADMIN");
  res.json({
    data: await read(
      pool,
      "SELECT c.*,p.name program_name,(SELECT COUNT(*) FROM curriculum_requirements r WHERE r.curriculum=c.id) requirement_count FROM program_curricula c JOIN programs p ON p.id=c.program ORDER BY c.id DESC",
    ),
  });
});
studentPortal.post("/admin/curricula", async (req, res) => {
  role(req, "ADMIN");
  const body = req.body ?? {},
    program = number(body.program),
    batch = text(body.batch, 30),
    version = text(body.version, 80),
    credits = Number(body.total_credits);
  if (
    !Number.isFinite(credits) ||
    credits <= 0 ||
    credits > 999 ||
    Math.round(credits * 10) !== credits * 10 ||
    typeof body.approved !== "boolean"
  )
    invalid("Enter valid required credits and an explicit approval status.");
  if (
    !Array.isArray(body.requirements) ||
    !body.requirements.length ||
    body.requirements.length > 300
  )
    invalid("Provide between 1 and 300 curriculum course requirements.");
  const seen = new Set();
  const requirements = body.requirements.map((r: { course: unknown; minimum_points: unknown; required: unknown }) => {
    const course = number(r.course),
      minimum = Number(r.minimum_points);
    if (
      seen.has(course) ||
      !Number.isFinite(minimum) ||
      minimum <= 0 ||
      minimum > 4 ||
      typeof r.required !== "boolean"
    )
      invalid(
        "Each curriculum course needs a unique course, pass threshold and required/elective setting.",
      );
    seen.add(course);
    return { course, minimum, required: r.required };
  });
  const id = await locked(async (db) => {
    if (
      !(await read(db, "SELECT id FROM programs WHERE id=?", [program])).length
    )
      invalid("Program unavailable.");
    if (
      (
        await read(
          db,
          "SELECT id FROM program_curricula WHERE program=? AND batch=? AND version=?",
          [program, batch, version],
        )
      ).length
    )
      fail(
        409,
        "DUPLICATE_CURRICULUM",
        "This curriculum version already exists.",
      );
    let mapped = 0;
    for (const r of requirements) {
      const [course] = await read(
        db,
        "SELECT credits FROM courses WHERE id=?",
        [r.course],
      );
      if (!course) invalid("A curriculum course is unavailable.");
      mapped += Number(course.credits);
    }
    if (mapped < credits)
      invalid(
        "Mapped curriculum courses must cover the configured required credits.",
      );
    if (body.approved)
      await db.execute<SqlMutationResult>(
        "UPDATE program_curricula SET approved=0 WHERE program=? AND batch=?",
        [program, batch],
      );
    const [result] = await db.execute<SqlMutationResult>(
      "INSERT INTO program_curricula(program,batch,version,total_credits,approved,created_by) VALUES(?,?,?,?,?,?)",
      [program, batch, version, credits, body.approved, req.user.id],
    );
    for (const r of requirements)
      await db.execute<SqlMutationResult>(
        "INSERT INTO curriculum_requirements(curriculum,course,minimum_points,required) VALUES(?,?,?,?)",
        [result.insertId, r.course, r.minimum, r.required],
      );
    await audit(
      db,
      req,
      "CURRICULUM_CONFIGURED",
      "program_curricula",
      result.insertId,
    );
    return result.insertId;
  });
  res.status(201).json({ data: { id } });
});
