import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { api, setSemesterId, Status, useLoad } from "./shared";
import "./student-management.css";

type RecordRow = Record<string, unknown>;
type Semester = { id: number; name: string; code?: string; semester_number?: number; starts_on: string; ends_on: string };
type Program = { id: number; code: string; name: string; active: number | boolean };
type Options = {
  programs: Program[];
  semesters: Semester[];
  plans: { program_id: number; batch: string; semesters: Semester[] }[];
  advisors: { id: number; name: string; email: string; active: number | boolean }[];
  statuses: string[];
};
type Student = {
  id: number; name: string; email: string; active: number | boolean; student_no: string;
  program_id: number; program: string; batch: string; status: string; admission: number | null;
  advisor: number | null; advisor_name?: string | null; has_photo: boolean | number;
  pending_enrollments?: number; balance?: number; date_of_birth?: string | null; phone?: string | null;
  present_address?: string | null; permanent_address?: string | null; guardian_name?: string | null;
  guardian_phone?: string | null; emergency_name?: string | null; emergency_phone?: string | null;
  institutional_email?: { address: string; status: string; updated_at?: string } | null;
};
type StudentDetail = { student: Student; semesters: Semester[]; counts: Record<string, number>; linked: Record<string, RecordRow[]>; setup?: string[]; access: { academic_identity_locked: boolean } };
type StudentList = { students: Student[]; total: number; page: number; pageSize: number };
type FieldValues = Record<string, string>;
type Column = readonly [string, string];

const contactFields = ["date_of_birth", "phone", "present_address", "permanent_address", "guardian_name", "guardian_phone", "emergency_name", "emergency_phone"];
const dateLabel = (value: unknown) => {
  if (!value) return "—";
  const raw = String(value), date = new Date(raw.slice(0, 10) + "T12:00:00Z");
  return Number.isNaN(date.getTime()) ? raw : date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
};
const currency = (value: unknown) => "BDT " + Number(value ?? 0).toLocaleString("en-BD", { maximumFractionDigits: 2 });
const semesterName = (semester: Semester) => semester.semester_number && semester.name !== "Semester " + semester.semester_number ? "Semester " + semester.semester_number + " · " + semester.name : semester.name;
function display(key: string, value: unknown): ReactNode {
  if (value === null || value === undefined || value === "") return "—";
  if (["amount", "balance", "fine", "fine_bdt"].includes(key)) return currency(value);
  if (["published", "approved", "active"].includes(key)) return value ? "Yes" : "No";
  if (key === "download_url") return <a href={String(value)}>Download PDF</a>;
  if (typeof value === "object") return "—";
  if (/^\d{4}-\d\d-\d\d/.test(String(value))) return dateLabel(value);
  return String(value);
}
function State({ children }: { children: ReactNode }) { return <span className="sm-state">{children}</span>; }

function RecordTable({ title, rows, columns, children }: { title: string; rows: RecordRow[]; columns: readonly Column[]; children?: ReactNode }) {
  const [page, setPage] = useState(0);
  useEffect(() => { setPage(0); }, [rows]);
  const visible = columns.filter(([key]) => rows.some((row) => row[key] !== undefined && row[key] !== null));
  const pageSize = 15;
  return <section className="sm-records">
    <header><h3>{title}</h3><span>{rows.length} records</span></header>
    {children}
    {!rows.length ? <p className="sm-empty">No records in this view.</p> : <>
      <div className="sm-table-scroll" tabIndex={0} role="region" aria-label={title + " table"}><table><thead><tr>{visible.map(([key, label]) => <th key={key} scope="col">{label}</th>)}</tr></thead><tbody>{rows.slice(page * pageSize, page * pageSize + pageSize).map((row, index) => <tr key={String(row.id ?? row.reg ?? index) + "-" + index}>{visible.map(([key]) => <td key={key}>{["status", "state", "result_state"].includes(key) ? <State>{display(key, row[key])}</State> : display(key, row[key])}</td>)}</tr>)}</tbody></table></div>
      {rows.length > pageSize && <div className="sm-pagination"><button disabled={page === 0} onClick={() => setPage((value) => value - 1)}>Previous</button><span>{page * pageSize + 1}–{Math.min((page + 1) * pageSize, rows.length)} of {rows.length}</span><button disabled={(page + 1) * pageSize >= rows.length} onClick={() => setPage((value) => value + 1)}>Next</button></div>}
    </>}
  </section>;
}
function Information({ values }: { values: Array<[string, unknown]> }) {
  return <dl className="sm-information">{values.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value === null || value === undefined || value === "" ? "Not recorded" : String(value)}</dd></div>)}</dl>;
}

