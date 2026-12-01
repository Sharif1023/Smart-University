import { useLoad, Status } from "@/shared";

export type GraduationData = {
  configured: boolean;
  warning: string | null;
  curriculum: { name?: string; title?: string; version?: string } | null;
  requirements: {
    code: string;
    name: string;
    credits: number;
    minimum_points: number;
    required: boolean;
    status: string;
    points: number | null;
  }[];
  completed_credits: number | null;
  remaining_credits: number | null;
  in_progress: { code: string; course_name: string; credits: number }[];
  ready: boolean;
  pending_verification: boolean;
};

export function Graduation() {
  const { data, error, retry } = useLoad<GraduationData>(
    "/student-portal/graduation",
  );
  if (!data) return <Status error={error} onRetry={retry} />;
  return (
    <>
      {data.warning && <p className="semester-help">{data.warning}</p>}
      <section className="panel">
        <h2>Curriculum progress</h2>
        <p>
          {data.curriculum?.name ||
            data.curriculum?.title ||
            (data.curriculum?.version
              ? "Curriculum version: " + data.curriculum.version
              : "") ||
            "An approved curriculum has not been assigned."}
        </p>
        <div className="op-metrics">
          <div>
            <span>Completed credits</span>
            <strong>{data.completed_credits ?? "Pending curriculum"}</strong>
          </div>
          <div>
            <span>Remaining credits</span>
            <strong>{data.remaining_credits ?? "Pending curriculum"}</strong>
          </div>
          <div>
            <span>Graduation review</span>
            <strong className="metric-text">
              {data.pending_verification
                ? "Pending verification"
                : "Academic office review"}
            </strong>
          </div>
        </div>
        <p className="muted">
          This tracker summarizes published academic records. The university
          confirms all graduation requirements and clearance.
        </p>
      </section>
      <section className="panel">
        <h2>Curriculum requirements</h2>
        {!data.requirements.length ? (
          <Status>
            Requirement details will appear when an approved curriculum is
            configured.
          </Status>
        ) : (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Course</th>
                  <th>Credits</th>
                  <th>Requirement</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.requirements.map((requirement) => (
                  <tr key={requirement.code}>
                    <td>
                      <strong>{requirement.code}</strong>
                      <br />
                      {requirement.name}
                    </td>
                    <td>{requirement.credits}</td>
                    <td>{requirement.required ? "Required" : "Elective"}</td>
                    <td>
                      <span className="status-pill">{requirement.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section className="panel">
        <h2>In-progress courses</h2>
        {!data.in_progress.length ? (
          <Status>No approved courses are currently in progress.</Status>
        ) : (
          <ul>
            {data.in_progress.map((course) => (
              <li key={course.code}>
                {course.code} · {course.course_name} · {course.credits} credits
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
