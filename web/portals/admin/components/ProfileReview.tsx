import { Status, useLoad } from "@/shared";
import { ManagementForm, strings } from "@/portals/shared/components/ManagementControls";

export function ProfileReview() {
  const { data, error, retry } = useLoad<
    {
      id: number;
      student_name: string;
      changes: Record<string, string>;
      reason: string;
      status: string;
      review_note: string | null;
    }[]
  >("/student-portal/profile-requests");
  return (
    <section className="panel">
      <h2>Profile correction reviews</h2>
      {!data ? (
        <Status error={error} onRetry={retry} />
      ) : !data.length ? (
        <Status>No profile correction requests.</Status>
      ) : (
        <div className="record-list">
          {data.map((request) => (
            <article key={request.id}>
              <div className="record-heading">
                <strong>
                  {request.student_name} · Request #{request.id}
                </strong>
                <span className="status-pill">{request.status}</span>
              </div>
              <dl>
                {Object.entries(request.changes).map(([key, value]) => (
                  <div key={key}>
                    <dt>{key.replaceAll("_", " ")}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              <p>{request.reason}</p>
              {request.status === "Pending" ? (
                <ManagementForm
                  title="Review this correction"
                  endpoint={
                    "/student-portal/profile-requests/" +
                    request.id +
                    "/decision"
                  }
                  transform={strings}
                  saved={retry}
                >
                  <label>
                    Decision
                    <select name="decision" required>
                      <option>Approved</option>
                      <option>Rejected</option>
                    </select>
                  </label>
                  <label>
                    Review note
                    <textarea name="note" required maxLength={1000} />
                  </label>
                </ManagementForm>
              ) : (
                <p>{request.review_note}</p>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
