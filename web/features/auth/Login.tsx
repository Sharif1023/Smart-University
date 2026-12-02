
import { useState, type FormEvent } from "react";
import { api, Brand, Status, type User } from "@/shared";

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

export default function Login({
  onLogin,
}: {
  onLogin: (u: User) => void;
}) {
  const [err, error] = useState("");
  const [busy, setBusy] = useState(false);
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
        (await api<User>(
          "/auth/login",
          "POST",
          Object.fromEntries(form)
        )).data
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

          <div
            className="login-feature-list"
            aria-label="Portal features"
          >
            <span>Courses & registration</span>
            <span>Results & attendance</span>
            <span>Fees & campus services</span>
          </div>
        </div>

        <span className="login-footer">
          A clearer way to stay on track.
        </span>
      </section>

      <section className="loginform">
        <form onSubmit={submit}>
          <div className="login-form-heading">
            <span className="login-form-icon" aria-hidden="true">
              ↗
            </span>

            <div>
              <h2>Welcome back</h2>
              <p className="muted">
                Sign in to continue to your workspace.
              </p>
            </div>
          </div>

          <section
            className="demo-picker"
            aria-label="Demo accounts"
          >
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

            {selectedDemo && (
              <p className="demo-password-note" role="status">
                {
                  demoAccounts.find(
                    (account) => account.role === selectedDemo
                  )?.label
                }{" "}
                selected. Email and demo password filled below.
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
                aria-label={
                  showPassword ? "Hide password" : "Show password"
                }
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

          <button
            className="primary login-submit"
            disabled={busy}
          >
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
