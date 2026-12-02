// Historic ERP data is retained. The basic thesis workflow is exposed through
// student thesis routes; legacy milestones/viva actions stay outside this workspace.
export function actionInStudentPortalScope(key: string, spec: { section: string } | null | undefined) {
  return (
    Boolean(spec) &&
    !["Thesis", "Career & internship"].includes(spec!.section) &&
    key !== "generate"
  );
}
