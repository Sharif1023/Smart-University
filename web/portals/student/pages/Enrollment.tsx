import { type StudentCourse, type Attempt, type CoursesData } from "@/portals/student/types";
import { useSemesterId, useLoad, api, Status } from "@/shared";
import { useState, useEffect } from "react";
import { PageTabs, PortalTable } from "@/portals/student/components/AcademicTable";
import SemesterControls from "@/portals/student/components/SemesterControls";
import { StatusPill } from "@/shared/components/RecordDisplay";

export const enrollmentTabs = ["Select semester", "Select courses & enroll", "Pending requests", "Approved requests"];

export const attemptsFor = (course: StudentCourse): Attempt[] => ([course.can_enroll && "Regular", course.can_retake && "Retake", course.can_recourse && "Recourse"].filter(Boolean) as Attempt[]);

export function CourseChoices({ enrolling }: { enrolling: boolean }) {
  const semester = useSemesterId(), { data, error, retry } = useLoad<CoursesData>("/student-courses?semester=" + encodeURIComponent(semester));
  const [view, setView] = useState(enrollmentTabs[0]), [query, setQuery] = useState(""), [selected, setSelected] = useState<Record<number, Attempt>>({}), [busy, setBusy] = useState(false), [message, setMessage] = useState(""), [failed, setFailed] = useState(false);
  useEffect(() => { setSelected({}); setMessage(""); }, [semester]);
  async function submitSelected() {
    const choices = Object.entries(selected).map(([offering, attempt_type]) => ({ offering: Number(offering), attempt_type }));
    if (!choices.length) return;
    setBusy(true); setMessage("");
    try { const response = await api<{ message: string }>("/student-courses/enroll-batch", "POST", { semester: Number(semester || data?.semester.id), selected: choices }); setFailed(false); setMessage(response.data.message); setSelected({}); setView("Pending requests"); retry(); }
    catch (cause) { setFailed(true); setMessage((cause as Error).message); }
    finally { setBusy(false); }
  }
  async function drop(course: StudentCourse) {
    if (!window.confirm(course.status === "Pending" ? "Cancel the enrollment request for " + course.code + "?" : "Drop " + course.code + " from this semester?")) return;
    setBusy(true); setMessage("");
    try { const result = await api<{ message: string }>("/student-courses/" + course.registration_id + "/drop", "POST", { semester: Number(semester || data?.semester.id) }); setFailed(false); setMessage(result.data.message); retry(); }
    catch (cause) { setFailed(true); setMessage((cause as Error).message); }
    finally { setBusy(false); }
  }
  if (!data) return <Status error={error} onRetry={retry} />;
  const approved = data.courses.filter((course) => course.status === "Approved"), pending = data.courses.filter((course) => course.status === "Pending");
  const rows = data.courses.filter((course) => (course.code + " " + course.title + " " + course.teacher).toLowerCase().includes(query.toLowerCase()));
  const selectedCourses = data.courses.filter((course) => selected[course.offering]);
  function toggle(course: StudentCourse, checked: boolean) {
    setSelected((previous) => { const next = { ...previous }; if (checked) { data!.courses.filter((item) => item.code === course.code).forEach((item) => delete next[item.offering]); next[course.offering] = attemptsFor(course)[0]; } else delete next[course.offering]; return next; });
  }
  return <>
    {enrolling && <PageTabs items={enrollmentTabs} current={view} change={setView} label="Enrollment steps" />}
    {(!enrolling || view !== "Select semester") && <SemesterControls />}
    {message && <Status error={failed ? message : undefined}>{message}</Status>}
    {enrolling && view === "Select semester" ? <section className="portal-section"><p>Choose one of your eight semesters, then select the courses you want your advisor to approve.</p><SemesterControls onContinue={() => setView("Select courses & enroll")} continueLabel="Select courses & enroll" /></section> : <>
      <div className="portal-toolbar"><p><strong>{data.semester.name}</strong> · {data.summary.enrolled} approved courses / {data.summary.credits} credits · {pending.length} pending requests{data.summary.credit_limit ? " · Credit limit: " + data.summary.credit_limit : ""}</p>{!enrolling && <a href="#/student/enrollment">Enroll / view requests</a>}</div>
      {enrolling && view === "Select courses & enroll" ? <section className="portal-section">
        <p>Select courses and an attempt type. Retake repeats a failed course; recourse repeats an earlier course. Your advisor must approve every request.</p>
        <div className="portal-toolbar"><label>Search offered courses<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Course code, title or teacher" /></label><span>{selectedCourses.length} selected · {selectedCourses.reduce((sum, course) => sum + course.credits, 0)} credits</span></div>
        <div className="portal-table-wrap" tabIndex={0} role="region" aria-label="Offered courses"><table className="portal-table enrollment-table"><thead><tr><th scope="col">No.</th><th scope="col">Select</th><th scope="col">Course</th><th scope="col">Credits</th><th scope="col">Section / teacher</th><th scope="col">Attempt type</th><th scope="col">Status / message</th></tr></thead><tbody>{rows.map((course, index) => { const options = attemptsFor(course); return <tr key={course.offering}><td>{index + 1}</td><td><input type="checkbox" aria-label={"Select " + course.code + " section " + course.section} checked={Boolean(selected[course.offering])} disabled={busy || !options.length} onChange={(event) => toggle(course, event.target.checked)} /></td><td><strong>{course.code}</strong><br />{course.title}</td><td>{course.credits}</td><td>{course.section}<br />{course.teacher}</td><td>{options.length ? <select aria-label={"Attempt type for " + course.code + " section " + course.section} disabled={busy} value={selected[course.offering] ?? options[0]} onChange={(event) => { const attempt = event.target.value as Attempt; setSelected((previous) => { const next = { ...previous }; data!.courses.filter((item) => item.code === course.code).forEach((item) => delete next[item.offering]); return { ...next, [course.offering]: attempt }; }); }}>{options.map((attempt) => <option key={attempt}>{attempt}</option>)}</select> : course.attempt_type ?? "—"}</td><td><StatusPill>{course.status === "Pending" ? "Awaiting advisor" : course.status === "Approved" ? "Enrolled" : options.length ? "Available" : course.status}</StatusPill>{course.reason && <p>{course.reason}</p>}{course.previous_result && <small>Previous: {course.previous_result.grade} · {course.previous_result.semester}</small>}</td></tr>; })}{!rows.length && <tr><td colSpan={7}>No courses match this view.</td></tr>}</tbody></table></div>
        <div className="portal-toolbar"><p>{data.summary.credits + data.summary.pending_credits} credits already approved or requested. Every selected course is validated together.</p><button className="primary" disabled={busy || !selectedCourses.length} onClick={submitSelected}>{busy ? "Submitting…" : "Submit selected courses"}</button></div>
      </section> : <section className="portal-section"><h2>{enrolling && view === "Pending requests" ? "Pending requests" : enrolling ? "Approved requests" : "Approved courses"}</h2>{!enrolling && pending.length > 0 && <p><a href="#/student/enrollment">{pending.length} course requests await advisor approval. View Enrollment to track or cancel them.</a></p>}
        <PortalTable headings={["No.", "Course code", "Course title", "Credits", "Section", "Teacher", "Attempt", "Status", "Action"]}>{(enrolling && view === "Pending requests" ? pending : approved).map((course, index) => <tr key={course.offering}><td>{index + 1}</td><td>{course.code}</td><td>{course.title}</td><td>{course.credits}</td><td>{course.section}</td><td>{course.teacher}</td><td>{course.attempt_type ?? "Regular"}</td><td><StatusPill>{course.status === "Pending" ? "Awaiting advisor" : "Approved"}</StatusPill></td><td>{course.can_drop ? <button disabled={busy} onClick={() => drop(course)}>{course.status === "Pending" ? "Cancel request" : "Drop course"}</button> : course.drop_reason ?? "—"}{course.status === "Approved" && <p><a href="#/student/lessons">Materials</a></p>}</td></tr>)}{!(enrolling && view === "Pending requests" ? pending : approved).length && <tr><td colSpan={9}>{enrolling && view === "Pending requests" ? "No pending requests in this semester." : "No approved courses in this semester."}</td></tr>}</PortalTable>
        {enrolling && view === "Pending requests" && <p>After approval, courses move to Approved requests and My Courses. <a href="#/student/advising">Contact your advisor</a>.</p>}
      </section>}
    </>}
  </>;
}