function StudentDirectory({ options, tick, create, select }: { options: Options; tick: number; create: () => void; select: (id: number) => void }) {
  const [query, setQuery] = useState(""), [search, setSearch] = useState(""), [status, setStatus] = useState(""), [program, setProgram] = useState(""), [batch, setBatch] = useState(""), [page, setPage] = useState(1);
  const params = new URLSearchParams({ q: search, page: String(page), pageSize: "20" });
  if (status) params.set("status", status);
  if (program) params.set("program_id", program);
  if (batch) params.set("batch", batch);
  const { data, error, retry } = useLoad<StudentList>("/admin-students?" + params, tick);
  const batches = [...new Set(options.plans.filter((plan) => !program || plan.program_id === Number(program)).map((plan) => plan.batch))].sort();
  return <>
    <header className="sm-heading"><div><h1>Students</h1><p>Manage student accounts, academic records and connected campus services.</p></div><button className="primary" onClick={create}>+ Add student</button></header>
    <form className="sm-search" onSubmit={(event) => { event.preventDefault(); setPage(1); setSearch(query.trim()); }}>
      <label htmlFor="sm-search">Find a student</label><div><input id="sm-search" type="search" maxLength={140} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Student ID, name or email" /><button className="primary">Search</button>{search && <button type="button" onClick={() => { setQuery(""); setSearch(""); setPage(1); }}>Clear</button>}</div>
    </form>
    <div className="sm-filters">
      <label htmlFor="sm-status">Academic status<select id="sm-status" aria-label="Academic status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}><option value="">All statuses</option>{options.statuses.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label htmlFor="sm-program">Program<select id="sm-program" aria-label="Program" value={program} onChange={(event) => { setProgram(event.target.value); setBatch(""); setPage(1); }}><option value="">All programs</option>{options.programs.map((item) => <option key={item.id} value={item.id}>{item.code} · {item.name}</option>)}</select></label>
      <label htmlFor="sm-batch">Batch<select id="sm-batch" aria-label="Batch" value={batch} onChange={(event) => { setBatch(event.target.value); setPage(1); }}><option value="">All batches</option>{batches.map((item) => <option key={item}>{item}</option>)}</select></label>
    </div>
    {!data ? <Status error={error} onRetry={retry} /> : <>
      <p className="sm-list-count">{data.total} students found</p>
      <div className="sm-table-scroll" tabIndex={0} role="region" aria-label="Student directory"><table><thead><tr><th scope="col">Student</th><th scope="col">Program / batch</th><th scope="col">Advisor</th><th scope="col">Academic status</th><th scope="col">Account</th><th scope="col">Pending courses</th><th scope="col">Amount due</th><th scope="col">Manage</th></tr></thead><tbody>{data.students.map((student) => <tr key={student.id}><td><strong>{student.name}</strong><small>{student.student_no}</small><small>{student.email}</small></td><td>{student.program}<small>Batch {student.batch}</small></td><td>{student.advisor_name || "Unassigned"}</td><td><State>{student.status}</State></td><td>{student.active ? "Active" : "Disabled"}</td><td>{student.pending_enrollments ?? 0}</td><td>{currency(student.balance)}</td><td><button onClick={() => select(student.id)} aria-label={"Manage " + student.name}>Open record</button></td></tr>)}{!data.students.length && <tr><td colSpan={8}>No students match these filters.</td></tr>}</tbody></table></div>
      <div className="sm-pagination"><button disabled={data.page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button><span>Page {data.page} of {Math.max(1, Math.ceil(data.total / data.pageSize))}</span><button disabled={data.page * data.pageSize >= data.total} onClick={() => setPage((value) => value + 1)}>Next</button></div>
    </>}
  </>;
}

async function imageUpload(file: File) {
  if (!file.size || file.size > 1048576 || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw Error("Choose a JPG, PNG or WebP photo up to 1 MiB.");
  const data = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(",")[1]); reader.onerror = () => reject(Error("The photo could not be read.")); reader.readAsDataURL(file); });
  return { mime: file.type, data };
}
function StudentEditor({ options, student, locked = false, cancel, saved }: { options: Options; student?: Student; locked?: boolean; cancel: () => void; saved: (id: number, message: string) => void }) {
  const [values, setValues] = useState<FieldValues>(() => Object.fromEntries(["name", "email", "student_no", "program_id", "batch", "status", "admission", "advisor", ...contactFields].map((key) => [key, String((student as unknown as RecordRow | undefined)?.[key] ?? (key === "status" ? "ACTIVE" : ""))])));
  const [active, setActive] = useState(student ? Boolean(student.active) : true), [password, setPassword] = useState(""), [photo, setPhoto] = useState<File | null>(null), [removePhoto, setRemovePhoto] = useState(false), [semesterIds, setSemesterIds] = useState<string[]>(Array(8).fill("")), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const plan = options.plans.find((item) => item.program_id === Number(values.program_id) && item.batch === values.batch.trim());
  const change = (key: string, value: string) => setValues((previous) => ({ ...previous, [key]: value }));
  const field = (key: string, label: string, maximum: number, type = "text", required = false) => <label htmlFor={"sm-edit-" + key}>{label}<input id={"sm-edit-" + key} name={key} type={type} required={required} maxLength={maximum} value={values[key]} onChange={(event) => change(key, event.target.value)} /></label>;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const body: Record<string, unknown> = { ...values, name: values.name.trim(), email: values.email.trim(), student_no: values.student_no.trim(), program_id: Number(values.program_id), batch: values.batch.trim(), active, admission: values.admission ? Number(values.admission) : null, advisor: values.advisor ? Number(values.advisor) : null };
      if (!student) body.password = password;
      if (!plan) {
        if (semesterIds.some((value) => !value) || new Set(semesterIds).size !== 8) throw Error("Select eight different semesters in study order for this program and batch.");
        body.semester_ids = semesterIds.map(Number);
      }
      if (photo) body.photo = await imageUpload(photo);
      if (student) body.remove_photo = removePhoto && !photo;
      const result = await api<{ id: number; message?: string }>("/admin-students" + (student ? "/" + student.id : ""), student ? "PUT" : "POST", body);
      saved(result.data.id ?? student!.id, result.data.message || (student ? "Student information updated." : "Student account and academic profile created."));
    } catch (cause) { setError((cause as Error).message); }
    finally { setBusy(false); }
  }
  const admissionOptions = plan?.semesters ?? options.semesters;
  return <>
    <header className="sm-heading"><div><h1>{student ? "Edit student" : "Add student"}</h1><p>{student ? student.student_no + " · " + student.name : "Create the account, academic profile and study plan together."}</p></div><button type="button" disabled={busy} onClick={cancel}>Cancel</button></header>
    <form className="sm-editor" onSubmit={submit}>
      <fieldset disabled={busy}><legend>Account and student identity</legend><div className="sm-form-grid">{field("name", "Full name", 100, "text", true)}{field("email", "Login email", 180, "email", true)}{field("student_no", "Student ID", 32, "text", true)}{!student && <label htmlFor="sm-new-password">Initial password<input id="sm-new-password" aria-label="Initial password" aria-describedby="sm-new-password-hint" type="password" required minLength={12} maxLength={256} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} /><small id="sm-new-password-hint">At least 12 characters. Share the initial login details with the student.</small></label>}
        <label htmlFor="sm-edit-status">Academic status<select id="sm-edit-status" aria-label="Academic status" value={values.status} onChange={(event) => change("status", event.target.value)}>{options.statuses.map((item) => <option key={item}>{item}</option>)}</select></label><label className="sm-check" htmlFor="sm-account-active"><input id="sm-account-active" type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} />Account can sign in</label>
      </div></fieldset>
      <fieldset disabled={busy}><legend>Academic registration</legend><div className="sm-form-grid">
        <label htmlFor="sm-edit-program">Program<select id="sm-edit-program" aria-label="Program" required disabled={locked} value={values.program_id} onChange={(event) => { change("program_id", event.target.value); change("admission", ""); }}><option value="">Choose a program</option>{options.programs.map((item) => <option key={item.id} value={item.id} disabled={!item.active && item.id !== student?.program_id}>{item.code} · {item.name}</option>)}</select></label>
        <label htmlFor="sm-edit-batch">Batch<input id="sm-edit-batch" required maxLength={30} list="sm-known-batches" disabled={locked} value={values.batch} onChange={(event) => { change("batch", event.target.value); change("admission", ""); }} /><datalist id="sm-known-batches">{[...new Set(options.plans.filter((item) => item.program_id === Number(values.program_id)).map((item) => item.batch))].map((item) => <option key={item} value={item} />)}</datalist></label>
        <label htmlFor="sm-edit-advisor">Academic advisor<select id="sm-edit-advisor" aria-label="Academic advisor" value={values.advisor} onChange={(event) => change("advisor", event.target.value)}><option value="">Not assigned</option>{options.advisors.map((item) => <option key={item.id} value={item.id} disabled={!item.active && item.id !== student?.advisor}>{item.name} · {item.email}</option>)}</select></label>
        <label htmlFor="sm-edit-admission">Admission semester<select id="sm-edit-admission" aria-label="Admission semester" value={values.admission} onChange={(event) => change("admission", event.target.value)}><option value="">First semester in the study plan</option>{admissionOptions.map((item) => <option key={item.id} value={item.id}>{semesterName(item)}</option>)}{student?.admission && !admissionOptions.some((item) => item.id === student.admission) && <option value={student.admission}>Existing admission record</option>}</select></label>
      </div>{locked && <p className="sm-note">This student has academic or campus service history. The assigned program and batch stay connected to those academic records.</p>}
      {plan ? <div className="sm-plan"><h3>Eight-semester study plan</h3><ol>{plan.semesters.map((item) => <li key={item.id}><strong>Semester {item.semester_number}</strong>{item.name !== "Semester " + item.semester_number && <span>{item.name}</span>}<small>{dateLabel(item.starts_on)} – {dateLabel(item.ends_on)}</small></li>)}</ol></div> : <div className="sm-plan"><h3>Assign eight semesters</h3><p>Select the study sequence for this program and batch. The plan will also be available to other students in the same cohort.</p><div className="sm-form-grid">{semesterIds.map((value, index) => <label key={index} htmlFor={"sm-plan-" + index}>Semester {index + 1}<select id={"sm-plan-" + index} aria-label={"Semester " + (index + 1)} required value={value} onChange={(event) => setSemesterIds((previous) => previous.map((item, position) => position === index ? event.target.value : item))}><option value="">Choose a semester</option>{options.semesters.map((item) => <option key={item.id} value={item.id} disabled={semesterIds.some((selected, position) => position !== index && selected === String(item.id))}>{item.name} · {dateLabel(item.starts_on)}</option>)}</select></label>)}</div></div>}
      </fieldset>
      <details className="sm-editor-section" open={Boolean(student)}><summary>Contact, address and guardian information</summary><fieldset disabled={busy}><div className="sm-form-grid">{field("date_of_birth", "Date of birth", 10, "date")}{field("phone", "Student phone", 32, "tel")}{field("guardian_name", "Guardian name", 100)}{field("guardian_phone", "Guardian phone", 32, "tel")}<div className="sm-field"><label htmlFor="sm-edit-present-address">Present address</label><textarea id="sm-edit-present-address" maxLength={250} rows={3} value={values.present_address} onChange={(event) => change("present_address", event.target.value)} /></div><div className="sm-field"><label htmlFor="sm-edit-permanent-address">Permanent address</label><textarea id="sm-edit-permanent-address" maxLength={250} rows={3} value={values.permanent_address} onChange={(event) => change("permanent_address", event.target.value)} /></div>{field("emergency_name", "Emergency contact name", 100)}{field("emergency_phone", "Emergency contact phone", 32, "tel")}</div></fieldset></details>
      <details className="sm-editor-section"><summary>Student photo</summary><fieldset disabled={busy}>{student?.has_photo ? <img className="sm-photo" src={"/api/v1/admin-students/" + student.id + "/photo"} alt={student.name + " current photo"} /> : <p>No photo recorded.</p>}<label htmlFor="sm-edit-photo">Photo (JPG, PNG or WebP · up to 1 MiB)<input id="sm-edit-photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => { setPhoto(event.target.files?.[0] ?? null); setRemovePhoto(false); }} /></label>{Boolean(student?.has_photo) && <label className="sm-check" htmlFor="sm-remove-photo"><input id="sm-remove-photo" type="checkbox" checked={removePhoto} disabled={Boolean(photo)} onChange={(event) => setRemovePhoto(event.target.checked)} />Remove existing photo</label>}</fieldset></details>
      {error && <Status error={error} />}
      <div className="sm-actions"><button className="primary" disabled={busy}>{busy ? "Saving student…" : student ? "Save student information" : "Create student"}</button><button type="button" disabled={busy} onClick={cancel}>Cancel</button></div>
    </form>
  </>;
}

