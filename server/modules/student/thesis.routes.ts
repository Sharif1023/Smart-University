import type { Request } from "express";
import type { DatabaseExecutor, DatabaseConnection, SqlMutationResult, User, SqlParams } from "../../types.ts";

interface ThesisProject { id: number; student: number; title: string; proposal: string; status: string; supervisor: number | null; supervisor_active: number | null; semester_id: number | null; semester: string | null; supervisor_name: string | null; student_name: string; student_no: string }
interface ThesisSubmission { id: number; thesis: number; student: number; supervisor: number | null; status: string; actor: number; author: string; note: string; filename: string | null; created: string; has_document: number }
interface ThesisFeedback { id: number; submission: number; actor: number; author: string; note: string; created: string }
interface PdfUpload { name?: unknown; data?: unknown }

import { Router } from "express";
import { pool, transaction } from "../../core/database.ts";
import { fail } from "../../core/security.ts";
import { visibleSemesters, selectSemester } from "./study-plan.ts";
import { writeBlob, readBlob } from "../../core/blob.ts";

// The basic student thesis workflow shares the historic ERP records. Advanced
// milestones, viva scheduling and outcomes remain unavailable in this release.
export const studentThesis = Router();
const read = async <T extends object = Record<string, unknown>>(db: DatabaseExecutor, sql: string, args: SqlParams = []): Promise<T[]> => (await db.execute<T[]>(sql, args))[0];
const invalid: (message: string) => never = (message) => fail(422, "INVALID_INPUT", message);
const id = (value: unknown) => {
  if ((typeof value !== "string" && typeof value !== "number") || !/^[1-9]\d{0,9}$/.test(String(value)) || Number(value) > 2147483647)
    invalid("Choose a valid thesis, submission or semester.");
  return Number(value);
};
const bodyFor = (body: unknown, fields: readonly string[]): Record<string, unknown> => {
  if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).some((key) => !fields.includes(key)))
    invalid("Use the displayed thesis form and try again.");
  return body as Record<string, unknown>;
};
const text = (value: unknown, maximum: number) => {
  if (typeof value !== "string" || !value.trim() || value.length > maximum || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value))
    invalid("Enter the required text within the displayed length limit.");
  return value.trim();
};
const submittingStates = new Set(["Approved", "In progress", "Draft reviewed", "Revision requested", "Final submitted"]);
const finalizedStates = new Set(["Defense scheduled", "Defended"]);
const mayEdit = (project: ThesisProject) => ["Draft", "Revision requested"].includes(project.status);
const mayAssign = (project: ThesisProject) => project.status === "Submitted" || Boolean(project.supervisor && project.status !== "Draft" && !finalizedStates.has(project.status));
const maySubmit = (project: ThesisProject) => Boolean(project.supervisor && project.supervisor_active && submittingStates.has(project.status));
const scope = (user: Pick<User, "id" | "role">): [string, number[]] => user.role === "ADMIN" ? ["1=1", []] : user.role === "STUDENT" ? ["t.student=?", [user.id]] : ["t.supervisor=?", [user.id]];

