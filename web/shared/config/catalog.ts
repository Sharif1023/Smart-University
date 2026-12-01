export const models: Record<string, { title: string; fields: string[] }> = {
  departments: { title: "Departments", fields: [] },
  programs: { title: "Programs", fields: ["department_id", "credits"] },
  academic_years: { title: "Academic years", fields: ["starts_on", "ends_on"] },
  semesters: {
    title: "Semesters",
    fields: [
      "year_id",
      "starts_on",
      "ends_on",
      "opens_on",
      "closes_on",
      "drop_on",
    ],
  },
  courses: { title: "Courses", fields: ["department_id", "credits"] },
};
export const labels: Record<string, string> = {
  department_id: "Department",
  year_id: "Academic year",
  starts_on: "Start date",
  ends_on: "End date",
  opens_on: "Registration opens",
  closes_on: "Registration closes",
  drop_on: "Add/drop deadline",
  credits: "Credits",
  code: "Code",
  name: "Name",
};
export const roleName = (s: string) =>
  s
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/^./, (c) => c.toUpperCase());
