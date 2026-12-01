import { useState } from "react";
import { Status, type User } from "@/shared";
import { useManagementWorkspace } from "@/portals/shared/hooks/useManagementWorkspace";
import ThesisWorkspace from "@/features/thesis/ThesisWorkspace";
import { MaterialUpload } from "@/portals/teacher/TeacherPortal";
import { MeetingReview } from "@/portals/advisor/AdvisorPortal";
import { ProfileReview } from "../components/ProfileReview";
import { EvaluationPeriods } from "../components/EvaluationPeriods";
import { EmailManagement } from "../components/EmailManagement";
import { IdentityPolicyForm } from "../components/IdentityPolicyForm";
import { AdmitCardApproval } from "../components/AdmitCardApproval";
import { ManualRoutine } from "../components/ManualRoutine";
import {
  CurriculumManagement,
  ReferenceData,
} from "../components/CurriculumManagement";

export default function AdminPortalSettings({ user }: { user: User }) {
  const { semester, data, error, retry, offerings } = useManagementWorkspace(user);
  const [section, setSection] = useState("Reviews");
  const students = (
    data?.groups.People?.tables.find((table) => table.title === "Accounts")
      ?.items ?? []
  )
    .filter((item) => item.role === "STUDENT")
    .map((item) => ({ id: String(item.id), name: String(item.name) }));
  const tabs = [
    "Reviews",
    "Materials",
    "Class routine",
    "Evaluations",
    "Email",
    "Digital ID & admit cards",
    "Curricula",
    "Thesis",
  ];
  return (
    <>
      <h1>Student portal management</h1>
      <p className="page-description">
        Maintain shared student service records and review authorized requests.
      </p>
      <div className="op-tabs">
        {tabs.map((tab) => (
          <button
            key={tab}
            aria-pressed={section === tab}
            onClick={() => setSection(tab)}
          >
            {tab}
          </button>
        ))}
      </div>
      {section === "Thesis" ? (
        <ThesisWorkspace />
      ) : !data ? (
        <Status error={error} onRetry={retry} />
      ) : (
        <>
          {section === "Reviews" && (
            <>
              <p>
                <a href="#/services/Registration">
                  Review course enrollment requests →
                </a>
              </p>
              <ProfileReview />
              <MeetingReview />
            </>
          )}
          {section === "Materials" && <MaterialUpload offerings={offerings} />}
          {section === "Class routine" && <ManualRoutine />}
          {section === "Evaluations" && (
            <EvaluationPeriods offerings={offerings} />
          )}
          {section === "Email" && <EmailManagement students={students} />}
          {section === "Digital ID & admit cards" && (
            <>
              <IdentityPolicyForm />
              <AdmitCardApproval students={students} semester={semester} />
            </>
          )}
          {section === "Curricula" && (
            <ReferenceData>
              {(programs, courses) => (
                <CurriculumManagement programs={programs} courses={courses} />
              )}
            </ReferenceData>
          )}
        </>
      )}
    </>
  );
}
