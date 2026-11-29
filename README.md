# Smart University ERP — Local Student Portal

React + Vite, Express ও MySQL/MariaDB দিয়ে তৈরি লোকাল ERP। Student Portal-এর প্রয়োজনীয় সোর্স ও সেটআপ রাখা হয়েছে। SP18 Thesis Management ও advanced/AI/career workflows বর্তমান সংস্করণে বন্ধ।

## লোকালি চালানো

1. Node.js 24 LTS এবং MySQL 8.0.16+ অথবা MariaDB 10.11+ থাকতে হবে। XAMPP ব্যবহার করলে MySQL চালু করুন।
2. প্রথমবার dependency লাগলে project folder-এ চালান:

   ```powershell
   npm.cmd ci
   ```

3. `START-WINDOWS.cmd` ডাবল-ক্লিক করুন। এটি build করে, প্রয়োজনীয় schema প্রস্তুত করে এবং browser খোলে। Window খোলা রাখুন; বন্ধ করতে Ctrl+C চাপুন।
4. নতুন database-এ প্রথমবার demo data যোগ হবে। বিদ্যমান account থাকলে পরের launch-এ demo data আবার যোগ হবে না।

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

Admin/Advisor/Teacher-এর **Student portal management** থেকে অনুমোদিত profile correction, evaluation period, advising, PDF materials, manual routine, university email, curriculum, admit-card approval ও digital ID settings পরিচালনা করা যায়। প্রকৃত university policy/data দেওয়া না থাকলে সংশ্লিষ্ট পেজে unavailable/pending দেখাবে।

## Backup

`npm.cmd run db:backup` দিয়ে local database backup নিন। `npm.cmd run db:backup:verify` নতুন আলাদা `_test` database-এ restore করে যাচাই করে; এর জন্য CREATE DATABASE permission দরকার। `.backups/`-এ আগের database backup এবং cleanup-এর recovery ZIP রাখা আছে। এগুলো অ্যাপ চালানোর অংশ নয়, কিন্তু হারানো data/source ফেরত পাওয়ার জন্য সংরক্ষিত।

## রাখা প্রধান ফাইল

- `web/`, `server/` — অ্যাপের সোর্স; `server/assets/fonts/`-এর font ও license PDF-এর জন্য দরকার।
- `db/smart-university.sql`, `db/setup.js`, `db/sql-statements.js` — একক database setup।
- `scripts/`, `START-WINDOWS.cmd` — local run ও backup।
- `package.json`, `package-lock.json`, build config, `.env` — dependency ও local settings।
- `dist/`, `node_modules/` — build output ও ইনস্টল করা প্রয়োজনীয় dependency।

Existing TypeScript/hash navigation এবং revocable server sessions রাখা হয়েছে। এগুলো JavaScript/React Router ও JWT/refresh wording-এর আগের implementation choices; নতুন আলাদা authentication/database তৈরি করা হয়নি।
