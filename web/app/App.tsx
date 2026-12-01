import {useState,useEffect} from "react";
import {api,Brand,models,Status,type User} from "@/shared";
import Login from "@/features/auth/Login";
import Password from "@/features/auth/ChangePassword";
import CommandPalette from "@/shared/components/CommandPalette";
import SemesterPicker from "@/shared/components/SemesterPicker";
import Profile from "@/portals/shared/pages/Profile";
import Dashboard from "@/portals/shared/pages/Dashboard";
import {serviceLinks} from "@/portals/shared/ServiceLinks";
import Operations from "@/portals/shared/operations/Operations";
import PortalManagement from "@/portals/shared/PortalManagement";
import StudentManagement from "@/portals/admin/pages/StudentManagement";
import Catalog from "@/portals/admin/pages/Catalog";
import StaffInbox from "@/portals/shared/requests/StaffInbox";
import {StudentPortal,studentNavigation,studentModules,StudentDirectory,VerifyStudentId,StudentHome,StudentSemester,StudentResults,StudentPayments,StudentSettings,StudentShell,StudentProfile} from "@/portals/student";
function hashRoute() {
  const raw = location.hash.slice(2) || "overview", separator = raw.indexOf("?");
  const pathname = separator < 0 ? raw : raw.slice(0, separator);
  try { return decodeURIComponent(pathname) + (separator < 0 ? "" : raw.slice(separator)); }
  catch { return "unavailable"; }
}
export default function App() {
  const [user, setUser] = useState<User | null>(null),
    [loading, setLoading] = useState(true),
    [err, error] = useState(""),
    [path, setPath] = useState(hashRoute),
    [open, toggle] = useState(false);
  function reset() {
    setUser(null);
    location.hash = "/overview";
  }
  useEffect(() => {
    function navigate() {
      setPath(hashRoute());
      toggle(false);
      requestAnimationFrame(() => {
        const heading = document.querySelector<HTMLElement>("article h1");
        if (heading) {
          heading.tabIndex = -1;
          heading.focus({ preventScroll: true });
        }
      });
    }
    window.addEventListener("hashchange", navigate);
    window.addEventListener("signed-out", reset);
    const publicVerification = location.hash.includes("verify-student-id?");
    if (publicVerification) setLoading(false);
    else
      api<User>("/auth/me")
        .then((r) => setUser(r.data))
        .catch((e) => {
          if (!/Please sign in|session has ended/.test(e.message))
            error(e.message);
        })
        .finally(() => setLoading(false));
    return () => {
      window.removeEventListener("hashchange", navigate);
      window.removeEventListener("signed-out", reset);
    };
  }, []);
  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") toggle(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open]);
  if (
    location.hash.startsWith("#verify-student-id?") ||
    location.hash.startsWith("#/verify-student-id?")
  )
    return <VerifyStudentId />;
  if (loading) return <Status>Opening workspace…</Status>;
  if (!user)
    return (
      <>
        {err && <Status error={err} />}
        <Login
          onLogin={(u) => {
            error("");
            setUser(u);
            location.hash = "/overview";
          }}
        />
      </>
    );
  const nav: Record<string, string> =
    user.role === "STUDENT"
      ? studentNavigation
      : {
          overview: "Overview",
          "staff-work": "Student Requests",
          ...(user.role === "ADMIN" ? {students: "Students"} : {}),
          services: "Campus services",
          ...(user.role === "ADMIN"
            ? Object.fromEntries(
                Object.entries(models).map(([k, v]) => [k, v.title]),
              )
            : {}),
          ...serviceLinks(user.role),
          ...(["ADMIN", "ADVISOR", "TEACHER", "THESIS_SUPERVISOR"].includes(user.role)
            ? { "portal-management": user.role === "THESIS_SUPERVISOR" ? "Thesis supervision" : "Student portal management" }
            : {}),
          profile: "My profile",
          security: "Account security",
        };
  const semesterPages = new Set(["semester", "courses", "enrollment", "attendance", "class-routine", "exam-routine", "lessons"]);
  const staffPage = path.split("?")[0];
  const staffStudent = new URLSearchParams(path.includes("?") ? path.slice(path.indexOf("?") + 1) : "").get("student") ?? undefined;
  const studentPage = path.split("/")[1];
  const studentAllowed = Object.hasOwn(nav, path) || path === "security" || path === "student/registration" || path === "student/notifications" || studentModules.some((module) => path === "student/" + module.key);
  const studentActive = path === "overview" || path === "profile" ? path : path === "security" || path === "student/settings" ? "student/settings" : semesterPages.has(studentPage) ? "student/semester" : ["results", "accounts"].includes(studentPage) ? path : "services";
  const currentTitle = nav[user.role === "STUDENT" ? path : staffPage] || (user.role === "STUDENT" ? studentModules.find((module) => module.key === studentPage)?.title || (path === "security" ? "Account security" : path === "student/notifications" ? "Notifications" : "Campus services") : "Page");
  const searchItems: [string, string][] = user.role === "STUDENT" ? Object.entries({...nav, ...Object.fromEntries(studentModules.map((module) => ["student/" + module.key, module.title])), "student/notifications": "Notifications", security: "Account security"}) : Object.entries(nav);
  if (user.role === "STUDENT") return <StudentShell user={user} path={path} semesterPicker={<SemesterPicker />} search={<CommandPalette items={[...searchItems, ["student/registration", "Edit Registration"]]} />} signOut={async () => { try { await api("/auth/logout", "POST"); reset(); } catch (cause) { error((cause as Error).message); } }}>
    {err && <Status error={err} />}
    {!studentAllowed ? <><h1>Page unavailable</h1><a href="#/overview">Return home</a></> : path === "overview" ? <StudentHome user={user} /> : path === "services" ? <StudentDirectory /> : path === "profile" || path === "student/registration" ? <StudentProfile key={path} logout={reset} registration={path === "student/registration"} /> : path === "security" ? <Password logout={reset} /> : semesterPages.has(studentPage) ? <StudentSemester key={path} tab={({enrollment:"enroll",attendance:"attendance","class-routine":"routine","exam-routine":"exams",lessons:"materials"} as Record<string,string>)[studentPage] || "courses"} /> : studentPage === "results" ? <StudentResults /> : studentPage === "accounts" ? <StudentPayments /> : studentPage === "settings" ? <StudentSettings /> : <StudentPortal key={path} moduleKey={studentPage} />}
  </StudentShell>;
  return (
    <div className={"shell" + (user.role === "STUDENT" ? " student-shell" : "")}>
      <a
        className="skip-link"
        href="#main-content"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("main-content")?.focus();
        }}
      >
        Skip to main content
      </a>
      {open && (
        <button
          className="navigation-backdrop"
          aria-label="Close navigation"
          onClick={() => toggle(false)}
        />
      )}
      <aside id="workspace-sidebar" className={open ? "open" : ""}>
        <Brand />
        <button
          className="mobile close-navigation"
          onClick={() => toggle(false)}
        >
          Close menu
        </button>
        <nav aria-label="Workspace navigation">
          {Object.entries(nav).map(([k, v]) => (
            <a
              key={k}
              aria-current={(user.role === "STUDENT" ? studentActive === k : staffPage === k) ? "page" : undefined}
              href={"#/" + k}
            >
              {v}
            </a>
          ))}
        </nav>
        <div className="sidefoot">Smart University ERP</div>
      </aside>
      <main className="workspace">
        <div className="top">
          <button
            className="mobile"
            aria-expanded={open}
            aria-controls="workspace-sidebar"
            onClick={() => toggle(!open)}
          >
            Menu
          </button>
          <span>
            {user.role === "STUDENT" ? "Student portal" : "Workspace"} / <b>{currentTitle}</b>
          </span>
          <CommandPalette items={searchItems} />
          {!["staff-work", "students"].includes(staffPage) && <SemesterPicker staff />}
          <div>
            <strong>{user.name}</strong>
            <button
              onClick={async () => {
                try {
                  await api("/auth/logout", "POST");
                  reset();
                } catch (e) {
                  error((e as Error).message);
                }
              }}
            >
              Sign out
            </button>
          </div>
        </div>
        <article id="main-content" tabIndex={-1}>
          {err && <Status error={err} />}{" "}
          {!(user.role === "STUDENT" ? studentAllowed : Object.hasOwn(nav, staffPage)) ? (
            <>
              <h1>Page unavailable</h1>
              <a href="#/overview">Return to overview</a>
            </>
          ) : staffPage === "staff-work" ? (
            <StaffInbox key={staffStudent ?? "all"} user={user} studentId={staffStudent} />
          ) : staffPage === "students" && user.role === "ADMIN" ? (
            <StudentManagement key={path} />
          ) : path === "overview" ? (
            user.role === "STUDENT" ? <StudentHome user={user} /> : <Dashboard user={user} />
          ) : user.role === "STUDENT" && path === "services" ? (
            <StudentDirectory />
          ) : user.role === "STUDENT" && path.startsWith("student/") ? (
            semesterPages.has(studentPage) ? <StudentSemester key={path} tab={({enrollment:"enroll",attendance:"attendance","class-routine":"routine","exam-routine":"exams",lessons:"materials"} as Record<string,string>)[studentPage] || "courses"} /> : studentPage === "results" ? <StudentResults /> : studentPage === "accounts" ? <StudentPayments /> : studentPage === "settings" ? <StudentSettings /> : <StudentPortal key={path} moduleKey={studentPage} />
          ) : path === "portal-management" ? (
            <PortalManagement user={user} />
          ) : path === "services" || path.startsWith("services/") ? (
            <Operations
              key={path}
              initialGroup={path.split("/")[1] ?? "Analytics"}
            />
          ) : path === "profile" ? (
            <Profile />
          ) : path === "security" ? (
            <Password logout={reset} />
          ) : (
            <Catalog key={path} model={path} />
          )}
        </article>
      </main>
    </div>
  );
}
