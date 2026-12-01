import { useLoad, api, Status } from "@/shared";
import { useState, type FormEvent } from "react";

export type ProfileRequest = {
  id: number;
  changes: Record<string, string>;
  reason: string;
  status: string;
  review_note: string | null;
  created_at: string;
};

export const profileRequestFields: Record<string, string> = {
  date_of_birth: "Date of birth",
  guardian_name: "Guardian name",
  guardian_phone: "Guardian phone",
};

export function ProfileRequests() {
  const { data, error, retry } = useLoad<ProfileRequest[]>(
    "/student-portal/profile-requests",
  );
  const [field, setField] = useState("date_of_birth"),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [failed, setFailed] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      values = new FormData(form);
    setBusy(true);
    setMessage("");
    try {
      await api("/student-portal/profile-requests", "POST", {
        changes: { [field]: values.get("value") },
        reason: values.get("reason"),
      });
      setFailed(false);
      setMessage("Your correction request was sent for university review.");
      form.reset();
      retry();
    } catch (e) {
      setFailed(true);
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel profile-requests">
      <h2>Request a record correction</h2>
      <p>
        Your date of birth and guardian details need university approval.
        Contact the helpdesk for changes to your student ID, name, program or
        other institutional records.
      </p>
      <form className="portal-form" onSubmit={submit}>
        <div className="formgrid">
          <label>
            Information to correct
            <select value={field} onChange={(e) => setField(e.target.value)}>
              {Object.entries(profileRequestFields).map(([key, title]) => (
                <option key={key} value={key}>
                  {title}
                </option>
              ))}
            </select>
          </label>
          <label>
            Correct value
            <input
              key={field}
              name="value"
              type={
                field === "date_of_birth"
                  ? "date"
                  : field === "guardian_phone"
                    ? "tel"
                    : "text"
              }
              required
              maxLength={field === "guardian_phone" ? 32 : 100}
            />
          </label>
        </div>
        <label>
          Reason for the correction
          <textarea name="reason" required maxLength={1000} rows={3} />
        </label>
        {message && (
          <Status error={failed ? message : undefined}>{message}</Status>
        )}
        {data?.some((request) => request.status === "Pending") && <p className="portal-notice">Your current correction request is awaiting university review. Its status appears below.</p>}
        <button className="primary" disabled={busy || Boolean(data?.some((request) => request.status === "Pending"))}>
          {busy ? "Submitting…" : "Submit correction request"}
        </button>
      </form>
      <h3>Correction request history</h3>
      {!data ? (
        <Status error={error} onRetry={retry} />
      ) : !data.length ? (
        <Status>No correction requests submitted.</Status>
      ) : (
        <div className="table-scroll"><table className="classic-table"><thead><tr><th>Request</th><th>Submitted</th><th>Requested Correction</th><th>Reason</th><th>Status</th><th>University Response</th></tr></thead><tbody>
          {data.map((request) => (
            <tr key={request.id}><td>#{request.id}</td><td>{request.created_at.slice(0,10)}</td><td>{Object.entries(request.changes).map(([key, value]) => <p key={key}><strong>{profileRequestFields[key] ?? key}:</strong> {value}</p>)}</td><td>{request.reason}</td><td>{request.status}</td><td>{request.review_note || "Awaiting review"}</td></tr>
          ))}
        </tbody></table></div>
      )}
    </section>
  );
}
