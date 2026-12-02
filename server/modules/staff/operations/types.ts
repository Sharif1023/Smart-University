import type { SqlRow, User } from "../../../types.ts";

export type Actor = Pick<User, "id" | "role">;
export type SemesterId = string | number | null;
export interface WorkflowUpload { name: string; data: string; }
export interface ActionField { key: string; type: string; choices?: Choice[]; defaultValue?: string; }
export interface ActionDefinition { section: string; title: string; roles: string[]; fields: ActionField[]; }
export interface Choice { id: string | number; label: string; }
export type OptionLists = Record<string, Choice[]>;
export type ExtraForm = [key: string, section: string, title: string, roles: string, fields: string];
export interface WorkspaceTable { title: string; columns: string[]; items: Record<string, unknown>[]; }
export interface WorkspaceForm { key: string; title: string; fields: ActionField[]; }
export interface WorkspaceGroup { tables: WorkspaceTable[]; forms: WorkspaceForm[]; }
export type WorkspaceGroups = Record<string, WorkspaceGroup>;
export type TableBuilder = (title: string, columns: string, items: Record<string, unknown>[]) => WorkspaceTable;
export type BaseRecords = Record<"feeTypes" | "materials" | "staff" | "bills" | "payments" | "books" | "loans" | "notices" | "theses" | "updates" | "routine" | "requirements" | "rooms" | "blocked" | "attendance", SqlRow[]> & { catalog: Record<string, SqlRow[]>; people: StudentRecord[]; offerings: OfferingRecord[]; regs: RegistrationRecord[] };
export type ExtraRecords = Record<"regHistory" | "thesisHistory" | "supervision" | "conflicts" | "permissions" | "rules" | "bands" | "notifications" | "copies" | "assessments" | "sessions" | "publications" | "marks" | "items" | "feedback" | "vivas" | "blocks" | "reviews" | "audits" | "notes" | "history" | "fineEvents" | "examSchedules" | "corrections" | "gradeReviews" | "documentRequests" | "tickets" | "reservations" | "renewals" | "opportunities" | "applications" | "paymentRequests" | "replies", SqlRow[]> & {settings: SqlRow; preferences: SqlRow};
export type RecordsData = BaseRecords & { extra: ExtraRecords };

// Fields are populated only by the matching action definition after validation.
export interface ValidatedValues extends Record<string, unknown> {
  academic: string;
  access: string;
  accession: string;
  account: number;
  advisor: number;
  amount: number;
  application: number;
  application_url: string;
  assessment: number;
  audience: string;
  author: string;
  batch: string;
  body: string;
  book: number;
  building: string;
  capacity: number;
  category: string;
  code: string;
  condition: string;
  copies: number;
  copy: number;
  correction: number;
  course: number;
  cover_note: string;
  credit_limit: number;
  currency_code: string;
  date_locale: string;
  day: string;
  deadline: string;
  decision: string;
  degree: string;
  department: number;
  description: string;
  designation: string;
  document: WorkflowUpload;
  document_request: number;
  document_type: string;
  due: string;
  duration: number;
  edition: string;
  email: string;
  employee_no: string;
  ends: string;
  ends_at: string;
  exam: number;
  exam_date: string;
  exam_type: string;
  fee: number;
  finance: string;
  fine_rate: number;
  invoice: number;
  isbn: string;
  kind: string;
  label: string;
  letter: string;
  library: string;
  loan: number;
  loan_limit: number;
  location: string;
  mark: number;
  maximum: number;
  message: string;
  method: string;
  minimum: number;
  name: string;
  note: string;
  notice: number;
  notices: string;
  notification: number;
  offering: number;
  opportunity: number;
  opportunity_type: string;
  organization: string;
  outcome: string;
  overdue: string;
  password: string;
  points: number;
  present: string;
  program: number;
  proposal: string;
  published_year: number;
  publisher: string;
  purpose: string;
  reason: string;
  receipt: number;
  reference: string;
  reg: number;
  renewal: number;
  request: number;
  requested_due: string;
  requested_status: string;
  required_course: number;
  reservation: number;
  response: string;
  review_reason: string;
  role: string;
  room: number;
  room_name: string;
  schedule: number;
  section: string;
  session: string;
  slot: number;
  starts: string;
  starts_at: string;
  state: string;
  status: string;
  student: number;
  student_no: string;
  subject: string;
  submission: number;
  supervisor: number;
  target: string;
  teacher: number;
  term: number;
  thesis: number | "On" | "Off";
  ticket: number;
  timezone_name: string;
  title: string;
  url: string;
  weight: number;
}


export interface PerformanceSummary { cgpa: number | null; attempted: number; earned: number; forecasts: SqlRow[]; }

export interface StudentRecord extends SqlRow { id: number; program_id: number; batch: string; status: string; }
export interface OfferingRecord extends SqlRow { id: number; teacher: number; program: number; batch: string; term: number; course: number; capacity: number; }
export interface RegistrationRecord extends SqlRow { id: number; student: number; offering: number; course: number; term: number; status: string; published: number | null; attempt_type?: "Regular" | "Retake" | "Recourse"; previous_reg?: number | null; }
