# Smart University ERP — Local Student Portal

React + Vite, Express ও MySQL/MariaDB দিয়ে তৈরি লোকাল ERP। Student Portal-এর মূল ২০টি সেবা, প্রয়োজনীয় সোর্স ও লোকাল সেটআপ রাখা হয়েছে। Thesis Management-এ topic, supervisor, PDF submission ও feedback আছে। Advanced/AI/career workflows বর্তমান সংস্করণের বাইরে।

## Windows-এ সহজভাবে চালানো

1. Node.js 24 LTS এবং MySQL 8.0.16+ অথবা MariaDB 10.11+ রাখুন। XAMPP ব্যবহার করলে Control Panel থেকে **MySQL → Start** করুন।
2. প্রথমবার project folder-এ PowerShell খুলে dependencies বসান:

   ```powershell
   cd D:\Website\smart-university
   npm.cmd ci
   ```

3. `START-WINDOWS.cmd` ডাবল-ক্লিক করুন। এটি schema প্রস্তুত করে, নতুন খালি database-এ demo seed বসায়, অ্যাপ build করে ও browser খোলে। Launcher যে ঠিকানা দেখাবে সেটিই ব্যবহার করুন; সাধারণত `http://localhost:4000`।
4. Window খোলা রাখুন। বন্ধ করতে **Ctrl+C** চাপুন। পরেরবার MySQL চালু করে একই `START-WINDOWS.cmd` খুললেই হবে।

আগের `.env` ও database থাকলে সেগুলোই ব্যবহার হবে। নতুন কম্পিউটারে `.env` না থাকলে launcher MySQL administrator-এর connection details চাইবে এবং নিজে local database/account তৈরি করবে। XAMPP-এর default হলে username `root`, password ফাঁকা; নিজের MySQL-এ যে তথ্য দেওয়া আছে সেটিই দিন।

Launcher বিদ্যমান account ও academic history রেখে schema update করে। পুরোনো demo database-এ নতুন ১০০-student/৮-semester release না থাকলে সেটি একবার যোগ হয়; পরের launch-এ ওই release আবার যোগ হয় না।

## Schema ও seed আলাদা ফাইল

| ফাইল | কী আছে | কখন ব্যবহার করবেন |
|---|---|---|
| `db/schema.sql` | Table, view, relation, প্রয়োজনীয় system permissions/settings ও guarded schema migrations | নতুন structure তৈরি বা পুরোনো database update |
| `db/seed.sql` | Demo accounts, ১০০ নতুন student, ১০০ course, ৮ semester ও সম্পর্কিত sample records | Demo data প্রয়োজন হলে, schema প্রস্তুত করার পরে |
| `db/setup.js` | `.env` পড়ে সঠিক ক্রমে SQL চালানোর runner | নিচের npm commands ও Windows launcher |

দুই SQL ফাইলই নির্বাচিত database-এ কাজ করে; database তৈরি, নির্বাচন বা reset করে না। নতুন schema পরিবর্তনের সময় আগের applied migration block/checksum বদলাবেন না; নতুন migration যোগ করুন।

## নিজে command দিয়ে নতুন database চালানো

Launcher ব্যবহার করলে এই manual setup প্রয়োজন নেই। নিজে setup করতে:

