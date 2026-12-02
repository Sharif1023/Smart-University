# Smart University ERP

বিশ্ববিদ্যালয়ের Student Portal ও সংশ্লিষ্ট Admin, Teacher, Advisor এবং অন্যান্য staff portal-এর লোকাল অ্যাপ। Student Portal-এর ফিচার ও সম্পন্ন কাজ জানতে [STUDENT-PORTAL.md](STUDENT-PORTAL.md) দেখুন।

## ব্যবহৃত প্রযুক্তি

| অংশ | প্রযুক্তি | কী কাজে ব্যবহার হয়েছে |
|---|---|---|
| Frontend | React 19, TypeScript 5.9, HTML ও CSS | Portal-এর পেজ, ফর্ম ও মোবাইলে ব্যবহারযোগ্য ডিজাইন |
| Backend | Node.js, TypeScript ও Express 5 | API, request processing ও কাজের নিয়ম পরিচালনা |
| Database | MySQL / MariaDB, `mysql2` | তথ্য সংরক্ষণ এবং backend-এর সঙ্গে database সংযোগ |
| Build ও packages | Vite 7, React Fast Refresh, `tsx`, npm | Live development, TypeScript চালানো, build ও dependency পরিচালনা |
| API communication | Browser Fetch API, HTTP ও JSON | Frontend ও backend-এর মধ্যে তথ্য আদান-প্রদান |
| Login ও password | Cookie-based sessions, Node.js Crypto (`scrypt`) | Login session ও password hashing |
| API protection | Helmet, `express-rate-limit` | Security headers ও নির্দিষ্ট API-তে request limit |
| PDF reports | PDFKit | Transcript, gradesheet, receipt ও অন্যান্য PDF তৈরি |
| QR code | `qrcode` | Digital Student ID-এর verification QR তৈরি |

## যা লাগবে

- Node.js 24 LTS
- MySQL 8.0.16+ অথবা MariaDB 10.11+
- XAMPP ব্যবহার করলে তার MySQL চালু থাকতে হবে।

## সহজভাবে চালানো — Windows

**প্রথমবার:**

1. XAMPP Control Panel থেকে **MySQL → Start** করুন।
2. Project folder-এ PowerShell খুলে চালান:

   ```powershell
   cd D:\Website\smart-university
   npm.cmd ci
   ```

3. `START-WINDOWS.cmd` ডাবল-ক্লিক করুন।
4. `.env` না থাকলে MySQL connection-এর তথ্য চাইবে। XAMPP-এর default হলে host `127.0.0.1`, port `3306`, username `root`, password ফাঁকা দিন। নিজের connection আলাদা হলে সেটি দিন। Launcher database ও account তৈরি করে প্রয়োজনীয় demo data বসাবে।
5. Browser খুললে login করুন। সাধারণ ঠিকানা `http://localhost:4000`; launcher অন্য ঠিকানা দেখালে সেটিই ব্যবহার করুন।

**পরেরবার:** MySQL চালু করে `START-WINDOWS.cmd` খুলুন। আগের `.env` ও database ব্যবহার হবে। পুরোনো demo database-এ নতুন sample release না থাকলে সেটি একবার যোগ হবে; একই release বারবার তৈরি হবে না।

চালানোর window খোলা রাখুন। অ্যাপ বন্ধ করতে **Ctrl+C** চাপুন।

## নিজে command দিয়ে setup করতে চাইলে

উপরের Windows launcher ব্যবহার করলে এই ধাপগুলো আলাদা করে করতে হবে না।

