

export type Attempt = "Regular" | "Retake" | "Recourse";

export type PreviousResult = { semester: string; grade: string; points: number; mark: number; status: "Passed" | "Failed" };

export type StudentCourse = { offering: number; code: string; title: string; credits: number; teacher: string; section: string; registration_id: number | null; status: string; attempt_type: Attempt | null; can_enroll: boolean; can_retake: boolean; can_recourse: boolean; can_drop: boolean; reason: string | null; previous_result: PreviousResult | null; drop_reason?: string | null };

export type CoursesData = { semester: { id: number; name: string; semester_number: number }; courses: StudentCourse[]; summary: { available: number; enrolled: number; credits: number; pending: number; pending_credits: number; credit_limit?: number } };

export type Assessment = { id: number; title: string; category: string; maximum: number; weight: number; mark: number | null; weighted_mark: number | null };

export type AcademicResult = { registration_id: number; offering: number; course_id: number; code: string; title: string; credits: number; semester_id: number; semester: string; semester_number: number; section: string; teacher: string; attempt_type: Attempt; mark: number; letter: string; grade_points: number; result_state: string; assessment: number | null; exam: number | null; coursework_weight: number | null; status: string; assessments: Assessment[] };

export type AcademicData = { institution_name: string; identity: { name: string; student_no: string; program: string; department: string; batch: string; status: string; advisor: string; admission_session: string }; semester: { id: number; name: string; semester_number?: number }; results: AcademicResult[]; semester_results: AcademicResult[]; semester_summary: { gpa: number | null; attempted: number; earned: number; courses: number }; cumulative: { cgpa: number | null; attempted: number; earned: number; remaining: number }; grading_scale: { minimum: number; letter: string; points: number }[]; generated_at: string };
