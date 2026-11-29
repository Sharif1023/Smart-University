import { useState, type FormEvent } from "react";
import { api, Status, useLoad, useSemesterId, type User } from "./shared";
import { WorkflowForm } from "./Operations";
import StudentPortal, { DownloadButton } from "./StudentPortal";
import { friendlyDate, money, recordsIn, shortTime, StatusPill, useStudentWorkspace, type StudentRecord } from "./StudentViews";

function SemesterLabel({ name }: { name: string }) { return <span className="semester-tag">{name}</span>; }

export function StudentHome({ user }: { user: User }) {
  const { data, error, retry } = useStudentWorkspace();
  if (!data) return <><h1>Home</h1><Status error={error} onRetry={retry} /></>;
  const standing = recordsIn(data, "Analytics", "Academic standing")[0];
  const attendance = data.metrics.find((metric) => metric.label === "Attendance")?.value;
  const due = data.semesterStats.balance;
  const date = new Date(), weekday = new Intl.DateTimeFormat("en", { weekday: "short", timeZone: data.settings.timezone_name }).format(date);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: data.settings.timezone_name, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
  const classes = recordsIn(data, "Routine", "Weekly timetable").filter((item) => String(item.weekday ?? item.time).startsWith(weekday) && today >= data.semester.starts_on && today <= data.semester.ends_on);
  const notices = recordsIn(data, "Notices", "Noticeboard").slice(0, 3);
  return <>
    <div className="student-welcome"><div><span className="student-eyebrow">YOUR STUDENT PORTAL</span><h1>Hello, {user.name.split(" ")[0]}.</h1><p>A quick look at your university day.</p></div><SemesterLabel name={data.semester.name} /></div>
    <div className="student-stats">
      <a href="#/student/results"><span>CGPA</span><strong>{standing?.cgpa ?? "—"}</strong><small>Published results</small></a>
      <a href="#/student/graduation"><span>Completed credits</span><strong>{standing?.earned ?? "—"}</strong><small>Your academic progress</small></a>
      <a href="#/student/attendance"><span>Attendance</span><strong>{attendance ?? "—"}</strong><small>This semester</small></a>
      <a href="#/student/accounts"><span>Amount due</span><strong>{money(due, data.settings.currency_code)}</strong><small>This semester</small></a>
    </div>
    <a className="semester-callout" href="#/student/semester"><div><strong>Everything for your semester</strong><span>Courses, enrollment, class routine and learning materials.</span></div><span aria-hidden="true">Open My Semester →</span></a>
    <div className="student-home-columns">
      <section className="simple-panel"><header className="student-section-heading"><h2>Today's classes</h2><a href="#/student/class-routine">Full routine →</a></header>
        {classes.length ? classes.map((item, index) => <div className="compact-class" key={index}><div className="class-time">{shortTime(item.start_time)}<small>{shortTime(item.end_time)}</small></div><div><strong>{item.code}</strong><p>{item.instructor} · {item.room_name}</p></div></div>) : <div className="simple-empty"><span aria-hidden="true">☀</span><p>No classes scheduled for today in this semester.</p><a href="#/student/class-routine">View your weekly routine</a></div>}
      </section>
      <section className="simple-panel"><header className="student-section-heading"><h2>Latest notices</h2><a href="#/student/notices">View all →</a></header>
        {notices.length ? notices.map((notice, index) => <a className="notice-preview" href="#/student/notices" key={index}><span className="notice-category">{notice.audience === "All" ? "University" : notice.audience === "Offering" ? "Course" : notice.audience}</span><h3>{notice.title}</h3><p>{String(notice.body ?? "").slice(0, 140)}{String(notice.body ?? "").length > 140 ? "…" : ""}</p></a>) : <div className="simple-empty"><p>No new university notices.</p></div>}
      </section>
    </div>
    <div className="student-quick-links"><a href="#/student/reports"><b>Academic reports</b><span>Transcript, enrollment and admit card →</span></a><a href="#/student/advising"><b>Need academic advice?</b><span>Contact your advisor →</span></a><a href="#/student/helpdesk"><b>We're here to help</b><span>Open a support ticket →</span></a></div>
  </>;
}

