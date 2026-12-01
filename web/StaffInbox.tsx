import { useEffect, useState, type FormEvent } from "react";
import { api, Status, useLoad, type User } from "./shared";
import "./staff-inbox.css";

type Field = { key: string; label: string; type: "textarea" | "select"; required?: boolean; maxLength?: number; choices?: { id: string | number; label: string }[] };
type InboxAction = { key: string; label: string; endpoint: string; method: string; body: Record<string, unknown>; fields: Field[] };
type InboxItem = { id: string | number; student: { id: number; name: string; student_no: string }; semester: { id: number; name: string } | null; title: string; description: string; status: string; created_at: string | null; details: Record<string, string | number | null>; actions: InboxAction[]; href?: string; download_url?: string };
type InboxGroup = { key: string; title: string; count: number; items: InboxItem[]; href?: string };
type InboxData = { role: string; semesters: { id: number; name: string; code?: string; semester_number?: number }[]; groups: InboxGroup[]; summary: { total: number; [key: string]: number } };

function ReviewForm({ item, action, saved, close }: { item: InboxItem; action: InboxAction; saved: (message: string) => void; close: () => void }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    const values = new FormData(event.currentTarget), body = { ...action.body };
    for (const field of action.fields) body[field.key] = String(values.get(field.key) ?? "");
    try {
      await api(action.endpoint, action.method, body);
      saved(action.label + " completed for " + item.student.name + ".");
    } catch (cause) { setError((cause as Error).message); }
    finally { setBusy(false); }
  }
  return <form className="staff-review-form" onSubmit={submit}>
    <h3>{action.label}</h3>
    <fieldset disabled={busy}>{action.fields.map((field) => {
      const controlId = "review-" + item.id + "-" + action.key + "-" + field.key;
      return <div className="staff-review-field" key={field.key}><label htmlFor={controlId}>{field.label}</label>{field.type === "select" ? <select id={controlId} name={field.key} required={field.required} defaultValue=""><option value="">Choose an option</option>{field.choices?.map((choice) => <option key={choice.id} value={choice.id}>{choice.label}</option>)}</select> : <textarea id={controlId} name={field.key} required={field.required} maxLength={field.maxLength ?? 500} rows={3} />}</div>;
    })}<div className="staff-review-actions"><button className="primary" disabled={busy}>{busy ? "Saving…" : "Confirm " + action.label}</button><button type="button" disabled={busy} onClick={close}>Cancel</button></div></fieldset>
    {error && <Status error={error} />}
  </form>;
}

export function StudentWorkLink({ admin = false }: { admin?: boolean }) {
  return <section className="panel staff-work-entry"><div><h2>Student Requests</h2><p>Review student requests and keep their records up to date.</p></div><div><a className="button-link primary" href="#/staff-work">Open student requests →</a>{admin && <a className="button-link" href="#/students">Add or manage students →</a>}</div></section>;
}

