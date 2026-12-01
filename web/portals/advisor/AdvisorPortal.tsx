import { Status, useLoad, type User } from "@/shared";
import {
  ManagementForm,
  ManagementHeading,
  strings,
} from "@/portals/shared/components/ManagementControls";
import { useManagementWorkspace } from "@/portals/shared/hooks/useManagementWorkspace";

export function MeetingReview() {
  const { data, error, retry } = useLoad<{
    meetings: {
      id: number;
      student_name: string;
      advisor_name: string;
      requested_at: string;
      subject: string;
      message: string;
      status: string;
      review_note: string | null;
    }[];
  }>("/student-portal/advising");
  return (
    <section className="panel">
      <h2>Advising meeting requests</h2>
      {!data ? (
        <Status error={error} onRetry={retry} />
      ) : !data.meetings.length ? (
        <Status>No assigned meeting requests.</Status>
      ) : (
        <div className="record-list">
          {data.meetings.map((meeting) => (
            <article key={meeting.id}>
              <div className="record-heading">
                <strong>
                  {meeting.student_name} · {meeting.subject}
                </strong>
                <span className="status-pill">{meeting.status}</span>
              </div>
              <p>
                {meeting.requested_at?.replace("T", " ")} · Asia/Dhaka ·{" "}
                {meeting.advisor_name}
              </p>
              <p>{meeting.message}</p>
              {["Pending", "Accepted"].includes(meeting.status) ? (
                <ManagementForm
                  title="Review meeting request"
                  endpoint={
                    "/student-portal/meetings/" + meeting.id + "/decision"
                  }
                  transform={strings}
                  saved={retry}
                >
                  <label>
                    Decision
                    <select name="decision" required>
                      {(meeting.status === "Pending"
                        ? ["Accepted", "Rejected"]
                        : ["Completed"]
                      ).map((decision) => (
                        <option key={decision}>{decision}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Response to student
                    <textarea name="note" maxLength={1000} />
                  </label>
                </ManagementForm>
              ) : (
                <p>{meeting.review_note}</p>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export default function AdvisorPortal({ user }: { user: User }) {
  const { data, error, retry } = useManagementWorkspace(user);
  return (
    <>
      <ManagementHeading tabs={["Reviews"]} active="Reviews" />
      {!data ? (
        <Status error={error} onRetry={retry} />
      ) : (
        <>
          <p>
            <a href="#/services/Registration">
              Review course enrollment requests →
            </a>
          </p>
          <MeetingReview />
        </>
      )}
    </>
  );
}
