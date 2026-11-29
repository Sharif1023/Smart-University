import { useState, type FormEvent, type ReactNode } from "react";
import { api, downloadFile, Status, useLoad, useSemesterId } from "./shared";
import {
  GridView,
  WorkflowForm,
  type Grid,
  type Workspace,
} from "./Operations";

export const studentModules = [
  {
    key: "enrollment",
    title: "Enrollment",
    description:
      "Select courses, submit registration and follow advisor decisions.",
  },
  {
    key: "evaluations",
    title: "Course Evaluation",
    description:
      "Send confidential course and teacher feedback during an open evaluation period.",
  },
  {
    key: "courses",
    title: "My Courses",
    description: "Your approved courses, sections, teachers and credits.",
  },
  {
    key: "lessons",
    title: "Lesson Plan",
    description: "Find your course syllabus, notes and learning materials.",
  },
  {
    key: "attendance",
    title: "Attendance",
    description:
      "View recorded classes and follow an attendance correction request.",
  },
  {
    key: "class-routine",
    title: "Class Routine",
    description: "Your published weekly schedule, rooms and teachers.",
  },
  {
    key: "exam-routine",
    title: "Exam Routine",
    description: "Published midterm, final and lab examinations.",
  },
  {
    key: "results",
    title: "Results",
    description: "Published marks, grades and semester results.",
  },
  {
    key: "reports",
    title: "Reports",
    description:
      "Download your transcript, enrollment report and approved admit card.",
  },
  {
    key: "accounts",
    title: "Student Accounts",
    description:
      "Understand your invoices, verified payments and outstanding dues.",
  },
  {
    key: "email",
    title: "University Email",
    description:
      "Your assigned email account and university recovery instructions.",
  },
  {
    key: "helpdesk",
    title: "Complaint / Helpdesk",
    description: "Open a ticket, read staff replies and track resolution.",
  },
  {
    key: "notices",
    title: "Notices",
    description:
      "University, department and course announcements relevant to you.",
  },
  {
    key: "library",
    title: "Library",
    description:
      "Search books and check your borrowing history, due dates and fines.",
  },
  {
    key: "advising",
    title: "Academic Advising",
    description: "Contact your assigned advisor and request a meeting.",
  },
  {
    key: "digital-id",
    title: "Digital Student ID",
    description: "Create a temporary verification QR and manage its validity.",
  },
  {
    key: "graduation",
    title: "Graduation Tracker",
    description:
      "Review approved curriculum requirements and published course completion.",
  },
] as const;
export const studentNavigation = {
  overview: "Dashboard",
  profile: "Student Profile",
  ...Object.fromEntries(
    studentModules.map((module) => ["student/" + module.key, module.title]),
  ),
  "student/notifications": "Notifications",
  "student/settings": "Settings",
  security: "Account security",
};

export function StudentDirectory() {
  return (
    <>
      <h1>Student services</h1>
      <p className="page-description">
        Choose a service below, or use the navigation to open it directly.
      </p>
      <div className="student-service-grid">
        {studentModules.map((module) => (
          <a
            className="student-service-card"
            key={module.key}
            href={"#/student/" + module.key}
          >
            <h2>
              {module.title}
              <span aria-hidden="true">↗</span>
            </h2>
            <p>{module.description}</p>
          </a>
        ))}
      </div>
    </>
  );
}

function SemesterNote({ children }: { children?: ReactNode }) {
  return (
    <p className="semester-help">
      {children ??
        "Use the semester selector above to view current or historical records."}
    </p>
  );
}

