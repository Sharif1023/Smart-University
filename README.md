# Smart University ERP — Local Student Portal

React + Vite, Express ও MySQL/MariaDB দিয়ে তৈরি লোকাল ERP। Student Portal-এর মূল ২০টি সেবা, প্রয়োজনীয় সোর্স ও লোকাল সেটআপ রাখা হয়েছে। Thesis Management-এ topic, supervisor, PDF submission ও feedback আছে। Advanced/AI/career workflows বর্তমান সংস্করণের বাইরে।

## লোকালি চালানো

1. Node.js 24 LTS এবং MySQL 8.0.16+ অথবা MariaDB 10.11+ থাকতে হবে। XAMPP ব্যবহার করলে MySQL চালু করুন।
2. প্রথমবার dependency লাগলে project folder-এ চালান:

   ```powershell
   npm.cmd ci
   ```

3. `START-WINDOWS.cmd` ডাবল-ক্লিক করুন। এটি build করে, প্রয়োজনীয় schema প্রস্তুত করে এবং browser খোলে। Window খোলা রাখুন; বন্ধ করতে Ctrl+C চাপুন।
4. নতুন database-এ প্রথমবার demo data যোগ হবে। নতুন ৮-সেমিস্টারের demo release প্রথমবার চালালে বিদ্যমান database-এও নতুন sample dataset একবার যোগ হবে; একই version পরের launch-এ আবার যোগ হবে না। আগের account ও academic history থাকবে।

আগের `.env` ও database থাকলে সেগুলোই ব্যবহার হবে। নতুন কম্পিউটারে launcher প্রথমবার MySQL connection চাইবে এবং local database/account তৈরি করবে। নিজে configure করলে `.env.example` থেকে `.env` বানিয়ে `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` ঠিক করুন। Port default 4000; launcher যে ঠিকানা দেখায় সেটিই খুলুন।

## নিজে command দিয়ে চালানো

```powershell
npm.cmd run db:setup
npm.cmd start
```

`db:setup` schema ও demo seed একসঙ্গে বসায়। `npm.cmd start` typecheck/build করে অ্যাপ চালায়। শুধু schema update করতে `npm.cmd run db:migrate`; ইচ্ছা করে demo seed যোগ করতে `npm.cmd run db:seed`।

কোড পরিবর্তনের সময় `npm.cmd run dev` ব্যবহার করা যায়। সে ক্ষেত্রে `.env`-এ `APP_ORIGIN=http://localhost:5173` দিন এবং http://localhost:5173 খুলুন। সাধারণ launcher আবার ব্যবহার করলে সেটি নিজের local origin ঠিক করে।

## একটিমাত্র SQL ফাইল

`db/smart-university.sql`-এ সম্পূর্ণ schema, প্রয়োজনীয় migration guards ও demo seed আছে। MySQL Workbench/phpMyAdmin-এ target database নির্বাচন করে পুরো ফাইলটি import করা যায়। আলাদা schema/seed/update ফাইল প্রয়োজন নেই। `db/setup.js` এই একই SQL ব্যবহার করে; SQL ফাইলটি database নিজে create/select/reset করে না।

পুরোনো data রেখে upgrade-এর জন্য schema-only command ব্যবহার করুন। Demo seed হলো উদাহরণ data; প্রয়োজন ছাড়া ব্যবহৃত database-এ সেটি পুনরায় চালাবেন না। নতুন schema পরিবর্তন হলে আগের applied migration block/checksum পরিবর্তন না করে নতুন version যোগ করতে হবে।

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

## রাখা প্রধান ফাইল

- `web/`, `server/` — অ্যাপের সোর্স; `server/assets/fonts/`-এর font ও license PDF-এর জন্য দরকার।
- `db/smart-university.sql`, `db/setup.js`, `db/sql-statements.js` — একক database setup।
- `scripts/`, `START-WINDOWS.cmd` — local run ও backup।
- `package.json`, `package-lock.json`, build config, `.env` — dependency ও local settings।
- `dist/`, `node_modules/` — build output ও ইনস্টল করা প্রয়োজনীয় dependency।

Existing TypeScript/hash navigation এবং revocable server sessions রাখা হয়েছে। এগুলো JavaScript/React Router ও JWT/refresh wording-এর আগের implementation choices; নতুন আলাদা authentication/database তৈরি করা হয়নি।