1. MySQL চালু করে phpMyAdmin/Workbench-এ একটি database তৈরি করুন:

   ```sql
   CREATE DATABASE IF NOT EXISTS smart_university
     CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

2. `.env` না থাকলে `.env.example` copy করে `.env` বানান। তৈরি করা database-এর তথ্য দিন:

   ```dotenv
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_NAME=smart_university
   DB_USER=root
   DB_PASSWORD=
   PORT=4000
   APP_ORIGIN=http://localhost:4000
   ```

   MySQL password থাকলে `DB_PASSWORD`-এ সেটি দিন। আগে থেকে `.env` থাকলে তার connection ব্যবহার করুন; নতুন করে copy করবেন না। MySQL account-এর ওই database-এ table, view ও stored procedure তৈরির অনুমতি থাকতে হবে।

3. Project folder থেকে চালান:

   ```powershell
   npm.cmd ci
   npm.cmd run db:migrate
   npm.cmd run db:seed
   npm.cmd start
   ```

4. Terminal-এ দেখানো ঠিকানা browser-এ খুলুন।

## Demo login

Default password: **`CampusDemo2026!`**

| Portal | Email |
|---|---|
| Student | `student@campus.test` |
| Admin | `admin@campus.test` |
| Teacher | `teacher@campus.test` |
| Advisor | `advisor@campus.test` |
| Accounts | `accounts_officer@campus.test` |
| Library | `librarian@campus.test` |
| Thesis Supervisor | `thesis_supervisor@campus.test` |

আরও ১০০টি student account: `student001@demo.campus.test` থেকে `student100@demo.campus.test`।

Seed করার সময় `.env`-এ `DEMO_PASSWORD` দেওয়া থাকলে নতুন demo account-এর জন্য সেই password প্রযোজ্য। আগে তৈরি account-এর password seed করে বদলাবে না।

## Database-এর ফাইল ও প্রয়োজনীয় command

- `db/schema.sql` — database-এর structure ও update।
- `db/seed.sql` — demo accounts ও sample data।

| কাজ | Command |
|---|---|
| শুধু schema তৈরি/update; demo data যোগ হবে না | `npm.cmd run db:migrate` |
| প্রস্তুত database-এ demo data যোগ করা | `npm.cmd run db:seed` |
| Schema ও demo data একসঙ্গে setup | `npm.cmd run db:setup` |
| Database backup নেওয়া | `npm.cmd run db:backup` |
| অ্যাপ build করে চালানো | `npm.cmd start` |

**পুরোনো data রেখে চালাতে:** আগের `.env` রেখে `npm.cmd run db:migrate`, তারপর `npm.cmd start` চালান। এতে demo seed চলে না। Sample data দরকার হলেই `db:seed` ব্যবহার করুন।

**সরাসরি SQL import করতে:** একই database নির্বাচন করে আগে সম্পূর্ণ `db/schema.sql`, তারপর প্রয়োজন হলে সম্পূর্ণ `db/seed.sql` import করুন। ফাইলগুলো database তৈরি করে না। এরপর `.env` মিলিয়ে `npm.cmd start` চালান। সরাসরি SQL import-এর demo password `CampusDemo2026!`।

## কোড পরিবর্তনের সময়

MySQL চালু এবং database setup করা থাকলে project folder থেকে চালান:

```powershell
npm.cmd run dev
```

অথবা `START-DEV.cmd` খুলুন। VS Code থেকে **F5 → ERP: Live development** দিয়েও চালাতে পারবেন। Browser নিজে খুলবে; সাধারণ ঠিকানা `http://127.0.0.1:5173`। Port ব্যস্ত থাকলে terminal-এর নতুন ঠিকানা ব্যবহার করুন। `.env`-এর origin আলাদা করে বদলাতে হবে না।

- `.tsx` বা CSS পরিবর্তন করে **Ctrl+S** দিলে browser-এ update দেখা যাবে।
- Backend `.ts` পরিবর্তন করলে API server নিজে restart হবে এবং browser আবার বর্তমান পেজের তথ্য আনবে।
- TypeScript-এর ভুল terminal ও VS Code-এ দেখা যাবে। বন্ধ করতে **Ctrl+C** চাপুন।
- `.env` পরিবর্তনের পরে development আবার চালান। SQL পরিবর্তন প্রয়োগ করতে প্রযোজ্য database command চালাতে হবে।

যাচাই করতে `npm.cmd run typecheck`, `npm.cmd test` ও `npm.cmd run build` ব্যবহার করুন। সব নিজস্ব application/script source `.ts`/`.tsx`-এ আছে; `dist/`-এর browser files build-এর সময় তৈরি হয়।

## সাধারণ সমস্যার সমাধান

| সমস্যা | করণীয় |
|---|---|
| MySQL-এ connect হচ্ছে না | MySQL চালু আছে কি না এবং `.env`-এর host/port দেখুন |
| Access denied | MySQL username, password ও database permission মিলিয়ে নিন |
| Unknown database | `.env`-এর `DB_NAME` অনুযায়ী database তৈরি করুন; বিদ্যমান `.env` থাকলে launcher database তৈরি করার ধাপ এড়িয়ে যায় |
| Schema তৈরি নেই | আগে `npm.cmd run db:migrate` চালান; demo login চাইলে তারপর `npm.cmd run db:seed` চালান |
| Login হচ্ছে না | Seed হয়েছে কি না এবং seed করার সময়ের password মিলিয়ে দেখুন |
| Port busy / Origin denied | Terminal-এর ঠিকানা ব্যবহার করুন; manual run-এ `PORT` ও `APP_ORIGIN` মিলিয়ে দিন |
