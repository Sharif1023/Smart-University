import type { DatabaseExecutor, SqlParams, SqlRow } from "../../types.ts";

interface InboxField { key: string; label: string; type: string; required?: boolean; maxLength?: number; choices?: {id: string | number; label: string}[]; }
interface InboxAction { key: string; label: string; endpoint: string; method: string; body: Record<string, unknown>; fields: InboxField[]; }
interface InboxItem { id: number; student: {id: number; name: string; student_no: string}; semester: {id: number; name: string} | null; title: string; description: string; status: string; created_at: string | null; details: Record<string, unknown>; actions: InboxAction[]; href?: string; download_url?: string; }
interface InboxGroup { key: string; title: string; count: number; items: InboxItem[]; href?: string; }
import { Router } from "express";
import { transaction } from "../../core/database.ts";
import { fail } from "../../core/security.ts";

// The inbox exposes existing shared records. Its actions still pass through the
// original workflow endpoints, including assignment, state and credit checks.
export const staffInbox = Router();
const staffRoles = ["ADMIN", "ADVISOR", "TEACHER", "ACCOUNTS_OFFICER", "LIBRARIAN", "THESIS_SUPERVISOR"];
const read = async <T = SqlRow[]>(db: DatabaseExecutor, sql: string, values: SqlParams = []) => (await db.execute<T>(sql, values))[0];
const jsonObject = (value: unknown) => typeof value === "string" ? JSON.parse(value) : value as Record<string, unknown> ?? {};
const positive = (value: unknown) => {
  if (!/^[1-9]\d{0,9}$/.test(String(value)) || Number(value) > 2147483647)
    fail(422, "INVALID_INPUT", "Choose a valid student or semester.");
  return Number(value);
};
const note = (key = "reason", label = "Review note", required = false) => ({ key, label, type: "textarea", required, maxLength: 500 });
const action = (key: string, label: string, endpoint: string, body: Record<string, unknown>, fields: InboxField[] = []) => ({ key, label, endpoint, method: "POST", body, fields });
const operation = (key: string, label: string, term: unknown, body: Record<string, unknown>, fields: InboxField[] = []) => action(key + "-" + label, label, "/operations/action/" + key, { ...body, ...(term == null ? {} : { _semester: term }) }, fields);

staffInbox.use((req, _res, next) => {
  if (!staffRoles.includes(req.user.role)) fail(403, "FORBIDDEN", "A staff account is required to review student work.");
  next();
});

