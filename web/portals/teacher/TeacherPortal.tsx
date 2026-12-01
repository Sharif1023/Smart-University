import { useState } from "react";
import { Status, useLoad, useSemesterId, type User } from "@/shared";
import {
  ManagementForm,
  SelectRecord,
  ManagementHeading,
  type Option,
} from "@/portals/shared/components/ManagementControls";
import { useManagementWorkspace } from "@/portals/shared/hooks/useManagementWorkspace";

export function MaterialUpload({ offerings }: { offerings: Option[] }) {
  const [uploaded, setUploaded] = useState(0);
  const semester = useSemesterId();
  const { data, error, retry } = useLoad<
    { id: number; code: string; title: string; filename: string | null }[]
  >(
    "/student-services/materials?semester=" + encodeURIComponent(semester),
    uploaded,
  );
  return (
    <section>
      <ManagementForm
        title="Upload protected lesson material"
        endpoint="/student-services/materials"
        transform={async (values) => {
          const file = values.get("document");
          if (
            !(file instanceof File) ||
            !file.size ||
            file.size > 1048576 ||
            file.type !== "application/pdf"
          )
            throw Error("Choose a PDF file up to 1 MiB.");
          const data = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result).split(",")[1]);
            reader.onerror = () =>
              reject(Error("The selected file could not be read."));
            reader.readAsDataURL(file);
          });
          return {
            offering: Number(values.get("offering")),
            title: values.get("title"),
            kind: values.get("kind"),
            data,
          };
        }}
        saved={() => setUploaded((value) => value + 1)}
      >
        <SelectRecord
          name="offering"
          title="Course offering"
          options={offerings}
        />
        <label>
          Material title
          <input name="title" required maxLength={140} />
        </label>
        <label>
          Material type
          <select name="kind">
            <option>Syllabus</option>
            <option>Notes</option>
            <option>Material</option>
          </select>
        </label>
        <label>
          PDF file (up to 1 MiB)
          <input
            type="file"
            name="document"
            required
            accept="application/pdf"
          />
        </label>
        <p className="muted">
          Only students with approved enrollment in this offering can download
          the file.
        </p>
      </ManagementForm>
      <section className="panel">
        <h2>Shared lesson materials</h2>
        {!data ? (
          <Status error={error} onRetry={retry} />
        ) : !data.length ? (
          <Status>No materials shared in this semester.</Status>
        ) : (
          <ul>
            {data.map((material) => (
              <li key={material.id}>
                {material.code} · {material.title}
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}

export default function TeacherPortal({ user }: { user: User }) {
  const { data, error, retry, offerings } = useManagementWorkspace(user);
  return (
    <>
      <ManagementHeading tabs={["Materials"]} active="Materials" />
      {!data ? (
        <Status error={error} onRetry={retry} />
      ) : (
        <MaterialUpload offerings={offerings} />
      )}
    </>
  );
}
