// Share this guard between the Admin student API and historic staff forms.
import type { DatabaseExecutor } from "../../types.ts";

export async function hasStudentAcademicHistory(db: DatabaseExecutor, studentId: number) {
  const [[row]] = await db.execute(`SELECT (
    EXISTS(SELECT 1 FROM registrations WHERE student=?) OR
    EXISTS(SELECT 1 FROM invoices WHERE student=?) OR
    EXISTS(SELECT 1 FROM loans WHERE student=?) OR
    EXISTS(SELECT 1 FROM theses WHERE student=?) OR
    EXISTS(SELECT 1 FROM support_tickets WHERE student=? AND semester_id IS NOT NULL) OR
    EXISTS(SELECT 1 FROM student_document_requests WHERE student=? AND semester_id IS NOT NULL) OR
    EXISTS(SELECT 1 FROM library_reservations WHERE student=? AND semester_id IS NOT NULL) OR
    EXISTS(SELECT 1 FROM advising_meetings WHERE student=?)
  ) present`, Array(8).fill(studentId));
  return Boolean(row.present);
}
