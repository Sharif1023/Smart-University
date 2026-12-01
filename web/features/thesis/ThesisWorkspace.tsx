import { useState, type FormEvent } from "react";
import { api, Status, useLoad, useSemesterId } from "@/shared";
import { DownloadButton } from "@/shared/components/DownloadButton";
import { friendlyDate, StatusPill } from "@/shared/components/RecordDisplay";

type Feedback = { id: number; author: string; note: string; created: string };
type Submission = { id: number; author: string; note: string; filename: string | null; created: string; has_document: boolean; download_url: string | null; feedback: Feedback[]; can_feedback: boolean };
type ThesisProject = { id: number; student_name: string; student_no: string; title: string; proposal: string; status: string; semester_id: number; semester: string; supervisor: number | null; supervisor_name: string | null; can_edit_proposal: boolean; can_submit: boolean; can_assign: boolean; submissions: Submission[] };
type ThesisData = { semester: { id: number; name: string } | null; projects: ThesisProject[]; supervisors: { id: number; name: string; email: string }[]; can_propose: boolean };

function ProposalForm({ project, semester, saved }: { project?: ThesisProject; semester: number; saved: () => void }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const button = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    setBusy(true); setError("");
    try {
      await api("/student-thesis/proposal", "POST", { title: values.get("title"), proposal: values.get("proposal"), semester: project?.semester_id ?? semester, submit: button?.value !== "draft" });
      saved();
    } catch (cause) { setError((cause as Error).message); }
    finally { setBusy(false); }
  }
  return <form className="panel portal-form" onSubmit={submit}>
    <h2>{project ? "Edit your thesis proposal" : "Start your thesis proposal"}</h2>
    <p className="student-helper">{project ? "Your thesis remains in " + project.semester + "." : "Your proposal will use the semester selected above."} Save a draft while you work, then submit it for supervisor assignment.</p>
    <fieldset disabled={busy}>
      <label htmlFor={"thesis-title-" + (project?.id ?? "new")}>Topic title</label><input id={"thesis-title-" + (project?.id ?? "new")} name="title" required maxLength={160} defaultValue={project?.title ?? ""} />
      <label htmlFor={"thesis-proposal-" + (project?.id ?? "new")}>Proposal</label><textarea id={"thesis-proposal-" + (project?.id ?? "new")} name="proposal" required maxLength={5000} rows={6} defaultValue={project?.proposal ?? ""} placeholder="Describe your topic, objectives and planned work." />
      <div className="inline-actions"><button name="action" value="draft">{busy ? "Saving…" : "Save draft"}</button><button className="primary" name="action" value="submit">Submit proposal</button></div>
    </fieldset>
    {error && <Status error={error} />}
  </form>;
}

function SubmissionForm({ project, saved }: { project: ThesisProject; saved: () => void }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget), file = values.get("document");
    setBusy(true); setError("");
    try {
      if (!(file instanceof File) || !file.size || file.size > 1048576 || !file.name.toLowerCase().endsWith(".pdf")) throw Error("Choose a PDF file up to 1 MiB.");
      const data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(",")[1]);
        reader.onerror = () => reject(Error("The selected PDF could not be read."));
        reader.readAsDataURL(file);
      });
      await api("/student-thesis/" + project.id + "/submissions", "POST", { note: values.get("note"), document: { name: file.name, data } });
      saved();
    } catch (cause) { setError((cause as Error).message); }
    finally { setBusy(false); }
  }
  return <form className="panel portal-form" onSubmit={submit}>
    <h2>Send work to your supervisor</h2>
    <fieldset disabled={busy}>
      <label>Submission note<textarea name="note" required maxLength={2000} rows={3} placeholder="Describe the work you are submitting or the changes you made." /></label>
      <label>Thesis document (PDF, up to 1 MiB)<input type="file" name="document" required accept="application/pdf,.pdf" /></label>
      <button className="primary">{busy ? "Uploading…" : "Submit PDF for feedback"}</button>
    </fieldset>
    {error && <Status error={error} />}
  </form>;
}

function AssignmentForm({ project, supervisors, saved }: { project: ThesisProject; supervisors: ThesisData["supervisors"]; saved: () => void }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  async function assign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    try { await api("/student-thesis/" + project.id + "/assignment", "POST", { supervisor: Number(new FormData(event.currentTarget).get("supervisor")) }); saved(); }
    catch (cause) { setError((cause as Error).message); }
    finally { setBusy(false); }
  }
  return <form className="portal-form" onSubmit={assign}><fieldset disabled={busy}>
    <label htmlFor={"thesis-supervisor-" + project.id}>Supervisor</label><select id={"thesis-supervisor-" + project.id} name="supervisor" required defaultValue={project.supervisor ?? ""}><option value="">Choose a supervisor</option>{supervisors.map((person) => <option value={person.id} key={person.id}>{person.name} · {person.email}</option>)}</select>
    <button className="primary">{busy ? "Saving…" : project.supervisor ? "Update supervisor" : "Assign supervisor"}</button>
  </fieldset>{error && <Status error={error} />}</form>;
}

