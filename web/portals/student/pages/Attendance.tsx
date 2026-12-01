import { useStudentWorkspace, recordsIn } from "@/portals/student/components/StudentRecords";
import { useState } from "react";
import { Status } from "@/shared";
import SemesterControls from "@/portals/student/components/SemesterControls";
import { PortalTable } from "@/portals/student/components/AcademicTable";
import { friendlyDate, StatusPill } from "@/shared/components/RecordDisplay";
import { WorkflowForm } from "@/portals/shared/operations/Operations";
import { RecordsModule } from "@/portals/student/components/ServiceRecords";

export function Attendance() {
  const { data, error, retry } = useStudentWorkspace(), [selected, setSelected] = useState("");
  if (!data) return <Status error={error} onRetry={retry} />;
  const courses = recordsIn(data, "Teaching", "Attendance by course"), history = recordsIn(data, "Teaching", "Attendance register").filter((item) => !selected || item.code === selected);
  const correction = data.groups["Student services"]?.forms.find((form) => form.key === "attendance_request");
  return <><SemesterControls /><section className="portal-section"><h2>Attendance by course</h2><PortalTable headings={["Course", "Section", "Classes held", "Present", "Absent", "Attendance"]}>{courses.map((course, index) => <tr key={index}><td>{course.code}</td><td>{course.section}</td><td>{course.held_classes}</td><td>{course.present}</td><td>{course.absent}</td><td>{course.percentage ?? "No classes yet"}</td></tr>)}{!courses.length && <tr><td colSpan={6}>No attendance records in this semester.</td></tr>}</PortalTable></section>
    <section className="portal-section"><header className="portal-toolbar"><h2>Class attendance history</h2><label>Course<select aria-label="Course" value={selected} onChange={(event) => setSelected(event.target.value)}><option value="">All courses</option>{courses.map((course, index) => <option key={index} value={String(course.code)}>{course.code}</option>)}</select></label></header><PortalTable headings={["Date", "Course", "Class status", "Attendance"]}>{history.map((item, index) => <tr key={index}><td>{friendlyDate(item.day)}</td><td>{item.code}</td><td>{item.session_status}</td><td><StatusPill>{item.status}</StatusPill></td></tr>)}{!history.length && <tr><td colSpan={4}>No held classes recorded for this view.</td></tr>}</PortalTable></section>
    {correction && <WorkflowForm action={{ ...correction, title: "Request an attendance correction" }} saved={retry} />}<RecordsModule moduleKey="attendance-requests" />
  </>;
}
