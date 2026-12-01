import { useState, type FormEvent } from "react";
import { useLoad, api, Status } from "@/shared";

export function UniversityEmail() {
  const [busy, setBusy] = useState(false), [message, setMessage] = useState(""), [failed, setFailed] = useState(false);
  const { data, error, retry } = useLoad<{
    address: string | null;
    status: string;
    recovery_url: string | null;
    instructions: string | null;
    configured: boolean;
    recovery_requests: { id: number; description: string; status: string; created_at: string; replies: { id: number; author: string; message: string; created_at: string }[] }[];
  }>("/student-portal/email");
  async function requestRecovery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget;
    setBusy(true); setMessage(""); setFailed(false);
    try {
      const response = await api<{ message: string }>("/student-portal/email/recovery", "POST", { reason: new FormData(form).get("reason") });
      setMessage(response.data.message); form.reset(); retry();
    } catch (error) { setFailed(true); setMessage((error as Error).message); }
    finally { setBusy(false); }
  }
  if (!data) return <Status error={error} onRetry={retry} />;
  const pending = data.recovery_requests.some((request) => ["Open", "In progress"].includes(request.status));
  return (
    <>
      <h2>Student Email Account Information</h2>
      <fieldset><legend>Your Email Account Details</legend><dl className="portal-details"><div><dt>Email Address</dt><dd>{data.address || "No university email has been assigned."}</dd></div><div><dt>Account Status</dt><dd>{data.status}</dd></div></dl>
        <div className="portal-notice"><strong>Login and recovery instructions</strong><p>{data.instructions || "Contact university support for your university email account."}</p>{data.recovery_url && /^https:\/\//i.test(data.recovery_url) && <a href={data.recovery_url} target="_blank" rel="noreferrer">Open university recovery service</a>}</div>
      </fieldset>
      <fieldset><legend>Password Assistance</legend><h3>Send Recovery Request to University Support</h3><p>Explain the issue with your institutional email. University support will reply through your ticket.</p>
        <form className="portal-form" onSubmit={requestRecovery}><label>Reason for recovery request<textarea name="reason" required maxLength={2000} rows={4} placeholder="Describe the sign-in or recovery issue. Do not include your password." disabled={busy || pending} /></label>{message && <Status error={failed ? message : undefined}>{message}</Status>}{pending && <p className="portal-notice">A recovery request is already open. Follow the status and staff replies below.</p>}<button className="primary" disabled={busy || pending}>{busy ? "Sending request…" : "Send Recovery Request"}</button></form>
      </fieldset>
      <h3>Recovery Request Status</h3>
      {!data.recovery_requests.length ? <Status>No recovery requests submitted.</Status> : <div className="table-scroll" tabIndex={0} role="region" aria-label="Email recovery requests"><table className="classic-table"><thead><tr><th>Ticket</th><th>Requested</th><th>Issue</th><th>Status</th><th>University Reply</th></tr></thead><tbody>{data.recovery_requests.map((request) => <tr key={request.id}><td>#{request.id}</td><td>{request.created_at.slice(0,10)}</td><td>{request.description}</td><td>{request.status}</td><td>{request.replies.length ? request.replies.map((reply) => <div key={reply.id}><strong>{reply.author}</strong><p>{reply.message}</p><small>{reply.created_at.slice(0,16)}</small></div>) : "Awaiting response"}</td></tr>)}</tbody></table></div>}
      <p><a href="#/student/helpdesk">Open helpdesk for follow-up messages</a></p>
    </>
  );
}
