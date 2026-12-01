import { useState, type FormEvent } from "react";
import { api, Status, useSemesterId, useLoad } from "@/shared";
import SemesterControls from "@/portals/student/components/SemesterControls";
import { SemesterNote } from "@/portals/student/components/SemesterNote";

export type Evaluation = {
  id: number;
  course: string;
  course_name: string;
  instructor: string;
  opens_at: string;
  closes_at: string;
  submitted: boolean;
  open: boolean;
  semester: string;
  section: string;
  credits: number;
};

export function EvaluationForm({
  evaluation,
  saved,
}: {
  evaluation: Evaluation;
  saved: () => void;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      await api("/student-portal/evaluations/" + evaluation.id, "POST", {
        teacher_rating: Number(values.get("teacher_rating")),
        course_rating: Number(values.get("course_rating")),
        comment: values.get("comment"),
      });
      saved();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel evaluation-card">
      <h2>
        {evaluation.course} · {evaluation.course_name}
      </h2>
      <p>{evaluation.instructor}</p>
      <p className="muted">
        Evaluation period: {evaluation.opens_at?.replace("T", " ")} —{" "}
        {evaluation.closes_at?.replace("T", " ")}
      </p>
      {evaluation.submitted ? (
        <Status>Feedback submitted. Thank you.</Status>
      ) : !evaluation.open ? (
        <Status>This evaluation period is closed.</Status>
      ) : (
        <form onSubmit={submit}>
          <div className="formgrid">
            {[
              ["teacher_rating", "Teacher feedback"],
              ["course_rating", "Course feedback"],
            ].map(([key, title]) => (
              <div key={key}>
                <label htmlFor={"evaluation-" + evaluation.id + "-" + key}>{title}</label>
                <select id={"evaluation-" + evaluation.id + "-" + key} name={key} required defaultValue="">
                  <option value="">Choose a rating</option>
                  {[
                    [1, "Very unsatisfied"],
                    [2, "Unsatisfied"],
                    [3, "Neutral"],
                    [4, "Satisfied"],
                    [5, "Very satisfied"],
                  ].map(([value, text]) => (
                    <option key={value} value={value}>
                      {value} — {text}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
          <label>
            Additional feedback (optional)
            <textarea name="comment" maxLength={2000} rows={4} />
          </label>
          <p className="muted">
            You can submit once. Teachers cannot view your individual response
            or identity.
          </p>
          {error && <Status error={error} />}
          <button className="primary" disabled={busy}>
            {busy ? "Submitting…" : "Submit confidential feedback"}
          </button>
        </form>
      )}
    </section>
  );
}

export function Evaluations() {
  const semester = useSemesterId();
  const [selected, setSelected] = useState<number | null>(null);
  const { data, error, retry } = useLoad<Evaluation[]>(
    "/student-portal/evaluations" +
      (semester ? "?semester=" + encodeURIComponent(semester) : ""),
  );
  if (!data) return <Status error={error} onRetry={retry} />;
  return (
    <>
      <SemesterControls showType={false} />
      <SemesterNote>
        Evaluation forms become available when the university opens a feedback
        period for your approved courses.
      </SemesterNote>
      {!data.length && (
        <Status>
          No evaluation periods have been opened for your courses in this
          semester.
        </Status>
      )}
      {!!data.length && <div className="table-scroll" tabIndex={0} role="region" aria-label="Course evaluations"><table className="classic-table"><thead><tr><th>Session</th><th>Course Code</th><th>Course Name</th><th>Section</th><th>Teacher</th><th>Status</th><th>Evaluation</th></tr></thead><tbody>{data.map((evaluation) => <tr key={evaluation.id}><td>{evaluation.semester}</td><td>{evaluation.course}</td><td>{evaluation.course_name}</td><td>{evaluation.section}</td><td>{evaluation.instructor}</td><td>{evaluation.submitted ? "Submitted" : evaluation.open ? "Open" : "Closed"}</td><td>{evaluation.submitted ? "Completed" : evaluation.open ? <button type="button" onClick={() => setSelected(selected === evaluation.id ? null : evaluation.id)}>{selected === evaluation.id ? "Close form" : "Evaluate"}</button> : "Unavailable"}</td></tr>)}</tbody></table></div>}
      {data.filter((evaluation) => evaluation.id === selected).map((evaluation) => (
        <EvaluationForm
          key={evaluation.id}
          evaluation={evaluation}
          saved={retry}
        />
      ))}
    </>
  );
}
