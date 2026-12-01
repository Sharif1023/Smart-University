import { useSemesterId, useLoad, Status } from "@/shared";
import { type Workspace, type Grid, WorkflowForm } from "@/portals/shared/operations/Operations";
import { useState } from "react";
import { SemesterNote } from "@/portals/student/components/SemesterNote";
import { AdmitCardStatus } from "@/portals/student/components/AdmitCardStatus";
import { DownloadButton } from "@/shared/components/DownloadButton";
import { RecordCards } from "@/portals/student/components/StudentRecords";

// Helpdesk, notices, library, notifications and request history use this same
// authorized record renderer. The module settings below select their records.
export type OperationConfig = {
  groups: string[];
  tables?: string[];
  forms?: string[];
};

export const operationalModules: Record<string, OperationConfig> = {
  enrollment: { groups: ["Registration"] },
  courses: {
    groups: ["Registration"],
    tables: ["Registrations", "Section directory"],
    forms: [],
  },
  attendance: {
    groups: ["Teaching", "Student services"],
    tables: [
      "Attendance by course",
      "Attendance register",
      "Class sessions",
      "Attendance corrections",
      "My attendance correction requests",
    ],
    forms: ["attendance_request"],
  },
  "class-routine": {
    groups: ["Routine"],
    tables: ["Weekly timetable"],
    forms: [],
  },
  "exam-routine": { groups: ["Routine"], tables: ["Exam schedule"], forms: [] },
  results: {
    groups: ["Analytics", "Teaching"],
    tables: [
      "Academic standing",
      "GPA by semester",
      "Assessment and results",
      "Assessment marks",
      "Grade review requests",
    ],
    forms: ["grade_review_request"],
  },
  accounts: { groups: ["Finance"] },
  helpdesk: { groups: ["Student support"] },
  notices: { groups: ["Notices"] },
  library: { groups: ["Library"], tables:["Search catalogue","Borrowing history","Fine history","Book reservations","Loan renewal requests"] },
  notifications: { groups: ["Notifications"] },
  settings: { groups: ["Account settings"] },
  reports: { groups: ["Student documents"] },
  "attendance-requests": {groups:["Student services"],tables:["My attendance correction requests"],forms:[]},
  "result-reviews": {groups:["Teaching"],tables:["Grade review requests"],forms:["grade_review_request"]},
};

export function RecordsModule({ moduleKey }: { moduleKey: string }) {
  const semester = useSemesterId();
  const { data, error, retry } = useLoad<Workspace>(
    "/operations?semester=" + encodeURIComponent(semester),
  );
  const [success, setSuccess] = useState("");
  if (!data) return <Status error={error} onRetry={retry} />;
  const config = operationalModules[moduleKey];
  const groups = config.groups.map((key) => data.groups[key]).filter(Boolean);
  let tables = groups
    .flatMap((group) => group.tables)
    .filter((table) => !config.tables || config.tables.includes(table.title));
  const forms = groups
    .flatMap((group) => group.forms)
    .filter((form) => (!config.forms || config.forms.includes(form.key)) && !(["read", "acknowledge"].includes(form.key) && tables.some((table) => table.columns.includes("id"))));
  if (moduleKey === "courses") {
    const directory =
      tables.find((table) => table.title === "Section directory")?.items ?? [];
    const courses =
      tables
        .find((table) => table.title === "Registrations")
        ?.items.filter((row) => row.status === "Approved")
        .map((row) => {
          const offering = directory.find(
            (item) => item.code === row.code && item.section === row.section,
          );
          return {
            ...offering,
            ...row,
            instructor: offering?.instructor ?? row.instructor,
            credits: row.credits ?? offering?.credits,
          };
        }) ?? [];
    tables = [
      {
        title: "My registered courses",
        columns: [
          "code",
          "course_name",
          "semester",
          "section",
          "instructor",
          "credits",
          "status",
        ],
        items: courses,
      } as Grid,
    ];
  }
  if (moduleKey === "results") {
    tables = tables.map((table) =>
      table.title === "Assessment and results"
        ? {
            ...table,
            title: "Published course results",
            items: table.items.filter((row) => row.publication === "Published"),
          }
        : table,
    );
  }
  const payments =
    data.groups.Finance?.tables
      .find((table) => table.title.startsWith("Payments and waivers"))
      ?.items.filter(
        (row) => row.kind === "Payment" && row.state === "Valid" && row.id,
      ) ?? [];
  return (
    <>
      {moduleKey === "accounts" && (
        <SemesterNote>
          Submit your actual payment reference after paying through an approved
          university channel. Accounts verifies each request before the payment
          reduces your balance.
        </SemesterNote>
      )}
      {moduleKey === "attendance" && (
        <SemesterNote>
          Attendance comes from recorded class sessions. Submit a correction
          request if a held class was recorded incorrectly.
        </SemesterNote>
      )}
      {moduleKey === "class-routine" && (
        <SemesterNote>
          Published weekly class times use the university timezone,{" "}
          {data.settings.timezone_name}.
        </SemesterNote>
      )}
      {moduleKey === "enrollment" && (
        <SemesterNote>
          Choose an eligible section and submit it for your advisor to review.
          Only approved registrations appear in My Courses.
        </SemesterNote>
      )}
      {moduleKey === "results" && (
        <SemesterNote>
          Only published results are shown. Missing results may still be
          awaiting verification or publication.
        </SemesterNote>
      )}
      {moduleKey === "settings" && (
        <p className="semester-help">
          Choose which ordinary campus notifications you receive. Manage your
          password in <a href="#/security">Account security</a>.
        </p>
      )}
      {moduleKey === "exam-routine" && (
        <>
          <AdmitCardStatus />
          <div className="inline-actions">
            <a href="#/student/reports">Download an approved admit card →</a>
          </div>
        </>
      )}
      {moduleKey === "results" && (
        <DownloadButton
          path={
            "/student-services/reports/gradesheet?semester=" +
            encodeURIComponent(semester)
          }
          filename="gradesheet.pdf"
        >
          Download gradesheet (PDF)
        </DownloadButton>
      )}
      {success && <Status>{success}</Status>}
      {forms.map((action) => (
        <WorkflowForm
          key={action.key + JSON.stringify(action.fields)}
          action={action}
          saved={() => {
            setSuccess(action.title + " — saved successfully.");
            retry();
          }}
        />
      ))}
      {tables.map((table) => (
        <RecordCards
          key={moduleKey + table.title}
          grid={table}
          currency={data.settings.currency_code}
          saved={retry}
        />
      ))}
      {!tables.length && !forms.length && (
        <Status>No records are available for this semester.</Status>
      )}
      {moduleKey === "accounts" && payments.length > 0 && (
        <section className="panel">
          <h2>Verified payment receipts</h2>
          <div className="report-list">
            {payments.map((payment) => (
              <DownloadButton
                key={String(payment.id)}
                path={"/student-services/reports/receipt?receipt=" + payment.id}
                filename={"receipt-" + payment.id + ".pdf"}
              >
                Receipt {payment.reference} (PDF)
              </DownloadButton>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
