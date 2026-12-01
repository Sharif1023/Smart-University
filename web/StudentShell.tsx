import { useEffect, useState, type ReactNode } from "react";
import { useLoad, type Row, type User } from "./shared";

const studyLinks = [
  ["student/enrollment", "Enrollment"],
  ["student/semester", "My Courses"],
  ["student/accounts", "Student Accounts"],
  ["student/evaluations", "Course Evaluation"],
  ["student/lessons", "Lesson Plan"],
  ["student/attendance", "Attendance"],
  ["student/class-routine", "Class Routine"],
  ["student/exam-routine", "My Exam Routine"],
  ["student/results", "Detailed Results"],
  ["student/reports", "Reports"],
] as const;
const serviceLinks = [
  ["student/notices", "Notices"],
  ["student/helpdesk", "Complaint / Helpdesk"],
  ["student/library", "Library"],
  ["student/advising", "Academic Advising"],
  ["student/thesis", "Thesis Management"],
  ["student/digital-id", "Digital Student ID"],
  ["student/graduation", "Graduation Tracker"],
  ["student/notifications", "Notifications"],
  ["student/settings", "Settings"],
] as const;
const topLinks = [["overview", "Home"], ["profile", "Edit Profile"], ["student/registration", "Edit Registration"], ["student/email", "Email"], ["services", "All Services"]] as const;

export default function StudentShell({ user, path, children, semesterPicker, search, signOut }: {
  user: User; path: string; children: ReactNode; semesterPicker: ReactNode; search: ReactNode; signOut: () => Promise<void>;
}) {
  const [tick, setTick] = useState(0), [menuOpen, setMenuOpen] = useState(false), [photoFailed, setPhotoFailed] = useState(false), [signingOut, setSigningOut] = useState(false);
  const { data: profile } = useLoad<Row>("/profile", tick);
  useEffect(() => {
    const changed = () => { setTick((value) => value + 1); setPhotoFailed(false); };
    window.addEventListener("profile-change", changed);
    return () => window.removeEventListener("profile-change", changed);
  }, []);
  useEffect(() => { setMenuOpen(false); }, [path]);
  const extraActive = serviceLinks.some(([key]) => key === path);
  const initials = user.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("");
  const hasLocalSelector = ["student/semester", "student/courses", "student/attendance", "student/enrollment", "student/results", "student/class-routine", "student/exam-routine", "student/lessons", "student/evaluations", "student/reports", "student/accounts"].includes(path);
  const links = (items: ReadonlyArray<readonly [string, string]>) => items.map(([key, label]) => <a key={key} href={"#/" + key} aria-current={path === key || key === "student/semester" && path === "student/courses" ? "page" : undefined}>{label}</a>);
  return <div className="student-shell reference-portal" data-local-semester={hasLocalSelector ? "true" : "false"}>
    <a className="skip-link" href="#main-content" onClick={(event) => { event.preventDefault(); document.getElementById("main-content")?.focus(); }}>Skip to main content</a>
    <header className="portal-header">
      <div className="portal-masthead"><a className="portal-brand" href="#/overview"><span className="portal-crest" aria-hidden="true">U</span><span><strong>Smart University</strong><small>STUDENT PORTAL</small></span></a><span className="portal-welcome">Welcome, {user.name}</span></div>
      <nav className="portal-topnav" aria-label="Account navigation">{links(topLinks)}<button disabled={signingOut} onClick={async () => { setSigningOut(true); try { await signOut(); } finally { setSigningOut(false); } }}>{signingOut ? "Signing out…" : "Sign out"}</button></nav>
      <div className="portal-student-identity">
        <a className="portal-avatar" href="#/profile" aria-label="Open your profile">{profile?.has_photo && !photoFailed ? <img src={"/api/v1/profile/photo?v=" + tick} alt={user.name + " profile photo"} onError={() => setPhotoFailed(true)} /> : <span aria-hidden="true">{initials}</span>}</a>
        <div className="portal-student-details"><h2>{user.name}</h2><p>{String(profile?.department || "University student")}</p><p><b>Advisor:</b> {String(profile?.advisor_name || "Not assigned")}</p></div>
        <div className="portal-student-number"><span>Student ID</span><strong>{String(profile?.student_no || "Loading…")}</strong></div>
      </div>
    </header>
    <div className="portal-utilities"><button className="portal-mobile-menu" aria-expanded={menuOpen} aria-controls="student-service-menu" onClick={() => setMenuOpen((value) => !value)}>{menuOpen ? "Close services" : "Student services"}</button><span className="portal-current-section">Student Portal</span><div className="portal-global-semester">{semesterPicker}</div><button className="portal-refresh" type="button" aria-label="Refresh student records" onClick={() => window.location.reload()}><span aria-hidden="true">↻</span><span>Refresh</span></button>{search}</div>
    <div className="portal-body">
      <aside className={"portal-menu" + (menuOpen ? " is-open" : "")} id="student-service-menu">
        <nav aria-label="Student services"><h2>Academic services</h2>{links(studyLinks)}<details key={extraActive ? "active" : "other"} open={extraActive || undefined}><summary>Campus & support</summary>{links(serviceLinks)}</details></nav>
      </aside>
      <main className="portal-content"><article id="main-content" tabIndex={-1}>{children}</article></main>
    </div>
    <footer className="portal-footer">Smart University ERP <span>Student academic and campus services</span></footer>
  </div>;
}