staffInbox.get("/", async (req, res) => {
  const semesterId = req.query.semester === undefined || req.query.semester === "" || req.query.semester === "all" ? null : positive(req.query.semester);
  const studentId = req.query.student === undefined || req.query.student === "" ? null : positive(req.query.student);
  const data = await transaction(async (db) => {
    const user = req.user, admin = user.role === "ADMIN", groups: InboxGroup[] = [];
    const semesters = await read(db, "SELECT t.id,t.code,t.name,t.starts_on,t.ends_on,MIN(p.semester_number) semester_number FROM semesters t LEFT JOIN study_plan_semesters p ON p.term=t.id GROUP BY t.id ORDER BY t.starts_on DESC,t.id DESC");
    if (semesterId !== null && !semesters.some((term) => term.id === semesterId)) fail(404, "NOT_FOUND", "That semester is unavailable.");
    const terms = new Map(semesters.map((term) => [term.id, term]));
    const permissions = new Set((await read(db, "SELECT permission_name FROM role_permissions WHERE role_name=?", [user.role])).map((row) => row.permission_name));
    const can = (key: string) => permissions.has(key);
    const record = (row: SqlRow, title: string, description: string | null | undefined, details: Record<string, unknown>, actions: InboxAction[]) => ({
      id: row.id,
      student: { id: row.student, name: row.student_name, student_no: row.student_no },
      semester: row.semester_id && terms.has(row.semester_id) ? { id: row.semester_id, name: terms.get(row.semester_id)!.name } : null,
      title, description: description ?? "", status: row.status ?? "Pending", created_at: row.created_at ?? row.created ?? row.requested_at ?? null,
      details, actions,
    });
    const add = (key: string, title: string, items: InboxItem[], href: string) => {
      const filtered = items.filter((item) => (semesterId === null || item.semester === null || item.semester.id === semesterId) && (studentId === null || item.student.id === studentId));
      groups.push({ key, title, count: filtered.length, items: filtered, href });
    };

    if ((admin || user.role === "ADVISOR") && can("review")) {
      const rows = await read(db, `SELECT r.id,r.student,r.status,o.term semester_id,c.code,c.name course_name,c.credits,o.section,u.name student_name,s.student_no,COALESCE(d.attempt_type,'Regular') attempt_type,a.advisor,advisor.name advisor_name,(SELECT MAX(created) FROM registration_events e WHERE e.reg=r.id) created_at FROM registrations r JOIN offerings o ON o.id=r.offering JOIN courses c ON c.id=o.course JOIN users u ON u.id=r.student JOIN students s ON s.user_id=r.student LEFT JOIN registration_details d ON d.reg=r.id LEFT JOIN advising a ON a.student=r.student LEFT JOIN users advisor ON advisor.id=a.advisor WHERE r.status='Pending' AND ${admin ? "1=1" : "a.advisor=?"} ORDER BY r.id DESC`, admin ? [] : [user.id]);
      add("registration", "Course enrollment approvals", rows.map((row) => record(row, row.code + " · " + row.course_name, "Review this course request before it becomes an approved enrollment.", { Attempt: row.attempt_type, Credits: row.credits, Section: row.section, Advisor: row.advisor_name ?? "Not assigned — Admin review required" }, [operation("review", "Approve", row.semester_id, { reg: row.id, status: "Approved", reason: "" }, [note()]), operation("review", "Reject", row.semester_id, { reg: row.id, status: "Rejected", reason: "" }, [note("reason", "Rejection reason", true)])])), "#/services/Registration");
    }
    if (admin) {
      const rows = await read(db, "SELECT r.*,u.name student_name,s.student_no FROM profile_update_requests r JOIN users u ON u.id=r.student JOIN students s ON s.user_id=r.student WHERE r.status='Pending' ORDER BY r.id DESC");
      add("profile", "Profile correction requests", rows.map((row) => record(row, "Profile correction #" + row.id, row.reason, jsonObject(row.changes_json), [action("profile-approve", "Approve", `/student-portal/profile-requests/${row.id}/decision`, { decision: "Approved" }, [note("note", "Review note", true)]), action("profile-reject", "Reject", `/student-portal/profile-requests/${row.id}/decision`, { decision: "Rejected" }, [note("note", "Review note", true)])])), "#/portal-management");
    }
    if (admin || user.role === "ADVISOR") {
      const rows = await read(db, `SELECT m.*,u.name student_name,s.student_no,advisor.name advisor_name,(SELECT p.term FROM study_plan_semesters p JOIN semesters term ON term.id=p.term WHERE p.program=s.program_id AND p.batch=s.batch AND CAST(m.requested_at AS DATE) BETWEEN term.starts_on AND term.ends_on LIMIT 1) semester_id FROM advising_meetings m JOIN users u ON u.id=m.student JOIN students s ON s.user_id=m.student JOIN users advisor ON advisor.id=m.advisor WHERE m.status IN ('Pending','Accepted') AND ${admin ? "1=1" : "m.advisor=? AND EXISTS(SELECT 1 FROM advising a WHERE a.student=m.student AND a.advisor=?)"} ORDER BY m.requested_at`, admin ? [] : [user.id, user.id]);
      add("advising", "Academic advising meetings", rows.map((row) => record(row, row.subject, row.message, { "Meeting time (Asia/Dhaka)": row.requested_at, Advisor: row.advisor_name }, (row.status === "Pending" ? ["Accepted", "Rejected"] : ["Completed"]).map((decision) => action("meeting-" + decision, decision === "Accepted" ? "Accept meeting" : decision === "Rejected" ? "Reject meeting" : "Complete meeting", `/student-portal/meetings/${row.id}/decision`, { decision }, [note("note", "Meeting response", decision === "Rejected")])))), "#/portal-management");
    }
    if ((admin || user.role === "ACCOUNTS_OFFICER") && can("payment_request_review")) {
      const rows = await read(db, "SELECT p.*,u.name student_name,s.student_no,i.label invoice_label FROM student_payment_requests p JOIN users u ON u.id=p.student JOIN students s ON s.user_id=p.student JOIN invoices i ON i.id=p.invoice WHERE p.status='Pending' ORDER BY p.id DESC");
      add("payments", "Student payment verification", rows.map((row) => record(row, row.invoice_label, row.student_note, { Amount: row.amount, Method: row.method, Reference: row.reference }, ["Approved", "Rejected"].map((decision) => operation("payment_request_review", decision === "Approved" ? "Verify payment" : "Reject payment", row.semester_id, { request: row.id, decision, review_reason: "" }, [note("review_reason", "Accounts response", decision === "Rejected")])))), "#/services/Finance");
    }
    if ((admin || user.role === "TEACHER") && can("attendance_review")) {
      const rows = await read(db, `SELECT a.*,o.term semester_id,c.code,u.name student_name,s.student_no FROM attendance_correction_requests a JOIN registrations r ON r.id=a.reg JOIN offerings o ON o.id=r.offering JOIN courses c ON c.id=o.course JOIN users u ON u.id=a.student JOIN students s ON s.user_id=a.student WHERE a.status='Pending' AND ${admin ? "1=1" : "o.teacher=?"} ORDER BY a.id DESC`, admin ? [] : [user.id]);
      add("attendance", "Attendance corrections", rows.map((row) => record(row, row.code + " · " + row.day, row.reason, { "Requested attendance": row.requested_status }, ["Approved", "Rejected"].map((decision) => operation("attendance_review", decision === "Approved" ? "Approve correction" : "Reject correction", row.semester_id, { correction: row.id, decision, review_reason: "" }, [note("review_reason", "Teacher response", decision === "Rejected")])))), "#/services/Teaching");
    }
    if ((admin || user.role === "TEACHER") && can("grade_review")) {
      const rows = await read(db, `SELECT g.*,o.term semester_id,c.code,u.name student_name,s.student_no FROM grade_review_requests g JOIN registrations r ON r.id=g.reg JOIN offerings o ON o.id=r.offering JOIN courses c ON c.id=o.course JOIN users u ON u.id=g.student JOIN students s ON s.user_id=g.student WHERE g.status IN ('Pending','Under review') AND ${admin ? "1=1" : "o.teacher=?"} ORDER BY g.id DESC`, admin ? [] : [user.id]);
      add("grade-reviews", "Published result review requests", rows.map((row) => record(row, row.code + " result review", row.reason, { "Review status": row.status }, ["Under review", "Resolved", "Rejected"].filter((state) => state !== row.status).map((state) => operation("grade_review", state === "Under review" ? "Start review" : state === "Resolved" ? "Resolve review" : "Reject review", row.semester_id, { request: row.id, state, response: "" }, [note("response", "Review response", state !== "Under review")])))), "#/services/Teaching");
    }
    if ((admin || user.role === "TEACHER") && can("publish")) {
      const rows = await read(db, `SELECT r.id,r.student,o.term semester_id,c.code,c.name course_name,u.name student_name,s.student_no,'Draft' status,result.assessment,result.exam FROM registrations r JOIN results result ON result.reg=r.id JOIN offerings o ON o.id=r.offering JOIN courses c ON c.id=o.course JOIN users u ON u.id=r.student JOIN students s ON s.user_id=r.student WHERE r.status='Approved' AND result.published=0 AND ${admin ? "1=1" : "o.teacher=?"} ORDER BY r.id DESC`, admin ? [] : [user.id]);
      add("results", "Draft results awaiting publication", rows.map((row) => record(row, row.code + " · " + row.course_name, "Publish only after completing and checking the assessment marks.", { Coursework: row.assessment, Examination: row.exam }, [operation("publish", "Publish result", row.semester_id, { reg: row.id })])), "#/services/Teaching");
    }
    if (admin && can("document_review")) {
      const rows = await read(db, "SELECT d.*,u.name student_name,s.student_no FROM student_document_requests d JOIN users u ON u.id=d.student JOIN students s ON s.user_id=d.student WHERE d.status IN ('Pending','Approved') ORDER BY d.id DESC");
      add("documents", "Student document requests", rows.map((row) => record(row, row.document_type, row.purpose, { Response: row.response }, (row.status === "Pending" ? ["Approved", "Ready", "Rejected"] : ["Ready", "Rejected"]).map((decision) => operation("document_review", decision === "Ready" ? "Mark ready" : decision === "Approved" ? "Approve request" : "Reject request", row.semester_id, { document_request: row.id, decision, response: "" }, [note("response", "Document response", decision !== "Approved")])))), "#/services/Student documents");
    }
    if (admin && can("ticket_reply") && can("ticket_status")) {
      const rows = await read(db, "SELECT t.*,u.name student_name,s.student_no FROM support_tickets t JOIN users u ON u.id=t.student JOIN students s ON s.user_id=t.student WHERE t.status NOT IN ('Resolved','Closed') ORDER BY t.updated_at DESC");
      const replies = await read(db, "SELECT r.ticket,r.message,u.name author,r.created_at FROM support_replies r JOIN support_tickets t ON t.id=r.ticket JOIN users u ON u.id=r.author WHERE t.status NOT IN ('Resolved','Closed') ORDER BY r.id");
      add("helpdesk", "Complaints and helpdesk", rows.map((row) => record(row, "Ticket #" + row.id + " · " + row.subject, row.description, { Category: row.category, Replies: replies.filter((reply) => reply.ticket === row.id).map((reply) => reply.author + ": " + reply.message).join("\n") || "No replies yet" }, [operation("ticket_reply", "Reply to student", row.semester_id, { ticket: row.id }, [note("message", "Reply", true)]), operation("ticket_status", "Resolve ticket", row.semester_id, { ticket: row.id, state: "Resolved" }), ...(row.status === "Open" ? [operation("ticket_status", "Start support", row.semester_id, { ticket: row.id, state: "In progress" })] : [])])), "#/services/Student support");
    }
    if ((admin || user.role === "LIBRARIAN") && can("reservation_review")) {
      const rows = await read(db, "SELECT r.*,u.name student_name,s.student_no,b.title book_title FROM library_reservations r JOIN users u ON u.id=r.student JOIN students s ON s.user_id=r.student JOIN books b ON b.id=r.book WHERE r.status='Pending' ORDER BY r.id DESC");
      add("reservations", "Library reservations", rows.map((row) => record(row, row.book_title, "Check copy availability before marking a reserved book ready.", {}, ["Ready", "Rejected"].map((state) => operation("reservation_review", state === "Ready" ? "Mark book ready" : "Reject reservation", row.semester_id, { reservation: row.id, state })))), "#/services/Library");
    }
    if ((admin || user.role === "LIBRARIAN") && can("renewal_review")) {
      const rows = await read(db, "SELECT r.*,u.name student_name,s.student_no,b.title book_title,l.due current_due FROM loan_renewal_requests r JOIN loans l ON l.id=r.loan JOIN books b ON b.id=l.book JOIN users u ON u.id=r.student JOIN students s ON s.user_id=r.student WHERE r.status='Pending' ORDER BY r.id DESC");
      add("renewals", "Library renewal requests", rows.map((row) => record(row, row.book_title, "Review the requested borrowing extension.", { "Current due date": row.current_due, "Requested due date": row.requested_due }, ["Approved", "Rejected"].map((decision) => operation("renewal_review", decision === "Approved" ? "Approve renewal" : "Reject renewal", row.semester_id, { renewal: row.id, decision, review_reason: "" }, [note("review_reason", "Library response", decision === "Rejected")])))), "#/services/Library");
    }
    if ((admin || user.role === "LIBRARIAN") && can("return")) {
      const rows = await read(db, "SELECT l.*,u.name student_name,s.student_no,b.title book_title,'On loan' status FROM loans l JOIN books b ON b.id=l.book JOIN users u ON u.id=l.student JOIN students s ON s.user_id=l.student WHERE l.returned IS NULL ORDER BY l.due,l.id");
      add("loans", "Library books on loan", rows.map((row) => record(row, row.book_title, "Record a return after receiving the physical book.", { Issued: row.issued, Due: row.due }, [operation("return", "Record book return", row.semester_id, { loan: row.id })])), "#/services/Library");
    }
    if (admin && can("allocate")) {
      const supervisors = (await read<{id: number; label: string}[]>(db, "SELECT id,name label FROM users WHERE role='THESIS_SUPERVISOR' AND active=1 ORDER BY name"));
      const rows = await read(db, "SELECT t.*,u.name student_name,s.student_no FROM theses t JOIN users u ON u.id=t.student JOIN students s ON s.user_id=t.student WHERE t.status='Submitted' ORDER BY t.id DESC");
      add("thesis-assignment", "Thesis supervisor assignments", rows.map((row) => record(row, row.title, row.proposal, {}, [action("thesis-assign", "Assign supervisor", `/student-thesis/${row.id}/assignment`, {}, [{ key: "supervisor", label: "Supervisor", type: "select", required: true, choices: supervisors }])])), "#/portal-management");
    }
    if (user.role === "THESIS_SUPERVISOR" && can("feedback")) {
      const rows = await read(db, "SELECT e.id,t.student,t.semester_id,t.title,e.note,e.filename,e.created created_at,u.name student_name,s.student_no,'Awaiting feedback' status FROM thesis_updates e JOIN theses t ON t.id=e.thesis JOIN users u ON u.id=t.student JOIN students s ON s.user_id=t.student WHERE t.supervisor=? AND e.document IS NOT NULL AND t.status NOT IN ('Defense scheduled','Defended') AND NOT EXISTS(SELECT 1 FROM thesis_feedback f WHERE f.submission=e.id) ORDER BY e.id DESC", [user.id]);
      add("thesis-feedback", "Thesis submissions awaiting feedback", rows.map((row) => ({ ...record(row, row.title, row.note, { Filename: row.filename }, [action("thesis-feedback", "Send feedback", `/student-thesis/submissions/${row.id}/feedback`, {}, [note("note", "Supervisor feedback", true)])]), download_url: `/api/v1/student-thesis/submissions/${row.id}/file` })), "#/portal-management");
    }
    const summary = Object.fromEntries(groups.map((group) => [group.key, group.count]));
    summary.total = groups.reduce((total, group) => total + group.count, 0);
    return { role: user.role, semesters, groups, summary };
  });
  res.json({ data });
});
