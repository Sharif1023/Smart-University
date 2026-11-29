import { useState, type ReactNode } from "react";
import type { Grid, Workspace } from "./Operations";
import { Status, useLoad, useSemesterId } from "./shared";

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
  return <span className={"student-status " + (/approved|paid|published|present|completed|read|active|valid/.test(status) && !/unpaid|unread|inactive/.test(status) ? "positive" : /failed|rejected|absent|overdue|dropped|cancelled/.test(status) ? "negative" : "neutral")}>{children || "Awaiting update"}</span>;
}
const fieldLabels: Record<string, string> = {
  code: "Course", course_name: "Course", semester: "Semester", section: "Section", instructor: "Teacher", student_name: "Student", reg: "Course registration", amount: "Amount", balance: "Due", due: "Due date", issued: "Issued", reference: "Payment reference", recorded: "Recorded", method: "Payment method", kind: "Type", publication: "Result status", letter: "Grade", grade_points: "Grade points", mark: "Marks", assessment: "Coursework", exam: "Exam", weight: "Coursework weight", attendance: "Attendance", time: "Time", room_name: "Room", starts_at: "Starts", ends_at: "Ends", exam_date: "Exam date", exam_type: "Exam", created_at: "Submitted", created: "Date", updated_at: "Updated", requested_at: "Requested", review_note: "Staff response", review_reason: "Response", requested_status: "Requested correction", read_status: "Read status", body: "Details", description: "Details", subject: "Subject", reply_count: "Replies", filename: "Attachment", loan_status: "Loan status", fine_bdt: "Fine", current_due: "Current due date", requested_due: "Requested due date", accession: "Copy", author: "Author", authors: "Authors", copies: "Copies", available: "Available", status: "Status", state: "Status", held_classes: "Held classes", present: "Present", absent: "Absent", percentage: "Attendance", minimum: "Required grade", required_code: "Prerequisite", comment_text: "Review note", purpose: "Purpose", document_type: "Document", requested: "Requested", message: "Message", seen: "Read", academic: "Academic updates", finance: "Payment updates", library: "Library updates", notices: "University notices", guardian_name: "Guardian", guardian_phone: "Guardian phone", starts: "From", ends: "Until", audience: "Audience", name: "Name", title: "Title", borrower: "Borrower", returned: "Returned", ticket: "Ticket", reason: "Reason", note: "Note", response: "Response", day: "Class date", session_status: "Class status", gpa: "Semester GPA", cgpa: "CGPA", earned: "Completed credits", attempted: "Attempted credits", remaining: "Remaining credits", advisor: "Advisor", student: "Student", maximum: "Maximum marks", category: "Category", previous_status: "Previously recorded", new_status: "Corrected to", effective: "Effective from",
};
const hiddenFields = new Set(["id", "reg", "offering", "student_name", "student", "borrower", "author_id", "invoice", "submission", "target", "term", "semester_id", "weight", "current_term", "academic", "finance", "library", "notices"]);
export function RecordCards({ grid, currency = "BDT" }: { grid: Grid; currency?: string }) {
  const [query, setQuery] = useState(""), [page, setPage] = useState(0);
  const rows = grid.items.filter((record) => Object.values(record).join(" ").toLowerCase().includes(query.toLowerCase()));
  const headingField = ["subject", "title", "code", "name", "message", "document_type", "reference"].find((field) => grid.columns.includes(field));
  const format = (key: string, value: string | number | null) => {
    if (value == null || value === "") return "Not available";
    if (["amount", "balance", "fine_bdt"].includes(key)) return money(value, currency);
    if (["attendance", "percentage"].includes(key)) return value + "%";
    if (key === "audience") return ({All:"University",Offering:"Course",Department:"Department",STUDENT:"Students"} as Record<string,string>)[String(value)] ?? value;
    if (key === "seen") return value ? "Read" : "Unread";
    if (/^\d{4}-\d\d-\d\d/.test(String(value))) return friendlyDate(value);
    return value;
  };
  return <section className="student-record-section">
    <header className="student-section-heading"><h2>{grid.title.replaceAll("BDT", currency).replace("Assessment and results", "Course results").replace("Attendance register", "Class attendance")}</h2>{grid.items.length > 4 && <input aria-label={"Search " + grid.title} type="search" placeholder="Search…" value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} />}</header>
    {!rows.length ? <div className="simple-empty"><Status>{query ? "No matching records." : "Nothing to show yet for this semester."}</Status></div> : <div className="student-record-list">{rows.slice(page * 8, page * 8 + 8).map((record, index) => {
      const statusKey = ["status", "state", "read_status", "publication", "loan_status"].find((key) => record[key]);
      return <article className="student-record-card" key={String(record.id ?? record.code ?? index) + index}>
        <div className="student-record-top"><h3>{headingField ? format(headingField, record[headingField]) : grid.title.replace(/s$/, "")}</h3>{statusKey && <StatusPill>{record[statusKey]}</StatusPill>}</div>
        <dl>{grid.columns.filter((key) => key !== headingField && key !== statusKey && !hiddenFields.has(key) && record[key] !== null && record[key] !== "").map((key) => <div key={key}><dt>{fieldLabels[key] ?? key.replaceAll("_", " ")}</dt><dd>{key === "filename" && record[key] ? <a href={"/api/v1/operations/notice-file/" + record.id}>Download attachment</a> : key === "url" && record[key] ? <a href={String(record[key])} target="_blank" rel="noreferrer">Open course material ↗</a> : format(key, record[key])}</dd></div>)}</dl>
      </article>;
    })}</div>}
    {rows.length > 8 && <div className="student-pagination"><button disabled={page === 0} onClick={() => setPage((value) => value - 1)}>Previous</button><span>{page * 8 + 1}–{Math.min((page + 1) * 8, rows.length)} of {rows.length}</span><button disabled={(page + 1) * 8 >= rows.length} onClick={() => setPage((value) => value + 1)}>Next</button></div>}
  </section>;
}
