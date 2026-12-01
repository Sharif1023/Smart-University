import { Status, useLoad } from "@/shared";
import {
  ManagementForm,
  SelectRecord,
  strings,
  type Option,
} from "@/portals/shared/components/ManagementControls";

export function EvaluationPeriods({ offerings }: { offerings: Option[] }) {
  const { data, error, retry } = useLoad<
    {
      id: number;
      code: string;
      section: string;
      semester: string;
      opens_at: string;
      closes_at: string;
    }[]
  >("/student-portal/admin/evaluation-periods");
  return (
    <section>
      <ManagementForm
        title="Configure a course evaluation period"
        endpoint="/student-portal/admin/evaluation-periods"
        transform={(values) => ({
          ...strings(values),
          offering: Number(values.get("offering")),
        })}
        saved={retry}
      >
        <SelectRecord
          name="offering"
          title="Course offering"
          options={offerings}
        />
        <label>
          Opens (Asia/Dhaka)
          <input name="opens_at" type="datetime-local" required />
        </label>
        <label>
          Closes (Asia/Dhaka)
          <input name="closes_at" type="datetime-local" required />
        </label>
        <p className="muted">
          One confidential response per eligible student. Submitted responses
          cannot be edited or read by teachers. Dates cannot change after
          responses exist.
        </p>
      </ManagementForm>
      <section className="panel">
        <h2>Configured evaluation periods</h2>
        {!data ? (
          <Status error={error} onRetry={retry} />
        ) : !data.length ? (
          <Status>No evaluation periods configured.</Status>
        ) : (
          <ul>
            {data.map((period) => (
              <li key={period.id}>
                {period.code} · {period.section} · {period.semester} —{" "}
                {period.opens_at} to {period.closes_at}
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}