1. MySQL চালু করুন। phpMyAdmin/Workbench থেকে নিজের database তৈরি করুন, যেমন:

   ```sql
   CREATE DATABASE IF NOT EXISTS smart_university
     CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

2. Project folder-এ `.env` না থাকলে `.env.example` copy করে `.env` বানান। বিদ্যমান `.env` রেখে দিন। Connection details তৈরি করা database-এর সঙ্গে মিলিয়ে দিন; local XAMPP-এর উদাহরণ:

   ```dotenv
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_NAME=smart_university
   DB_USER=root
   DB_PASSWORD=
   PORT=4000
   APP_ORIGIN=http://localhost:4000
   DEMO_PASSWORD=CampusDemo2026!
   ```

   MySQL password থাকলে `DB_PASSWORD`-এ সেটি দিন। `DB_USER`-এর ওই database-এ table, view ও stored procedure তৈরি/পরিবর্তনের অনুমতি থাকতে হবে।

3. PowerShell-এ project folder থেকে চালান:

   ```powershell
   npm.cmd ci
   npm.cmd run db:migrate
   npm.cmd run db:seed
   npm.cmd start
   ```

   `db:migrate` শুধু schema প্রস্তুত করে; এতে demo login/student যোগ হয় না। `db:seed` প্রস্তুত schema-তে demo data বসায় এবং প্রয়োজনীয় guarded updates যাচাই করে। দুটো setup command-এর পরিবর্তে একবার `npm.cmd run db:setup` চালালেও একই ক্রমে schema ও seed বসবে।

4. Terminal-এ দেখানো ঠিকানা খুলুন। `npm.cmd start` typecheck/build করে server চালায়; database setup নিজে চালায় না। নিচের Demo login দিয়ে প্রবেশ করুন।

## আগের database ও data রেখে চালানো

আগের `.env`-এর database connection ব্যবহার করে চালান:

```powershell
npm.cmd run db:migrate
npm.cmd start
```

এতে demo seed চালানো হয় না। Demo data ইচ্ছা করে যোগ করতে `npm.cmd run db:seed` ব্যবহার করুন। Seed-এর release guards একই fixtures আবার তৈরি হওয়া আটকায়; তবে explicit seed পুরোনো demo-র missing metadata পূরণ করতে পারে। ব্যবহৃত data-তে পরিবর্তনের আগে `npm.cmd run db:backup` দিয়ে backup রাখা যায়।

## phpMyAdmin / Workbench দিয়ে SQL import

1. Target database তৈরি করে সেটি নির্বাচন করুন।
2. প্রথমে সম্পূর্ণ `db/schema.sql` import/run করুন।
3. Demo data চাইলে তার পরে একই database-এ সম্পূর্ণ `db/seed.sql` import/run করুন। Stored procedure-এর জন্য `DELIMITER`-সহ পুরো ফাইল ব্যবহার করুন।
4. `.env`-এর `DB_NAME` ওই database-এর নাম দিন এবং project folder থেকে `npm.cmd start` চালান। npm setup আগে চালানো থাকলে আবার manual import প্রয়োজন নেই।

সরাসরি SQL import করলে default demo password `CampusDemo2026!`। `.env`-এর custom `DEMO_PASSWORD` ব্যবহার করতে npm runner দিয়ে seed করুন; password ১২–২৫৬ অক্ষরের হতে হবে।

## কোড পরিবর্তনের সময়

Database setup-এর পরে `.env`-এ `APP_ORIGIN=http://localhost:5173` দিয়ে `npm.cmd run dev` চালান এবং `http://localhost:5173` খুলুন। সাধারণ `npm.cmd start` ব্যবহার করার আগে origin আবার `http://localhost:4000` করুন; `START-WINDOWS.cmd` নিজের ব্যবহৃত local origin ঠিক করে নেয়।

## চালাতে সমস্যা হলে

| সমস্যা | করণীয় |
|---|---|
| MySQL connection refused | MySQL/XAMPP চালু করুন; `.env`-এর host/port মিলিয়ে নিন |
| Access denied | `.env`-এর username/password ও database permission মিলিয়ে নিন |
| Unknown database | `.env`-এর `DB_NAME` অনুযায়ী database তৈরি করুন অথবা প্রথমবারের launcher setup ব্যবহার করুন |
| Schema not initialized / seed prerequisite | আগে `npm.cmd run db:migrate`, তারপর প্রয়োজন হলে `npm.cmd run db:seed` চালান |
| Demo account-এ login হচ্ছে না | ওই database-এ seed হয়েছে কি না এবং seed করার সময়ের demo password মিলিয়ে দেখুন |
| Port busy / Origin denied | Terminal-এর নতুন ঠিকানা ব্যবহার করুন; manual run-এ `PORT` ও `APP_ORIGIN` মিলিয়ে দিন |

## সহজ Student Portal ও ৮ সেমিস্টার

Student Portal-এ উপরে **Home, Edit Profile, Edit Registration, Email, All Services** আছে। পরিচয় অংশে নিজের ছবি, নাম, department, advisor ও student ID দেখা যায়। পাশের Academic services থেকে Enrollment, My Courses, Student Accounts, Evaluation, Lesson Plan, Attendance, Routine, Results ও Reports সরাসরি খোলা যায়। Campus & support-এ বাকি সেবা আছে; মোবাইলে Student services বোতাম থেকে মেনু খুলুন।