studentThesis.use((req, _res, next) => {
  if (!["STUDENT", "ADMIN", "THESIS_SUPERVISOR"].includes(req.user.role))
    fail(403, "FORBIDDEN", "Thesis management is unavailable for your role.");
  next();
});
const requireRole = (req: Request, role: User["role"]) => {
  if (req.user.role !== role) fail(403, "FORBIDDEN", "This thesis action is unavailable for your role.");
};
const permissionsFor = async (db: DatabaseExecutor, user: Pick<User, "role">) => new Set((await read<{ permission_name: string }>(db, "SELECT permission_name FROM role_permissions WHERE role_name=?", [user.role])).map((p) => p.permission_name));
const requirePermission = async (db: DatabaseExecutor, req: Request, permission: string) => {
  if (!(await permissionsFor(db, req.user)).has(permission))
    fail(403, "FORBIDDEN", "Your account is not authorized for this thesis action.");
};
const activeStudent = async (db: DatabaseExecutor, user: Pick<User, "id">) => {
  const [student] = await read<{ status: string }>(db, "SELECT status FROM students WHERE user_id=?", [user.id]);
  if (!student) fail(404, "NOT_FOUND", "Your student record is unavailable.");
  if (student.status !== "ACTIVE") fail(403, "INACTIVE_STUDENT", "Thesis changes are available for active students only.");
};
const locked = <T>(fn: (db: DatabaseConnection) => Promise<T>): Promise<T> => transaction(async (db) => {
  const [lock] = await read(db, "SELECT id FROM workflow_lock WHERE id=1 FOR UPDATE");
  if (!lock) fail(503, "CONFIGURATION_REQUIRED", "Thesis actions are unavailable until database setup is complete.");
  return fn(db);
});
const audit = (db: DatabaseExecutor, req: Request, action: string, resource: string, record: number) => db.execute<SqlMutationResult>("INSERT INTO audit_logs(actor_id,action,resource,record_id) VALUES(?,?,?,?)", [req.user.id, action, resource, record]);
const event = (db: DatabaseExecutor, req: Request, project: number, state: string, note: string) => db.execute<SqlMutationResult>("INSERT INTO thesis_events(thesis,actor,state,note) VALUES(?,?,?,?)", [project, req.user.id, state, note.slice(0, 140)]);
const notify = async (db: DatabaseExecutor, recipient: number, message: string) => {
  const [preference] = await read<{ thesis: number }>(db, "SELECT thesis FROM notification_preferences WHERE user_id=?", [recipient]);
  if (preference?.thesis !== 0) await db.execute<SqlMutationResult>("INSERT INTO notifications(recipient,message) VALUES(?,?)", [recipient, message.slice(0, 250)]);
};
async function projectFor(db: DatabaseExecutor, user: Pick<User, "id" | "role">, projectId: number) {
  const [where, args] = scope(user);
  const [project] = await read<ThesisProject>(db, `SELECT t.*,supervisor.active supervisor_active FROM theses t LEFT JOIN users supervisor ON supervisor.id=t.supervisor WHERE t.id=? AND ${where}`, [projectId, ...args]);
  if (!project) fail(404, "NOT_FOUND", "This thesis project is unavailable.");
  return project;
}
async function submissionFor(db: DatabaseExecutor, user: Pick<User, "id" | "role">, submissionId: number) {
  const [where, args] = scope(user);
  const [submission] = await read<ThesisSubmission>(db, `SELECT e.id,e.thesis,t.student,t.supervisor,t.status,e.document IS NOT NULL has_document FROM thesis_updates e JOIN theses t ON t.id=e.thesis WHERE e.id=? AND ${where}`, [submissionId, ...args]);
  if (!submission) fail(404, "NOT_FOUND", "This thesis submission is unavailable.");
  return submission;
}
function pdf(document: PdfUpload | null | undefined) {
  if (!document || typeof document !== "object" || Array.isArray(document) || Object.keys(document).some((key) => !["name", "data"].includes(key)) || typeof document.name !== "string" || document.name !== document.name.trim() || document.name.length > 150 || /[\\/<>:"|?*\u0000-\u001f\u007f]/.test(document.name) || !/^[^\.].*\.pdf$/i.test(document.name) || typeof document.data !== "string" || document.data.length > 1398104 || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(document.data))
    invalid("Choose a PDF file with a simple filename, up to 1 MiB.");
  const bytes = Buffer.from(document.data, "base64");
  if (!bytes.length || bytes.length > 1048576 || bytes.subarray(0, 5).toString() !== "%PDF-" || !bytes.subarray(-1024).toString().includes("%%EOF"))
    invalid("Choose a valid PDF file, up to 1 MiB.");
  return bytes;
}

studentThesis.get("/", async (req, res) => {
  const semesters = await visibleSemesters(pool, req.user);
  const requested = req.query.semester;
  if (requested !== undefined && !semesters.some((semester) => semester.id === id(requested)))
    fail(404, "NOT_FOUND", "That semester is unavailable.");
  const semester = selectSemester(semesters, requested) ?? null;
  const permissions = await permissionsFor(pool, req.user);
  const [where, args] = scope(req.user);
  const filter = req.user.role !== "STUDENT" && requested !== undefined ? " AND t.semester_id=?" : "";
  const projects = await read<ThesisProject>(pool, `SELECT t.id,t.student,u.name student_name,s.student_no,t.title,t.proposal,t.status,t.semester_id,term.name semester,t.supervisor,supervisor.name supervisor_name,supervisor.active supervisor_active FROM theses t JOIN students s ON s.user_id=t.student JOIN users u ON u.id=t.student LEFT JOIN semesters term ON term.id=t.semester_id LEFT JOIN users supervisor ON supervisor.id=t.supervisor WHERE ${where}${filter} ORDER BY t.id DESC`, [...args, ...(filter ? [semester!.id] : [])]);
  const submissions = await read<ThesisSubmission>(pool, `SELECT e.id,e.thesis,e.actor,author.name author,e.note,e.filename,e.created,e.document IS NOT NULL has_document FROM thesis_updates e JOIN theses t ON t.id=e.thesis JOIN users author ON author.id=e.actor WHERE ${where}${filter} ORDER BY e.id DESC`, [...args, ...(filter ? [semester!.id] : [])]);
  const feedback = await read<ThesisFeedback>(pool, `SELECT f.id,f.submission,f.actor,author.name author,f.note,f.created FROM thesis_feedback f JOIN thesis_updates e ON e.id=f.submission JOIN theses t ON t.id=e.thesis JOIN users author ON author.id=f.actor WHERE ${where}${filter} ORDER BY f.id DESC`, [...args, ...(filter ? [semester!.id] : [])]);
  const [student] = req.user.role === "STUDENT" ? await read<{ status: string }>(pool, "SELECT status FROM students WHERE user_id=?", [req.user.id]) : [];
  const active = student?.status === "ACTIVE";
  res.json({ data: {
    semester, semesters,
    can_propose: Boolean(active && permissions.has("topic") && !projects.length),
    projects: projects.map((project: ThesisProject) => ({
      ...project,
      can_edit_proposal: Boolean(req.user.role === "STUDENT" && active && mayEdit(project) && permissions.has("topic")),
      can_submit: Boolean(req.user.role === "STUDENT" && active && maySubmit(project) && permissions.has("progress")),
      can_assign: Boolean(req.user.role === "ADMIN" && mayAssign(project) && permissions.has("allocate")),
      submissions: submissions.filter((submission) => submission.thesis === project.id).map((submission) => ({
        ...submission, has_document: Boolean(submission.has_document),
        download_url: submission.has_document ? `/api/v1/student-thesis/submissions/${submission.id}/file` : null,
        feedback: feedback.filter((review) => review.submission === submission.id),
        can_feedback: Boolean(req.user.role === "THESIS_SUPERVISOR" && project.supervisor === req.user.id && submission.has_document && permissions.has("feedback")),
      })),
    })),
    supervisors: req.user.role === "ADMIN" ? await read(pool, "SELECT id,name,email FROM users WHERE role='THESIS_SUPERVISOR' AND active=1 ORDER BY name,id") : [],
  }});
});

studentThesis.post("/proposal", async (req, res) => {
  requireRole(req, "STUDENT");
  const body = bodyFor(req.body, ["title", "proposal", "semester", "submit"]);
  const title = text(body.title, 160), proposal = text(body.proposal, 5000), semesterId = id(body.semester);
  if (typeof body.submit !== "boolean") invalid("Choose Save draft or Submit proposal.");
  const result = await locked(async (db) => {
    await requirePermission(db, req, body.submit ? "topic" : "thesis_draft");
    await activeStudent(db, req.user);
    const semesters = await visibleSemesters(db, req.user);
    if (!semesters.some((semester) => semester.id === semesterId)) fail(404, "NOT_FOUND", "Choose a semester from your study plan.");
    const [existing] = await read<ThesisProject>(db, "SELECT * FROM theses WHERE student=? FOR UPDATE", [req.user.id]);
    if (existing && !mayEdit(existing)) fail(409, "PROPOSAL_UNAVAILABLE", "Your proposal has already been submitted. Contact your supervisor for changes.");
    if (existing?.semester_id && existing.semester_id !== semesterId) fail(409, "SEMESTER_UNAVAILABLE", "Keep your proposal in its original semester.");
    const status = body.submit ? existing?.supervisor ? "In progress" : "Submitted" : "Draft";
    let projectId = existing?.id;
    if (existing) await db.execute<SqlMutationResult>("UPDATE theses SET title=?,proposal=?,status=?,semester_id=? WHERE id=?", [title, proposal, status, semesterId, projectId]);
    else {
      const [created] = await db.execute<SqlMutationResult>("INSERT INTO theses(student,title,proposal,status,semester_id) VALUES(?,?,?,?,?)", [req.user.id, title, proposal, status, semesterId]);
      projectId = created.insertId;
    }
    await audit(db, req, body.submit ? "THESIS_PROPOSAL_SUBMIT" : "THESIS_PROPOSAL_DRAFT", "theses", projectId);
    await event(db, req, projectId, status, body.submit ? "Student submitted a proposal" : "Student saved a proposal draft");
    if (body.submit && existing?.supervisor) await notify(db, existing.supervisor, "Your assigned student has submitted a revised thesis proposal.");
    else if (body.submit) {
      const admins = await read(db, "SELECT id FROM users WHERE role='ADMIN' AND active=1");
      for (const admin of admins) await notify(db, admin.id as number, "A student has submitted a thesis proposal. Assign a supervisor in Thesis Management.");
    }
    return { id: projectId, message: body.submit ? existing?.supervisor ? "Revised proposal submitted to your supervisor." : "Proposal submitted. University administration will assign your supervisor." : "Proposal draft saved." };
  });
  res.json({ data: result });
});

studentThesis.post("/:id/assignment", async (req, res) => {
  requireRole(req, "ADMIN");
  const projectId = id(req.params.id), supervisorId = id(bodyFor(req.body, ["supervisor"]).supervisor);
  const result = await locked(async (db) => {
    await requirePermission(db, req, "allocate");
    const project = await projectFor(db, req.user, projectId);
    if (!mayAssign(project)) fail(409, "ASSIGNMENT_UNAVAILABLE", "Assign a supervisor after the proposal is submitted and before the project is finalized.");
    const [supervisor] = await read(db, "SELECT id FROM users WHERE id=? AND role='THESIS_SUPERVISOR' AND active=1", [supervisorId]);
    if (!supervisor) invalid("Choose an active thesis supervisor.");
    if (project.supervisor === supervisorId) fail(409, "ASSIGNMENT_UNCHANGED", "This supervisor is already assigned.");
    const status = project.status === "Submitted" ? "Approved" : project.status;
    await db.execute<SqlMutationResult>("UPDATE theses SET supervisor=?,status=? WHERE id=?", [supervisorId, status, projectId]);
    await db.execute<SqlMutationResult>("INSERT INTO thesis_assignments(thesis,supervisor,actor) VALUES(?,?,?)", [projectId, supervisorId, req.user.id]);
    await audit(db, req, "THESIS_SUPERVISOR_ASSIGN", "theses", projectId);
    await event(db, req, projectId, status, "University administration assigned the supervisor");
    await notify(db, project.student, "Your thesis supervisor has been assigned. Open Thesis Management to submit your PDF.");
    await notify(db, supervisorId, "A thesis student has been assigned to you. Open Thesis Management to review their proposal.");
    return { id: projectId, message: "Supervisor assigned and both accounts notified." };
  });
  res.json({ data: result });
});

studentThesis.post("/:id/submissions", async (req, res) => {
  requireRole(req, "STUDENT");
  const projectId = id(req.params.id), body = bodyFor(req.body, ["note", "document"]), note = text(body.note, 5000), document = pdf(body.document as PdfUpload);
  const result = await locked(async (db) => {
    await requirePermission(db, req, "progress");
    await activeStudent(db, req.user);
    const project = await projectFor(db, req.user, projectId);
    if (!maySubmit(project)) fail(409, "SUBMISSION_UNAVAILABLE", "Submit your proposal and wait for an active supervisor to be assigned before uploading a PDF.");
    const [created] = await db.execute<SqlMutationResult>("INSERT INTO thesis_updates(thesis,actor,note,filename) VALUES(?,?,?,?)", [projectId, req.user.id, note, (body.document as { name: string }).name]);
    await writeBlob(db, { table: "thesis_updates", column: "document", id: created.insertId, data: document });
    const status = project.status === "Approved" ? "In progress" : project.status;
    if (status !== project.status) await db.execute<SqlMutationResult>("UPDATE theses SET status=? WHERE id=?", [status, projectId]);
    await audit(db, req, "THESIS_PDF_SUBMIT", "thesis_updates", created.insertId);
    await event(db, req, projectId, status, "Student submitted a thesis PDF");
    await notify(db, project.supervisor!, "Your assigned student has submitted a thesis PDF for feedback.");
    return { id: created.insertId, message: "PDF submitted to your supervisor. Feedback will appear here." };
  });
  res.json({ data: result });
});

studentThesis.post("/submissions/:id/feedback", async (req, res) => {
  requireRole(req, "THESIS_SUPERVISOR");
  const submissionId = id(req.params.id), note = text(bodyFor(req.body, ["note"]).note, 5000);
  const result = await locked(async (db) => {
    await requirePermission(db, req, "feedback");
    const submission = await submissionFor(db, req.user, submissionId);
    if (!submission.has_document) fail(409, "FEEDBACK_UNAVAILABLE", "Choose a submitted PDF to review.");
    const [created] = await db.execute<SqlMutationResult>("INSERT INTO thesis_feedback(submission,actor,note) VALUES(?,?,?)", [submissionId, req.user.id, note]);
    await audit(db, req, "THESIS_FEEDBACK", "thesis_feedback", created.insertId);
    await event(db, req, submission.thesis, submission.status, "Supervisor reviewed a submitted PDF");
    await notify(db, submission.student, "Your supervisor has added feedback on your thesis PDF.");
    return { id: created.insertId, message: "Feedback shared with the student." };
  });
  res.json({ data: result });
});

studentThesis.get("/submissions/:id/file", async (req, res) => {
  const submissionId = id(req.params.id), [where, args] = scope(req.user);
  const [file] = await read<{ filename: string | null }>(pool, `SELECT e.filename FROM thesis_updates e JOIN theses t ON t.id=e.thesis WHERE e.id=? AND e.document IS NOT NULL AND ${where}`, [submissionId, ...args]);
  if (!file) fail(404, "NOT_FOUND", "This thesis PDF is unavailable.");
  const document = await readBlob(pool, { table: "thesis_updates", column: "document", id: submissionId });
  if (!document) fail(404, "NOT_FOUND", "This thesis PDF is unavailable.");
  const filename = (file.filename || "thesis.pdf").replace(/[^a-zA-Z0-9._ -]/g, "_").slice(0, 150);
  res.type("application/pdf").set("Content-Disposition", `attachment; filename="${filename}"`).set("X-Content-Type-Options", "nosniff").send(document);
});
