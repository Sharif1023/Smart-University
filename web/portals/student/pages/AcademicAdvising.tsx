import { useSemesterId, useLoad, api, Status } from "@/shared";
import { useState, type FormEvent } from "react";

export type Meeting = {
  id: number;
  requested_at: string;
  subject: string;
  message: string;
  status: string;
  review_note: string | null;
};

export type AdvisingData = {
  advisor: {
    id: number;
    name: string;
    email: string;
    designation: string | null;
  } | null;
  meetings: Meeting[];
  approvals: Record<string, string>[];
  history: Record<string, string>[];
};

export function Advising() {
  const semester = useSemesterId();
  const { data, error, retry } = useLoad<AdvisingData>(
    "/student-portal/advising?semester=" + encodeURIComponent(semester),
  );
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [failed, setFailed] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    setMessage("");
    try {
      await api(
        "/student-portal/meetings",
        "POST",
        Object.fromEntries(new FormData(form)),
      );
      setFailed(false);
      setMessage("Meeting request sent to your assigned advisor.");
      form.reset();
      retry();
    } catch (e) {
      setFailed(true);
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (!data) return <Status error={error} onRetry={retry} />;
  return (
    <>
      <section className="panel">
        <h2>Your academic advisor</h2>
        {data.advisor ? (
          <>
            <h3>{data.advisor.name}</h3>
            <p>{data.advisor.designation}</p>
            <a href={"mailto:" + data.advisor.email}>{data.advisor.email}</a>
          </>
        ) : (
          <Status>
            No advisor has been assigned. Contact the academic office or
            helpdesk.
          </Status>
        )}
      </section>
      {data.advisor && (
        <form className="panel portal-form" onSubmit={submit}>
          <h2>Request an advisor meeting</h2>
          <label>
            Preferred date and time (Asia/Dhaka)
            <input name="requested_at" type="datetime-local" required />
          </label>
          <label>
            Subject
            <input name="subject" required maxLength={140} />
          </label>
          <label>
            What would you like to discuss?
            <textarea name="message" required maxLength={2000} rows={4} />
          </label>
          {message && (
            <Status error={failed ? message : undefined}>{message}</Status>
          )}
          <button className="primary" disabled={busy}>
            {busy ? "Sending…" : "Send meeting request"}
          </button>
        </form>
      )}
      <section className="panel">
        <h2>Meeting requests</h2>
        {!data.meetings.length ? (
          <Status>No meeting requests yet.</Status>
        ) : (
          <div className="record-list">
            {data.meetings.map((meeting) => (
              <article key={meeting.id}>
                <div className="record-heading">
                  <strong>{meeting.subject}</strong>
                  <span className="status-pill">{meeting.status}</span>
                </div>
                <p className="muted">
                  {meeting.requested_at?.replace("T", " ")} · Asia/Dhaka
                </p>
                <p>{meeting.message}</p>
                {meeting.review_note && (
                  <p>
                    <b>Advisor response:</b> {meeting.review_note}
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
      <section className="panel">
        <h2>Course approval status</h2>
        {!data.approvals.length ? (
          <Status>No course approval records yet.</Status>
        ) : (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Course</th>
                  <th>Semester</th>
                  <th>Section</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.approvals.map((item, index) => (
                  <tr key={index}>
                    <td>{item.code}</td>
                    <td>{item.semester}</td>
                    <td>{item.section}</td>
                    <td>
                      <span className="status-pill">{item.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p>
          <a href="#/student/enrollment">
            Open enrollment and registration history →
          </a>
        </p>
      </section>
      <section className="panel">
        <h2>Advisor assignment history</h2>
        {data.history.length ? (
          <ul>
            {data.history.map((assignment, index) => (
              <li key={index}>
                {assignment.advisor_name} · Effective {assignment.effective}
              </li>
            ))}
          </ul>
        ) : (
          <Status>No earlier advisor assignments are recorded.</Status>
        )}
      </section>
    </>
  );
}
