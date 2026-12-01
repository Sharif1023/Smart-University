import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { api, Status, useLoad, useSemesterId, type User } from "./shared";
import type { Workspace } from "./Operations";
import ThesisWorkspace from "./Thesis";

type Option = {
  id: string | number;
  name?: string;
  code?: string;
  section?: string;
  semester?: string;
  course_name?: string;
};
function SelectRecord({
  name,
  title,
  options,
}: {
  name: string;
  title: string;
  options: Option[];
}) {
  return (
    <label>
      {title}
      <select name={name} required defaultValue="">
        <option value="">
          {options.length ? "Choose a record" : "No eligible records"}
        </option>
        {options.map((item) => (
          <option key={item.id} value={item.id}>
            {[
              item.code,
              item.course_name ?? item.name,
              item.semester,
              item.section,
            ]
              .filter(Boolean)
              .join(" · ")}
          </option>
        ))}
      </select>
    </label>
  );
}
function ManagementForm({
  title,
  endpoint,
  method = "POST",
  transform,
  children,
  saved,
}: {
  title: string;
  endpoint: string | ((values: FormData) => string);
  method?: string;
  transform: (values: FormData) => unknown | Promise<unknown>;
  children: ReactNode;
  saved?: () => void;
}) {
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [failed, setFailed] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values = new FormData(e.currentTarget);
    setBusy(true);
    setMessage("");
    try {
      await api(
        typeof endpoint === "string" ? endpoint : endpoint(values),
        method,
        await transform(values),
      );
      setFailed(false);
      setMessage("Saved successfully.");
      saved?.();
    } catch (e) {
      setFailed(true);
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="management-form panel">
      <summary>{title}</summary>
      <form onSubmit={submit}>
        <fieldset disabled={busy}>
          {children}
          <button className="primary">{busy ? "Saving…" : "Save"}</button>
        </fieldset>
        {message && (
          <Status error={failed ? message : undefined}>{message}</Status>
        )}
      </form>
    </details>
  );
}
const strings = (values: FormData) =>
  Object.fromEntries([...values].map(([key, value]) => [key, String(value)]));