পেজের semester selector থেকে **Semester 1–8** নির্বাচন করা যায়; Current, Completed, Upcoming দিয়ে তালিকা ছোট করা যায়। কোর্স, attendance, routine, exams, results, bills ও প্রযোজ্য history সেই semester অনুযায়ী দেখাবে। CGPA ও completed credits cumulative থাকবে।

**Enrollment → Select semester → Select courses & enroll** থেকে checkbox দিয়ে এক বা একাধিক course এবং Regular, Retake বা Recourse নির্বাচন করে একসঙ্গে অনুরোধ পাঠানো যায়। আগের ফেল করা কোর্সের জন্য Retake; আগে পড়া কোর্স আবার নিতে Recourse। কোনো নির্বাচিত কোর্সে সমস্যা হলে পুরো submission বাতিল হয়, যাতে অর্ধেক অনুরোধ জমা না পড়ে। **Pending requests**-এ অপেক্ষার অবস্থা ও **Approved requests**-এ অনুমোদিত কোর্স দেখা যায়; assigned Advisor বা Admin অনুমোদন করলে My Courses-এ আসে। Pending request বাতিল অথবা grade না থাকা enrolled course Drop করা যায়। ৮-সেমিস্টারের local study plan-এ যেকোনো semester নির্বাচন করে অনুরোধ করা যায়; seat, credit load, prerequisite ও timetable conflict যাচাই থাকে। প্রকাশিত বা সংরক্ষিত grade-এর attempt academic history হিসেবে থাকবে।

**Class Routine**-এ weekly time grid ও list view আছে। **Detailed Results**-এ semester result, course-wise assessment breakdown এবং পূর্ণ academic history দেখা যায়। **Reports** থেকে enrollment, semester/full transcript, passed/failed history, payment status, course gradesheet ও অনুমোদিত admit card-এর ধরন বেছে preview, PDF download ও print করা যায়। কেবল নিজের প্রকাশিত result ও যাচাইকৃত payment দেখাবে।

**Edit Profile**-এ personal, address, guardian, photo, password ও correction request আলাদা ট্যাবে আছে। **Edit Registration**-এ academic identity ও admission information দেখা যায়। **Email** থেকে recovery request পাঠালে Admin-এর Helpdesk-এ ticket তৈরি হয়; একই পেজে তার reply ও status দেখা যায়।

**Campus Services → Thesis Management** থেকে নির্বাচিত semester-এ topic ও proposal জমা দিন। Admin topic অনুমোদন করে supervisor দিলে একই পেজে PDF জমা দেওয়া ও supervisor-এর feedback দেখা যাবে। Supervisor শুধু নিজের assigned thesis-এর submission দেখতে ও feedback দিতে পারবেন।

এই dataset-এ **১০০জন নতুন demo student**, **১০০টি course**, এবং ৮ সেমিস্টারজুড়ে সম্পর্কযুক্ত academic/financial/library/helpdesk/material/notice/advising/evaluation records আছে। মূল ফিচারের নতুন sample release-এ ১০০টি thesis example এবং advisor approval-এর জন্য pending course request আছে। Thesis example-এ draft, submitted ও supervisor-assigned অবস্থার নমুনা আছে। Semester 1–4-এ published pass/fail history, Semester 5-এ চলতি enrollment এবং Semester 6–8-এ course selection-এর উদাহরণ আছে। পুরোনো demo records মুছে ফেলা হয়নি।

নতুন account: `student001@demo.campus.test` থেকে `student100@demo.campus.test`। পরিচিত `student@campus.test` account-ও এই ৮-সেমিস্টারের plan ব্যবহার করে। সব নতুন sample account-এর password নিচের demo password setting অনুযায়ী। নমুনা curriculum/email/evaluation তথ্য demonstration-এর জন্য; university policy হিসেবে দাবি করা হয়নি।

## Demo login

Default password: **CampusDemo2026!**। `.env`-এ `DEMO_PASSWORD` দিয়ে নতুন database seed করলে সেই password ব্যবহার হবে; আগে তৈরি account-এর password বদলাবে না। সরাসরি SQL import-এ default password প্রযোজ্য।

| Role | Email |
|---|---|
| Student | student@campus.test |
| Admin | admin@campus.test |
| Teacher | teacher@campus.test |
| Advisor | advisor@campus.test |
| Accounts Officer | accounts_officer@campus.test |
| Librarian | librarian@campus.test |
| Thesis Supervisor | thesis_supervisor@campus.test |

