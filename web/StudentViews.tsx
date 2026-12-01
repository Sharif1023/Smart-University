import { useState, type ReactNode } from "react";
import type { Grid, Workspace } from "./Operations";
import { api, Status, useLoad, useSemesterId } from "./shared";

export type StudentRecord = Record<string, string | number | null>;
export const recordsIn = (data: Workspace, group: string, title: string) => data.groups[group]?.tables.find((table) => table.title.startsWith(title))?.items ?? [];
export function useStudentWorkspace() {
  const semester = useSemesterId();
  return useLoad<Workspace>("/operations?semester=" + encodeURIComponent(semester));
}
export const money = (value: unknown, currency = "BDT") => currency + " " + Number(value ?? 0).toLocaleString("en-BD", { maximumFractionDigits: 2 });
export const shortTime = (value: unknown) => String(value ?? "").slice(0, 5);
export function friendlyDate(value: unknown) {
  const text = String(value ?? "");
  if (!text) return "Not scheduled";
  const date = new Date(text.slice(0, 10) + "T12:00:00Z");
  return Number.isNaN(date.getTime()) ? text : date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
export function StatusPill({ children }: { children: ReactNode }) {
  const status = String(children ?? "").toLowerCase();
  return <span className={"student-status " + (/approved|enrolled|paid|published|present|completed|read|active|valid/.test(status) && !/unpaid|unread|inactive|not enrolled/.test(status) ? "positive" : /failed|rejected|absent|overdue|dropped|cancelled/.test(status) ? "negative" : "neutral")}>{children || "Awaiting update"}</span>;
}
const fieldLabels: Record<string, string> = {
  code: "Course", course_name: "Course", semester: "Semester", section: "Section", instructor: "Teacher", student_name: "Student", reg: "Course registration", amount: "Amount", balance: "Due", due: "Due date", issued: "Issued", reference: "Payment reference", recorded: "Recorded", method: "Payment method", kind: "Type", publication: "Result status", letter: "Grade", grade_points: "Grade points", mark: "Marks", assessment: "Coursework", exam: "Exam", weight: "Coursework weight", attendance: "Attendance", time: "Time", room_name: "Room", starts_at: "Starts", ends_at: "Ends", exam_date: "Exam date", exam_type: "Exam", created_at: "Submitted", created: "Date", updated_at: "Updated", requested_at: "Requested", review_note: "Staff response", review_reason: "Response", requested_status: "Requested correction", read_status: "Read status", body: "Details", description: "Details", subject: "Subject", reply_count: "Replies", filename: "Attachment", loan_status: "Loan status", fine_bdt: "Fine", current_due: "Current due date", requested_due: "Requested due date", accession: "Copy", author: "Author", authors: "Authors", copies: "Copies", available: "Available", status: "Status", state: "Status", held_classes: "Held classes", present: "Present", absent: "Absent", percentage: "Attendance", minimum: "Required grade", required_code: "Prerequisite", comment_text: "Review note", purpose: "Purpose", document_type: "Document", requested: "Requested", message: "Message", seen: "Read", academic: "Academic updates", finance: "Payment updates", library: "Library updates", notices: "University notices", guardian_name: "Guardian", guardian_phone: "Guardian phone", starts: "From", ends: "Until", audience: "Audience", name: "Name", title: "Title", borrower: "Borrower", returned: "Returned", ticket: "Ticket", reason: "Reason", note: "Note", response: "Response", day: "Class date", session_status: "Class status", gpa: "Semester GPA", cgpa: "CGPA", earned: "Completed credits", attempted: "Attempted credits", remaining: "Remaining credits", advisor: "Advisor", student: "Student", maximum: "Maximum marks", category: "Category", previous_status: "Previously recorded", new_status: "Corrected to", effective: "Effective from",
};
const hiddenFields = new Set(["id", "reg", "offering", "student_name", "student", "borrower", "author_id", "invoice", "submission", "target", "term", "semester_id", "weight", "current_term", "academic", "finance", "library", "notices"]);
export function RecordCards({ grid, currency = "BDT", saved }: { grid: Grid; currency?: string; saved?: () => void }) {
  const semester = useSemesterId();
  const [busy, setBusy] = useState<number | null>(null), [actionError, setActionError] = useState("");
  const notice = grid.title === "Noticeboard", notification = grid.title === "My notifications";
  async function markRead(record: StudentRecord) {
    setBusy(Number(record.id)); setActionError("");
    try { await api("/operations/action/" + (notice ? "read" : "acknowledge"), "POST", { [notice ? "notice" : "notification"]: Number(record.id), _semester: semester }); saved?.(); }
    catch (error) { setActionError((error as Error).message); }
    finally { setBusy(null); }
  }
  const [query, setQuery] = useState(""), [page, setPage] = useState(0), [category, setCategory] = useState("");
  const rows = grid.items.filter((record) => Object.values(record).join(" ").toLowerCase().includes(query.toLowerCase()) && (!category || record.audience === category));
  const headingField = ["subject", "title", "code", "name", "message", "document_type", "reference"].find((field) => grid.columns.includes(field));
  const format = (key: string, value: string | number | null) => {
    if (value == null || value === "") return "Not available";
    if (["amount", "balance", "fine_bdt"].includes(key)) return money(value, currency);
    if (["attendance", "percentage"].includes(key)) return String(value).replace(/%$/, "") + "%";
    if (key === "audience") return ({All:"University",Offering:"Course",Department:"Department",STUDENT:"Students"} as Record<string,string>)[String(value)] ?? value;
    if (key === "seen") return value ? "Read" : "Unread";
    if (key === "required") return value ? "Required" : "Elective";
    if (/^\d{4}-\d\d-\d\d/.test(String(value))) return friendlyDate(value);
    return value;
  };
  const columns = grid.columns.filter((key) => !hiddenFields.has(key) && grid.items.some((record) => record[key] !== null && record[key] !== ""));
  const currentPage = Math.min(page, Math.max(0, Math.ceil(rows.length / 20) - 1));
  return <section className="portal-section">
    <header className="portal-toolbar"><h2>{grid.title.replaceAll("BDT", currency).replace("Assessment and results", "Course results").replace("Attendance register", "Class attendance")}</h2>{grid.items.length > 4 && <input aria-label={"Search " + grid.title} type="search" placeholder="Search records" value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} />}{grid.columns.includes("audience") && <select aria-label="Notice category" value={category} onChange={(event) => {setCategory(event.target.value); setPage(0);}}><option value="">All notices</option>{[...new Set(grid.items.map((record) => String(record.audience)))].map((value) => <option value={value} key={value}>{value === "All" ? "University" : value === "Offering" ? "Course" : value}</option>)}</select>}</header>
    {actionError && <Status error={actionError} />}
    {!rows.length ? <Status>{query ? "No matching records." : "Nothing to show yet for this semester."}</Status> : <div className="portal-table-wrap" tabIndex={0} role="region" aria-label={grid.title}><table className="portal-table"><thead><tr>{grid.title === "Support tickets" && <th>Ticket #</th>}{columns.map((key) => <th key={key} scope="col">{fieldLabels[key] ?? key.replaceAll("_", " ")}</th>)}{(notice || notification) && <th scope="col">Action</th>}</tr></thead><tbody>{rows.slice(currentPage * 20, currentPage * 20 + 20).map((record, index) => <tr key={String(record.id ?? record.code ?? index) + index}>
      {grid.title === "Support tickets" && <td>{record.id}</td>}
      {columns.map((key) => <td key={key}>{key === "filename" && record[key] ? <a href={"/api/v1/operations/notice-file/" + record.id}>Download attachment</a> : key === "url" && record[key] ? <a href={String(record[key])} target="_blank" rel="noreferrer">Open course material ↗</a> : ["status", "state", "read_status", "publication", "loan_status"].includes(key) ? <StatusPill>{format(key, record[key])}</StatusPill> : String(record[key] ?? "").length > 180 ? <details><summary>{key === headingField ? String(record[key]).slice(0, 80) : "Read " + (fieldLabels[key] ?? key).toLowerCase()}</summary><p className="preserve-lines">{format(key, record[key])}</p></details> : format(key, record[key])}</td>)}
      {(notice || notification) && <td>{record.id && (notice ? record.read_status === "Unread" : !record.seen) ? <button disabled={busy !== null} onClick={() => markRead(record)}>{busy === Number(record.id) ? "Saving…" : "Mark as read"}</button> : "Read"}</td>}
    </tr>)}</tbody></table></div>}
    {rows.length > 20 && <div className="student-pagination"><button disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>Previous</button><span>{currentPage * 20 + 1}–{Math.min((currentPage + 1) * 20, rows.length)} of {rows.length}</span><button disabled={(currentPage + 1) * 20 >= rows.length} onClick={() => setPage(currentPage + 1)}>Next</button></div>}
  </section>;
}
