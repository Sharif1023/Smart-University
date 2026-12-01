import { Status, useLoad } from "@/shared";
import {
  ManagementForm,
  SelectRecord,
  strings,
  type Option,
} from "@/portals/shared/components/ManagementControls";

export function EmailManagement({ students }: { students: Option[] }) {
  const { data, error, retry } = useLoad<{
    recovery_url: string | null;
    instructions: string | null;
  }>("/student-portal/admin/email-policy");
  return (
    <section>
      {!data ? (
        <Status error={error} onRetry={retry} />
      ) : (
        <ManagementForm
          key={JSON.stringify(data)}
          title="Publish approved university email recovery instructions"
          endpoint="/student-portal/admin/email-policy"
          method="PUT"
          transform={strings}
          saved={retry}
        >
          <label>
            Approved provider recovery URL (optional)
            <input
              name="recovery_url"
              type="url"
              pattern="https://.*"
              defaultValue={data.recovery_url ?? ""}
              maxLength={1200}
            />
          </label>
          <label>
            Recovery instructions
            <textarea
              name="instructions"
              required
              maxLength={3000}
              defaultValue={data.instructions ?? ""}
              rows={4}
            />
          </label>
        </ManagementForm>
      )}
      <ManagementForm
        title="Assign or update a university email account"
        endpoint={(values) =>
          "/student-portal/admin/student-email/" + values.get("student")
        }
        method="PUT"
        transform={strings}
      >
        <SelectRecord name="student" title="Student" options={students} />
        <label>
          Institutional email
          <input type="email" name="address" required maxLength={180} />
        </label>
        <label>
          Account status
          <select name="status">
            <option>Active</option>
            <option>Pending</option>
            <option>Suspended</option>
          </select>
        </label>
      </ManagementForm>
    </section>
  );
}
