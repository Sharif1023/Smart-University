import { fail } from "../../core/security.js";

export async function visibleSemesters(db, user) {
  const [planned] = user.role === "STUDENT"
    ? await db.execute(
      "SELECT t.*,p.semester_number FROM students s JOIN study_plan_semesters p ON p.program=s.program_id AND p.batch=s.batch JOIN semesters t ON t.id=p.term WHERE s.user_id=? ORDER BY p.semester_number",
      [user.id],
    )
    : await db.query(
      "SELECT t.*,MIN(p.semester_number) semester_number FROM semesters t LEFT JOIN study_plan_semesters p ON p.term=t.id GROUP BY t.id ORDER BY (MIN(p.semester_number) IS NULL),semester_number,t.starts_on",
    );
  if (planned.length) return planned;
  const [history] = user.role === "STUDENT"
    ? await db.execute(
      "SELECT DISTINCT t.* FROM registrations r JOIN offerings o ON o.id=r.offering JOIN semesters t ON t.id=o.term WHERE r.student=? ORDER BY t.starts_on",
      [user.id],
    )
    : await db.query("SELECT * FROM semesters ORDER BY starts_on DESC,id DESC");
  return history;
}

export function selectSemester(semesters, requested) {
  if (requested !== undefined && requested !== "" && !/^[1-9]\d{0,9}$/.test(String(requested)))
    fail(422, "INVALID_SEMESTER", "Choose a semester from the list.");
  const today = new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);
  const current = semesters.find((term) => term.starts_on <= today && term.ends_on >= today)
    ?? semesters.find((term) => term.active)
    ?? semesters[0];
  return semesters.find((term) => term.id === Number(requested)) ?? current;
}
