# Student Portal — সম্পন্ন কাজের বিবরণ

সর্বশেষ হালনাগাদ: ২ ডিসেম্বর ২০২৬

এই নথিতে Smart University ERP-এর Student Portal-এ বাস্তবায়িত সুবিধা, অন্য portal-এর সঙ্গে সংযোগ, demo data ও প্রয়োজনীয় code location তুলে ধরা হয়েছে। লোকালি চালানোর বিস্তারিত নিয়ম [README.md](README.md)-এ আছে।

## ১. সহজ ও পরিচিত Student Portal

দেওয়া reference screenshot-এর ধারণা অনুসরণ করে পরিচয় অংশ, উপরের navigation, পাশের service menu, tab, semester selector ও table-ভিত্তিক পেজ সাজানো হয়েছে।

- উপরে **Home, Edit Profile, Edit Registration, Email ও All Services** রাখা হয়েছে।
- পরিচয় অংশে student-এর ছবি, নাম, student ID, department ও advisor দেখা যায়।
- Academic services এবং Campus & support থেকে প্রয়োজনীয় পেজ সরাসরি খোলা যায়।
- মোবাইলে service menu খোলার ব্যবস্থা এবং ছোট পর্দায় ব্যবহারযোগ্য layout আছে।
- খালি record, অনুমোদনের অপেক্ষা, loading ও error-এর জন্য আলাদা message আছে।
- **Refresh** দিয়ে staff-এর সর্বশেষ সিদ্ধান্ত ও record আবার আনা যায়।

## ২. বাস্তবায়িত প্রধান সুবিধা

| বিভাগ | Student কী করতে পারে |
|---|---|
| Home / Dashboard | CGPA, completed credits, নির্বাচিত semester-এর attendance ও fees due, notice wall এবং আজকের class দেখতে পারে |
| Edit Profile | নিজের contact, present/permanent address, emergency contact ও ছবি পরিবর্তন করতে পারে |
| Profile correction | জন্মতারিখ ও guardian-এর মতো নিয়ন্ত্রিত তথ্য সংশোধনের request পাঠিয়ে সিদ্ধান্ত দেখতে পারে |
| Edit Registration | Academic identity, program/batch ও admission information দেখতে পারে; institutional information Admin পরিচালনা করেন |
| Password ও account | Login/logout ও password পরিবর্তন করতে পারে; password পরিবর্তনে আগের session বাতিল হয় |
| Semester selection | আটটি semester থেকে বেছে প্রযোজ্য academic, financial ও service records দেখতে পারে |
| Course Enrollment | Offered course থেকে এক বা একাধিক course এবং Regular/Retake/Recourse নির্বাচন করে request পাঠাতে পারে |
| My Courses | অনুমোদিত course, section, instructor, credits ও enrollment status দেখতে পারে |
| Pending / Approved Requests | Enrollment request-এর অপেক্ষার অবস্থা ও অনুমোদিত তালিকা দেখতে পারে; pending request বাতিল করতে পারে |
| Course Drop | Academic history-এর নিয়ম মেনে grade না থাকা enrolled course drop করতে পারে |
| Lesson Plan | নিজের course-এর syllabus, lesson information, notes ও প্রকাশিত PDF materials দেখতে/download করতে পারে |
| Attendance | Course-wise recorded attendance দেখতে এবং correction request-এর অগ্রগতি অনুসরণ করতে পারে |
| Class Routine | প্রকাশিত weekly timetable grid ও list view-এ সময়, course, teacher ও room দেখতে পারে |
| Exam Routine | প্রকাশিত midterm, final ও lab examination-এর তারিখ, সময় ও room দেখতে পারে |
| Detailed Results | প্রকাশিত semester result, marks, letter grade, grade point, GPA/CGPA ও course assessment breakdown দেখতে পারে |
| Result Review | নিজের প্রকাশিত result নিয়ে review request পাঠিয়ে staff response ও status দেখতে পারে |
| Student Accounts | Semester-wise invoice, যাচাইকৃত payment, outstanding dues ও payment history দেখতে এবং payment verification request দিতে পারে |
| Reports ও Documents | Report preview, PDF download/print এবং প্রয়োজনীয় document request ও তার status দেখতে পারে |
| Course Evaluation | খোলা evaluation period-এ নিজের course ও teacher সম্পর্কে rating/comment দিতে পারে; submitted status দেখা যায় |
| University Email | Assigned institutional email ও login/recovery instructions দেখতে, recovery request পাঠাতে এবং reply/status দেখতে পারে |
| Complaint / Helpdesk | Subject ও message দিয়ে ticket তৈরি, staff reply পড়া এবং resolution status অনুসরণ করতে পারে |
| Notices | নিজের জন্য প্রযোজ্য university, department ও course notice দেখতে পারে |
| Library | Book catalogue, borrowing history, due date ও fine দেখতে; reservation ও loan renewal request দিতে পারে |
| Academic Advising | Assigned advisor-এর তথ্য দেখতে, meeting request পাঠাতে এবং meeting decision/status দেখতে পারে |
| Thesis Management | Topic/proposal জমা, assigned supervisor দেখা, PDF submission এবং supervisor feedback পড়তে পারে |
| Digital Student ID | Institution policy চালু থাকলে মেয়াদযুক্ত verification QR তৈরি ও revoke করতে পারে |
| Graduation Tracker | Assigned curriculum অনুযায়ী published course completion, completed/remaining credits ও চলমান course দেখতে পারে |
| Notifications ও Settings | নিজের portal notification দেখতে, read status পরিচালনা এবং academic/finance/library/notices preference সংরক্ষণ করতে পারে |

