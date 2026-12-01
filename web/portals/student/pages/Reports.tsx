import { AdmitCardStatus } from "@/portals/student/components/AdmitCardStatus";
import { useSemesterId, useLoad, setSemesterId, Status } from "@/shared";
import { useState, useRef, useEffect, type FormEvent } from "react";
import { type SemesterOption, semesterLabel } from "@/portals/student/components/SemesterControls";
import { DownloadButton } from "@/shared/components/DownloadButton";
import { RecordsModule } from "@/portals/student/components/ServiceRecords";

export function Reports() {
  const semester = useSemesterId();
  const [kind, setKind] = useState(""), [offering, setOffering] = useState(""), [busy, setBusy] = useState(false), [message, setMessage] = useState(""), [preview, setPreview] = useState("");
  const frame = useRef<HTMLIFrameElement>(null);
  const reportRequest = useRef(0);
  const { data: terms } = useLoad<{ semesters: SemesterOption[] }>("/operations/semesters");
  const { data: records, error: recordsError, retry: retryRecords } = useLoad<{ semester_results: { offering: number; code: string; title: string }[] }>("/student-services/academic-records?semester=" + encodeURIComponent(semester));
  const reportTypes = [
    ["enrollment", "Enrollment Form (Semester Wise)"], ["transcript-session", "Transcript (Semester Wise)"],
    ["history-full", "History (Full)"], ["history-passed", "History (Only Passed)"], ["history-failed", "History (Only Failed)"],
    ["transcript-full", "Transcript (Full)"], ["payment-status", "Payment Status (Semester Wise)"],
    ["new-enrollment", "New Enrollment Request Form"], ["admit-card", "Admit Card"],
    ["gradesheet", "Semester Gradesheet"], ["course-gradesheet", "Course Gradesheet"],
  ];
  const fullHistory = ["history-full", "history-passed", "history-failed", "transcript-full"].includes(kind);
  const reportKind = kind.startsWith("transcript-") ? "transcript" : kind;
  const params = new URLSearchParams();
  if (!fullHistory && semester) params.set("semester", semester);
  if (kind === "course-gradesheet" && offering) params.set("offering", offering);
  const reportPath = "/student-services/reports/" + reportKind + (params.size ? "?" + params : "");
  const reportTitle = reportTypes.find(([key]) => key === kind)?.[1] ?? "Academic report";
  useEffect(() => { setPreview(""); setMessage(""); setOffering(""); }, [kind, semester]);
  useEffect(() => {reportRequest.current++; setBusy(false); return () => {reportRequest.current++;};}, [kind, semester, offering]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  async function view(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const request = ++reportRequest.current; setBusy(true); setMessage(""); setPreview("");
    try {
      const response = await fetch("/api/v1" + reportPath, { headers: { Accept: "application/pdf" } });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        if (response.status === 401) window.dispatchEvent(new Event("signed-out"));
        throw Error(result.error?.message || "The report could not be prepared.");
      }
      const bytes = await response.arrayBuffer();
      if (reportRequest.current !== request) return;
      if (new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-") throw Error("The server did not return a PDF report.");
      setPreview(URL.createObjectURL(new Blob([bytes], { type: "application/pdf" })));
    } catch (error) { if (reportRequest.current === request) setMessage((error as Error).message); }
    finally { if (reportRequest.current === request) setBusy(false); }
  }
  return (
    <>
      <div className="portal-tabs"><span className="active">Reports</span><span>Select Parameters &amp; View</span></div>
      <form className="portal-form" onSubmit={view}>
        <div className="portal-form-row"><label htmlFor="student-report-type">Report Type</label>
          <select id="student-report-type" value={kind} required onChange={(event) => setKind(event.target.value)}><option value="">Select report type</option>{reportTypes.map(([key, title]) => <option value={key} key={key}>{title}</option>)}</select>
        </div>
        {kind && <>
          {fullHistory ? <p className="portal-notice">This report includes your published academic history across all semesters.</p> : <div className="portal-form-row"><label htmlFor="student-report-semester">Semester</label>
            <select id="student-report-semester" value={semester} required onChange={(event) => setSemesterId(event.target.value)}><option value="">Select semester</option>{terms?.semesters.map((term) => <option key={term.id} value={term.id}>{semesterLabel(term)}</option>)}</select>
          </div>}
          {kind === "course-gradesheet" && <div className="portal-form-row"><label htmlFor="student-report-course">Course</label>
            <select id="student-report-course" value={offering} required onChange={(event) => {setOffering(event.target.value); setPreview("");}}><option value="">Select a published course result</option>{records?.semester_results.map((course) => <option value={course.offering} key={course.offering}>{course.code} · {course.title}</option>)}</select>
          </div>}
          {kind === "course-gradesheet" && recordsError && <Status error={recordsError} onRetry={retryRecords} />}
          {kind === "course-gradesheet" && records && !records.semester_results.length && <Status>No published course results are available for this semester.</Status>}
          {kind === "new-enrollment" && <p className="portal-notice">Shows your pending and approved course requests. Pending courses still require advisor approval.</p>}
          {kind === "admit-card" && <AdmitCardStatus />}
          {message && <Status error={message} />}
          <div className="portal-actions"><button className="primary" disabled={busy || (!fullHistory && !semester) || (kind === "course-gradesheet" && !offering)}>{busy ? "Preparing report…" : "View report"}</button></div>
        </>}
      </form>
      {preview && <section className="report-preview"><h2>{reportTitle}</h2><div className="portal-actions"><DownloadButton path={reportPath} filename={reportKind + ".pdf"}>Download PDF</DownloadButton><button type="button" onClick={() => {frame.current?.contentWindow?.focus(); frame.current?.contentWindow?.print();}}>Print report</button><a href={preview} target="_blank" rel="noreferrer">Open PDF in a new tab</a></div><iframe ref={frame} src={preview} title={reportTitle + " PDF preview"} /></section>}
      <RecordsModule moduleKey="reports" />
    </>
  );
}