function ProfileReview() {
  const { data, error, retry } = useLoad<
    {
      id: number;
      student_name: string;
      changes: Record<string, string>;
      reason: string;
      status: string;
      review_note: string | null;
    }[]
  >("/student-portal/profile-requests");
  return (
    <section className="panel">
      <h2>Profile correction reviews</h2>
      {!data ? (
        <Status error={error} onRetry={retry} />
      ) : !data.length ? (
        <Status>No profile correction requests.</Status>
      ) : (
        <div className="record-list">
          {data.map((request) => (
            <article key={request.id}>
              <div className="record-heading">
                <strong>
                  {request.student_name} · Request #{request.id}
                </strong>
                <span className="status-pill">{request.status}</span>
              </div>
              <dl>
                {Object.entries(request.changes).map(([key, value]) => (
                  <div key={key}>
                    <dt>{key.replaceAll("_", " ")}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              <p>{request.reason}</p>
              {request.status === "Pending" ? (
                <ManagementForm
                  title="Review this correction"
                  endpoint={
                    "/student-portal/profile-requests/" +
                    request.id +
                    "/decision"
                  }
                  transform={strings}
                  saved={retry}
                >
                  <label>
                    Decision
                    <select name="decision" required>
                      <option>Approved</option>
                      <option>Rejected</option>
                    </select>
                  </label>
                  <label>
                    Review note
                    <textarea name="note" required maxLength={1000} />
                  </label>
                </ManagementForm>
              ) : (
                <p>{request.review_note}</p>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function MeetingReview() {
  const { data, error, retry } = useLoad<{
    meetings: {
      id: number;
      student_name: string;
      advisor_name: string;
      requested_at: string;
      subject: string;
      message: string;
      status: string;
      review_note: string | null;
    }[];
  }>("/student-portal/advising");
  return (
    <section className="panel">
      <h2>Advising meeting requests</h2>
      {!data ? (
        <Status error={error} onRetry={retry} />
      ) : !data.meetings.length ? (
        <Status>No assigned meeting requests.</Status>
      ) : (
        <div className="record-list">
          {data.meetings.map((meeting) => (
            <article key={meeting.id}>
              <div className="record-heading">
                <strong>
                  {meeting.student_name} · {meeting.subject}
                </strong>
                <span className="status-pill">{meeting.status}</span>
              </div>
              <p>
                {meeting.requested_at?.replace("T", " ")} · Asia/Dhaka ·{" "}
                {meeting.advisor_name}
              </p>
              <p>{meeting.message}</p>
              {["Pending", "Accepted"].includes(meeting.status) ? (
                <ManagementForm
                  title="Review meeting request"
                  endpoint={
                    "/student-portal/meetings/" + meeting.id + "/decision"
                  }
                  transform={strings}
                  saved={retry}
                >
                  <label>
                    Decision
                    <select name="decision" required>
                      {(meeting.status === "Pending"
                        ? ["Accepted", "Rejected"]
                        : ["Completed"]
                      ).map((decision) => (
                        <option key={decision}>{decision}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Response to student
                    <textarea name="note" maxLength={1000} />
                  </label>
                </ManagementForm>
              ) : (
                <p>{meeting.review_note}</p>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function MaterialUpload({ offerings }: { offerings: Option[] }) {
  const [uploaded, setUploaded] = useState(0);
  const semester = useSemesterId();
  const { data, error, retry } = useLoad<
    { id: number; code: string; title: string; filename: string | null }[]
  >(
    "/student-services/materials?semester=" + encodeURIComponent(semester),
    uploaded,
  );
  return (
    <section>
      <ManagementForm
        title="Upload protected lesson material"
        endpoint="/student-services/materials"
        transform={async (values) => {
          const file = values.get("document");
          if (
            !(file instanceof File) ||
            !file.size ||
            file.size > 1048576 ||
            file.type !== "application/pdf"
          )
            throw Error("Choose a PDF file up to 1 MiB.");
          const data = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result).split(",")[1]);
            reader.onerror = () =>
              reject(Error("The selected file could not be read."));
            reader.readAsDataURL(file);
          });
          return {
            offering: Number(values.get("offering")),
            title: values.get("title"),
            kind: values.get("kind"),
            data,
          };
        }}
        saved={() => setUploaded((value) => value + 1)}
      >
        <SelectRecord
          name="offering"
          title="Course offering"
          options={offerings}
        />
        <label>
          Material title
          <input name="title" required maxLength={140} />
        </label>
        <label>
          Material type
          <select name="kind">
            <option>Syllabus</option>
            <option>Notes</option>
            <option>Material</option>
          </select>
        </label>
        <label>
          PDF file (up to 1 MiB)
          <input
            type="file"
            name="document"
            required
            accept="application/pdf"
          />
        </label>
        <p className="muted">
          Only students with approved enrollment in this offering can download
          the file.
        </p>
      </ManagementForm>
      <section className="panel">
        <h2>Shared lesson materials</h2>
        {!data ? (
          <Status error={error} onRetry={retry} />
        ) : !data.length ? (
          <Status>No materials shared in this semester.</Status>
        ) : (
          <ul>
            {data.map((material) => (
              <li key={material.id}>
                {material.code} · {material.title}
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}

function EvaluationPeriods({ offerings }: { offerings: Option[] }) {
  const { data, error, retry } = useLoad<
    {
      id: number;
      code: string;
      section: string;
      semester: string;
      opens_at: string;
      closes_at: string;
    }[]
  >("/student-portal/admin/evaluation-periods");
  return (
    <section>
      <ManagementForm
        title="Configure a course evaluation period"
        endpoint="/student-portal/admin/evaluation-periods"
        transform={(values) => ({
          ...strings(values),
          offering: Number(values.get("offering")),
        })}
        saved={retry}
      >
        <SelectRecord
          name="offering"
          title="Course offering"
          options={offerings}
        />
        <label>
          Opens (Asia/Dhaka)
          <input name="opens_at" type="datetime-local" required />
        </label>
        <label>
          Closes (Asia/Dhaka)
          <input name="closes_at" type="datetime-local" required />
        </label>
        <p className="muted">
          One confidential response per eligible student. Submitted responses
          cannot be edited or read by teachers. Dates cannot change after
          responses exist.
        </p>
      </ManagementForm>
      <section className="panel">
        <h2>Configured evaluation periods</h2>
        {!data ? (
          <Status error={error} onRetry={retry} />
        ) : !data.length ? (
          <Status>No evaluation periods configured.</Status>
        ) : (
          <ul>
            {data.map((period) => (
              <li key={period.id}>
                {period.code} · {period.section} · {period.semester} —{" "}
                {period.opens_at} to {period.closes_at}
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}

function EmailManagement({ students }: { students: Option[] }) {
  const { data, error, retry } = useLoad<{
    recovery_url: string | null;
    instructions: string | null;
  }>("/student-portal/admin/email-policy");
  return (
    <section>
      {!data ? (
        <Status error={error} onRetry={retry} />
      ) : (
        <ManagementForm
          key={JSON.stringify(data)}
          title="Publish approved university email recovery instructions"
          endpoint="/student-portal/admin/email-policy"
          method="PUT"
          transform={strings}
          saved={retry}
        >
          <label>
            Approved provider recovery URL (optional)
            <input
              name="recovery_url"
              type="url"
              pattern="https://.*"
              defaultValue={data.recovery_url ?? ""}
              maxLength={1200}
            />
          </label>
          <label>
            Recovery instructions
            <textarea
              name="instructions"
              required
              maxLength={3000}
              defaultValue={data.instructions ?? ""}
              rows={4}
            />
          </label>
        </ManagementForm>
      )}
      <ManagementForm
        title="Assign or update a university email account"
        endpoint={(values) =>
          "/student-portal/admin/student-email/" + values.get("student")
        }
        method="PUT"
        transform={strings}
      >
        <SelectRecord name="student" title="Student" options={students} />
        <label>
          Institutional email
          <input type="email" name="address" required maxLength={180} />
        </label>
        <label>
          Account status
          <select name="status">
            <option>Active</option>
            <option>Pending</option>
            <option>Suspended</option>
          </select>
        </label>
      </ManagementForm>
    </section>
  );
}

type IdentityPolicy = {
  institution_name: string;
  identity_enabled: boolean;
  identity_fields: string[];
  identity_ttl_minutes: number;
};
function IdentityPolicyForm() {
  const { data, error, retry } = useLoad<IdentityPolicy>(
    "/student-services/policy",
  );
  if (!data) return <Status error={error} onRetry={retry} />;
  return (
    <ManagementForm
      key={JSON.stringify(data)}
      title="Configure approved digital identity disclosure"
      endpoint="/student-services/policy"
      method="PUT"
      saved={retry}
      transform={(values) => ({
        institution_name: values.get("institution_name"),
        identity_enabled: values.get("identity_enabled") === "on",
        identity_fields: values.getAll("identity_fields"),
        identity_ttl_minutes: Number(values.get("identity_ttl_minutes")),
      })}
    >
      <label>
        University name
        <input
          name="institution_name"
          required
          maxLength={140}
          defaultValue={data.institution_name}
        />
      </label>
      <label>
        Verification validity (minutes)
        <input
          name="identity_ttl_minutes"
          type="number"
          min={1}
          max={1440}
          required
          defaultValue={data.identity_ttl_minutes}
        />
      </label>
      <fieldset>
        <legend>Approved fields shown to a QR verifier</legend>
        {[
          ["name", "Student display name"],
          ["student_no", "Institutional student ID"],
          ["program", "Program"],
          ["status", "Academic status"],
        ].map(([key, title]) => (
          <label className="check" key={key}>
            <input
              type="checkbox"
              name="identity_fields"
              value={key}
              defaultChecked={data.identity_fields?.includes(key)}
            />
            {title}
          </label>
        ))}
      </fieldset>
      <label className="check">
        <input
          type="checkbox"
          name="identity_enabled"
          defaultChecked={!!data.identity_enabled}
        />
        Enable student identity verification with these approved disclosure
        settings
      </label>
    </ManagementForm>
  );
}

function AdmitCardApproval({
  students,
  semester,
}: {
  students: Option[];
  semester: string;
}) {
  return (
    <ManagementForm
      title="Record admit-card approval or revoke permission"
      endpoint="/student-services/admit-card-permissions"
      method="PUT"
      transform={(values) => ({
        student: Number(values.get("student")),
        semester: Number(semester),
        approved: values.get("approved") === "on",
        note: values.get("note"),
      })}
    >
      <SelectRecord name="student" title="Student" options={students} />
      <p className="muted">
        This decision applies to the semester selected in the top bar.
      </p>
      <label className="check">
        <input type="checkbox" name="approved" />
        Approve admit-card download
      </label>
      <label>
        Decision reason
        <textarea name="note" required maxLength={1000} />
      </label>
    </ManagementForm>
  );
}

function ManualRoutine() {
  const { data, error, retry } = useLoad<{
    offerings: (Option & { published: boolean })[];
    rooms: (Option & { capacity: number })[];
    slots: {
      id: number;
      weekday: string;
      start_time: string;
      end_time: string;
    }[];
    timezone: string;
    limitation: string;
  }>("/student-services/routine-options");
  if (!data) return <Status error={error} onRetry={retry} />;
  return (
    <ManagementForm
      title="Maintain a class routine manually"
      endpoint="/student-services/routine"
      method="PUT"
      saved={retry}
      transform={(values) => ({
        offering: Number(values.get("offering")),
        room: Number(values.get("room")),
        slot: Number(values.get("slot")),
        published: values.get("published") === "on",
      })}
    >
      <SelectRecord
        name="offering"
        title="Course offering"
        options={data.offerings}
      />
      <SelectRecord name="room" title="Classroom" options={data.rooms} />
      <label>
        Weekly class time ({data.timezone})
        <select name="slot" required defaultValue="">
          <option value="">Choose a time slot</option>
          {data.slots.map((slot) => (
            <option key={slot.id} value={slot.id}>
              {slot.weekday} · {slot.start_time}–{slot.end_time}
            </option>
          ))}
        </select>
      </label>
      <label className="check">
        <input type="checkbox" name="published" />
        Publish this class meeting to students
      </label>
      <p className="muted">
        {data.limitation} Saving validates room availability, capacity and
        timetable conflicts.
      </p>
    </ManagementForm>
  );
}

type CurriculumItem = {
  course: number;
  minimum_points: number;
  required: boolean;
};
function CurriculumManagement({
  programs,
  courses,
}: {
  programs: Option[];
  courses: Option[];
}) {
  const { data, error, retry } = useLoad<
    {
      id: number;
      program_name: string;
      batch: string;
      version: string;
      total_credits: number;
      approved: boolean;
      requirement_count: number;
    }[]
  >("/student-portal/admin/curricula");
  const [requirements, setRequirements] = useState<CurriculumItem[]>([]),
    [course, setCourse] = useState("");
  return (
    <section>
      <ManagementForm
        title="Record an approved curriculum version"
        endpoint="/student-portal/admin/curricula"
        saved={retry}
        transform={(values) => ({
          program: Number(values.get("program")),
          batch: values.get("batch"),
          version: values.get("version"),
          total_credits: Number(values.get("total_credits")),
          approved: values.get("approved") === "on",
          requirements,
        })}
      >
        <div className="formgrid">
          <SelectRecord name="program" title="Program" options={programs} />
          <label>
            Applicable batch
            <input name="batch" required maxLength={30} />
          </label>
          <label>
            Curriculum version
            <input name="version" required maxLength={80} />
          </label>
          <label>
            Required total credits
            <input
              name="total_credits"
              type="number"
              min={0.1}
              max={999}
              step={0.1}
              required
            />
          </label>
        </div>
        <fieldset>
          <legend>Course requirements</legend>
          <p className="muted">
            Enter the institution's approved passing threshold for each mapped
            course. Mapped course credits must cover the required total.
          </p>
          <label>
            Add a curriculum course
            <select value={course} onChange={(e) => setCourse(e.target.value)}>
              <option value="">Choose a course</option>
              {courses
                .filter(
                  (item) =>
                    !requirements.some((r) => r.course === Number(item.id)),
                )
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.code} · {item.name}
                  </option>
                ))}
            </select>
          </label>
          <button
            type="button"
            disabled={!course}
            onClick={() => {
              setRequirements((items) => [
                ...items,
                { course: Number(course), minimum_points: 0, required: true },
              ]);
              setCourse("");
            }}
          >
            Add course
          </button>
          {requirements.map((requirement, index) => (
            <div className="curriculum-row" key={requirement.course}>
              <strong>
                {
                  courses.find((item) => Number(item.id) === requirement.course)
                    ?.code
                }
              </strong>
              <label>
                Minimum grade points
                <input
                  type="number"
                  min={0.01}
                  max={4}
                  step={0.01}
                  required
                  value={requirement.minimum_points || ""}
                  onChange={(e) =>
                    setRequirements((items) =>
                      items.map((item, itemIndex) =>
                        itemIndex === index
                          ? { ...item, minimum_points: Number(e.target.value) }
                          : item,
                      ),
                    )
                  }
                />
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={requirement.required}
                  onChange={(e) =>
                    setRequirements((items) =>
                      items.map((item, itemIndex) =>
                        itemIndex === index
                          ? { ...item, required: e.target.checked }
                          : item,
                      ),
                    )
                  }
                />
                Required course
              </label>
              <button
                type="button"
                onClick={() =>
                  setRequirements((items) =>
                    items.filter((_, itemIndex) => itemIndex !== index),
                  )
                }
              >
                Remove{" "}
                {
                  courses.find((item) => Number(item.id) === requirement.course)
                    ?.code
                }
              </button>
            </div>
          ))}
        </fieldset>
        <label className="check">
          <input type="checkbox" name="approved" />
          This version is institutionally approved for the specified program and
          batch
        </label>
        <p className="muted">
          Approving a new version replaces the active version for this program
          and batch. Previous curriculum records remain stored.
        </p>
      </ManagementForm>
      <section className="panel">
        <h2>Recorded curriculum versions</h2>
        {!data ? (
          <Status error={error} onRetry={retry} />
        ) : !data.length ? (
          <Status>No curriculum versions configured.</Status>
        ) : (
          <ul>
            {data.map((curriculum) => (
              <li key={curriculum.id}>
                {curriculum.program_name} · Batch {curriculum.batch} ·{" "}
                {curriculum.version} · {curriculum.total_credits} credits ·{" "}
                {curriculum.requirement_count} course requirements ·{" "}
                {curriculum.approved ? "Approved" : "Unapproved"}
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}

function ReferenceData({
  children,
}: {
  children: (programs: Option[], courses: Option[]) => ReactNode;
}) {
  const [data, setData] = useState<{
      programs: Option[];
      courses: Option[];
    } | null>(null),
    [error, setError] = useState(""),
    [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    async function all(model: string) {
      let result: Option[] = [],
        page = 1;
      for (;;) {
        const response = await api<Option[]>(
          "/catalog/" + model + "?pageSize=100&page=" + page++,
        );
        result = result.concat(response.data);
        if (
          !response.data.length ||
          result.length >= (response.meta?.total ?? 0)
        )
          return result;
      }
    }
    setError("");
    Promise.all([all("programs"), all("courses")])
      .then(([programs, courses]) => {
        if (active) setData({ programs, courses });
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [attempt]);
  return data ? (
    children(data.programs, data.courses)
  ) : (
    <Status error={error} onRetry={() => setAttempt((value) => value + 1)} />
  );
}

export default function PortalManagement({ user }: { user: User }) {
  const semester = useSemesterId();
  const { data, error, retry } = useLoad<Workspace>(
    "/operations?semester=" + encodeURIComponent(semester),
  );
  const [section, setSection] = useState(
    user.role === "THESIS_SUPERVISOR" ? "Thesis" : user.role === "TEACHER" ? "Materials" : "Reviews",
  );
  const admin = user.role === "ADMIN";
  const assignedSections =
    data?.groups.Teaching?.tables.find((table) => table.title === "My sections")
      ?.items ?? [];
  const offerings = (
    data?.groups.Registration?.tables.find(
      (table) => table.title === "Section directory",
    )?.items ?? []
  )
    .filter(
      (item) =>
        item.id &&
        (user.role !== "TEACHER" ||
          assignedSections.some(
            (section) => Number(section.id) === Number(item.id),
          )),
    )
    .map((item) => ({
      ...item,
      id: String(item.id),
      code: String(item.code),
      course_name: String(item.course_name),
      section: String(item.section),
      semester: String(item.semester),
    }));
  const students = (
    data?.groups.People?.tables.find((table) => table.title === "Accounts")
      ?.items ?? []
  )
    .filter((item) => item.role === "STUDENT")
    .map((item) => ({ id: String(item.id), name: String(item.name) }));
  const tabs = admin
    ? [
        "Reviews",
        "Materials",
        "Class routine",
        "Evaluations",
        "Email",
        "Digital ID & admit cards",
        "Curricula",
        "Thesis",
      ]
    : user.role === "ADVISOR"
      ? ["Reviews"]
      : user.role === "THESIS_SUPERVISOR" ? ["Thesis"] : ["Materials"];
  return (
    <>
      <h1>{user.role === "THESIS_SUPERVISOR" ? "Thesis supervision" : "Student portal management"}</h1>
      <p className="page-description">
        Maintain shared student service records and review authorized requests.
      </p>
      <div className="op-tabs">
        {tabs.map((tab) => (
          <button
            key={tab}
            aria-pressed={section === tab}
            onClick={() => setSection(tab)}
          >
            {tab}
          </button>
        ))}
      </div>
      {section === "Thesis" ? <ThesisWorkspace /> : !data ? (
        <Status error={error} onRetry={retry} />
      ) : (
        <>
          {section === "Reviews" && (
            <>
              <p><a href="#/services/Registration">Review course enrollment requests →</a></p>
              {admin && <ProfileReview />}
              <MeetingReview />
            </>
          )}
          {section === "Materials" && <MaterialUpload offerings={offerings} />}
          {section === "Class routine" && admin && <ManualRoutine />}
          {section === "Evaluations" && admin && (
            <EvaluationPeriods offerings={offerings} />
          )}
          {section === "Email" && admin && (
            <EmailManagement students={students} />
          )}
          {section === "Digital ID & admit cards" && admin && (
            <>
              <IdentityPolicyForm />
              <AdmitCardApproval students={students} semester={semester} />
            </>
          )}
          {section === "Curricula" && admin && (
            <ReferenceData>
              {(programs, courses) => (
                <CurriculumManagement programs={programs} courses={courses} />
              )}
            </ReferenceData>
          )}
        </>
      )}
    </>
  );
}