## ৩. আটটি semester অনুযায়ী কাজ

Student-এর program ও batch-এর সঙ্গে আট-semester-এর study plan যুক্ত করা হয়েছে।

- **Semester 1–8** থেকে নির্বাচন করা যায়; প্রযোজ্য পেজে Current, Completed ও Upcoming দিয়ে তালিকা ছোট করা যায়।
- Course selection, enrollment, attendance, routine, exam, semester results ও bills নির্বাচিত semester অনুযায়ী আসে।
- প্রযোজ্য request ও history-তে সংশ্লিষ্ট semester সংরক্ষণ করা হয়।
- CGPA ও completed credits academic history থেকে cumulative হিসেবে দেখানো হয়।
- Local study plan-এর যেকোনো semester-এ course request করা যায়; prerequisite, credit limit, seat ও timetable conflict-এর যাচাই কার্যকর থাকে।
- পুরোনো published grade ও attempt মুছে নতুন enrollment তৈরি করা হয় না।

### Enrollment, Retake, Recourse ও Drop

1. **Enrollment** থেকে semester নির্বাচন করুন।
2. Offered courses থেকে প্রয়োজনীয় course নির্বাচন করুন।
3. প্রথমবারের course-এর জন্য **Regular**, আগের ফেল করা course-এর জন্য **Retake**, আগে পড়া course আবার নিতে **Recourse** বেছে নিন।
4. নির্বাচিত course-গুলো একসঙ্গে submit করুন। কোনো course validation-এ ব্যর্থ হলে পুরো submission বাতিল হয়, যাতে অর্ধেক request জমা না পড়ে।
5. Assigned Advisor অথবা Admin-এর সিদ্ধান্ত না আসা পর্যন্ত request **Pending** থাকে।
6. অনুমোদিত হলে **Approved Requests / My Courses**-এ দেখা যায়। Reject হলে সংশ্লিষ্ট status দেখা যায়।
7. Pending request cancel অথবা অনুমোদিত, grade না থাকা course drop করা যায়। Recorded/published academic history থাকলে সংশ্লিষ্ট সুরক্ষা কার্যকর হয়।

## ৪. Reports-এ যা পাওয়া যায়