type PreviousResult = { semester: string; grade: string; points: number; mark: number; status: "Passed" | "Failed" };
type StudentCourse = { offering: number; code: string; title: string; credits: number; teacher: string; section: string; registration_id: number | null; status: string; attempt_type: "Regular" | "Retake" | "Recourse" | null; can_enroll: boolean; can_retake: boolean; can_recourse: boolean; can_drop: boolean; reason: string | null; previous_result: PreviousResult | null };
type CoursesData = { semester: { id: number; name: string; semester_number: number }; courses: StudentCourse[]; summary: { available: number; enrolled: number; credits: number } };
const semesterTabs = [
  { key: "courses", label: "My courses", path: "semester" },
  { key: "enroll", label: "Enroll in courses", path: "enrollment" },
  { key: "attendance", label: "Attendance", path: "attendance" },
  { key: "routine", label: "Class routine", path: "class-routine" },
  { key: "exams", label: "Exams", path: "exam-routine" },
  { key: "materials", label: "Materials", path: "lessons" },
];
export function StudentSemester({ tab = "courses" }: { tab?: string }) {
  return <><div className="student-page-heading"><div><h1>My Semester</h1><p>Your courses and everyday academic essentials.</p></div></div><nav className="student-subnav" aria-label="Semester pages">{semesterTabs.map((item) => <a key={item.key} href={"#/student/" + item.path} aria-current={tab === item.key ? "page" : undefined}>{item.label}</a>)}</nav>
    {tab === "courses" || tab === "enroll" ? <CourseChoices key={tab} enrolling={tab === "enroll"} /> : tab === "attendance" ? <Attendance /> : tab === "routine" ? <ClassRoutine /> : tab === "exams" ? <Exams /> : <StudentPortal moduleKey="lessons" embedded />}
  </>;
}
function CourseChoices({ enrolling }: { enrolling: boolean }) {
  const semester = useSemesterId();
  const { data, error, retry } = useLoad<CoursesData>("/student-courses?semester=" + encodeURIComponent(semester));
  const [query, setQuery] = useState(""), [filter, setFilter] = useState("all"), [busy, setBusy] = useState<number | null>(null), [message, setMessage] = useState(""), [failed, setFailed] = useState(false);
  async function act(course: StudentCourse, attempt?: "Regular" | "Retake" | "Recourse") {
    if (!attempt && !window.confirm("Drop " + course.code + " from this semester? You can enroll again if eligible.")) return;
    setBusy(course.offering); setMessage("");
    try {
      const result = attempt ? await api<{message:string}>("/student-courses/enroll", "POST", { offering: course.offering, attempt_type: attempt }) : await api<{message:string}>("/student-courses/" + course.registration_id + "/drop", "POST", { semester: Number(semester) });
      setFailed(false); setMessage(result.data.message || (attempt ? course.code + " enrolled successfully." : course.code + " dropped.")); retry();
    } catch (e) { setFailed(true); setMessage((e as Error).message); }
    finally { setBusy(null); }
  }
  if (!data) return <Status error={error} onRetry={retry} />;
  const active = data.courses.filter((course) => ["Approved", "Pending"].includes(course.status));
  const rows = (enrolling ? data.courses : active).filter((course) => (course.code + " " + course.title + " " + course.teacher).toLowerCase().includes(query.toLowerCase()) && (filter === "all" || filter === "regular" && course.can_enroll || filter === "retake" && course.can_retake || filter === "recourse" && course.can_recourse));
  return <>
    <div className="semester-overview"><div><span>{data.semester.name}</span><strong>{data.summary.enrolled} enrolled courses <span>·</span> {data.summary.credits} credits</strong></div>{!enrolling && <a className="button-link primary" href="#/student/enrollment">+ Enroll in a course</a>}</div>
    {message && <Status error={failed ? message : undefined}>{message}</Status>}
    <div className="student-list-toolbar"><label className="sr-only" htmlFor="course-search">Search courses</label><input id="course-search" type="search" placeholder="Search course code, title or teacher" value={query} onChange={(event) => setQuery(event.target.value)} />{enrolling && <select aria-label="Course type" value={filter} onChange={(event) => setFilter(event.target.value)}><option value="all">All courses</option><option value="regular">Regular enrollment</option><option value="retake">Retake a failed course</option><option value="recourse">Recourse a previous course</option></select>}</div>
    {enrolling && <p className="student-helper">Choose a course below to enroll. Retake repeats a failed course; recourse repeats a course you have taken before. Availability is checked when you submit.</p>}
    {!rows.length ? <div className="simple-empty"><h2>{query ? "No courses match your search" : enrolling ? "No courses available in this view" : "You haven't enrolled in this semester yet"}</h2><p>{enrolling ? "Try another course type or semester." : "Browse the semester's courses and choose the ones you need."}</p>{!enrolling && <a className="button-link primary" href="#/student/enrollment">Find courses to enroll</a>}</div> : <div className="course-card-grid">{rows.map((course) => <article className="course-card" key={course.offering}>
      <div className="student-record-top"><span className="course-code">{course.code}</span><StatusPill>{course.status === "Available" ? course.credits + " credits" : course.status}</StatusPill></div>
      <h2>{course.title}</h2><p className="course-teacher">{course.teacher || "Teacher not assigned"}</p><p className="course-meta">{course.credits} credits · Section {course.section}{course.attempt_type && course.attempt_type !== "Regular" ? " · " + course.attempt_type : ""}</p>
      {course.previous_result && <p className="previous-result">Previous result: <b>{course.previous_result.grade}</b> ({course.previous_result.semester}) · {course.previous_result.status}</p>}
      <div className="course-card-actions">{course.can_enroll && enrolling && <button className="primary" disabled={busy !== null} onClick={() => act(course, "Regular")}>{busy === course.offering ? "Enrolling…" : "Enroll"}</button>}{course.can_retake && enrolling && <button className="primary" disabled={busy !== null} onClick={() => act(course, "Retake")}>Retake</button>}{course.can_recourse && enrolling && <button disabled={busy !== null} onClick={() => act(course, "Recourse")}>Recourse</button>}{course.can_drop && <button className="text-button danger" disabled={busy !== null} onClick={() => act(course)}>{busy === course.offering ? "Updating…" : "Drop course"}</button>}{!enrolling && <a href="#/student/lessons">View materials →</a>}</div>
      {course.reason && !course.can_enroll && !course.can_retake && !course.can_recourse && <p className="course-reason">{course.reason}</p>}
    </article>)}</div>}
  </>;
}