function PasswordReset({ student, saved }: { student: Student; saved: () => void }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget, values = new FormData(form); setError(""); setMessage("");
    if (values.get("password") !== values.get("confirm")) { setError("The new passwords do not match."); return; }
    setBusy(true);
    try { await api("/admin-students/" + student.id + "/password", "POST", { password: values.get("password") }); form.reset(); setMessage("Password reset. Existing student sign-ins have been ended."); saved(); }
    catch (cause) { setError((cause as Error).message); }
    finally { setBusy(false); }
  }
  return <details className="sm-editor-section"><summary>Reset student password</summary><form className="sm-inline-form" onSubmit={submit}><p>Set a new login password and end the student's existing sign-ins.</p><label htmlFor="sm-reset-password">New password<input id="sm-reset-password" name="password" type="password" required minLength={12} maxLength={256} autoComplete="new-password" disabled={busy} /></label><label htmlFor="sm-reset-confirm">Confirm new password<input id="sm-reset-confirm" name="confirm" type="password" required minLength={12} maxLength={256} autoComplete="new-password" disabled={busy} /></label>{error && <Status error={error} />}{message && <Status>{message}</Status>}<button className="primary" disabled={busy}>{busy ? "Resetting…" : "Reset password"}</button></form></details>;
}
function UniversityEmail({ student, saved }: { student: Student; saved: () => void }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setMessage(""); const values = new FormData(event.currentTarget);
    try { await api("/student-portal/admin/student-email/" + student.id, "PUT", { address: values.get("address"), status: values.get("status") }); setMessage("University email information updated in the student portal."); saved(); }
    catch (cause) { setError((cause as Error).message); }
    finally { setBusy(false); }
  }
  return <details className="sm-editor-section"><summary>Maintain university email</summary><form className="sm-inline-form" onSubmit={submit}><label htmlFor="sm-email-address">Institutional address<input id="sm-email-address" name="address" type="email" required maxLength={180} defaultValue={student.institutional_email?.address ?? ""} disabled={busy} /></label><label htmlFor="sm-email-status">Account status<select id="sm-email-status" aria-label="Account status" name="status" defaultValue={student.institutional_email?.status ?? "Pending"} disabled={busy}>{["Pending", "Active", "Suspended"].map((item) => <option key={item}>{item}</option>)}</select></label><p>These details describe the institution's email account. Recovery instructions and provider settings are managed under Student portal management.</p>{error && <Status error={error} />}{message && <Status>{message}</Status>}<button className="primary" disabled={busy}>{busy ? "Saving…" : "Save email information"}</button></form></details>;
}
function AdmitCardDecision({ student, semesters, saved }: { student: Student; semesters: Semester[]; saved: () => void }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setMessage(""); const values = new FormData(event.currentTarget);
    try { await api("/student-services/admit-card-permissions", "PUT", { student: student.id, semester: Number(values.get("semester")), approved: values.get("approved") === "yes", note: values.get("note") }); setMessage("Admit-card eligibility updated."); saved(); }
    catch (cause) { setError((cause as Error).message); }
    finally { setBusy(false); }
  }
  return <details className="sm-editor-section"><summary>Record admit-card eligibility</summary><form className="sm-inline-form" onSubmit={submit}><label htmlFor="sm-admit-semester">Semester<select id="sm-admit-semester" aria-label="Semester" name="semester" required defaultValue="" disabled={busy}><option value="">Choose a semester</option>{semesters.map((item) => <option key={item.id} value={item.id}>{semesterName(item)}</option>)}</select></label><label htmlFor="sm-admit-decision">Eligibility<select id="sm-admit-decision" aria-label="Eligibility" name="approved" disabled={busy}><option value="yes">Approved</option><option value="no">Not approved</option></select></label><label htmlFor="sm-admit-note">Decision note<textarea id="sm-admit-note" name="note" required maxLength={500} rows={3} disabled={busy} /></label>{error && <Status error={error} />}{message && <Status>{message}</Status>}<button className="primary" disabled={busy}>{busy ? "Saving…" : "Save eligibility decision"}</button></form></details>;
}