| Report | কী দেখায় |
|---|---|
| Enrollment Form | নির্বাচিত semester-এর অনুমোদিত enrollment |
| New Enrollment Request Form | নির্বাচিত semester-এর pending ও approved course request |
| Transcript — Semester Wise | নির্দিষ্ট semester-এর প্রকাশিত ফলাফল |
| Transcript — Full | সব semester-এর প্রকাশিত academic record |
| History — Full / Passed / Failed | সম্পূর্ণ অথবা pass/fail অনুযায়ী academic history |
| Semester Gradesheet | Semester-এর প্রকাশিত marks, grades ও GPA summary |
| Course Gradesheet | একটি published course-এর grade ও assessment breakdown |
| Payment Status | Bill, যাচাইকৃত payment ও outstanding balance |
| Payment Receipt | Accounts-এ যাচাইকৃত নিজের payment-এর receipt |
| Admit Card | Admin eligibility অনুমোদন এবং প্রকাশিত exam record থাকা সাপেক্ষে admit card |

প্রযোজ্য report preview, PDF download ও print করা যায়। এগুলো portal/student copy; certified official transcript বা signed document স্বয়ংক্রিয়ভাবে issue করা হয় না। Document request-এর Ready status ও স্বয়ংক্রিয় PDF report আলাদা বিষয়। অন্য student-এর result বা receipt পাওয়া যায় না। যাচাইকৃত তথ্য না থাকলে পরিষ্কার pending/unavailable message দেখানো হয়।

## ৫. অন্য portal-এর সঙ্গে সংযোগ

Student-এর request ও staff-এর কাজ একই database record ব্যবহার করে। Staff নিজের দায়িত্ব অনুযায়ী **Student Requests** এবং সংশ্লিষ্ট management workspace থেকে কাজ করেন।

| Student-এর কাজ | দায়িত্বপ্রাপ্ত portal / role | Student কীভাবে ফলাফল পায় |
|---|---|---|
| Enrollment / Retake / Recourse | Assigned Advisor অথবা Admin | Request status ও My Courses-এ পরিবর্তন |
| Profile correction | Admin | Approved তথ্য profile-এ এবং request history-তে সিদ্ধান্ত |
| Advising meeting | Assigned Advisor অথবা Admin | Accepted/Completed decision ও note |
| Attendance correction | Assigned Teacher অথবা Admin | Correction decision ও প্রযোজ্য attendance update |
| Published result review | Assigned Teacher অথবা Admin | Review status ও response; review action নিজে published grade বদলায় না |
| Payment verification | Accounts Officer অথবা Admin | Verified payment, balance ও receipt |
| Complaint / email recovery | Admin | Ticket reply ও resolution/recovery status |
| Document request | Admin | Approved/Ready status |
| Library reservation / renewal | Librarian অথবা Admin | Request decision ও প্রযোজ্য loan/due-date update |
| Book return | Librarian অথবা Admin | Borrowing history-তে return record |
| Course materials ও lesson information | Authorized Teacher অথবা Admin | নিজের course-এর প্রকাশিত material |
| Routine / exam / notice | Authorized staff | নিজের জন্য প্রযোজ্য প্রকাশিত record |
| Thesis proposal | Admin | Topic decision ও supervisor assignment |
| Thesis PDF submission | Assigned Thesis Supervisor | Submission-এর feedback |

Staff inbox-এ student ID/name ও semester দিয়ে খোঁজা যায়। Assigned course/student/thesis-এর সীমা অনুযায়ী staff-এর access যাচাই হয়।

### Thesis-এর সম্পূর্ণ flow

Student topic/proposal submit করে → Admin review করে supervisor assign করেন → Student সর্বোচ্চ ১ MiB PDF জমা দেয় → Assigned Supervisor PDF দেখে feedback দেন → Student একই thesis workspace-এ feedback দেখে।

## ৬. Student-এর তথ্য পরিচালনায় Admin-এর কাজ

Student Portal ঠিকভাবে চালানোর জন্য Admin panel-এ সংশ্লিষ্ট maintenance ব্যবস্থা রাখা হয়েছে।

- Login account, student ID, program, batch, admission ও আট-semester study plan যুক্ত করে student যোগ করা যায়।
- Advisor, contact, guardian, address ও photo পরিচালনা করা যায়।
- Account access, portal password, university email ও admit-card eligibility পরিচালনা করা যায়।
- Student record থেকে profile, academic records, accounts, library, requests/advising ও thesis দেখা যায়।
- Curriculum, evaluation period, university email instructions ও digital ID policy configure করা যায়।
- Academic/financial/service history বিচ্ছিন্ন করে এমন program/batch পরিবর্তনের ওপর সুরক্ষা আছে।