Admin/Advisor/Teacher-এর **Student portal management** থেকে অনুমোদিত profile correction, evaluation period, advising, PDF materials, manual routine, university email, curriculum, admit-card approval ও digital ID settings পরিচালনা করা যায়। প্রকৃত university policy/data দেওয়া না থাকলে সংশ্লিষ্ট পেজে unavailable/pending দেখাবে।

## সংযুক্ত staff portal ও student management

Admin-এর **Students → Add student** থেকে এক ফর্মে login account, student ID, program/batch, আটটি semester-এর plan, admission, advisor, guardian/address/contact ও photo যোগ করা যায়। পরিচিত program/batch-এর বিদ্যমান plan নির্বাচন করলে সেটিই নতুন student ব্যবহার করবে। Student-এর record খুলে তথ্য, account access, university email, portal password ও admit-card eligibility পরিচালনা করুন; Academic records, Accounts, Library, Requests & advising এবং Thesis ট্যাবে একই shared records দেখা যায়।

প্রতিটি staff portal-এর **Student Requests**-এ নিজের দায়িত্বের কাজ সরাসরি আসে। শুরুতে **All semesters** দেখায়; student ID/name দিয়ে খোঁজা ও semester বেছে নেওয়া যায়। পুরোনো semester-এর record-ও সংশ্লিষ্ট staff workspace থেকে খোলা যায়।

| Student-এর কাজ | কে পরিচালনা করবেন | কোথায় |
|---|---|---|
| Enrollment / Retake / Recourse | Assigned Advisor বা Admin | Course enrollment approvals → Approve / Reject |
| Profile correction | Admin | Profile correction requests |
| Advising meeting | Assigned Advisor বা Admin | Academic advising meetings |
| Fee payment submitted | Accounts Officer বা Admin | Student payment verification |
| Attendance correction / grade review | Assigned Teacher বা Admin | Attendance corrections / Published result review requests |
| Complaint / email recovery | Admin | Complaints and helpdesk → Reply / Resolve |
| Document request | Admin | Student document requests → Approve / Mark ready |
| Book reservation / renewal / return | Librarian বা Admin | Library request categories / Books on loan |
| Thesis proposal / PDF | Admin, তারপর assigned Supervisor | Supervisor assignment / Submission feedback |

Teacher নিজের course-এর attendance, assessments, draft marks ও material পরিচালনা করবেন। Admin-ও একই যাচাইসহ academic maintenance করতে পারেন। Student-এর course load, prerequisite, seat, timetable, payment verification ও published-result নিয়ম সংশ্লিষ্ট action-এর সময় যাচাই হয়। অনুরোধের সিদ্ধান্ত ও staff-এর পরিবর্তন একই database record-এ সংরক্ষিত হয়; Student Portal-এর **Refresh** দিয়ে সর্বশেষ অবস্থা দেখা যায়।

নতুন program/batch হলে আগে নির্দিষ্ট আটটি semester, academic policy, course offering এবং curriculum প্রস্তুত করুন। Student-এর পুরোনো academic/financial/service history-কে অন্য plan-এ বিচ্ছিন্ন করে এমন পরিবর্তন বন্ধ থাকবে; sign-in বন্ধ করতে account access পরিবর্তন করা যায়।

Teacher নিজের assigned course-এর notice দিতে পারবেন। Fee payment Accounts যাচাই করার পরই receipt পাওয়া যায়; admit card-এর জন্য Admin-এর eligibility approval প্রয়োজন। Digital ID চালু করতে Admin-কে institution name, প্রকাশযোগ্য তথ্য ও QR validity নির্ধারণ করতে হবে। University Email-এর demo `.test` address বাস্তব mailbox তৈরি করে না; প্রতিষ্ঠানের HTTPS recovery link ও নির্দেশনা Admin configure করবেন।

## Backup

`npm.cmd run db:backup` দিয়ে local database backup নিন। `npm.cmd run db:backup:verify` নতুন আলাদা `_test` database-এ restore করে যাচাই করে; এর জন্য CREATE DATABASE permission দরকার। `.backups/`-এ আগের database backup এবং cleanup-এর recovery ZIP রাখা আছে। এগুলো অ্যাপ চালানোর অংশ নয়, কিন্তু হারানো data/source ফেরত পাওয়ার জন্য সংরক্ষিত।

## কোন কোড কোথায়