function FeedbackForm({ submission, saved }: { submission: Submission; saved: () => void }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    try { await api("/student-thesis/submissions/" + submission.id + "/feedback", "POST", { note: new FormData(event.currentTarget).get("note") }); saved(); }
    catch (cause) { setError((cause as Error).message); }
    finally { setBusy(false); }
  }
  return <form className="portal-form" onSubmit={submit}><fieldset disabled={busy}>
    <label>Feedback for the student<textarea name="note" required maxLength={4000} rows={3} /></label>
    <button className="primary">{busy ? "Sending…" : "Send supervisor feedback"}</button>
  </fieldset>{error && <Status error={error} />}</form>;
}

export default function ThesisWorkspace({ student = false }: { student?: boolean }) {
  const semester = useSemesterId(), [query, setQuery] = useState("");
  const { data, error, retry } = useLoad<ThesisData>("/student-thesis" + (semester ? "?semester=" + encodeURIComponent(semester) : ""));
  if (!data) return <Status error={error} onRetry={retry} />;
  const projects = data.projects.filter((project) => (project.title + " " + project.student_name + " " + project.student_no).toLowerCase().includes(query.toLowerCase()));
  return <>
    {student && <p className="student-helper">1. Submit your topic → 2. Receive your supervisor assignment → 3. Upload your work and read feedback.</p>}
    {student && data.can_propose && data.semester && <ProposalForm semester={data.semester.id} saved={retry} />}
    {!student && <label className="search-field">Search thesis records<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Student ID, name or thesis title" /></label>}
    {!projects.length && <div className="simple-empty"><h2>{student ? "No thesis record yet" : "No thesis records in this view"}</h2><p>{student ? data.can_propose ? "Use the proposal form above to get started." : "Contact your academic office about your thesis registration." : "Try a different semester or search."}</p></div>}
    {projects.map((project) => <section className="thesis-project" key={project.id}>
      <section className="simple-panel"><div className="student-record-top"><h2>{project.title}</h2><StatusPill>{project.status}</StatusPill></div>
        {!student && <p><strong>{project.student_name}</strong> · {project.student_no}</p>}
        <dl><div><dt>Semester</dt><dd>{project.semester}</dd></div><div><dt>Supervisor</dt><dd>{project.supervisor_name || "Awaiting assignment by the academic office"}</dd></div></dl>
        <details className="student-details"><summary>Read {student ? "your " : ""}proposal</summary><p className="preserve-lines">{project.proposal}</p></details>
        {project.can_assign && <AssignmentForm project={project} supervisors={data.supervisors} saved={retry} />}
        {student && !project.can_submit && !project.can_edit_proposal && !project.supervisor && <p className="student-helper">Your submitted proposal is waiting for a supervisor assignment. You can upload your work after assignment.</p>}
      </section>
      {student && project.can_edit_proposal && <ProposalForm key={project.id + project.status} project={project} semester={project.semester_id} saved={retry} />}
      {student && project.can_submit && <SubmissionForm project={project} saved={retry} />}
      <section className="simple-panel"><h2>Submissions & supervisor feedback</h2>
        {!project.submissions.length ? <Status>No thesis documents submitted yet.</Status> : <div className="student-record-list">{project.submissions.map((submission) => <article className="student-record-card" key={submission.id}>
          <div className="student-record-top"><h3>{submission.filename || "Submission #" + submission.id}</h3><span>{friendlyDate(submission.created)}</span></div>
          <p className="preserve-lines">{submission.note}</p><p className="muted">Submitted by {submission.author}</p>
          {submission.has_document && submission.download_url && <DownloadButton path={submission.download_url.replace(/^\/api\/v1/, "")} filename={submission.filename || "thesis-submission.pdf"}>Download submitted PDF</DownloadButton>}
          <div className="thesis-feedback"><h4>Supervisor feedback</h4>{submission.feedback.length ? submission.feedback.map((feedback) => <div key={feedback.id}><p className="preserve-lines">{feedback.note}</p><small>{feedback.author} · {friendlyDate(feedback.created)}</small></div>) : <p className="muted">Awaiting supervisor feedback.</p>}</div>
          {submission.can_feedback && <FeedbackForm submission={submission} saved={retry} />}
        </article>)}</div>}
      </section>
    </section>)}
  </>;
}