function Attendance() {
  const { data, error, retry } = useStudentWorkspace();
  const [selected, setSelected] = useState("");
  if (!data) return <Status error={error} onRetry={retry} />;
  const courses = recordsIn(data,"Teaching","Attendance by course"), history = recordsIn(data,"Teaching","Attendance register").filter((item) => !selected || item.code === selected);
  const correction = data.groups["Student services"]?.forms.find((form) => form.key === "attendance_request");
  return <><div className="course-card-grid">{courses.length ? courses.map((course,index) => <article className="attendance-card" key={index}><div className="student-record-top"><h2>{course.code}</h2><strong>{course.percentage == null ? "No classes yet" : course.percentage + "%"}</strong></div><progress max={100} value={Number(course.percentage ?? 0)} aria-label={String(course.code) + " attendance"} /><p><span>{course.present} present</span><span>{course.absent} absent</span><span>{course.held_classes} classes held</span></p></article>) : <Status>No attendance records for this semester.</Status>}</div>
    {correction && <div className="student-secondary-action"><WorkflowForm action={{...correction,title:"Request an attendance correction"}} saved={retry} /></div>}
    <section className="simple-panel"><header className="student-section-heading"><h2>Class history</h2><select aria-label="Filter attendance by course" value={selected} onChange={(event) => setSelected(event.target.value)}><option value="">All courses</option>{courses.map((course,index) => <option key={index} value={String(course.code)}>{course.code}</option>)}</select></header>{history.length ? <div className="simple-history">{history.map((item,index) => <div key={index}><div><strong>{item.code}</strong><span>{friendlyDate(item.day)}</span></div><StatusPill>{item.status}</StatusPill></div>)}</div> : <Status>No held classes recorded yet.</Status>}</section>
    <StudentPortal moduleKey="attendance-requests" embedded />
  </>;
}
function ClassRoutine() {
  const { data, error, retry } = useStudentWorkspace();
  if (!data) return <Status error={error} onRetry={retry} />;
  const classes = recordsIn(data,"Routine","Weekly timetable"), days = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
  return <><p className="student-helper">All class times are shown in {data.settings.timezone_name}.</p>{!classes.length ? <div className="simple-empty"><h2>No classes scheduled yet</h2><p>Your published routine will appear here.</p></div> : <div className="routine-days">{days.map((day) => {
    const rows = classes.filter((item) => String(item.weekday ?? item.time).startsWith(day)).sort((a,b) => String(a.start_time).localeCompare(String(b.start_time)));
    return rows.length ? <section className="simple-panel" key={day}><h2>{({Sun:"Sunday",Mon:"Monday",Tue:"Tuesday",Wed:"Wednesday",Thu:"Thursday",Fri:"Friday",Sat:"Saturday"} as Record<string,string>)[day]}</h2>{rows.map((item,index) => <div className="routine-class" key={index}><div className="class-time">{shortTime(item.start_time)}<small>{shortTime(item.end_time)}</small></div><div><h3>{item.code} <span>· Section {item.section}</span></h3><p>{item.instructor}</p><span className="room-label">{item.room_name}</span></div></div>)}</section> : null;
  })}</div>}</>;
}
function Exams() {
  const { data, error, retry } = useStudentWorkspace();
  const semester = useSemesterId();
  if (!data) return <Status error={error} onRetry={retry} />;
  const exams = recordsIn(data,"Routine","Exam schedule");
  return <><div className="student-section-heading"><p className="student-helper">Published examinations · {data.settings.timezone_name}</p><DownloadButton path={"/student-services/reports/admit-card?semester=" + semester} filename="admit-card.pdf">Download admit card</DownloadButton></div>{!exams.length ? <div className="simple-empty"><h2>No exams published yet</h2><p>Exam dates will appear when the university publishes them.</p></div> : <div className="course-card-grid">{exams.map((exam,index) => <article className="course-card exam-card" key={index}><div className="student-record-top"><span className="course-code">{exam.code}</span><StatusPill>{exam.exam_type}</StatusPill></div><h2>{exam.course_name}</h2><p>{exam.title}</p><dl><div><dt>Date</dt><dd>{friendlyDate(exam.exam_date)}</dd></div><div><dt>Time</dt><dd>{shortTime(exam.starts_at)}–{shortTime(exam.ends_at)}</dd></div><div><dt>Venue</dt><dd>{exam.room_name}</dd></div></dl></article>)}</div>}</>;
}

