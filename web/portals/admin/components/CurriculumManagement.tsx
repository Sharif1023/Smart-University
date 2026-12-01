import { useEffect, useState, type ReactNode } from "react";
import { api, Status, useLoad } from "@/shared";
import {
  ManagementForm,
  SelectRecord,
  type Option,
} from "@/portals/shared/components/ManagementControls";

type CurriculumItem = {
  course: number;
  minimum_points: number;
  required: boolean;
};
export function CurriculumManagement({
  programs,
  courses,
}: {
  programs: Option[];
  courses: Option[];
}) {
  const { data, error, retry } = useLoad<
    {
      id: number;
      program_name: string;
      batch: string;
      version: string;
      total_credits: number;
      approved: boolean;
      requirement_count: number;
    }[]
  >("/student-portal/admin/curricula");
  const [requirements, setRequirements] = useState<CurriculumItem[]>([]),
    [course, setCourse] = useState("");
  return (
    <section>
      <ManagementForm
        title="Record an approved curriculum version"
        endpoint="/student-portal/admin/curricula"
        saved={retry}
        transform={(values) => ({
          program: Number(values.get("program")),
          batch: values.get("batch"),
          version: values.get("version"),
          total_credits: Number(values.get("total_credits")),
          approved: values.get("approved") === "on",
          requirements,
        })}
      >
        <div className="formgrid">
          <SelectRecord name="program" title="Program" options={programs} />
          <label>
            Applicable batch
            <input name="batch" required maxLength={30} />
          </label>
          <label>
            Curriculum version
            <input name="version" required maxLength={80} />
          </label>
          <label>
            Required total credits
            <input
              name="total_credits"
              type="number"
              min={0.1}
              max={999}
              step={0.1}
              required
            />
          </label>
        </div>
        <fieldset>
          <legend>Course requirements</legend>
          <p className="muted">
            Enter the institution's approved passing threshold for each mapped
            course. Mapped course credits must cover the required total.
          </p>
          <label>
            Add a curriculum course
            <select value={course} onChange={(e) => setCourse(e.target.value)}>
              <option value="">Choose a course</option>
              {courses
                .filter(
                  (item) =>
                    !requirements.some((r) => r.course === Number(item.id)),
                )
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.code} · {item.name}
                  </option>
                ))}
            </select>
          </label>
          <button
            type="button"
            disabled={!course}
            onClick={() => {
              setRequirements((items) => [
                ...items,
                { course: Number(course), minimum_points: 0, required: true },
              ]);
              setCourse("");
            }}
          >
            Add course
          </button>
          {requirements.map((requirement, index) => (
            <div className="curriculum-row" key={requirement.course}>
              <strong>
                {
                  courses.find((item) => Number(item.id) === requirement.course)
                    ?.code
                }
              </strong>
              <label>
                Minimum grade points
                <input
                  type="number"
                  min={0.01}
                  max={4}
                  step={0.01}
                  required
                  value={requirement.minimum_points || ""}
                  onChange={(e) =>
                    setRequirements((items) =>
                      items.map((item, itemIndex) =>
                        itemIndex === index
                          ? { ...item, minimum_points: Number(e.target.value) }
                          : item,
                      ),
                    )
                  }
                />
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={requirement.required}
                  onChange={(e) =>
                    setRequirements((items) =>
                      items.map((item, itemIndex) =>
                        itemIndex === index
                          ? { ...item, required: e.target.checked }
                          : item,
                      ),
                    )
                  }
                />
                Required course
              </label>
              <button
                type="button"
                onClick={() =>
                  setRequirements((items) =>
                    items.filter((_, itemIndex) => itemIndex !== index),
                  )
                }
              >
                Remove{" "}
                {
                  courses.find((item) => Number(item.id) === requirement.course)
                    ?.code
                }
              </button>
            </div>
          ))}
        </fieldset>
        <label className="check">
          <input type="checkbox" name="approved" />
          This version is institutionally approved for the specified program and
          batch
        </label>
        <p className="muted">
          Approving a new version replaces the active version for this program
          and batch. Previous curriculum records remain stored.
        </p>
      </ManagementForm>
      <section className="panel">
        <h2>Recorded curriculum versions</h2>
        {!data ? (
          <Status error={error} onRetry={retry} />
        ) : !data.length ? (
          <Status>No curriculum versions configured.</Status>
        ) : (
          <ul>
            {data.map((curriculum) => (
              <li key={curriculum.id}>
                {curriculum.program_name} · Batch {curriculum.batch} ·{" "}
                {curriculum.version} · {curriculum.total_credits} credits ·{" "}
                {curriculum.requirement_count} course requirements ·{" "}
                {curriculum.approved ? "Approved" : "Unapproved"}
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}

export function ReferenceData({
  children,
}: {
  children: (programs: Option[], courses: Option[]) => ReactNode;
}) {
  const [data, setData] = useState<{
      programs: Option[];
      courses: Option[];
    } | null>(null),
    [error, setError] = useState(""),
    [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    async function all(model: string) {
      let result: Option[] = [],
        page = 1;
      for (;;) {
        const response = await api<Option[]>(
          "/catalog/" + model + "?pageSize=100&page=" + page++,
        );
        result = result.concat(response.data);
        if (
          !response.data.length ||
          result.length >= (response.meta?.total ?? 0)
        )
          return result;
      }
    }
    setError("");
    Promise.all([all("programs"), all("courses")])
      .then(([programs, courses]) => {
        if (active) setData({ programs, courses });
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [attempt]);
  return data ? (
    children(data.programs, data.courses)
  ) : (
    <Status error={error} onRetry={() => setAttempt((value) => value + 1)} />
  );
}