Portal অনুযায়ী frontend আলাদা করা হয়েছে। প্রতিটি portal-এর পেজ, component, navigation ও style তার নিজের folder-এ থাকে। সব portal-এর একই কাজের জন্য ব্যবহৃত কোড `shared`-এ থাকে। `@/` দিয়ে শুরু হওয়া import হলো `web/` থেকে নেওয়া পথ; যেমন `@/portals/student`।

```text
web/
  main.tsx                     অ্যাপ চালুর ছোট entry point
  app/                         App routing ও error boundary
  portals/
    student/                   Student Portal
      pages/                   Home, Enrollment, Results, Accounts ইত্যাদি
      components/              Student-এর table, record ও semester controls
      layout/                  StudentShell
      styles/                  Student Portal-এর CSS
      navigation.ts            Student menu ও service তালিকা
      index.ts                 Student module-এর public exports
    admin/                     Student maintenance, catalog, portal settings
    teacher/                   Teacher materials ও teacher menu
    advisor/                   Advising review ও advisor menu
    supervisor/                Assigned thesis ও feedback workspace
    accounts/                  Accounts Officer-এর service menu
    library/                   Librarian-এর service menu
    shared/                    Staff dashboard, requests ও operations
  features/
    auth/                      Login ও password পরিবর্তন
    thesis/                    Student/staff-এর যৌথ thesis workspace
  shared/                      API client, hooks, types ও সাধারণ components
  styles/                      অ্যাপের সাধারণ CSS

server/
  index.js                     Server চালু ও বন্ধ করা
  app.js                       Middleware, API modules ও built frontend যুক্ত করা
  core/                        Database, security, validation ও shared scope
  modules/
    auth/                      Login, session, logout ও password API
    student/                   Profile, enrollment, services, reports ও thesis API
    admin/                     Student maintenance ও catalog API
    staff/                     Staff inbox, overview ও shared operations
  assets/fonts/                PDF তৈরির font ও license

db/                            schema.sql, seed.sql, setup ও SQL statement reader
scripts/                       Local launcher, development ও backup helpers
START-WINDOWS.cmd              Windows থেকে অ্যাপ চালানো
```

| কাজ / Portal | Frontend | Backend |
|---|---|---|
| Student | `web/portals/student/pages/` | `server/modules/student/` |
| Admin: student যোগ/সম্পাদনা | `web/portals/admin/pages/StudentManagement.tsx` | `server/modules/admin/students.routes.js` |
| Admin: catalog ও settings | `web/portals/admin/pages/` ও `components/` | `server/modules/admin/catalog.routes.js`, সংশ্লিষ্ট student/staff API |
| Teacher | `web/portals/teacher/TeacherPortal.tsx` | `server/modules/staff/operations/`, material-এর জন্য student services API |
| Advisor | `web/portals/advisor/AdvisorPortal.tsx` | `server/modules/staff/operations/`, student portal API |
| Accounts / Library | `web/portals/accounts/`, `web/portals/library/` | `server/modules/staff/operations/` |
| Thesis Supervisor | `web/portals/supervisor/ThesisSupervisorPortal.tsx`, `web/features/thesis/` | `server/modules/student/thesis.routes.js` |
| সব staff-এর Student Requests | `web/portals/shared/requests/StaffInbox.tsx` | `server/modules/staff/inbox.routes.js` |

Teacher, Advisor, Accounts ও Library-এর সাধারণ form/table `web/portals/shared/operations/Operations.tsx`-এ এবং তাদের server-side অনুমতি ও কাজের নিয়ম `server/modules/staff/operations/`-এ থাকে। প্রতিটি role-এর জন্য একই validation-এর আলাদা copy নেই। Student-এর অনুরোধ ও staff-এর সিদ্ধান্ত আগের একই record ও API ব্যবহার করে।

Schema ও sample data যথাক্রমে `db/schema.sql` ও `db/seed.sql`-এ থাকে। `START-WINDOWS.cmd` একই setup runner ব্যবহার করে। `dist/` হলো generated build এবং `node_modules/` হলো installed dependencies; কোড পরিবর্তন করতে `web/` বা `server/` ব্যবহার করুন। `package.json`, `package-lock.json`, build config ও `.env` local run-এর জন্য প্রয়োজন।

Existing TypeScript/hash navigation এবং revocable server sessions রাখা হয়েছে। এগুলো JavaScript/React Router ও JWT/refresh wording-এর আগের implementation choices; নতুন আলাদা authentication/database তৈরি করা হয়নি।
