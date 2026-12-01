import {
  ManagementForm,
  SelectRecord,
  type Option,
} from "@/portals/shared/components/ManagementControls";

export function AdmitCardApproval({
  students,
  semester,
}: {
  students: Option[];
  semester: string;
}) {
  return (
    <ManagementForm
      title="Record admit-card approval or revoke permission"
      endpoint="/student-services/admit-card-permissions"
      method="PUT"
      transform={(values) => ({
        student: Number(values.get("student")),
        semester: Number(semester),
        approved: values.get("approved") === "on",
        note: values.get("note"),
      })}
    >
      <SelectRecord name="student" title="Student" options={students} />
      <p className="muted">
        This decision applies to the semester selected in the top bar.
      </p>
      <label className="check">
        <input type="checkbox" name="approved" />
        Approve admit-card download
      </label>
      <label>
        Decision reason
        <textarea name="note" required maxLength={1000} />
      </label>
    </ManagementForm>
  );
}
