import { useStudentWorkspace, recordsIn } from "@/portals/student/components/StudentRecords";
import { useState, type FormEvent } from "react";
import { api, Status } from "@/shared";

export function StudentSettings() {
  const { data, error, retry } = useStudentWorkspace(), [busy, setBusy] = useState(false), [message, setMessage] = useState(""), [failed, setFailed] = useState(false);
  async function save(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const values = new FormData(event.currentTarget); setBusy(true); setMessage(""); try { await api("/operations/action/notification_preferences", "POST", Object.fromEntries(["academic", "finance", "library", "notices"].map((key) => [key, values.get(key) === "on" ? "On" : "Off"]))); setFailed(false); setMessage("Your preferences were saved."); retry(); } catch (cause) { setFailed(true); setMessage((cause as Error).message); } finally { setBusy(false); } }
  if (!data) return <><h1>Settings</h1><Status error={error} onRetry={retry} /></>;
  const preferences = recordsIn(data, "Account settings", "Notification preferences")[0] ?? {};
  return <><h1>Settings</h1><form className="portal-section preferences-form" onSubmit={save}><h2>Notifications</h2><p>Choose the updates you want to receive in your portal.</p>{[["academic", "Academic updates", "Courses, results and advising"], ["finance", "Payment updates", "Bills and payment verification"], ["library", "Library updates", "Borrowing, due dates and requests"], ["notices", "University notices", "Campus and department announcements"]].map(([key, title, description]) => <label className="preference-row" key={key}><span><strong>{title}</strong><small>{description}</small></span><input name={key} type="checkbox" defaultChecked={Boolean(preferences[key])} /></label>)}{message && <Status error={failed ? message : undefined}>{message}</Status>}<button className="primary" disabled={busy}>{busy ? "Saving…" : "Save preferences"}</button></form><section className="portal-section"><h2>Password & security</h2><a href="#/security">Change password</a></section></>;
}
