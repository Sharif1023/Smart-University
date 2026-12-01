import { RoleOverview, serviceLinks } from "./ServiceLinks";
import Operations from "./Operations";
import StudentPortal, {
  ProfileRequests,
  StudentDirectory,
  studentNavigation,
  studentModules,
  VerifyStudentId,
} from "./StudentPortal";
import { StudentHome, StudentSemester, StudentResults, StudentPayments, StudentSettings } from "./StudentWorkspace";
import PortalManagement from "./PortalManagement";
import StudentShell from "./StudentShell";
import StudentProfile from "./StudentProfile";
import StudentManagement from "./StudentManagement";
import StaffInbox, { StudentWorkLink } from "./StaffInbox";
import {
  useState,
  useEffect,
  useRef,
  Component,
  type ReactNode,
  type FormEvent,
} from "react";
import { createRoot } from "react-dom/client";
import Catalog from "./Catalog";
import {
  api,
  Brand,
  models,
  roleName,
  Status,
  useLoad,
  type User,
  type Row,
  useSemesterId,
  setSemesterId,
} from "./shared";
import "./style.css";
import "./student-portal.css";
const DEMO_PASSWORD = "CampusDemo2026!";
const demoAccounts = [
  { role: "ADMIN", label: "Admin", email: "admin@campus.test" },
  { role: "STUDENT", label: "Student", email: "student@campus.test" },
  { role: "TEACHER", label: "Teacher", email: "teacher@campus.test" },
  { role: "ADVISOR", label: "Advisor", email: "advisor@campus.test" },
  {
    role: "ACCOUNTS_OFFICER",
    label: "Accounts officer",
    email: "accounts_officer@campus.test",
  },
  { role: "LIBRARIAN", label: "Librarian", email: "librarian@campus.test" },
  {
    role: "THESIS_SUPERVISOR",
    label: "Thesis supervisor",
    email: "thesis_supervisor@campus.test",
  },
] as const;
function Login({ onLogin }: { onLogin: (u: User) => void }) {
  const [err, error] = useState(""),
    [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [selectedDemo, setSelectedDemo] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    error("");
    try {
      onLogin(
        (await api<User>("/auth/login", "POST", Object.fromEntries(form))).data,
      );
    } catch (e) {
      error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="login">
      <section className="identity">
        <Brand />
        <div className="login-welcome">
          <span className="login-eyebrow">UNIVERSITY PORTAL</span>
          <div className="rule" />
          <h1>
            Smart University
            <br />
            ERP
          </h1>
          <p>Everything for your semester, in one place.</p>
          <div className="login-feature-list" aria-label="Portal features">
            <span>Courses & registration</span>
            <span>Results & attendance</span>
            <span>Fees & campus services</span>
          </div>
        </div>
        <span className="login-footer">A clearer way to stay on track.</span>
      </section>
      <section className="loginform">
        <form onSubmit={submit}>
          <div className="login-form-heading">
            <span className="login-form-icon" aria-hidden="true">
              ↗
            </span>
            <div>
              <h2>Welcome back</h2>
              <p className="muted">Sign in to continue to your workspace.</p>
            </div>
          </div>
          <section className="demo-picker" aria-label="Demo accounts">
            <div className="demo-picker-heading">
              <strong>Quick fill</strong>
              <span>Choose a demo role to fill in the form.</span>
            </div>
            <div
              className="demo-account-list"
              role="group"
              aria-label="Demo roles"
            >
              {demoAccounts.map((account) => (
                <button
                  key={account.role}
                  className="demo-account"
                  type="button"
                  aria-label={`Use ${account.label} demo account`}
                  aria-pressed={selectedDemo === account.role}
                  disabled={busy}
                  onClick={() => {
                    setEmail(account.email);
                    setPassword(DEMO_PASSWORD);
                    setSelectedDemo(account.role);
                    error("");
                  }}
                >
                  <strong>{account.label}</strong>
                </button>
              ))}
            </div>
            {selectedDemo ? (
              <p className="demo-password-note" role="status">
                {
                  demoAccounts.find((account) => account.role === selectedDemo)
                    ?.label
                }{" "}
                selected. Email and demo password filled below.
              </p>
            ) : (
              <p className="demo-password-note">
                Demo password: <code>{DEMO_PASSWORD}</code>. If you changed{" "}
                <code>DEMO_PASSWORD</code> in <code>.env</code>, replace it
                below.
              </p>
            )}
          </section>
          <label>
            University email
            <input
              name="email"
              type="email"
              value={email}
              disabled={busy}
              onChange={(event) => {
                setEmail(event.target.value);
                setSelectedDemo("");
                error("");
              }}
              autoComplete="username"
              required
              placeholder="name@university.edu"
            />
          </label>
          <div className="login-password-field">
            <label htmlFor="login-password">Password</label>
            <span className="password-entry">
              <input
                id="login-password"
                name="password"
                type={showPassword ? "text" : "password"}
                value={password}
                disabled={busy}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setSelectedDemo("");
                  error("");
                }}
                autoComplete="current-password"
                required
              />
              <button
                className="password-toggle"
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                disabled={busy}
                onClick={() => setShowPassword((value) => !value)}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </span>
          </div>
          {err && (
            <div className="login-error">
              <Status error={err} />
            </div>
          )}
          <button className="primary login-submit" disabled={busy}>
            {busy ? "Signing in…" : "Sign in →"}
          </button>
          <p className="login-secure-note">
            <span aria-hidden="true">●</span> Your sign-in is protected by your
            university account.
          </p>
        </form>
      </section>
    </main>
  );
}
function CommandPalette({ items }: { items: [string, string][] }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
    if (open) requestAnimationFrame(() => search.current?.focus());
  }, [open]);

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "k")
        return;
      const target = event.target as HTMLElement;
      if (
        target.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
      )
        return;
      event.preventDefault();
      setOpen(true);
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);

  const normalized = query.trim().toLowerCase();
  const results = items.filter(([path, title]) =>
    (path + " " + title).toLowerCase().includes(normalized),
  );

  return (
    <>
      <button
        className="quick-open"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <span>⌕</span>
        <span>Search workspace</span>
        <kbd>Ctrl K</kbd>
      </button>
      <dialog
        className="command-palette"
        ref={dialog}
        aria-label="Search workspace"
        onClose={() => {
          setOpen(false);
          setQuery("");
        }}
      >
        <div className="command-search">
          <label className="sr-only" htmlFor="workspace-search">
            Search pages and services
          </label>
          <input
            id="workspace-search"
            ref={search}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search pages and services…"
            autoComplete="off"
          />
          <button aria-label="Close search" onClick={() => setOpen(false)}>
            Esc
          </button>
        </div>
        <p className="command-caption">PAGES AND SERVICES</p>
        <ul className="command-results">
          {results.map(([path, title]) => (
            <li key={path}>
              <button
                onClick={() => {
                  location.hash = "/" + path;
                  setOpen(false);
                }}
              >
                <span>{title}</span>
                <small>{path.replaceAll("/", " · ")}</small>
              </button>
            </li>
          ))}
        </ul>
        {!results.length && (
          <p className="command-empty">No pages match “{query}”.</p>
        )}
        <p className="command-hint">
          Use the search box to filter your role’s workspace.
        </p>
      </dialog>
    </>
  );
}
type SemesterOption = {
  id: number;
  code: string;
  name: string;
  starts_on: string;
  ends_on: string;
  semester_number?: number;
};
function SemesterPicker({ staff = false }: { staff?: boolean }) {
  const semesterId = useSemesterId();
  const { data } = useLoad<{
    semesters: SemesterOption[];
    current: number | null;
  }>("/operations/semesters");
  useEffect(() => {
    if (!data?.semesters.length) return;
    const selected = data.semesters.some((s) => String(s.id) === semesterId)
      ? semesterId
      : String(data.current ?? data.semesters[0].id);
    if (selected !== semesterId) setSemesterId(selected);
  }, [data, semesterId]);
  if (!data?.semesters.length) return null;
  const selected = semesterId || String(data.current ?? data.semesters[0].id);
  return (
    <label className="semester-picker">
      <span>Semester</span>
      <select
        aria-label="Choose semester"
        value={selected}
        onChange={(event) => setSemesterId(event.target.value)}
      >
        {data.semesters.map((semester) => (
          <option key={semester.id} value={semester.id}>
            {staff ? semester.name + " · " + semester.code : semester.semester_number ? "Semester " + semester.semester_number : semester.name + " · " + semester.code}{semester.id === data.current ? " (Current)" : ""}
          </option>
        ))}
      </select>
    </label>
  );
}
function Profile() {
  const [tick, setTick] = useState(0),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    { data, error, retry } = useLoad<Row>("/profile", tick);
  if (!data) return <Status error={error} onRetry={retry} />;
  const fields: Record<string, string> = {
    name: "Full name",
    email: "Email",
    role: "Account role",
    student_no: "Student ID",
    batch: "Batch",
    program: "Program",
    department: "Department",
    status: "Academic status",
  };
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      values = new FormData(form),
      body: Record<string, unknown> = Object.fromEntries(
        [
          "phone",
          "present_address",
          "permanent_address",
          "emergency_name",
          "emergency_phone",
        ].map((key) => [key, String(values.get(key) ?? "")]),
      ),
      photo = values.get("photo");
    setBusy(true);
    setMessage("");
    try {
      if (photo instanceof File && photo.size) {
        if (
          photo.size > 1048576 ||
          !["image/jpeg", "image/png", "image/webp"].includes(photo.type)
        )
          throw Error("Use a JPG, PNG or WebP image under 1 MiB.");
        const data = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result).split(",")[1]);
          reader.onerror = () => reject(Error("The photo could not be read."));
          reader.readAsDataURL(photo);
        });
        body.photo = { mime: photo.type, data };
      }
      body.remove_photo = values.get("remove_photo") === "on";
      await api("/profile", "PUT", body);
      setMessage("Profile saved.");
      setTick((n) => n + 1);
      form.querySelector<HTMLInputElement>('input[name="photo"]')!.value = "";
      const removePhoto = form.querySelector<HTMLInputElement>(
        'input[name="remove_photo"]',
      );
      if (removePhoto) removePhoto.checked = false;
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <h1>My profile</h1>
      <section className="panel profile-card">
        {data.role === "STUDENT" && (
          <form onSubmit={save}>
            <h2>Personal information</h2>
            {data.has_photo ? (
              <img
                className="profile-photo"
                src="/api/v1/profile/photo"
                alt="Your profile"
              />
            ) : (
              <p className="muted">No profile photo uploaded.</p>
            )}
            <label>
              Profile photo (JPG, PNG or WebP · up to 1 MiB)
              <input
                type="file"
                name="photo"
                accept="image/jpeg,image/png,image/webp"
              />
            </label>
            {!!data.has_photo && (
              <label className="inline-choice">
                <input type="checkbox" name="remove_photo" /> Remove current
                photo
              </label>
            )}
            <div className="profile-fields">
              <label>
                Phone
                <input
                  name="phone"
                  type="tel"
                  maxLength={32}
                  defaultValue={String(data.phone ?? "")}
                />
              </label>
              <label>
                Present address
                <input
                  name="present_address"
                  maxLength={250}
                  defaultValue={String(data.present_address ?? "")}
                />
              </label>
              <label>
                Permanent address
                <input
                  name="permanent_address"
                  maxLength={250}
                  defaultValue={String(data.permanent_address ?? "")}
                />
              </label>
              <label>
                Emergency contact
                <input
                  name="emergency_name"
                  maxLength={100}
                  defaultValue={String(data.emergency_name ?? "")}
                />
              </label>
              <label>
                Emergency phone
                <input
                  name="emergency_phone"
                  type="tel"
                  maxLength={32}
                  defaultValue={String(data.emergency_phone ?? "")}
                />
              </label>
            </div>
            {message && (
              <Status
                error={message !== "Profile saved." ? message : undefined}
              >
                {message}
              </Status>
            )}
            <button className="primary" disabled={busy}>
              {busy ? "Saving…" : "Save profile"}
            </button>
            <p className="muted">
              Your name, email, student number, program, batch and academic
              status are managed by university staff.
            </p>
          </form>
        )}
        <h2>University account</h2>
        <dl>
          {Object.entries(fields)
            .filter(([k]) => data[k])
            .map(([k, label]) => (
              <div key={k}>
                <dt>{label}</dt>
                <dd>{k === "role" ? roleName(String(data[k])) : data[k]}</dd>
              </div>
            ))}
          {data.role === "STUDENT" && data.admission_session && (
            <div>
              <dt>Admission session</dt>
              <dd>{data.admission_session}</dd>
            </div>
          )}
          {data.role === "STUDENT" && data.advisor_name && (
            <div>
              <dt>Academic advisor</dt>
              <dd>{data.advisor_name}</dd>
            </div>
          )}
          {data.role === "STUDENT" &&
            ["date_of_birth", "guardian_name", "guardian_phone"].map((key) => (
              <div key={key}>
                <dt>
                  {key === "date_of_birth"
                    ? "Date of birth"
                    : key === "guardian_name"
                      ? "Guardian name"
                      : "Guardian phone"}{" "}
                  · approval required
                </dt>
                <dd>{data[key] || "Not recorded"}</dd>
              </div>
            ))}
        </dl>
      </section>
      {data.role === "STUDENT" && <ProfileRequests />}
    </>
  );
}
function Password({ logout }: { logout: () => void }) {
  const [err, error] = useState(""),
    [busy, setBusy] = useState(false);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    try {
      await api(
        "/auth/password",
        "POST",
        Object.fromEntries(new FormData(e.currentTarget)),
      );
      logout();
    } catch (e) {
      error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <h1>Account security</h1>
      <form className="panel narrow" onSubmit={save}>
        <h2>Change password</h2>
        <label>
          Current password
          <input
            name="currentPassword"
            type="password"
            autoComplete="current-password"
            required
          />
        </label>
        <label>
          New password
          <input
            name="newPassword"
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={256}
            required
          />
        </label>
        <p className="muted">
          Use at least 12 characters. Changing your password signs you out on
          all devices.
        </p>
        {err && <Status error={err} />}
        <button disabled={busy} className="primary">
          Change password
        </button>
      </form>
    </>
  );
}
type Overview = {
  term: { name: string; starts_on: string; ends_on: string } | null;
  counts?: Record<string, number>;
  activity?: Row[];
};
function Dashboard({ user }: { user: User }) {
  const semesterId = useSemesterId();
  const { data, error, retry } = useLoad<Overview>(
    "/overview?semester=" + encodeURIComponent(semesterId),
  );
  return (
    <>
      <h1>{user.role === "STUDENT" ? "Dashboard" : "Workspace overview"}</h1>
      <section className="banner">
        <span>{roleName(user.role)} workspace</span>
        <a href="#/services" style={{ color: "inherit" }}>
          Open campus services →
        </a>
        <h2>Welcome, {user.name.split(" ")[0]}.</h2>
        {data && (
          <p>
            {data.term
              ? data.term.name +
                " · " +
                data.term.starts_on +
                " — " +
                data.term.ends_on
              : "No active semester today"}
          </p>
        )}
      </section>
      {user.role !== "STUDENT" && <StudentWorkLink admin={user.role === "ADMIN"} />}
      <RoleOverview user={user} />
      {!data ? (
        <Status error={error} onRetry={retry} />
      ) : (
        <>
          {data.counts && (
            <>
              <h2>Academic directory</h2>
              <div className="cards">
                {Object.entries(data.counts).map(([k, n]) => (
                  <a key={k} href={"#/" + k}>
                    <span>{models[k].title} ↗</span>
                    <strong>{n}</strong>
                    <small>Active records</small>
                  </a>
                ))}
              </div>
            </>
          )}
          {data.activity ? (
            <section className="panel">
              <h2>Recent activity</h2>
              {data.activity.length ? (
                data.activity.map((r) => (
                  <div className="activity" key={String(r.id)}>
                    <span>
                      <b>{r.name}</b> · {roleName(String(r.action))} ·{" "}
                      {String(r.resource).replaceAll("_", " ")} #{r.record_id}
                    </span>
                    <small>
                      {new Date(
                        String(r.created_at).replace(" ", "T") + "Z",
                      ).toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })}
                    </small>
                  </div>
                ))
              ) : (
                <Status>Changes to academic records will appear here.</Status>
              )}
            </section>
          ) : (
            <section className="panel">
              <h2>My university record</h2>
              <p>View your account and academic details.</p>
              <a href="#/profile">Open my profile →</a>
            </section>
          )}
        </>
      )}
    </>
  );
}
function hashRoute() {
  const raw = location.hash.slice(2) || "overview", separator = raw.indexOf("?");
  const pathname = separator < 0 ? raw : raw.slice(0, separator);
  try { return decodeURIComponent(pathname) + (separator < 0 ? "" : raw.slice(separator)); }
  catch { return "unavailable"; }
}
function App() {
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
class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <main>
        <h1>Unable to open this page</h1>
        <button onClick={() => location.reload()}>Reload</button>
      </main>
    ) : (
      this.props.children
    );
  }
}
createRoot(document.getElementById("root")!).render(
  <Boundary>
    <App />
  </Boundary>,
);
