import type { DatabaseExecutor, SqlRow, AppError } from "../../../types.ts";
import type { Actor, RecordsData, WorkspaceGroups, WorkspaceTable } from "./types.ts";
// Shared staff workspace API: Teacher, Advisor, Accounts, Library and Admin views.
import { addTables } from "./blueprint.ts";
const phase4 = () => false;
import { Router } from "express";
import { pool, transaction } from "../../../core/database.ts";
import { fail } from "../../../core/security.ts";
import { actions, options } from "./forms.ts";
import { rows, records, score, performance, slots, today } from "./records.ts";
import { mutate } from "./mutate.ts";
import { actionInStudentPortalScope } from "../../../core/portal-scope.ts";
import { readBlob } from "../../../core/blob.ts";
import { visibleSemesters, selectSemester, type Semester } from "../../student/study-plan.ts";
const table = (title: string, columns: string, items: Record<string, unknown>[]) => ({
  title,
  columns: columns.split(" "),
  items: items.map((x) =>
    Object.fromEntries(columns.split(" ").map((k) => [k, x[k] ?? null])),
  ),
});
const staffList = (db: DatabaseExecutor, u: Actor) =>
  u.role === "ADMIN"
    ? rows(db, "SELECT id,name,email,active FROM users WHERE role='STUDENT'")
    : Promise.resolve([]);