export function DownloadButton({
  path,
  filename,
  children,
}: {
  path: string;
  filename: string;
  children: ReactNode;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function download() {
    setBusy(true);
    setError("");
    try {
      await downloadFile(path, filename);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="download-action">
      <button type="button" onClick={download} disabled={busy}>
        {busy ? "Preparing download…" : children}
      </button>
      {error && <Status error={error} />}
    </div>
  );
}

type OperationConfig = {
  groups: string[];
  tables?: string[];
  forms?: string[];
};
const operationalModules: Record<string, OperationConfig> = {
  enrollment: { groups: ["Registration"] },
  courses: {
    groups: ["Registration"],
    tables: ["Registrations", "Section directory"],
    forms: [],
  },
  attendance: {
    groups: ["Teaching", "Student services"],
    tables: [
      "Attendance by course",
      "Attendance register",
      "Class sessions",
      "Attendance corrections",
      "My attendance correction requests",
    ],
    forms: ["attendance_request"],
  },
  "class-routine": {
    groups: ["Routine"],
    tables: ["Weekly timetable"],
    forms: [],
  },
  "exam-routine": { groups: ["Routine"], tables: ["Exam schedule"], forms: [] },
  results: {
    groups: ["Analytics", "Teaching"],
    tables: [
      "Academic standing",
      "GPA by semester",
      "Assessment and results",
      "Assessment marks",
      "Grade review requests",
    ],
    forms: ["grade_review_request"],
  },
  accounts: { groups: ["Finance"] },
  helpdesk: { groups: ["Student support"] },
  notices: { groups: ["Notices"] },
  library: { groups: ["Library"] },
  notifications: { groups: ["Notifications"] },
  settings: { groups: ["Account settings"] },
  reports: { groups: ["Student documents"] },
};

function RecordsModule({ moduleKey }: { moduleKey: string }) {
  const semester = useSemesterId();
  const { data, error, retry } = useLoad<Workspace>(
    "/operations?semester=" + encodeURIComponent(semester),
  );
  const [success, setSuccess] = useState("");
  if (!data) return <Status error={error} onRetry={retry} />;
  const config = operationalModules[moduleKey];
  const groups = config.groups.map((key) => data.groups[key]).filter(Boolean);
  let tables = groups
    .flatMap((group) => group.tables)
    .filter((table) => !config.tables || config.tables.includes(table.title));
  const forms = groups
    .flatMap((group) => group.forms)
    .filter((form) => !config.forms || config.forms.includes(form.key));
  if (moduleKey === "courses") {
    const directory =
      tables.find((table) => table.title === "Section directory")?.items ?? [];
    const courses =
      tables
        .find((table) => table.title === "Registrations")
        ?.items.filter((row) => row.status === "Approved")
        .map((row) => {
          const offering = directory.find(
            (item) => item.code === row.code && item.section === row.section,
          );
          return {
            ...offering,
            ...row,
            instructor: offering?.instructor ?? row.instructor,
            credits: row.credits ?? offering?.credits,
          };
        }) ?? [];
    tables = [
      {
        title: "My registered courses",
        columns: [
          "code",
          "course_name",
          "semester",
          "section",
          "instructor",
          "credits",
          "status",
        ],
        items: courses,
      } as Grid,
    ];
  }
  if (moduleKey === "results") {
    tables = tables.map((table) =>
      table.title === "Assessment and results"
        ? {
            ...table,
            title: "Published course results",
            items: table.items.filter((row) => row.publication === "Published"),
          }
        : table,
    );
  }
  const payments =
    data.groups.Finance?.tables
      .find((table) => table.title.startsWith("Payments and waivers"))
      ?.items.filter(
        (row) => row.kind === "Payment" && row.state === "Valid" && row.id,
      ) ?? [];
  return (
    <>
      {moduleKey === "accounts" && (
        <SemesterNote>
          Submit your actual payment reference after paying through an approved
          university channel. Accounts verifies each request before the payment
          reduces your balance.
        </SemesterNote>
      )}
      {moduleKey === "attendance" && (
        <SemesterNote>
          Attendance comes from recorded class sessions. Submit a correction
          request if a held class was recorded incorrectly.
        </SemesterNote>
      )}
      {moduleKey === "class-routine" && (
        <SemesterNote>
          Published weekly class times use the university timezone,{" "}
          {data.settings.timezone_name}.
        </SemesterNote>
      )}
      {moduleKey === "enrollment" && (
        <SemesterNote>
          Choose an eligible section and submit it for your advisor to review.
          Only approved registrations appear in My Courses.
        </SemesterNote>
      )}
      {moduleKey === "results" && (
        <SemesterNote>
          Only published results are shown. Missing results may still be
          awaiting verification or publication.
        </SemesterNote>
      )}
      {moduleKey === "settings" && (
        <p className="semester-help">
          Choose which ordinary campus notifications you receive. Manage your
          password in <a href="#/security">Account security</a>.
        </p>
      )}
      {moduleKey === "exam-routine" && (
        <>
          <AdmitCardStatus />
          <div className="inline-actions">
            <a href="#/student/reports">Download an approved admit card →</a>
          </div>
        </>
      )}
      {moduleKey === "results" && (
        <DownloadButton
          path={
            "/student-services/reports/gradesheet?semester=" +
            encodeURIComponent(semester)
          }
          filename="gradesheet.pdf"
        >
          Download gradesheet (PDF)
        </DownloadButton>
      )}
      {success && <Status>{success}</Status>}
      {forms.map((action) => (
        <WorkflowForm
          key={action.key + JSON.stringify(action.fields)}
          action={action}
          saved={() => {
            setSuccess(action.title + " — saved successfully.");
            retry();
          }}
        />
      ))}
      {tables.map((table) => (
        <GridView
          key={moduleKey + table.title}
          grid={table}
          settings={data.settings}
        />
      ))}
      {!tables.length && !forms.length && (
        <Status>No records are available for this semester.</Status>
      )}
      {moduleKey === "accounts" && payments.length > 0 && (
        <section className="panel">
          <h2>Verified payment receipts</h2>
          <div className="report-list">
            {payments.map((payment) => (
              <DownloadButton
                key={String(payment.id)}
                path={"/student-services/reports/receipt?receipt=" + payment.id}
                filename={"receipt-" + payment.id + ".pdf"}
              >
                Receipt {payment.reference} (PDF)
              </DownloadButton>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

function Reports() {
  const semester = useSemesterId();
  return (
    <>
      <SemesterNote>
        Reports use your authoritative academic records. Transcript covers
        published results across semesters; enrollment and admit card use the
        selected semester. Admit cards require the university's recorded
        approval.
      </SemesterNote>
      <AdmitCardStatus />
      <section className="panel">
        <h2>Download academic reports</h2>
        <div className="report-list">
          {[
            ["transcript", "Transcript"],
            ["enrollment", "Enrollment"],
            ["admit-card", "Admit Card"],
          ].map(([kind, title]) => (
            <DownloadButton
              key={kind}
              path={
                "/student-services/reports/" +
                kind +
                "?semester=" +
                encodeURIComponent(semester)
              }
              filename={kind + ".pdf"}
            >
              {title} (PDF)
            </DownloadButton>
          ))}
        </div>
      </section>
      <RecordsModule moduleKey="reports" />
    </>
  );
}

function AdmitCardStatus() {
  const semester = useSemesterId();
  const { data, error, retry } = useLoad<{
    approved: boolean;
    exam_count: number;
    message: string;
  }>(
    "/student-services/admit-card-status?semester=" +
      encodeURIComponent(semester),
  );
  if (!semester)
    return <Status>Select a semester to see admit-card availability.</Status>;
  if (!data) return <Status error={error} onRetry={retry} />;
  return (
    <section className="panel">
      <h2>Admit-card availability</h2>
      <span className="status-pill">
        {data.approved
          ? "University approval recorded"
          : "Awaiting university approval"}
      </span>
      <p>{data.message}</p>
    </section>
  );
}

type Material = {
  id: number;
  code: string;
  title: string;
  kind: string;
  created_at: string;
  filename: string | null;
  has_file: boolean;
  url: string | null;
};
function LessonPlan() {
  const semester = useSemesterId(),
    [search, setSearch] = useState("");
  const { data, error, retry } = useLoad<Material[]>(
    "/student-services/materials?semester=" + encodeURIComponent(semester),
  );
  if (!data) return <Status error={error} onRetry={retry} />;
  const materials = data.filter((material) =>
    (material.code + " " + material.title + " " + material.kind)
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  return (
    <>
      <SemesterNote>
        Materials are shared by authorized teaching staff for your approved
        courses.
      </SemesterNote>
      <label className="search-field">
        Search lesson materials
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Course, title or material type"
        />
      </label>
      {!materials.length && (
        <Status>
          {data.length
            ? "No materials match your search."
            : "No lesson materials have been shared for your registered courses this semester."}
        </Status>
      )}
      <div className="student-service-grid">
        {materials.map((material) => (
          <section className="panel material-card" key={material.id}>
            <span className="status-pill">
              {material.code} · {material.kind || "Material"}
            </span>
            <h2>{material.title}</h2>
            <p className="muted">
              {material.created_at
                ? "Shared " + material.created_at.slice(0, 10)
                : "Shared by your course teacher"}
            </p>
            {material.has_file && (
              <DownloadButton
                path={"/student-services/materials/" + material.id + "/file"}
                filename={material.filename || "course-material.pdf"}
              >
                Download {material.filename || "material"}
              </DownloadButton>
            )}
            {material.url && (
              <a href={material.url} target="_blank" rel="noreferrer">
                Open course resource ↗
              </a>
            )}
          </section>
        ))}
      </div>
    </>
  );
}

type Evaluation = {
  id: number;
  course: string;
  course_name: string;
  instructor: string;
  opens_at: string;
  closes_at: string;
  submitted: boolean;
  open: boolean;
};
function EvaluationForm({
  evaluation,
  saved,
}: {
  evaluation: Evaluation;
  saved: () => void;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      await api("/student-portal/evaluations/" + evaluation.id, "POST", {
        teacher_rating: Number(values.get("teacher_rating")),
        course_rating: Number(values.get("course_rating")),
        comment: values.get("comment"),
      });
      saved();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel evaluation-card">
      <h2>
        {evaluation.course} · {evaluation.course_name}
      </h2>
      <p>{evaluation.instructor}</p>
      <p className="muted">
        Evaluation period: {evaluation.opens_at?.replace("T", " ")} —{" "}
        {evaluation.closes_at?.replace("T", " ")}
      </p>
      {evaluation.submitted ? (
        <Status>Feedback submitted. Thank you.</Status>
      ) : !evaluation.open ? (
        <Status>This evaluation period is closed.</Status>
      ) : (
        <form onSubmit={submit}>
          <div className="formgrid">
            {[
              ["teacher_rating", "Teacher feedback"],
              ["course_rating", "Course feedback"],
            ].map(([key, title]) => (
              <label key={key}>
                {title}
                <select name={key} required defaultValue="">
                  <option value="">Choose a rating</option>
                  {[
                    [1, "Very unsatisfied"],
                    [2, "Unsatisfied"],
                    [3, "Neutral"],
                    [4, "Satisfied"],
                    [5, "Very satisfied"],
                  ].map(([value, text]) => (
                    <option key={value} value={value}>
                      {value} — {text}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <label>
            Additional feedback (optional)
            <textarea name="comment" maxLength={2000} rows={4} />
          </label>
          <p className="muted">
            You can submit once. Teachers cannot view your individual response
            or identity.
          </p>
          {error && <Status error={error} />}
          <button className="primary" disabled={busy}>
            {busy ? "Submitting…" : "Submit confidential feedback"}
          </button>
        </form>
      )}
    </section>
  );
}
function Evaluations() {
  const semester = useSemesterId();
  const { data, error, retry } = useLoad<Evaluation[]>(
    "/student-portal/evaluations" +
      (semester ? "?semester=" + encodeURIComponent(semester) : ""),
  );
  if (!data) return <Status error={error} onRetry={retry} />;
  return (
    <>
      <SemesterNote>
        Evaluation forms become available when the university opens a feedback
        period for your approved courses.
      </SemesterNote>
      {!data.length && (
        <Status>
          No evaluation periods have been opened for your courses in this
          semester.
        </Status>
      )}
      {data.map((evaluation) => (
        <EvaluationForm
          key={evaluation.id}
          evaluation={evaluation}
          saved={retry}
        />
      ))}
    </>
  );
}

type ProfileRequest = {
  id: number;
  changes: Record<string, string>;
  reason: string;
  status: string;
  review_note: string | null;
  created_at: string;
};
const profileRequestFields: Record<string, string> = {
  date_of_birth: "Date of birth",
  guardian_name: "Guardian name",
  guardian_phone: "Guardian phone",
};
export function ProfileRequests() {
  const { data, error, retry } = useLoad<ProfileRequest[]>(
    "/student-portal/profile-requests",
  );
  const [field, setField] = useState("date_of_birth"),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [failed, setFailed] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      values = new FormData(form);
    setBusy(true);
    setMessage("");
    try {
      await api("/student-portal/profile-requests", "POST", {
        changes: { [field]: values.get("value") },
        reason: values.get("reason"),
      });
      setFailed(false);
      setMessage("Your correction request was sent for university review.");
      form.reset();
      retry();
    } catch (e) {
      setFailed(true);
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel profile-requests">
      <h2>Request a record correction</h2>
      <p>
        Your date of birth and guardian details need university approval.
        Contact the helpdesk for changes to your student ID, name, program or
        other institutional records.
      </p>
      <form onSubmit={submit}>
        <div className="formgrid">
          <label>
            Information to correct
            <select value={field} onChange={(e) => setField(e.target.value)}>
              {Object.entries(profileRequestFields).map(([key, title]) => (
                <option key={key} value={key}>
                  {title}
                </option>
              ))}
            </select>
          </label>
          <label>
            Correct value
            <input
              key={field}
              name="value"
              type={
                field === "date_of_birth"
                  ? "date"
                  : field === "guardian_phone"
                    ? "tel"
                    : "text"
              }
              required
              maxLength={field === "guardian_phone" ? 32 : 100}
            />
          </label>
        </div>
        <label>
          Reason for the correction
          <textarea name="reason" required maxLength={1000} rows={3} />
        </label>
        {message && (
          <Status error={failed ? message : undefined}>{message}</Status>
        )}
        <button className="primary" disabled={busy}>
          {busy ? "Submitting…" : "Submit correction request"}
        </button>
      </form>
      <h3>Correction request history</h3>
      {!data ? (
        <Status error={error} onRetry={retry} />
      ) : !data.length ? (
        <Status>No correction requests submitted.</Status>
      ) : (
        <div className="record-list">
          {data.map((request) => (
            <article key={request.id}>
              <div className="record-heading">
                <strong>Request #{request.id}</strong>
                <span className="status-pill">{request.status}</span>
              </div>
              <dl>
                {Object.entries(request.changes).map(([key, value]) => (
                  <div key={key}>
                    <dt>{profileRequestFields[key] ?? key}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              <p>{request.reason}</p>
              {request.review_note && (
                <p>
                  <b>Review:</b> {request.review_note}
                </p>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function UniversityEmail() {
  const { data, error, retry } = useLoad<{
    address: string | null;
    status: string;
    recovery_url: string | null;
    instructions: string | null;
    configured: boolean;
  }>("/student-portal/email");
  if (!data) return <Status error={error} onRetry={retry} />;
  return (
    <section className="panel">
      <h2>Institutional email account</h2>
      <dl>
        <div>
          <dt>Assigned address</dt>
          <dd>{data.address || "No university email has been assigned."}</dd>
        </div>
        <div>
          <dt>Account status</dt>
          <dd>{data.status}</dd>
        </div>
      </dl>
      <h3>Account recovery</h3>
      <p>
        {data.instructions ||
          "The university has not published email recovery instructions yet. Contact the helpdesk for assistance."}
      </p>
      {data.recovery_url && (
        <p>
          <a href={data.recovery_url} target="_blank" rel="noreferrer">
            Open approved recovery service ↗
          </a>
        </p>
      )}
      <a href="#/student/helpdesk">Contact university helpdesk →</a>
    </section>
  );
}

type Meeting = {
  id: number;
  requested_at: string;
  subject: string;
  message: string;
  status: string;
  review_note: string | null;
};
type AdvisingData = {
  advisor: {
    id: number;
    name: string;
    email: string;
    designation: string | null;
  } | null;
  meetings: Meeting[];
  approvals: Record<string, string>[];
  history: Record<string, string>[];
};
function Advising() {
  const { data, error, retry } = useLoad<AdvisingData>(
    "/student-portal/advising",
  );
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [failed, setFailed] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    setMessage("");
    try {
      await api(
        "/student-portal/meetings",
        "POST",
        Object.fromEntries(new FormData(form)),
      );
      setFailed(false);
      setMessage("Meeting request sent to your assigned advisor.");
      form.reset();
      retry();
    } catch (e) {
      setFailed(true);
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (!data) return <Status error={error} onRetry={retry} />;
  return (
    <>
      <section className="panel">
        <h2>Your academic advisor</h2>
        {data.advisor ? (
          <>
            <h3>{data.advisor.name}</h3>
            <p>{data.advisor.designation}</p>
            <a href={"mailto:" + data.advisor.email}>{data.advisor.email}</a>
          </>
        ) : (
          <Status>
            No advisor has been assigned. Contact the academic office or
            helpdesk.
          </Status>
        )}
      </section>
      {data.advisor && (
        <form className="panel portal-form" onSubmit={submit}>
          <h2>Request an advisor meeting</h2>
          <label>
            Preferred date and time (Asia/Dhaka)
            <input name="requested_at" type="datetime-local" required />
          </label>
          <label>
            Subject
            <input name="subject" required maxLength={140} />
          </label>
          <label>
            What would you like to discuss?
            <textarea name="message" required maxLength={2000} rows={4} />
          </label>
          {message && (
            <Status error={failed ? message : undefined}>{message}</Status>
          )}
          <button className="primary" disabled={busy}>
            {busy ? "Sending…" : "Send meeting request"}
          </button>
        </form>
      )}
      <section className="panel">
        <h2>Meeting requests</h2>
        {!data.meetings.length ? (
          <Status>No meeting requests yet.</Status>
        ) : (
          <div className="record-list">
            {data.meetings.map((meeting) => (
              <article key={meeting.id}>
                <div className="record-heading">
                  <strong>{meeting.subject}</strong>
                  <span className="status-pill">{meeting.status}</span>
                </div>
                <p className="muted">
                  {meeting.requested_at?.replace("T", " ")} · Asia/Dhaka
                </p>
                <p>{meeting.message}</p>
                {meeting.review_note && (
                  <p>
                    <b>Advisor response:</b> {meeting.review_note}
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
      <section className="panel">
        <h2>Course approval status</h2>
        {!data.approvals.length ? (
          <Status>No course approval records yet.</Status>
        ) : (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Course</th>
                  <th>Semester</th>
                  <th>Section</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.approvals.map((item, index) => (
                  <tr key={index}>
                    <td>{item.code}</td>
                    <td>{item.semester}</td>
                    <td>{item.section}</td>
                    <td>
                      <span className="status-pill">{item.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p>
          <a href="#/student/enrollment">
            Open enrollment and registration history →
          </a>
        </p>
      </section>
      <section className="panel">
        <h2>Advisor assignment history</h2>
        {data.history.length ? (
          <ul>
            {data.history.map((assignment, index) => (
              <li key={index}>
                {assignment.advisor_name} · Effective {assignment.effective}
              </li>
            ))}
          </ul>
        ) : (
          <Status>No earlier advisor assignments are recorded.</Status>
        )}
      </section>
    </>
  );
}

type DigitalIdCard = {
  token?: string;
  expires_at: string;
  verification_url?: string;
  qr_data_url?: string;
};
type DigitalIdData = {
  available: boolean;
  identity: Record<string, string>;
  card?: DigitalIdCard;
  message?: string;
};
function DigitalId() {
  const { data, error, retry } = useLoad<DigitalIdData>(
    "/student-services/digital-id",
  );
  const [card, setCard] = useState<DigitalIdCard | null>(null),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  async function change(method: string) {
    if (
      method === "DELETE" &&
      !window.confirm(
        "Revoke this student ID verification reference? Its QR code will stop working.",
      )
    )
      return;
    setBusy(true);
    setMessage("");
    try {
      const result = await api<DigitalIdCard>(
        "/student-services/digital-id",
        method,
      );
      setCard(method === "DELETE" ? null : result.data);
      retry();
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (!data) return <Status error={error} onRetry={retry} />;
  const currentCard = card ?? data.card;
  return (
    <>
      <p className="semester-help">
        The QR contains a temporary verification reference. Create a new
        reference when needed, and revoke it if it has been shared
        unintentionally.
      </p>
      <section className="digital-id-card panel">
        <div>
          <span className="login-eyebrow">DIGITAL STUDENT ID</span>
          <h2>Smart University</h2>
          <dl>
            {Object.entries(data.identity ?? {}).map(([key, value]) => (
              <div key={key}>
                <dt>{key.replaceAll("_", " ")}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
        {currentCard && (
          <div className="verification-code">
            {currentCard.qr_data_url ? (
              <img
                src={currentCard.qr_data_url}
                alt="QR code for this temporary student identity verification"
              />
            ) : (
              <p>Create a new reference to display its QR code.</p>
            )}
            <p>Valid until {currentCard.expires_at.replace("T", " ")}</p>
            {currentCard.verification_url && (
              <a
                href={currentCard.verification_url}
                target="_blank"
                rel="noreferrer"
              >
                Open verification result ↗
              </a>
            )}
          </div>
        )}
      </section>
      {data.message && <Status>{data.message}</Status>}
      {message && <Status error={message} />}
      {data.available && (
        <div className="inline-actions">
          <button
            className="primary"
            disabled={busy}
            onClick={() => change("POST")}
          >
            {busy
              ? "Updating…"
              : currentCard
                ? "Create a new verification QR"
                : "Create verification QR"}
          </button>
          {currentCard && (
            <button disabled={busy} onClick={() => change("DELETE")}>
              Revoke verification
            </button>
          )}
        </div>
      )}
    </>
  );
}

type GraduationData = {
  configured: boolean;
  warning: string | null;
  curriculum: { name?: string; title?: string; version?: string } | null;
  requirements: {
    code: string;
    name: string;
    credits: number;
    minimum_points: number;
    required: boolean;
    status: string;
    points: number | null;
  }[];
  completed_credits: number | null;
  remaining_credits: number | null;
  in_progress: { code: string; course_name: string; credits: number }[];
  ready: boolean;
  pending_verification: boolean;
};
function Graduation() {
  const { data, error, retry } = useLoad<GraduationData>(
    "/student-portal/graduation",
  );
  if (!data) return <Status error={error} onRetry={retry} />;
  return (
    <>
      {data.warning && <p className="semester-help">{data.warning}</p>}
      <section className="panel">
        <h2>Curriculum progress</h2>
        <p>
          {data.curriculum?.name ||
            data.curriculum?.title ||
            (data.curriculum?.version
              ? "Curriculum version: " + data.curriculum.version
              : "") ||
            "An approved curriculum has not been assigned."}
        </p>
        <div className="op-metrics">
          <div>
            <span>Completed credits</span>
            <strong>{data.completed_credits ?? "Pending curriculum"}</strong>
          </div>
          <div>
            <span>Remaining credits</span>
            <strong>{data.remaining_credits ?? "Pending curriculum"}</strong>
          </div>
          <div>
            <span>Graduation review</span>
            <strong className="metric-text">
              {data.pending_verification
                ? "Pending verification"
                : "Academic office review"}
            </strong>
          </div>
        </div>
        <p className="muted">
          This tracker summarizes published academic records. The university
          confirms all graduation requirements and clearance.
        </p>
      </section>
      <section className="panel">
        <h2>Curriculum requirements</h2>
        {!data.requirements.length ? (
          <Status>
            Requirement details will appear when an approved curriculum is
            configured.
          </Status>
        ) : (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Course</th>
                  <th>Credits</th>
                  <th>Requirement</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.requirements.map((requirement) => (
                  <tr key={requirement.code}>
                    <td>
                      <strong>{requirement.code}</strong>
                      <br />
                      {requirement.name}
                    </td>
                    <td>{requirement.credits}</td>
                    <td>{requirement.required ? "Required" : "Elective"}</td>
                    <td>
                      <span className="status-pill">{requirement.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section className="panel">
        <h2>In-progress courses</h2>
        {!data.in_progress.length ? (
          <Status>No approved courses are currently in progress.</Status>
        ) : (
          <ul>
            {data.in_progress.map((course) => (
              <li key={course.code}>
                {course.code} · {course.course_name} · {course.credits} credits
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

export default function StudentPortal({ moduleKey }: { moduleKey: string }) {
  const module = studentModules.find((item) => item.key === moduleKey);
  const title =
    module?.title ?? (moduleKey === "settings" ? "Settings" : "Notifications");
  const page =
    moduleKey === "evaluations" ? (
      <Evaluations />
    ) : moduleKey === "lessons" ? (
      <LessonPlan />
    ) : moduleKey === "reports" ? (
      <Reports />
    ) : moduleKey === "email" ? (
      <UniversityEmail />
    ) : moduleKey === "advising" ? (
      <Advising />
    ) : moduleKey === "digital-id" ? (
      <DigitalId />
    ) : moduleKey === "graduation" ? (
      <Graduation />
    ) : operationalModules[moduleKey] ? (
      <RecordsModule moduleKey={moduleKey} />
    ) : (
      <Status error="This student service is unavailable." />
    );
  return (
    <>
      <h1>{title}</h1>
      {module && <p className="page-description">{module.description}</p>}
      {page}
    </>
  );
}

export function VerifyStudentId() {
  const token =
    new URLSearchParams(location.hash.split("?")[1] ?? "").get("token") ?? "";
  const { data, error, retry } = useLoad<{
    valid: boolean;
    identity?: Record<string, string>;
    expires_at?: string;
    message?: string;
  }>("/student-id/verify?token=" + encodeURIComponent(token));
  return (
    <main className="public-verification">
      <section className="panel">
        <h1>Student ID verification</h1>
        {!data ? (
          <Status error={error} onRetry={retry} />
        ) : (
          <>
            <span className="status-pill">
              {data.valid ? "Valid university ID" : "Verification unavailable"}
            </span>
            <p>{data.message}</p>
            <dl>
              {Object.entries(data.identity ?? {}).map(([key, value]) => (
                <div key={key}>
                  <dt>{key.replaceAll("_", " ")}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            {data.expires_at && (
              <p>Valid until {data.expires_at.replace("T", " ")}</p>
            )}
          </>
        )}
        <p>
          <a href="#/overview">Open university portal →</a>
        </p>
      </section>
    </main>
  );
}
