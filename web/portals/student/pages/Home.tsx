import { type User, Status } from "@/shared";
import { useStudentWorkspace, recordsIn } from "@/portals/student/components/StudentRecords";
import { PortalTable } from "@/portals/student/components/AcademicTable";
import { shown, money, shortTime } from "@/shared/components/RecordDisplay";

export function StudentHome({ user }: { user: User }) {
  const { data, error, retry } = useStudentWorkspace();
  if (!data) return <><h1>Home</h1><Status error={error} onRetry={retry} /></>;
  const standing = recordsIn(data, "Analytics", "Academic standing")[0];
  const attendance = data.metrics.find((metric) => metric.label === "Attendance")?.value;
  const weekday = new Intl.DateTimeFormat("en", { weekday: "short", timeZone: data.settings.timezone_name }).format(new Date());
  const today = new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);
  const classes = recordsIn(data, "Routine", "Weekly timetable").filter((item) => String(item.weekday ?? item.time).startsWith(weekday) && today >= data.semester.starts_on && today <= data.semester.ends_on);
  const notices = recordsIn(data, "Notices", "Noticeboard").slice(0, 5);
  return <><h1>Home</h1><p className="page-description">Welcome to your student portal, {user.name.split(" ")[0]}. Selected semester: <strong>{data.semester.name}</strong>.</p>
    <PortalTable className="portal-summary" headings={["CGPA", "Completed credits", "Semester attendance", "Semester fees due"]}><tr><td><a href="#/student/results">{shown(standing?.cgpa)}</a></td><td><a href="#/student/graduation">{shown(standing?.earned)}</a></td><td><a href="#/student/attendance">{shown(attendance)}</a></td><td><a href="#/student/accounts">{money(data.semesterStats.balance, data.settings.currency_code)}</a></td></tr></PortalTable>
    <section className="portal-section"><header className="portal-toolbar"><h2>Notice wall</h2><a href="#/student/notices">All notices</a></header>{notices.length ? <PortalTable headings={["Notice", "Audience", "Details"]}>{notices.map((notice, index) => <tr key={index}><td>{notice.title}</td><td>{notice.audience === "All" ? "University" : notice.audience === "Offering" ? "Course" : notice.audience}</td><td><p>{String(notice.body ?? "").slice(0, 220)}{String(notice.body ?? "").length > 220 ? "…" : ""}</p><a href="#/student/notices">Read notice</a></td></tr>)}</PortalTable> : <Status>No notices published.</Status>}</section>
    <section className="portal-section"><header className="portal-toolbar"><h2>Today's classes</h2><a href="#/student/class-routine">View routine</a></header>{classes.length ? <PortalTable headings={["Time", "Course", "Teacher", "Room"]}>{classes.map((item, index) => <tr key={index}><td>{shortTime(item.start_time)}–{shortTime(item.end_time)}</td><td>{item.code}</td><td>{item.instructor}</td><td>{item.room_name}</td></tr>)}</PortalTable> : <Status>No classes scheduled today in the selected semester.</Status>}</section>
    <div className="portal-toolbar"><a href="#/student/enrollment">Course enrollment</a><a href="#/student/reports">Academic reports</a><a href="#/student/advising">Academic advisor</a><a href="#/student/helpdesk">Helpdesk</a></div>
  </>;
}
