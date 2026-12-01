import { useSemesterId, useLoad, Status } from "@/shared";
import { useState } from "react";
import { SemesterNote } from "@/portals/student/components/SemesterNote";
import { DownloadButton } from "@/shared/components/DownloadButton";

export type Material = {
  id: number;
  offering: number;
  code: string;
  title: string;
  kind: string;
  created_at: string;
  filename: string | null;
  has_file: boolean;
  url: string | null;
  semester: string;
  course_name: string;
  section: string;
  credits: number;
};

export function LessonPlan() {
  const semester = useSemesterId(),
    [search, setSearch] = useState("");
  const { data, error, retry } = useLoad<Material[]>(
    "/student-services/materials?semester=" + encodeURIComponent(semester),
  );
  const { data: courseData } = useLoad<{ semester: { name: string }; courses: { offering: number; code: string; title: string; credits: number; section: string; status: string }[] }>("/student-courses?semester=" + encodeURIComponent(semester));
  if (!data) return <Status error={error} onRetry={retry} />;
  const offeredCourses = courseData?.courses.filter((course) => course.status === "Approved").map((course) => ({...course, semester: courseData.semester.name})) ?? [...new Map(data.map((material) => [material.offering, {offering: material.offering, code: material.code, title: material.course_name, credits: material.credits, section: material.section, semester: material.semester}])).values()];
  const courses = offeredCourses.filter((course) => (course.code + " " + course.title + " " + data.filter((material) => material.offering === course.offering).map((material) => material.title + " " + material.kind).join(" ")).toLowerCase().includes(search.toLowerCase()));
  return (
    <>
      <SemesterNote>
        Materials are shared by authorized teaching staff for your approved
        courses.
      </SemesterNote>
      <label className="search-field">
        Search lesson materials
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Course, title or material type"
        />
      </label>
      {!courses.length && (
        <Status>
          {offeredCourses.length
            ? "No materials match your search."
            : "No lesson materials have been shared for your registered courses this semester."}
        </Status>
      )}
      <div className="table-scroll" tabIndex={0} role="region" aria-label="Course lesson plans"><table className="classic-table"><thead><tr><th>Session</th><th>Course Code</th><th>Course Name</th><th>Section Name</th><th>Credit</th><th>Lesson Plan / Materials</th></tr></thead><tbody>
        {courses.map((course) => (
          <tr key={course.offering}><td>{course.semester}</td><td>{course.code}</td><td>{course.title}</td><td>{course.section}</td><td>{course.credits}</td><td>{data.some((material) => material.offering === course.offering) ? data.filter((material) => material.offering === course.offering).map((material) => <div key={material.id}><strong>{material.title}</strong><small>{material.kind || "Material"}{material.created_at ? " · " + material.created_at.slice(0,10) : ""}</small>{material.has_file && <DownloadButton path={"/student-services/materials/" + material.id + "/file"} filename={material.filename || "course-material.pdf"}>Download PDF</DownloadButton>}{material.url && <a href={material.url} target="_blank" rel="noreferrer">Open course resource</a>}</div>) : "Awaiting teacher's materials"}</td></tr>
        ))}
      </tbody></table></div>
    </>
  );
}
