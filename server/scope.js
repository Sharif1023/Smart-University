// Historic ERP data is retained, while excluded workflows are unavailable in this release.
export function actionInStudentPortalScope(key, spec) {
  return (
    Boolean(spec) &&
    !["Thesis", "Career & internship"].includes(spec.section) &&
    key !== "generate"
  );
}
