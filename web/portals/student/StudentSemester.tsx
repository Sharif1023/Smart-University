import { CourseChoices } from "@/portals/student/pages/Enrollment";
import { Attendance } from "@/portals/student/pages/Attendance";
import { ClassRoutine } from "@/portals/student/pages/ClassRoutine";
import { Exams } from "@/portals/student/pages/ExamRoutine";
import SemesterControls from "@/portals/student/components/SemesterControls";
import { LessonPlan } from "@/portals/student/pages/LessonPlan";

export function StudentSemester({ tab = "courses" }: { tab?: string }) {
  const titles: Record<string, string> = { courses: "My Courses", enroll: "Enrollment", attendance: "Attendance", routine: "Class Routine", exams: "Exam Routine", materials: "Lesson Plan" };
  return <><h1>{titles[tab] ?? "My Courses"}</h1>{tab === "courses" || tab === "enroll" ? <CourseChoices key={tab} enrolling={tab === "enroll"} /> : tab === "attendance" ? <Attendance /> : tab === "routine" ? <ClassRoutine /> : tab === "exams" ? <Exams /> : <><SemesterControls /><LessonPlan /></>}</>;
}
