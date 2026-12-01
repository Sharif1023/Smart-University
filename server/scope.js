// Historic ERP data is retained. The basic thesis workflow is exposed through
// student-thesis.js; legacy milestones/viva actions stay outside this workspace.
export function actionInStudentPortalScope(key, spec) {
  return (
    Boolean(spec) &&
    !["Thesis", "Career & internship"].includes(spec.section) &&
    key !== "generate"
  );
}