async function insights(_db: DatabaseExecutor, u: Actor, d: RecordsData) {
  const summaries = [],
    terms = [];
  if (["STUDENT", "ADMIN", "ADVISOR"].includes(u.role)) {
    for (const student of d.people) {
      const own = d.regs.filter((r) => r.student === student.id),
        p = performance(own);
      summaries.push({
        student: student.name,
        cgpa: p.cgpa,
        attempted: p.attempted,
        earned: p.earned,
        remaining: Math.max(0, student.required_credits - p.earned),
        advisor: student.advisor_name,
      });
      for (const semester of new Set(own.map((r) => r.semester)))
        terms.push({
          student: student.name,
          semester,
          gpa: performance(own.filter((r) => r.semester === semester)).cgpa,
        });
    }
  }
  return { summaries, terms, forecasts: [] as SqlRow[], recommendations: [] as SqlRow[] };
}
function resolveSemester(semesters: SqlRow[], requested: unknown) {
  const term = selectSemester(semesters as Semester[], requested);
  if (!term) fail(409, "SEMESTER_UNAVAILABLE", "Your semester plan is not available yet. Please contact university administration.");
  return term;
}
function forSemester(data: RecordsData, semester: SqlRow, includeUnassigned: boolean = false) {
  const termId = Number(semester.id),
    hasTerm = (row: SqlRow) => {
      const term = row.term_id ?? row.term ?? row.semester_id;
      return Number(term) === termId || (includeUnassigned && term == null);
    },
    offerings = data.offerings.filter((o) => Number(o.term) === termId),
    offeringIds = new Set(offerings.map((o) => o.id)),
    regs = data.regs.filter((r) => Number(r.term) === termId),
    regIds = new Set(regs.map((r) => r.id)),
    bills = data.bills.filter(hasTerm),
    billIds = new Set(bills.map((b) => b.id)),
    theses = data.theses.filter(hasTerm),
    thesisIds = new Set(theses.map((t) => t.id)),
    loans = data.loans.filter(hasTerm),
    loanIds = new Set(loans.map((l) => l.id)),
    tickets = data.extra.tickets.filter(hasTerm),
    ticketIds = new Set(tickets.map((t) => t.id));
  const extra = {
    ...data.extra,
    assessments: data.extra.assessments.filter(hasTerm),
    sessions: data.extra.sessions.filter(hasTerm),
    publications: data.extra.publications.filter((x) => regIds.has(x.reg)),
    marks: data.extra.marks.filter((x) => regIds.has(x.reg)),
    items: data.extra.items.filter((x) => billIds.has(x.invoice)),
    feedback: data.extra.feedback.filter((x) => thesisIds.has(x.thesis)),
    vivas: data.extra.vivas.filter((x) => thesisIds.has(x.thesis)),
    notes: data.extra.notes.filter((x) => regIds.has(x.reg)),
    regHistory: data.extra.regHistory.filter((x) => regIds.has(x.reg)),
    thesisHistory: data.extra.thesisHistory.filter((x) =>
      thesisIds.has(x.thesis),
    ),
    supervision: data.extra.supervision.filter((x) => thesisIds.has(x.thesis)),
    fineEvents: data.extra.fineEvents.filter((x) => loanIds.has(x.loan)),
    examSchedules: data.extra.examSchedules.filter(hasTerm),
    corrections: data.extra.corrections.filter(hasTerm),
    gradeReviews: data.extra.gradeReviews.filter(hasTerm),
    documentRequests: data.extra.documentRequests.filter(hasTerm),
    tickets,
    replies: data.extra.replies.filter((x) => ticketIds.has(x.ticket)),
    reservations: data.extra.reservations.filter(hasTerm),
    renewals: data.extra.renewals.filter(hasTerm),
    applications: data.extra.applications.filter(hasTerm),
    paymentRequests: data.extra.paymentRequests.filter(hasTerm),
    reviews: data.extra.reviews.filter(hasTerm),
    conflicts: data.extra.conflicts.filter(hasTerm),
    history: data.extra.history.filter(
      (x) =>
        x.effective >= semester.starts_on && x.effective <= semester.ends_on,
    ),
  };
  return {
    ...data,
    offerings,
    regs,
    bills,
    payments: data.payments.filter(hasTerm),
    notices: data.notices.filter(
      (n) => (n.audience !== "Semester" || Number(n.target) === termId) && (n.audience !== "Offering" || offeringIds.has(Number(n.target))),
    ),
    routine: data.routine.filter((r) => offeringIds.has(r.offering)),
    materials: data.materials.filter((r) => offeringIds.has(r.offering)),
    attendance: data.attendance.filter((r) => regIds.has(r.reg)),
    loans,
    theses,
    updates: data.updates.filter((r) => thesisIds.has(r.thesis)),
    feeTypes: data.feeTypes.filter((r) => !r.term || Number(r.term) === termId),
    extra,
  };
}
function view(u: Actor, allData: RecordsData, i: Awaited<ReturnType<typeof insights>>, list: SqlRow[], semester: SqlRow) {
  const d = forSemester(allData, semester, u.role !== "STUDENT");
  const groups: WorkspaceGroups = {},
    sec = (name: string, ...tables: WorkspaceTable[]) => {
      groups[name] = { tables, forms: [] };
    };
  const role = u.role,
    admin = role === "ADMIN",
    student = role === "STUDENT",
    advisor = role === "ADVISOR",
    teacher = role === "TEACHER",
    finance = admin || role === "ACCOUNTS_OFFICER",
    lib = admin || role === "LIBRARIAN";
  const regs = d.regs.map((r) => ({
    ...r,
    mark: r.assessment == null ? null : score(r),
    grade_points: r.grade_points ?? null,
    publication: r.published
      ? "Published"
      : r.assessment != null
        ? "Draft"
        : "—",
  }));
  const routine = d.routine.map((r) => ({
    ...r,
    semester: d.offerings.find((o) => o.id === r.offering)?.semester,
    current_term: (() => {
      const offering = d.offerings.find((o) => o.id === r.offering);
      return offering &&
        offering.starts_on <= today() &&
        offering.ends_on >= today()
        ? "Current"
        : "Other";
    })(),
    time:
      r.weekday && r.start_time && r.end_time
        ? `${r.weekday} ${r.start_time.slice(0, 5)}–${r.end_time.slice(0, 5)}`
        : "Schedule details unavailable",
    status: r.published
      ? "Published"
      : (d.extra.reviews.find((v) => v.term === r.term)?.state ?? "Draft"),
  }));
  if (admin || advisor || teacher || student)
    sec(
      "People",
      table(
        "Student profiles",
        "student_no name batch admission status advisor_name",
        d.people,
      ),
      table(
        "Faculty directory",
        "name role employee_no designation department_id",
        d.staff,
      ),
    );
  if (admin || advisor || teacher || student) {
    sec(
      "Registration",
      table(
        "Registrations",
        "id offering student_name code course_name credits instructor semester section status attempt_type",
        regs.map((r) => ({
          ...r,
          instructor: d.offerings.find((o) => o.id === r.offering)?.instructor,
        })),
      ),
      table(
        "Section directory",
        "id code course_name description credits semester section section_status instructor batch capacity enrolled opens_on closes_on",
        d.offerings,
      ),
      table("Prerequisites", "course required_code minimum", d.requirements),
    );
    sec(
      "Teaching",
      table(
        "Assessment and results",
        "student_name code semester assessment exam weight mark letter grade_points result_state publication attendance",
        regs.filter((r) => r.status === "Approved"),
      ),
      table("Course materials", "code title url", d.materials),
      table(
        "Attendance by course",
        "code semester section held_classes present absent percentage",
        regs
          .filter((r) => r.status === "Approved")
          .map((r) => {
            const sessions = d.attendance.filter(
              (a) =>
                a.reg === r.id &&
                a.session_status === "Held" &&
                a.mark_status !== "Excused",
            );
            const present = sessions.filter(
              (a) => Number(a.present) === 1,
            ).length;
            return {
              ...r,
              held_classes: sessions.length,
              present,
              absent: sessions.length - present,
              percentage: sessions.length
                ? Math.round((present * 1000) / sessions.length) / 10 + "%"
                : null,
            };
          }),
      ),
      table(
        "Attendance register",
        "student_name code semester day status session_status",
        d.attendance.map((a) => ({
          ...a,
          status: a.mark_status,
        })),
      ),
    );
  }
  if (finance || student)
    sec(
      "Finance",
      ...(finance
        ? [
            table(
              "Fee structure · BDT",
              "label category program term active amount",
              d.feeTypes,
            ),
          ]
        : []),
      table(
        "Invoices · BDT",
        "id student_name label semester issued amount balance due status",
        d.bills.map((b) => ({
          ...b,
          status:
            Number(b.balance) === 0
              ? "Paid"
              : Number(b.balance) < Number(b.amount)
                ? "Partially paid"
                : "Unpaid",
        })),
      ),
      table(
        "Payments and waivers · BDT",
        "id student_name semester label kind amount reference method state recorded",
        d.payments,
      ),
    );
  sec(
    "Notices",
    table(
      "Noticeboard",
      "id title body audience state read_status filename starts ends created",
      d.notices,
    ),
  );
  sec(
    "Library",
    table(
      "Search catalogue",
      "code title authors author copies available",
      d.books,
    ),
    ...(lib || student
      ? [
          table(
            "Borrowing history",
            "borrower title semester accession issued due loan_status fine_bdt",
            d.loans,
          ),
        ]
      : []),
  );
  sec(
    "Routine",
    table(
      "Weekly timetable",
      "code course_name credits kind semester current_term section instructor room_name weekday start_time end_time time status",
      routine,
    ),
    ...(admin
      ? [table("Rooms", "code name building kind capacity active", d.rooms)]
      : []),
    ...(teacher || admin
      ? [
          table(
            "Teaching availability exceptions",
            "teacher time",
            d.blocked.map((x) => ({ ...x, time: slots[x.slot - 1].label })),
          ),
        ]
      : []),
  );
  if (false)
    sec(
      "Thesis",
      table(
        "Thesis projects",
        "student_name semester title proposal supervisor_name status",
        d.theses,
      ),
      table(
        "Submissions and feedback",
        "id thesis author note filename created",
        d.updates,
      ),
    );
  sec(
    "Analytics",
    ...(i.summaries.length
      ? [
          table(
            "Academic standing",
            "student cgpa attempted earned remaining advisor",
            i.summaries,
          ),
          table(
            "GPA by semester",
            "student semester gpa",
            i.terms.filter((t) => t.semester === semester.code),
          ),
        ]
      : []),
    ...(phase4() && (admin || advisor || student)
      ? [
          table(
            "Performance estimates and early warnings",
            "student course attendance prediction neighbors warning",
            i.forecasts,
          ),
          table(
            "Recommended sections",
            "student course semester section credits seats reason",
            i.recommendations.filter((r) => r.semester === semester.code),
          ),
        ]
      : []),
  );
  if (admin)
    groups.People.tables.unshift(
      table("Accounts", "id name email role active", [
        ...d.staff,
        ...list.map((x) => ({ ...x, role: "STUDENT" })),
      ]),
    );
  if (teacher)
    groups.Teaching.tables.unshift(
      table(
        "My sections",
        "id code course_name semester section enrolled",
        d.offerings.filter((o) => o.teacher === u.id),
      ),
    );
  const metrics: {label: string; value: string | number}[] = [];
  const metric = (label: string, value: string | number) => metrics.push({ label, value });
  if (admin || advisor || teacher || student) {
    metric(
      "Approved registrations",
      regs.filter((r) => r.status === "Approved").length,
    );
    metric("Published results", regs.filter((r) => r.published).length);
    const counted = d.attendance.filter(
      (r) => r.session_status === "Held" && r.mark_status !== "Excused",
    );
    metric(
      "Attendance",
      counted.length
        ? Math.round(
            (counted.filter((r) => Number(r.present) === 1).length * 1000) /
              counted.length,
          ) /
            10 +
            "%"
        : "No held classes yet",
    );
  }
  if (admin || advisor) metric("Student profiles", d.people.length);
  if (teacher)
    metric(
      "Assigned sections",
      d.offerings.filter((o) => o.teacher === u.id).length,
    );
  if (finance || student) {
    metric(
      "Outstanding BDT",
      d.bills.reduce((s, b) => s + Number(b.balance), 0).toFixed(2),
    );
    metric(
      "Payments BDT",
      d.payments
        .filter((p) => p.kind === "Payment" && p.state === "Valid")
        .reduce((s, p) => s + Number(p.amount), 0)
        .toFixed(2),
    );
  }
  if (lib || student)
    metric("Open loans", d.loans.filter((l) => !l.returned).length);

  metric(
    "Unread notices",
    d.notices.filter((n) => n.read_status === "Unread").length,
  );
  addTables(groups, table, d, u);
  delete groups.Thesis;
  delete groups["Career & internship"];
  if (groups["Account settings"])
    groups["Account settings"].tables.forEach((t) => {
      t.columns = t.columns.filter((c) => c !== "thesis");
      t.items.forEach((row) => {
        delete row.thesis;
      });
    });
  const lists = options(allData, list, u, semester.id);
  for (const [key, s] of Object.entries(actions))
    if (
      actionInStudentPortalScope(key, s) &&
      groups[s.section] &&
      d.extra.permissions.some((p) => p.permission_name === key) &&
      s.roles.some((r) => r === "*" || r === role)
    )
      groups[s.section].forms.push({
        key,
        title: s.title,
        fields: s.fields
          .filter(
            (f) => !(key === "notification_preferences" && f.key === "thesis"),
          )
          .map((f) => ({
            ...f,
            choices: lists[f.type],
            defaultValue:
              key === "notification_preferences" &&
              ["academic", "finance", "library", "thesis", "notices"].includes(
                f.key,
              )
                ? d.extra.preferences[f.key]
                  ? "On"
                  : "Off"
                : f.key === "term"
                  ? String(semester.id)
                  : undefined,
          })),
      });
  return {
    groups,
    metrics,
    settings: d.extra.settings,
    phase4: phase4(),
    role: u.role,
    semester,
    semesterStats: {
      courses: d.offerings.length,
      registrations: d.regs.length,
      invoices: d.bills.length,
      balance: d.bills.reduce((sum, bill) => sum + Number(bill.balance), 0),
    },
  };
}
export const operations = Router();
operations.get("/semesters", async (req, res) => {
  const semesters = await visibleSemesters(pool, req.user);
  res.json({data:{semesters,current:selectSemester(semesters, "")?.id ?? null}});
});
operations.get("/", async (req, res) => {
  const d = await records(pool, req.user);
  d.catalog.semesters = await visibleSemesters(pool, req.user);
  const semester = resolveSemester(d.catalog.semesters, req.query.semester);
  res.json({
    data: view(
      req.user,
      d,
      await insights(pool, req.user, d),
      await staffList(pool, req.user),
      semester,
    ),
  });
});
operations.get("/list/:section/:table", async (req, res) => {
  const page = Number(req.query.page ?? 1),
    pageSize = Number(req.query.pageSize ?? 20);
  if (
    !Number.isInteger(page) ||
    page < 1 ||
    !Number.isInteger(pageSize) ||
    pageSize < 1 ||
    pageSize > 100
  )
    fail(
      422,
      "INVALID_PAGE",
      "Use a positive page number and page size from 1 to 100.",
    );
  const d = await records(pool, req.user);
  d.catalog.semesters = await visibleSemesters(pool, req.user);
  const semester = resolveSemester(d.catalog.semesters, req.query.semester),
    w = view(
      req.user,
      d,
      await insights(pool, req.user, d),
      await staffList(pool, req.user),
      semester,
    );
  const g = w.groups[req.params.section]?.tables?.find(
    (t) => t.title === req.params.table,
  );
  if (!g) fail(404, "NOT_FOUND", "Table unavailable.");
  const search = String(req.query.search ?? "")
      .slice(0, 160)
      .toLowerCase(),
    state = String(req.query.status ?? "");
  let items = g.items.filter(
    (row) =>
      (!search ||
        Object.values(row).join(" ").toLowerCase().includes(search)) &&
      (!state || [row.status, row.state, row.publication].includes(state)),
  );
  const order = String(req.query.sort ?? "");
  if (order) {
    const desc = order.startsWith("-"),
      k = desc ? order.slice(1) : order;
    if (!g.columns.includes(k))
      fail(422, "INVALID_SORT", "Choose a visible column.");
    items = items.sort(
      (a, b) =>
        (desc ? -1 : 1) *
        String(a[k] ?? "").localeCompare(String(b[k] ?? ""), undefined, {
          numeric: true,
        }),
    );
  }
  res.json({
    data: items.slice((page - 1) * pageSize, page * pageSize),
    meta: { page, pageSize, total: items.length },
  });
});
operations.post("/action/:key", async (req, res) => {
  try {
    await transaction(async (db) => {
      await db.query("SELECT id FROM workflow_lock WHERE id=1 FOR UPDATE");
      const d = await records(db, req.user);
      d.catalog.semesters = req.user.role === "STUDENT" ? await visibleSemesters(db, req.user) : await rows(db,"SELECT * FROM semesters ORDER BY starts_on DESC,id DESC");
      if (req.body?._semester !== undefined && req.body._semester !== "" && !d.catalog.semesters.some((term) => String(term.id) === String(req.body._semester)))
        fail(404,"NOT_FOUND","Choose the actual semester of this record.");
      const semester = resolveSemester(
        d.catalog.semesters,
        req.body?._semester,
      );
      await mutate(
        db,
        req.user,
        d,
        await staffList(db, req.user),
        req.params.key,
        req.body,
        req.requestId,
        semester.id,
      );
    });
  } catch (error) {
    if (
      req.user.role === "ADMIN" &&
      ["generate", "review_routine", "release"].includes(req.params.key) &&
      (error as AppError).status === 422 &&
      /^No valid slot/.test((error as AppError).message)
    )
      await pool.execute(
        "INSERT INTO routine_conflicts(term,actor,reason) VALUES(?,?,?)",
        [req.body.term, req.user.id, (error as AppError).message.slice(0, 250)],
      );
    throw error;
  }
  res.json({ data: true });
});
operations.get("/notice-file/:id", async (req, res) => {
  const d = await records(pool, req.user);
  if (!d.notices.some((n) => String(n.id) === req.params.id && n.filename))
    fail(404, "NOT_FOUND", "Attachment unavailable.");
  const file = await transaction(async (db) => {
    const [metadata] = await rows(db, "SELECT filename FROM notice_details WHERE notice=?", [req.params.id]);
    const document = await readBlob(db, { table: "notice_details", column: "document", key: "notice", id: Number(req.params.id) });
    if (!metadata?.filename || !document) fail(404, "NOT_FOUND", "Attachment unavailable.");
    return { filename: metadata.filename, document };
  });
  res
    .attachment(file.filename.replace(/[^a-zA-Z0-9._-]/g, "_"))
    .type("application/pdf")
    .send(file.document);
});
