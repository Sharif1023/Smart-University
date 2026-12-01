import { studentModules } from "@/portals/student/navigation";
import { Evaluations } from "@/portals/student/pages/CourseEvaluations";
import { LessonPlan } from "@/portals/student/pages/LessonPlan";
import { Reports } from "@/portals/student/pages/Reports";
import { UniversityEmail } from "@/portals/student/pages/UniversityEmail";
import { Advising } from "@/portals/student/pages/AcademicAdvising";
import ThesisWorkspace from "@/features/thesis/ThesisWorkspace";
import { DigitalId } from "@/portals/student/pages/DigitalId";
import { Graduation } from "@/portals/student/pages/Graduation";
import { operationalModules, RecordsModule } from "@/portals/student/components/ServiceRecords";
import { Status } from "@/shared";

export default function StudentPortal({ moduleKey, embedded = false }: { moduleKey: string; embedded?: boolean }) {
  const module = studentModules.find((item) => item.key === moduleKey);
  const title =
    module?.title ?? (moduleKey === "settings" ? "Settings" : "Notifications");
  const page =
    moduleKey === "evaluations" ? (
      <Evaluations />
    ) : moduleKey === "lessons" ? (
      <LessonPlan />
    ) : moduleKey === "reports" ? (
      <Reports />
    ) : moduleKey === "email" ? (
      <UniversityEmail />
    ) : moduleKey === "advising" ? (
      <Advising />
    ) : moduleKey === "thesis" ? (
      <ThesisWorkspace student />
    ) : moduleKey === "digital-id" ? (
      <DigitalId />
    ) : moduleKey === "graduation" ? (
      <Graduation />
    ) : operationalModules[moduleKey] ? (
      <RecordsModule moduleKey={moduleKey} />
    ) : (
      <Status error="This student service is unavailable." />
    );
  return (
    <>
      {!embedded && <><a className="student-back-link" href="#/services">← Campus Services</a><h1>{title}</h1>{module && <p className="page-description">{module.description}</p>}</>}
      {page}
    </>
  );
}