## ৭. Demo data

- **১০০জন নতুন demo student** ও **১০০টি course** যোগ করা হয়েছে। আগের demo records-ও রাখা হয়েছে; মোট record শুধু এই ১০০টির মধ্যে সীমাবদ্ধ নয়।
- আটটি semester-এ সম্পর্কযুক্ত enrollment, results, attendance, financial, library, helpdesk, notice, material, advising ও evaluation examples আছে।
- Semester 1–4-এ published pass/fail history, Semester 5-এ চলতি enrollment এবং Semester 6–8-এ course selection-এর উদাহরণ আছে।
- **১০০টি thesis example**-এ draft, submitted ও supervisor-assigned অবস্থার নমুনা আছে। Advisor approval দেখানোর জন্য pending course request আছে।
- নতুন login: `student001@demo.campus.test` থেকে `student100@demo.campus.test`। পুরোনো `student@campus.test`-ও আট-semester plan ব্যবহার করে।
- Default demo password: `CampusDemo2026!`। Custom password দিয়ে seed করা থাকলে সেই password প্রযোজ্য; বিস্তারিত README-তে আছে।
- Release guards একই demo release বারবার তৈরি হওয়া আটকায়। Schema ও sample data আলাদা রাখা হয়েছে।

| Database file | দায়িত্ব |
|---|---|
| `db/schema.sql` | Structure, relation, প্রয়োজনীয় system metadata ও guarded migrations |
| `db/seed.sql` | Demo accounts ও সম্পর্কযুক্ত sample data |
| `db/setup.ts` | Schema-only, seed-only, full setup ও local-start mode চালানো |

## ৮. কোন কোড কোথায়

| অংশ | অবস্থান |
|---|---|
| Student Portal-এর পেজ | `web/portals/student/pages/` |
| Student layout ও navigation | `web/portals/student/layout/`, `web/portals/student/navigation.ts` |
| Student-এর reusable components | `web/portals/student/components/` |
| Student-এর CSS | `web/portals/student/styles/student-portal.css` |
| Student module exports | `web/portals/student/index.ts` |
| Shared thesis workspace | `web/features/thesis/ThesisWorkspace.tsx` |
| Login ও password page | `web/features/auth/` |
| Student profile API | `server/modules/student/profile.routes.ts` |
| Enrollment / Retake / Recourse / Drop API | `server/modules/student/courses.routes.ts` |
| Correction, evaluation, email, advising ও curriculum API | `server/modules/student/portal.routes.ts` |
| Report, material ও digital ID API | `server/modules/student/services.routes.ts` |
| Thesis API | `server/modules/student/thesis.routes.ts` |
| Student যোগ ও maintenance API | `server/modules/admin/students.routes.ts` |
| Staff Student Requests | `web/portals/shared/requests/`, `server/modules/staff/inbox.routes.ts` |
| Shared staff workflow ও validation | `server/modules/staff/operations/` |
| Database, security ও সাধারণ validation | `server/core/` |

ফাইলগুলো portal ও feature অনুযায়ী ভাগ করা হয়েছে। একই workflow-এর permission/validation অপ্রয়োজনে প্রতিটি portal-এ আলাদা করে লেখা হয়নি। `@/` import alias `web/`-এর পথ ব্যবহার করে; deprecated `baseUrl` বাদ দিয়ে configuration ঠিক করা হয়েছে। Backend, database runner ও launcher-সহ নিজস্ব source `.ts`/`.tsx`-এ রূপান্তর করা হয়েছে।

## ৯. যাচাই করা কাজ

পূর্ববর্তী implementation ও সর্বশেষ পরিবর্তনের পরীক্ষায়:

