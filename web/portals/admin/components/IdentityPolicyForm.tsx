import { Status, useLoad } from "@/shared";
import { ManagementForm } from "@/portals/shared/components/ManagementControls";

type IdentityPolicy = {
  institution_name: string;
  identity_enabled: boolean;
  identity_fields: string[];
  identity_ttl_minutes: number;
};
export function IdentityPolicyForm() {
  const { data, error, retry } = useLoad<IdentityPolicy>(
    "/student-services/policy",
  );
  if (!data) return <Status error={error} onRetry={retry} />;
  return (
    <ManagementForm
      key={JSON.stringify(data)}
      title="Configure approved digital identity disclosure"
      endpoint="/student-services/policy"
      method="PUT"
      saved={retry}
      transform={(values) => ({
        institution_name: values.get("institution_name"),
        identity_enabled: values.get("identity_enabled") === "on",
        identity_fields: values.getAll("identity_fields"),
        identity_ttl_minutes: Number(values.get("identity_ttl_minutes")),
      })}
    >
      <label>
        University name
        <input
          name="institution_name"
          required
          maxLength={140}
          defaultValue={data.institution_name}
        />
      </label>
      <label>
        Verification validity (minutes)
        <input
          name="identity_ttl_minutes"
          type="number"
          min={1}
          max={1440}
          required
          defaultValue={data.identity_ttl_minutes}
        />
      </label>
      <fieldset>
        <legend>Approved fields shown to a QR verifier</legend>
        {[
          ["name", "Student display name"],
          ["student_no", "Institutional student ID"],
          ["program", "Program"],
          ["status", "Academic status"],
        ].map(([key, title]) => (
          <label className="check" key={key}>
            <input
              type="checkbox"
              name="identity_fields"
              value={key}
              defaultChecked={data.identity_fields?.includes(key)}
            />
            {title}
          </label>
        ))}
      </fieldset>
      <label className="check">
        <input
          type="checkbox"
          name="identity_enabled"
          defaultChecked={!!data.identity_enabled}
        />
        Enable student identity verification with these approved disclosure
        settings
      </label>
    </ManagementForm>
  );
}