function StudentRecord({ id, tick, back, edit }: { id: number; tick: number; back: () => void; edit: (detail: StudentDetail) => void }) {
  const { data, error, retry } = useLoad<StudentDetail>("/admin-students/" + id, tick);
  const [tab, setTab] = useState("Profile"), [term, setTerm] = useState("");
  if (!data) return <><button onClick={back}>← Students</button><Status error={error} onRetry={retry} /></>;
  const { student, linked } = data, semesters = data.semesters, selectedSemester = semesters.find((item) => String(item.id) === term);
  const rows = (key: string) => linked[key] ?? [];
  const inTerm = (records: RecordRow[], termKey = "semester_id") => !term ? records : records.filter((record) => String(record[termKey] ?? "") === term);
  const registrations = inTerm(rows("registrations"), "term"), regIds = new Set(registrations.map((record) => Number(record.id)));
  const forRegistration = (records: RecordRow[]) => !term ? records : records.filter((record) => regIds.has(Number(record.reg)));
  const workflowLink = "#/staff-work?student=" + student.id;
  const tabs = ["Profile", "Academic records", "Accounts", "Library", "Requests & advising", "Thesis"];
  return <>
    <button className="sm-back" onClick={back}>← Student directory</button>
    <header className="sm-student-heading">{student.has_photo ? <img className="sm-photo" src={"/api/v1/admin-students/" + id + "/photo?v=" + tick} alt={student.name + " photo"} /> : <span className="sm-photo sm-placeholder" aria-hidden="true">{student.name.split(/\s+/).map((item) => item[0]).slice(0, 2).join("")}</span>}<div><h1>{student.name}</h1><p><strong>{student.student_no}</strong> · {student.program} · Batch {student.batch}</p><p>{student.email} · Advisor: {student.advisor_name || "Unassigned"}</p><State>{student.status}</State><State>{student.active ? "Account active" : "Sign-in disabled"}</State></div><button className="primary" onClick={() => edit(data)}>Edit student</button></header>
    <div className="sm-record-actions"><a className="button-link primary" href={workflowLink}>Review this student's requests</a><a href="#/portal-management">Student service settings</a><button onClick={retry}>Refresh shared records</button></div>
    <nav className="sm-tabs" aria-label="Student record sections">{tabs.map((item) => <button key={item} aria-pressed={tab === item} onClick={() => setTab(item)}>{item}</button>)}</nav>
    {tab !== "Profile" && <div className="sm-record-filter"><label htmlFor="sm-record-semester">Record semester<select id="sm-record-semester" aria-label="Record semester" value={term} onChange={(event) => { setTerm(event.target.value); if (event.target.value) setSemesterId(event.target.value); }}><option value="">All semesters and previous history</option>{semesters.map((item) => <option key={item.id} value={item.id}>{semesterName(item)}</option>)}</select></label><p>Records remain shared with the student's portal and the responsible staff.</p></div>}
    {tab === "Profile" && <>
      {!!data.setup?.length && <section className="sm-setup"><h2>Finish student setup</h2><ul>{data.setup.map((message) => <li key={message}>{message}</li>)}</ul><a href="#/portal-management">Student service settings →</a> · <a href="#/services/Registration">Course and registration settings →</a></section>}
      <div className="sm-profile-columns"><section><h2>Identity and academic registration</h2><Information values={[["Full name", student.name], ["Student ID", student.student_no], ["Login email", student.email], ["Program", student.program], ["Batch", student.batch], ["Academic status", student.status], ["Account access", student.active ? "Can sign in" : "Disabled"], ["Advisor", student.advisor_name], ["Date of birth", dateLabel(student.date_of_birth)], ["University email", student.institutional_email?.address], ["Email status", student.institutional_email?.status]]} /></section><section><h2>Contact and guardian</h2><Information values={[["Student phone", student.phone], ["Present address", student.present_address], ["Permanent address", student.permanent_address], ["Guardian", student.guardian_name], ["Guardian phone", student.guardian_phone], ["Emergency contact", student.emergency_name], ["Emergency phone", student.emergency_phone]]} /></section></div>
      <div className="sm-linked-summary">{[["Course registrations", rows("registrations").length], ["Open support tickets", rows("helpdesk").filter((item) => !["Resolved", "Closed"].includes(String(item.status))).length], ["Pending course requests", rows("registrations").filter((item) => item.status === "Pending").length], ["Amount due", currency(rows("invoices").reduce((sum, item) => sum + Number(item.balance ?? 0), 0))]].map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
      <UniversityEmail student={student} saved={retry} /><PasswordReset student={student} saved={retry} />
    </>}
    {tab === "Academic records" && <>
      <p><a href={workflowLink}>Review enrollments, attendance corrections and result-review requests →</a></p>
      <RecordTable title="Course registrations and results" rows={registrations} columns={[["id", "Registration"], ["semester", "Semester"], ["code", "Course"], ["course_name", "Course title"], ["section", "Section"], ["teacher", "Teacher"], ["credits", "Credits"], ["attempt_type", "Attempt"], ["status", "Enrollment"], ["assessment", "Coursework"], ["exam", "Exam"], ["mark", "Total marks"], ["letter", "Grade"], ["grade_points", "Points"], ["result_state", "Publication"]]} />
      <RecordTable title="Attendance history" rows={forRegistration(rows("attendance"))} columns={[["day", "Class date"], ["code", "Course"], ["session_status", "Class status"], ["status", "Attendance"]]} />
      <RecordTable title="Attendance correction requests" rows={forRegistration(rows("attendance_requests"))} columns={[["id", "Request"], ["day", "Date"], ["requested_status", "Requested correction"], ["reason", "Reason"], ["status", "Status"], ["review_reason", "Staff response"]]} />
      <RecordTable title="Grade-review requests" rows={forRegistration(rows("grade_reviews"))} columns={[["id", "Request"], ["reason", "Reason"], ["status", "Status"], ["response", "Staff response"], ["requested_at", "Requested"]]} />
      <RecordTable title="Admit-card eligibility" rows={inTerm(rows("admit_cards"), "semester")} columns={[["semester", "Semester ID"], ["approved", "Approved"], ["note", "Decision note"], ["updated_at", "Updated"]]} /><AdmitCardDecision student={student} semesters={semesters} saved={retry} />
    </>}
    {tab === "Accounts" && <>
      <p><a href={workflowLink}>Review pending student payments →</a> · <a href="#/services/Finance">Maintain bills, verified payments and waivers →</a></p>
      <RecordTable title="Invoices and balances" rows={inTerm(rows("invoices"), "term")} columns={[["id", "Bill"], ["semester", "Semester"], ["label", "Description"], ["issued", "Issued"], ["due", "Due"], ["amount", "Amount"], ["balance", "Balance"]]} />
      <RecordTable title="Verified payments and waivers" rows={inTerm(rows("payments"), "term")} columns={[["id", "Receipt"], ["semester", "Semester"], ["label", "Bill"], ["recorded", "Date"], ["amount", "Amount"], ["kind", "Type"], ["method", "Method"], ["reference", "Reference"], ["state", "State"]]} />
      <RecordTable title="Payment-verification requests" rows={inTerm(rows("payment_requests"))} columns={[["id", "Request"], ["created_at", "Submitted"], ["amount", "Amount"], ["method", "Method"], ["reference", "Reference"], ["status", "Status"], ["review_note", "Accounts response"]]} />
    </>}
    {tab === "Library" && <>
      <p><a href="#/services/Library">Maintain borrowing, returns and fines →</a> · <a href={workflowLink}>Review pending library requests →</a></p>
      <RecordTable title="Borrowing and fines" rows={!term ? rows("library") : rows("library").filter((item) => String(item.semester_id ?? "") === term || item.semester === selectedSemester?.name || item.semester === selectedSemester?.code)} columns={[["id", "Loan"], ["semester", "Semester"], ["title", "Book"], ["issued", "Issued"], ["due", "Due"], ["returned", "Returned"], ["fine", "Fine"]]} />
      <RecordTable title="Book reservations" rows={inTerm(rows("library_reservations"))} columns={[["id", "Request"], ["semester", "Semester"], ["title", "Book"], ["status", "Status"], ["created_at", "Requested"], ["updated_at", "Updated"]]} />
      <RecordTable title="Loan renewal requests" rows={inTerm(rows("library_renewals"))} columns={[["id", "Request"], ["semester", "Semester"], ["title", "Book"], ["current_due", "Current due date"], ["requested_due", "Requested due date"], ["status", "Status"], ["review_reason", "Library response"], ["created_at", "Requested"]]} />
    </>}
    {tab === "Requests & advising" && <>
      <p><a href={workflowLink}>Open this student's pending work →</a></p>
      <RecordTable title="Helpdesk and email-recovery tickets" rows={inTerm(rows("helpdesk"))} columns={[["id", "Ticket"], ["category", "Category"], ["subject", "Subject"], ["description", "Message"], ["status", "Status"], ["created_at", "Created"]]} />
      {inTerm(rows("helpdesk")).some((ticket) => Array.isArray(ticket.replies) && ticket.replies.length) && <RecordTable title="Helpdesk replies" rows={inTerm(rows("helpdesk")).flatMap((ticket) => Array.isArray(ticket.replies) ? ticket.replies.map((reply: RecordRow) => ({ ...reply, ticket: ticket.id })) : [])} columns={[["ticket", "Ticket"], ["author", "Staff member"], ["message", "Reply"], ["created_at", "Sent"]]} />}
      <RecordTable title="Advising meetings" rows={!selectedSemester ? rows("advising") : rows("advising").filter((item) => String(item.requested_at) >= selectedSemester.starts_on && String(item.requested_at).slice(0, 10) <= selectedSemester.ends_on)} columns={[["id", "Meeting"], ["advisor_name", "Advisor"], ["requested_at", "Requested time"], ["subject", "Subject"], ["message", "Student message"], ["status", "Status"], ["review_note", "Advisor response"]]} />
      <RecordTable title="Profile corrections" rows={rows("profile_requests")} columns={[["id", "Request"], ["reason", "Reason"], ["status", "Status"], ["review_note", "Admin response"], ["created_at", "Submitted"]]} />
      <RecordTable title="Document requests" rows={inTerm(rows("documents"))} columns={[["id", "Request"], ["document_type", "Document"], ["purpose", "Purpose"], ["status", "Status"], ["response", "Staff response"], ["requested_at", "Requested"]]} />
      <RecordTable title="Advisor assignment history" rows={rows("advisor_history")} columns={[["advisor_name", "Advisor"], ["effective", "Effective date"]]} />
    </>}
    {tab === "Thesis" && <>
      <p><a href="#/portal-management">Maintain thesis supervision and feedback →</a></p>
      <RecordTable title="Thesis record" rows={inTerm(rows("thesis"))} columns={[["id", "Project"], ["title", "Topic"], ["proposal", "Proposal"], ["supervisor_name", "Supervisor"], ["status", "Status"]]} />
      <RecordTable title="Thesis submissions" rows={inTerm(rows("thesis")).flatMap((project) => Array.isArray(project.submissions) ? project.submissions.map((submission: RecordRow) => ({ ...submission, thesis_title: project.title, download_url: submission.has_document ? "/api/v1/student-thesis/submissions/" + submission.id + "/file" : null })) : [])} columns={[["thesis_title", "Project"], ["filename", "File"], ["note", "Submission note"], ["author", "Submitted by"], ["created", "Submitted"], ["download_url", "Download"]]} />
      <RecordTable title="Supervisor feedback" rows={inTerm(rows("thesis")).flatMap((project) => Array.isArray(project.submissions) ? project.submissions.flatMap((submission: RecordRow) => Array.isArray(submission.feedback) ? submission.feedback.map((feedback: RecordRow) => ({ ...feedback, thesis_title: project.title, filename: submission.filename })) : []) : [])} columns={[["thesis_title", "Project"], ["filename", "Submission"], ["author", "Supervisor"], ["note", "Feedback"], ["created", "Reviewed"]]} />
    </>}
  </>;
}

type View = { mode: "list" } | { mode: "create" } | { mode: "detail"; id: number } | { mode: "edit"; detail: StudentDetail };
export default function StudentManagement() {
  const { data: options, error, retry } = useLoad<Options>("/admin-students/options");
  const [view, setView] = useState<View>(() => {
    const selected = new URLSearchParams(window.location.hash.split("?")[1] ?? "").get("student");
    return selected && /^[1-9]\d{0,9}$/.test(selected) && Number(selected) <= 2147483647 ? { mode: "detail", id: Number(selected) } : { mode: "list" };
  }), [tick, setTick] = useState(0), [message, setMessage] = useState("");
  if (!options) return <section className="student-management"><h1>Students</h1><Status error={error} onRetry={retry} /></section>;
  function saved(id: number, text: string) { setTick((value) => value + 1); setMessage(text); setView({ mode: "detail", id }); }
  return <section className="student-management">
    {message && <Status>{message}</Status>}
    {view.mode === "list" ? <StudentDirectory options={options} tick={tick} create={() => { setMessage(""); setView({ mode: "create" }); }} select={(id) => { setMessage(""); setView({ mode: "detail", id }); }} /> : view.mode === "create" ? <StudentEditor options={options} cancel={() => setView({ mode: "list" })} saved={saved} /> : view.mode === "edit" ? <StudentEditor key={view.detail.student.id} options={options} student={view.detail.student} locked={view.detail.access.academic_identity_locked} cancel={() => setView({ mode: "detail", id: view.detail.student.id })} saved={saved} /> : <StudentRecord key={view.id} id={view.id} tick={tick} back={() => { setMessage(""); setView({ mode: "list" }); }} edit={(detail) => { setMessage(""); setView({ mode: "edit", detail }); }} />}
  </section>;
}




