import { useSemesterId, useLoad, Status } from "@/shared";

export function AdmitCardStatus() {
  const semester = useSemesterId();
  const { data, error, retry } = useLoad<{
    approved: boolean;
    exam_count: number;
    message: string;
  }>(
    "/student-services/admit-card-status?semester=" +
      encodeURIComponent(semester),
  );
  if (!semester)
    return <Status>Select a semester to see admit-card availability.</Status>;
  if (!data) return <Status error={error} onRetry={retry} />;
  return (
    <section className="panel">
      <h2>Admit-card availability</h2>
      <span className="status-pill">
        {data.approved
          ? "University approval recorded"
          : "Awaiting university approval"}
      </span>
      <p>{data.message}</p>
    </section>
  );
}
