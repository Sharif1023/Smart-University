import { useStudentWorkspace, recordsIn, type StudentRecord } from "@/portals/student/components/StudentRecords";
import { useSemesterId, Status } from "@/shared";
import SemesterControls from "@/portals/student/components/SemesterControls";
import { DownloadButton } from "@/shared/components/DownloadButton";
import { PortalTable } from "@/portals/student/components/AcademicTable";
import { friendlyDate, shortTime } from "@/shared/components/RecordDisplay";

export function Exams() {
  const { data, error, retry } = useStudentWorkspace(), semester = useSemesterId();
  if (!data) return <Status error={error} onRetry={retry} />;
  const exams = recordsIn(data, "Routine", "Exam schedule"), courses = recordsIn(data, "Registration", "Registrations").filter((item) => item.status === "Approved");
  const rows: StudentRecord[] = [...exams, ...courses.filter((course) => !exams.some((exam) => exam.code === course.code)).map((course) => ({ ...course, exam_date: null, exam_type: null, starts_at: null, ends_at: null, room_name: null }))].sort((a, b) => String(a.exam_date ?? "9999").localeCompare(String(b.exam_date ?? "9999")));
  return <><SemesterControls /><div className="portal-toolbar"><p>Published midterm, final and lab examinations · {data.settings.timezone_name}</p><DownloadButton path={"/student-services/reports/admit-card?semester=" + semester} filename="admit-card.pdf">Download admit card</DownloadButton></div><PortalTable headings={["Date", "Time", "Course code", "Course title", "Credits", "Course type", "Exam type", "Venue"]}>{rows.map((exam, index) => <tr key={index}><td>{exam.exam_date ? friendlyDate(exam.exam_date) : "Not set"}</td><td>{exam.starts_at ? shortTime(exam.starts_at) + "–" + shortTime(exam.ends_at) : "Not set"}</td><td>{exam.code}</td><td>{exam.course_name ?? courses.find((course) => course.code === exam.code)?.course_name}</td><td>{exam.credits ?? courses.find((course) => course.code === exam.code)?.credits}</td><td>{exam.kind ?? courses.find((course) => course.code === exam.code)?.kind ?? "Not set"}</td><td>{exam.exam_type ?? "Not set"}</td><td>{exam.room_name ?? "Not set"}</td></tr>)}{!rows.length && <tr><td colSpan={8}>No approved courses or published examinations for this semester.</td></tr>}</PortalTable><p className="page-description">Not set means the university has not published an examination for that course yet.</p></>;
}