export default function StaffInbox({ user, studentId }: { user: User; studentId?: string }) {
  const [semester, setSemester] = useState("all"), [groupKey, setGroupKey] = useState(""), [query, setQuery] = useState(""), [page, setPage] = useState(0), [review, setReview] = useState<{ group: string; item: string | number; action: string } | null>(null), [message, setMessage] = useState("");
  const parameters = new URLSearchParams({ semester });
  if (studentId) parameters.set("student", studentId);
  const { data, error, retry } = useLoad<InboxData>("/staff-inbox?" + parameters);
  useEffect(() => { setPage(0); setReview(null); }, [groupKey, query, semester, studentId]);
  useEffect(() => { if (data && !data.groups.some((group) => group.key === groupKey)) setGroupKey(data.groups.find((group) => group.count > 0)?.key ?? data.groups[0]?.key ?? ""); }, [data, groupKey]);
  const group = data?.groups.find((item) => item.key === groupKey);
  const rows = group?.items.filter((item) => [item.title, item.description, item.student.name, item.student.student_no, ...Object.values(item.details)].join(" ").toLowerCase().includes(query.toLowerCase())) ?? [];
  useEffect(() => { if (data) setPage((current) => Math.min(current, Math.max(0, Math.ceil(rows.length / 10) - 1))); }, [data, rows.length]);
  function saved(text: string) { setMessage(text); setReview(null); retry(); }
  return <div className="staff-inbox">
    <header className="staff-inbox-heading"><div><h1>Student Requests</h1><p>Review the student requests assigned to your role.</p></div><button type="button" onClick={() => { setReview(null); retry(); }}>Refresh requests</button></header>
    {studentId && <p className="staff-filter-note">Showing requests for one student. <a href="#/staff-work">Show all students</a>{user.role === "ADMIN" && <> · <a href={"#/students?student=" + encodeURIComponent(studentId)}>Open student record</a></>}</p>}
    {message && <Status>{message}</Status>}
    {!data ? <Status error={error} onRetry={retry} /> : <>
      <div className="staff-inbox-filters"><label htmlFor="request-semester">Request semester</label><select id="request-semester" value={semester} onChange={(event) => setSemester(event.target.value)}><option value="all">All semesters</option>{data.semesters.map((term) => <option key={term.id} value={term.id}>{term.name}{term.code && term.code !== term.name ? " · " + term.code : ""}</option>)}</select><label htmlFor="request-search">Search requests</label><input id="request-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Student name, ID, course or request" /></div>
      <nav className="staff-inbox-groups" aria-label="Request categories">{data.groups.map((item) => <button type="button" key={item.key} aria-pressed={item.key === groupKey} onClick={() => setGroupKey(item.key)}>{item.title}<span>{item.count}</span></button>)}</nav>
      {!data.groups.length ? <Status>No student requests are waiting for your role.</Status> : <section className="staff-inbox-list"><div className="staff-inbox-list-heading"><h2>{group?.title}</h2><span>{rows.length} requests{query ? " matching your search" : ""}</span></div>{group?.href && <p><a href={group.href}>Open management workspace →</a></p>}
        {!rows.length ? <Status>{query ? "No requests match your search." : "No requests are waiting in this category."}</Status> : rows.slice(page * 10, page * 10 + 10).map((item) => {
          const selected = review?.group === groupKey && review.item === item.id ? item.actions.find((action) => action.key === review.action) : undefined;
          return <article className="staff-request" key={item.id}><header><div><h3>{item.title}</h3><p><strong>{item.student.name}</strong> · {item.student.student_no}{item.semester ? " · " + item.semester.name : ""}</p></div><span className="status-pill">{item.status}</span></header>
            {item.created_at && <small className="staff-request-date">Requested: {item.created_at.slice(0, 16).replace("T", " ")}</small>}
            <p className="staff-request-description">{item.description}</p>
            <dl>{Object.entries(item.details).filter(([, value]) => value !== null && value !== "").map(([label, value]) => <div key={label}><dt>{label.replaceAll("_", " ")}</dt><dd>{value}</dd></div>)}</dl>
            <div className="staff-request-actions">{item.actions.map((action) => <button type="button" key={action.key} className={/approve|accept|verify|assign/i.test(action.key) ? "primary" : ""} onClick={() => setReview({ group: groupKey, item: item.id, action: action.key })}>{action.label}</button>)}{item.download_url && <a href={item.download_url}>Download submitted PDF</a>}{item.href && <a href={item.href}>Open related records →</a>}{user.role === "ADMIN" && <a href={"#/students?student=" + item.student.id}>Student record →</a>}</div>
            {selected && <ReviewForm key={String(item.id) + selected.key} item={item} action={selected} saved={saved} close={() => setReview(null)} />}
          </article>;
        })}
        {rows.length > 10 && <div className="staff-inbox-pagination"><button type="button" disabled={page === 0} onClick={() => setPage((value) => value - 1)}>Previous</button><span>{page * 10 + 1}–{Math.min((page + 1) * 10, rows.length)} of {rows.length}</span><button type="button" disabled={(page + 1) * 10 >= rows.length} onClick={() => setPage((value) => value + 1)}>Next</button></div>}
      </section>}
    </>}
  </div>;
}