- Frontend, backend, database runner ও scripts-এর strict TypeScript typecheck এবং production build সফল হয়েছে।
- `npm.cmd test`-এ SQL parser, date/time/image validation, password hashing ও backup protection-এর ৯টি regression test সফল হয়েছে।
- সাতটি role মিলিয়ে desktop ও mobile width-এ **১০৬টি page/viewport check** সফল হয়েছে। এর মধ্যে Student-এর ২৪টি route দুই আকারে পরীক্ষা করা হয়েছে।
- ওই browser পরীক্ষায় JavaScript/API error ও page-width overflow পাওয়া যায়নি।
- নতুন test database-এ Student request → সংশ্লিষ্ট staff decision → Student-এর updated record মিলিয়ে ১৭টি connected workflow সফল হয়েছে, যার মধ্যে enrollment approval, payment, advising, library ও thesis workflow আছে।
- Profile update, photo upload/readback, নিয়ন্ত্রিত identity field পরিবর্তনের বাধা এবং password/session flow পরীক্ষা করা হয়েছে।
- Protected report PDF ও অন্য role/student-এর তথ্য access-এর বাধা পরীক্ষা করা হয়েছে।
- আলাদা test database-এ schema-only, seed-only, full setup, fresh/repeated local startup ও সরাসরি SQL import পরীক্ষা সফল হয়েছে।
- Schema/seed আলাদা করার সময় আগের SQL statements, migration checksum ও release guards অক্ষত আছে যাচাই করা হয়েছে।

এগুলো সংশ্লিষ্ট implementation-এর পরীক্ষার ফল; ভবিষ্যতে code বা university policy পরিবর্তন করলে প্রভাবিত কাজ আবার যাচাই করতে হবে।

## ১০. Institution configuration ও বর্তমান scope

কিছু সুবিধা প্রতিষ্ঠানের তথ্য বা staff approval-এর ওপর নির্ভর করে:

- Digital ID-এর জন্য institution policy ও QR validity configure করতে হয়।
- Admit card-এর জন্য eligibility approval এবং published exam data প্রয়োজন।
- Graduation tracker-এর জন্য approved curriculum দরকার; final graduation/clearance বিশ্ববিদ্যালয় নিশ্চিত করবে।
- Evaluation-এর জন্য খোলা evaluation period প্রয়োজন।
- Notification ও preference portal-এর ভেতরের update-এর জন্য; email/SMS/push delivery বা live socket notification যোগ করা হয়নি।
- Email-এর `.test` demo address বাস্তব mailbox তৈরি করে না; প্রতিষ্ঠানের নির্দেশনা/recovery ব্যবস্থা আলাদা configure করতে হয়।
- Payment submission স্থানীয় verification workflow; এতে বাস্তব online payment gateway দিয়ে টাকা নেওয়া হয় না।
- Seed data thesis demonstration-এর নমুনা; প্রতিষ্ঠানের বাস্তব policy বা official student record হিসেবে ব্যবহার করার আগে সংশ্লিষ্ট তথ্য বসাতে হবে।

বর্তমান scope হলো মূল Student Portal ও সেটি পরিচালনার প্রয়োজনীয় staff connection। Advanced AI, career automation ও automated viva এই সংস্করণে যোগ করা হয়নি। Basic thesis topic, supervisor, PDF submission ও feedback রয়েছে।

## ১১. চালিয়ে দেখা

MySQL চালু করে `START-WINDOWS.cmd` খুলুন। নতুন করে manual setup বা পুরোনো data রেখে চালানোর জন্য [README.md](README.md)-এর সংশ্লিষ্ট ধাপ অনুসরণ করুন।

Student হিসেবে login করে **Enrollment**, **My Courses**, **Results**, **Reports** ও **Student Accounts** দেখুন। Approval পরীক্ষা করতে Advisor/Admin দিয়ে **Student Requests** খুলে request-এর সিদ্ধান্ত দিন; Student Portal-এ **Refresh** করে পরিবর্তন দেখুন।

## ১২. VS Code থেকে live development

`npm.cmd run dev`, `START-DEV.cmd` অথবা VS Code-এর **F5 → ERP: Live development** দিয়ে development চালানো যায়। Save করলে React/CSS update দেখা যায়; backend TypeScript বদলালে API restart ও browser reload হয়। বিস্তারিত চালানোর নিয়ম README-তে আছে।