export function StudentResults() {
  const { data, error, retry } = useStudentWorkspace();
  const semester = useSemesterId();
  if (!data) return <><h1>Results</h1><Status error={error} onRetry={retry} /></>;
  const standing = recordsIn(data,"Analytics","Academic standing")[0], gpa = recordsIn(data,"Analytics","GPA by semester")[0]?.gpa;
  const results = recordsIn(data,"Teaching","Assessment and results").filter((item) => item.publication === "Published");
  const courses = recordsIn(data,"Registration","Registrations");
  return <><div className="student-page-heading"><div><h1>Results</h1><p>Your published academic results.</p></div><SemesterLabel name={data.semester.name} /></div>
    <div className="student-stats result-stats"><div><span>Semester GPA</span><strong>{gpa ?? "—"}</strong><small>{data.semester.name}</small></div><div><span>CGPA</span><strong>{standing?.cgpa ?? "—"}</strong><small>All published semesters</small></div><div><span>Completed credits</span><strong>{standing?.earned ?? "—"}</strong><small>Your academic progress</small></div></div>
    <div className="student-downloads"><DownloadButton path={"/student-services/reports/gradesheet?semester=" + semester} filename="gradesheet.pdf">Download gradesheet</DownloadButton><DownloadButton path="/student-services/reports/transcript" filename="transcript.pdf">Download transcript</DownloadButton></div>
    {!results.length ? <div className="simple-empty"><h2>Results aren't published yet</h2><p>Try another semester, or check back after your results are published.</p></div> : <div className="course-card-grid">{results.map((result,index) => <article className="result-card" key={index}><div><span className="course-code">{result.code}</span><h2>{courses.find((course) => course.code === result.code)?.course_name || result.code}</h2><p>{courses.find((course) => course.code === result.code)?.credits} credits</p></div><div className="result-grade"><strong>{result.letter ?? "—"}</strong><span>{result.mark ?? "—"} / 100</span><small>{result.grade_points ?? "—"} grade points</small></div></article>)}</div>}
    <details className="student-details"><summary>Request a result review</summary><StudentPortal moduleKey="result-reviews" embedded /></details>
  </>;
}

function PaymentForm({ invoice, saved, cancel }: { invoice: StudentRecord; saved: () => void; cancel: () => void }) {
  const semester = useSemesterId(), [busy, setBusy] = useState(false), [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    try { await api("/operations/action/request_payment","POST",{...Object.fromEntries(new FormData(event.currentTarget)), invoice:Number(invoice.id), _semester:semester}); saved(); }
    catch(error){setError((error as Error).message);} finally{setBusy(false);}
  }
  return <form className="simple-payment-form" onSubmit={submit}><p>Already paid? Send your payment details to Accounts for verification.</p><div className="formgrid"><label>Amount paid<input name="amount" type="number" min={0.01} max={Number(invoice.balance)} step={0.01} defaultValue={String(invoice.balance)} required /></label><label>Payment method<select name="method" required><option>bKash</option><option>Nagad</option><option>Bank transfer</option><option>Office</option></select></label></div><label>Transaction reference<input name="reference" required maxLength={140} placeholder="Your payment transaction ID" /></label><label>Note (optional)<input name="reason" maxLength={500} /></label>{error && <Status error={error} />}<div className="inline-actions"><button className="primary" disabled={busy}>{busy?"Sending…":"Submit payment details"}</button><button type="button" onClick={cancel}>Cancel</button></div></form>;
}
export function StudentPayments() {
  const { data,error,retry } = useStudentWorkspace();
  const [paying,setPaying]=useState<number|null>(null),[message,setMessage]=useState("");
  if(!data)return <><h1>Payments</h1><Status error={error} onRetry={retry}/></>;
  const invoices=recordsIn(data,"Finance","Invoices"),items=recordsIn(data,"Finance","Invoice items"),payments=recordsIn(data,"Finance","Payments and waivers"),requests=recordsIn(data,"Finance","Semester payment requests");
  return <><div className="student-page-heading"><div><h1>Payments</h1><p>Your fees and payment history, all in one place.</p></div><SemesterLabel name={data.semester.name}/></div><div className="payment-balance"><div><span>Amount due this semester</span><strong>{money(data.semesterStats.balance,data.settings.currency_code)}</strong></div><p>Payments appear here after Accounts verifies them.</p></div>{message&&<Status>{message}</Status>}
    <section><header className="student-section-heading"><h2>Your bills</h2><span>{invoices.length} bills this semester</span></header>{!invoices.length?<div className="simple-empty"><p>No bills issued for this semester.</p></div>:<div className="invoice-list">{invoices.map((invoice,index)=><article className="invoice-card" key={index}><div className="student-record-top"><div><h3>{invoice.label}</h3><p>Due {friendlyDate(invoice.due)}</p></div><StatusPill>{invoice.status}</StatusPill></div><div className="invoice-amounts"><div><span>Total</span><strong>{money(invoice.amount,data.settings.currency_code)}</strong></div><div><span>Remaining</span><strong>{money(invoice.balance,data.settings.currency_code)}</strong></div></div>{items.some(item=>Number(item.invoice)===Number(invoice.id))&&<details><summary>Fee breakdown</summary><ul className="fee-breakdown">{items.filter(item=>Number(item.invoice)===Number(invoice.id)).map((item,itemIndex)=><li key={itemIndex}><span>{item.label}</span><b>{money(item.amount,data.settings.currency_code)}</b></li>)}</ul></details>}{Number(invoice.balance)>0&&(paying===Number(invoice.id)?<PaymentForm invoice={invoice} cancel={()=>setPaying(null)} saved={()=>{setMessage("Payment details submitted. Accounts will review your payment.");setPaying(null);retry();}}/>:<button className="primary" onClick={()=>setPaying(Number(invoice.id))}>I've paid — submit details</button>)}</article>)}</div>}</section>
    <section className="simple-panel"><h2>Payment history</h2>{!payments.length&&!requests.length?<Status>No payment activity yet.</Status>:<div className="payment-history">{requests.map((request,index)=><div key={"request"+index}><div><strong>{money(request.amount,data.settings.currency_code)}</strong><p>{request.method} · {request.reference}</p>{request.review_note&&<small>{request.review_note}</small>}</div><StatusPill>{request.status}</StatusPill></div>)}{payments.map((payment,index)=><div key={"payment"+index}><div><strong>{money(payment.amount,data.settings.currency_code)}</strong><p>{payment.kind} · {payment.reference}</p></div><div className="payment-history-action"><StatusPill>{payment.state==="Valid"?"Verified":payment.state}</StatusPill>{payment.state==="Valid"&&payment.kind==="Payment"&&payment.id&&<DownloadButton path={"/student-services/reports/receipt?receipt="+payment.id} filename="payment-receipt.pdf">Receipt</DownloadButton>}</div></div>)}</div>}</section>
  </>;
}

export function StudentSettings(){
  const {data,error,retry}=useStudentWorkspace();const[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[failed,setFailed]=useState(false);
  async function save(event:FormEvent<HTMLFormElement>){event.preventDefault();const values=new FormData(event.currentTarget);setBusy(true);setMessage("");try{await api("/operations/action/notification_preferences","POST",Object.fromEntries(["academic","finance","library","notices"].map(key=>[key,values.get(key)==="on"?"On":"Off"])));setFailed(false);setMessage("Your preferences were saved.");retry();}catch(error){setFailed(true);setMessage((error as Error).message);}finally{setBusy(false);}}
  if(!data)return <><h1>Settings</h1><Status error={error} onRetry={retry}/></>;
  const preferences=recordsIn(data,"Account settings","Notification preferences")[0]??{};
  return <><h1>Settings</h1><p className="page-description">A few simple choices for your university account.</p><form className="simple-panel preferences-form" onSubmit={save}><h2>Notifications</h2><p>Choose the updates you want to receive in your portal.</p>{[["academic","Academic updates","Courses, results and advising"],["finance","Payment updates","Bills and payment verification"],["library","Library updates","Borrowing, due dates and requests"],["notices","University notices","Campus and department announcements"]].map(([key,title,description])=><label className="preference-row" key={key}><span><strong>{title}</strong><small>{description}</small></span><input name={key} type="checkbox" defaultChecked={Boolean(preferences[key])}/></label>)}{message&&<Status error={failed?message:undefined}>{message}</Status>}<button className="primary" disabled={busy}>{busy?"Saving…":"Save preferences"}</button></form><section className="simple-panel account-security-card"><div><h2>Password & security</h2><p>Change your password and protect your account.</p></div><a className="button-link" href="#/security">Change password →</a></section></>;
}
