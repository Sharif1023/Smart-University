import {useState,type FormEvent} from "react";
import {api,Status} from "@/shared";
export default function Password({ logout }: { logout: () => void }) {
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
