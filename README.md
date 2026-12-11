# 🎓 TutorConnect — Tutor Marketplace

Frontend + Backend একসাথে, একটাই project। **Node.js + Express.js + MongoDB**।

---

## 🚀 VS Code-এ চালানোর নিয়ম (৪ ধাপ)

```bash
# 1. এই ফোল্ডারটা VS Code-এ খোলো, তারপর terminal-এ:
npm install

# 2. .env ফাইল বানাও
cp .env.example .env         # Windows হলে: copy .env.example .env

# 3. demo data ঢোকাও (MongoDB চালু থাকতে হবে)
npm run seed

# 4. চালাও
npm run dev                  # অথবা: npm start
```

তারপর ব্রাউজারে খোলো 👉 **http://localhost:5000**

> `npm run dev`-এর জন্য nodemon লাগে, সেটা `npm install`-এই চলে আসে।
> শুধু `npm start` দিলেও চলবে।

### MongoDB
- **Local**: MongoDB Compass / mongod চালু থাকলে কিছু বদলাতে হবে না
  (`mongodb://127.0.0.1:27017/tutorconnect`)।
- **Atlas (cloud)**: `.env`-এর `MONGO_URI`-তে তোমার connection string বসাও।

### Demo login (seed করার পর) — সবার password `123456`
| Role | Email |
|---|---|
| 👑 Admin | `admin@tutorconnect.com` |
| 👨‍🎓 Student | `tanvir.rahman@mail.com` |
| 👩‍🏫 Tutor | `nusrat.jahan@mail.com` |

> MongoDB ছাড়াও site খুলবে — তখন **demo mode**-এ `public/js/data.js`-এর সাজানো data দেখাবে,
> কিন্তু login/request/payment আসলে save হবে না।

---

## 📁 Folder structure

```
tutorconnect/
├── server.js              Express + Socket.IO + frontend serve
├── package.json
├── .env / .env.example
├── public/                👉 FRONTEND
│   ├── *.html             সব page
│   ├── css/style.css
│   └── js/
│       ├── api.js         ⭐ backend-এর সাথে কথা বলে
│       ├── data.js        demo data (backend বন্ধ থাকলে fallback)
│       ├── ui.js          icon, avatar, sidebar, toast, modal, tutor card
│       └── pages.js       প্রতিটা page-এর logic
├── src/                   👉 BACKEND
│   ├── config/db.js
│   ├── models/            User, Tutor, Request, Review, Conversation,
│   │                      Message, Payment, Notification, Report
│   ├── controllers/       সব business logic
│   ├── routes/            URL → controller
│   ├── middleware/        JWT auth, role guard, error, file upload
│   ├── utils/match.js     ⭐ Smart Tutor Matching algorithm
│   └── seed/seed.js       demo data seeder
└── uploads/               certificate upload
```

---

## ✅ কোন feature সত্যিই কাজ করে

| Feature | অবস্থা |
|---|---|
| Register / Login (Student, Tutor, Admin) | ✅ JWT + bcrypt, database-এ save হয় |
| Tutor Search + Filter + Sort | ✅ database থেকে আসে |
| Smart Tutor Matching (% Match) | ✅ server-এ হিসাব হয় (`src/utils/match.js`) |
| Tutor Profile + Availability + Reviews | ✅ real data |
| Tutor Verification (Admin approve/reject) | ✅ Verified badge issue হয় |
| Tuition Request পাঠানো / Accept / Reject | ✅ |
| Rating & Review | ✅ average auto-update হয় |
| Chat (Student ↔ Tutor) | ✅ message database-এ save, ৫ সেকেন্ড পর পর refresh |
| Payment + 5% Commission | ✅ dummy gateway, transaction save হয় |
| Student / Tutor / Admin Dashboard | ✅ real number |
| Admin Revenue Chart | ✅ আসল payment থেকে |
| Notification | ✅ API আছে (`/api/notifications`) |

---

## ⭐ Smart Tutor Matching (`src/utils/match.js`)

Student-এর requirement vs tutor profile — মোট **১০০ নম্বর**:

| অংশ | নম্বর | কীভাবে |
|---|---|---|
| Subject | 30 | Main subject মিললে ৩০, extra subject-এ ২২; class range-এর বাইরে হলে ৭০% কাটা |
| Location | 20 | একই এলাকা = ২০; নাহলে Haversine distance (≤3km=18, ≤6km=14, ≤10km=9); Online হলে ২০ |
| Budget | 20 | Budget-এর ভিতরে = ১৮–২০; সামান্য বেশি = ১২/৬; অনেক বেশি = ০ |
| Availability | 15 | Day overlap ৫০% + time slot overlap ৫০% |
| Trust | 15 | Verified badge ৬ + rating ৬ + completed tuition ৩ |

```http
POST /api/tutors/match
{ "subject":"Mathematics", "grade":10, "location":"Mirpur", "budget":5000,
  "days":["Sun","Tue","Thu"], "time":{"from":"19:00","to":"21:00"} }
```
Response-এ `match` (score) আর `breakdown` দুটোই আসে — presentation-এ "৯৫% Match কেন" দেখাতে পারবে।

---

## 💳 Commission model
`.env`-এ `PLATFORM_COMMISSION=5`। Tuition fee ৳5,000 হলে →
platform revenue ৳250, tutor পায় ৳4,750, student দেয় ৳5,250।

---

## 📡 API সংক্ষেপে

| Group | Endpoints |
|---|---|
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `GET/PUT /api/auth/me`, `PUT /api/auth/password` |
| Tutors | `GET /api/tutors`, `POST /api/tutors/match`, `GET /api/tutors/:id`, `GET /api/tutors/compare`, `PUT /api/tutors/me`, `POST /api/tutors/me/certificates`, `POST /api/tutors/:id/favorite` |
| Requests | `POST /api/requests`, `GET /api/requests/my`, `GET /api/requests/incoming`, `GET /api/requests/open`, `PUT /api/requests/:id/status`, `POST /api/requests/:id/trial` |
| Reviews | `POST /api/reviews`, `GET /api/reviews/tutor/:id`, `PUT/DELETE /api/reviews/:id` |
| Chat | `GET/POST /api/chat/conversations`, `GET/POST /api/chat/:id/messages` |
| Payments | `GET /api/payments/quote`, `POST /api/payments`, `GET /api/payments/my`, `GET /api/payments/earnings` |
| Dashboard | `GET /api/dashboard/student`, `GET /api/dashboard/tutor` |
| Notifications | `GET /api/notifications`, `PUT /api/notifications/read-all` |
| Admin | `GET /api/admin/stats`, `/revenue`, `/users`, `/verification`, `/tuitions`, `/transactions`, `/reviews`, `/reports` + PUT/DELETE action |

Protected route-এ header লাগবে: `Authorization: Bearer <token>`

---

## 🔒 নিরাপত্তা
- Password bcrypt দিয়ে hash, কখনো response-এ যায় না
- JWT + role-based guard (`protect`, `authorize('admin')`)
- Login route-এ rate limit
- Mongoose validation + centralized error handler
- Blocked user কিছুই করতে পারে না
- Certificate upload: শুধু jpg/png/pdf, সর্বোচ্চ 5MB

---

## 👥 Team
| নাম | Roll | কাজ |
|---|---|---|
| | | Backend (auth, tutor, matching) |
| | | Backend (request, payment, admin) |
| | | Frontend (student & tutor side) |
| | | Frontend (admin panel, chat) |

---

## 🆕 Merged from `tutorconnect-fixed` (blue theme)

| Feature | File | Backend |
|---|---|---|
| Tutor Profile (tabs, availability, reviews, booking sidebar) | `public/tutor-profile.html` | `GET /api/tutors/:id` |
| Trial class booking (creates a request with a trial class) | `public/tutor-profile.html` | `POST /api/requests`, `POST /api/requests/:id/trial` |
| Choose Your Category (live counts) | `public/categories.html` | `GET /api/tuition-jobs/categories/summary` |
| Tuition Jobs / Requests (filters, pagination, details) | `public/tuition-jobs.html` | `GET /api/tuition-jobs`, `/meta/filters`, `/:jobId` |

```bash
npm run seed        # users, tutors, reviews ...
npm run seed:jobs   # 1000 demo tuition requests (categories + tuition jobs)
# or both:
npm run seed:all
```
Whole site now uses a blue palette (`--primary: #2563EB` in `public/css/style.css`; Tailwind pages use the same blues).
Trial class / hire / review need a **student login** (`tanvir.rahman@mail.com` / `123456`).

---

## 🆕 Round 2 — all buttons, 1000 tutors, photos, badges, premium category & profile

**Run order**
```bash
npm install
cp .env.example .env
npm run seed:all     # demo users + 1000 tutors (photos, badges, categories) + 1000 tuition jobs
npm run dev
```
`npm run seed:tutors` alone re-creates only the 1000 tutors (login `t1@seed.tutorconnect.com` / `123456`).

**Tutors:** 1000 teachers with profile photos (randomuser.me portraits, initials fallback if offline) and badges:
★ **Genius** (rating ≥ 4.8, ≥ 10 reviews, ≥ 20 tuitions) · ✔ **Verified** (admin approved) · ✦ **New** (joined < 30 days).
Tutors can upload their own photo from *My Profile*. Badges show on tutor cards, the profile and the category drawer; Find Tutor can filter by *Category* and *Teacher type*.

**Categories (premium):** teachers available, verified / genius / new counts, open-for-booking %, avg fee, avg rating, open tuition requests, search + sort, and a **Book a teacher** drawer (top tutors → *Book trial* jumps straight to the booking card). API: `GET /api/tutors/category-stats`.

**Tutor profile (premium):** photo, badges, category chips, stat tiles, Save / Share / Message, trial-class booking, similar tutors.

**Every button now works** (page `view.html?v=…`, role based):
- Student: My Requests (cancel / complete / trial), Favorites, My Classes (Join = Jitsi video room), Profile, Settings
- Tutor: My Profile (+ photo, certificates, availability), My Students (accept / reject / start / complete / confirm trial), Earnings, Reviews, Settings
- Admin: Users (block / delete), Tuition Requests, Reviews (hide), Reports, Finance (refund approve / reject), Settings
- Alerts / bell → Notifications, Join Class → video room, footer links → `info.html`, Forgot password → guidance modal

## Home page: browse all tutors (new)
`public/js/browse.js` + the "Browse all tutors" section in `public/index.html`:
category tabs, Verified / New (pending) sections with Load more, search by name/subject/education,
gender filter, premium gender-matched cards and a one-click Request box (student login required).
API: `GET /api/tutors?verified=true|false&category=&q=&gender=&sort=&page=&limit=`.
After pulling this update re-run `npm run seed:tutors` to refresh the 1000 tutors.


---
**Avatars:** `npm run avatars` regenerates `public/avatars/` (male/female × online/offline). Full list of changes: `CHANGES.md`.

**Quick start:** Windows -> double-click `start-windows.bat` (installs, seeds once, starts, opens the browser). Mac/Linux -> `./start-mac-linux.sh`. To re-seed, delete the `.seeded` file.

---

## ✨ নতুন ৪টা ফিচার

| # | Feature | কে কোথায় পাবে |
|---|---|---|
| 1 | **Smart Backup Tutor + Learning Continuity** | Student/Tutor sidebar → *Learning Progress* |
| 2 | **Promise Tracker** (`Promise Kept: 87%` badge) | Student/Tutor sidebar → *Promises* |
| 3 | **Guardian Pass** (লগইন ছাড়া অভিভাবকের লিংক) | Tutor → *Class Notes*, Student → *Guardian Pass* |
| 4 | **Session Escrow** (ক্লাসভিত্তিক নিরাপদ পেমেন্ট) | Student/Tutor → *Class Escrow*, Admin → *Session Escrow* |

বিস্তারিত: `CHANGES.md`-এর শেষ অংশ। নতুন কিছু install করতে হবে না, আগের মতোই `npm install` → `npm run seed:all` → `npm run dev`।

### দ্রুত টেস্ট করার ধাপ (demo password: `123456`)
1. **Student** (`tanvir.rahman@mail.com`) একজন tutor-কে request পাঠাক → **Tutor** (`nusrat.jahan@mail.com`) request *Accept* করুক (My Students)।
2. **Learning Progress:** tutor chapter যোগ করে *Start / Mark done* দেয়। তারপর tutor *"I can no longer teach this student"* চাপলে student-এর পেজে *Find a backup tutor* আসে → tutor বেছে "share my progress" টিক দিয়ে *Continue* দিলে নতুন tutor আগের চ্যাপ্টার হিসাব দেখতে পায়।
3. **Promises:** tutor ২–৩টা promise যোগ করে; student *Kept / Not kept* চাপে। ৩টা review হলে tutor-এর কার্ডে ও প্রোফাইলে badge দেখায়।
4. **Guardian Pass:** tutor *Class Notes*-এ নোট লেখে; student *Guardian Pass*-এ লিংক বানিয়ে কপি করে; লগইন ছাড়া (incognito window-তে) লিংক খুললেই অগ্রগতি দেখা যায়। *Revoke* দিলে লিংক সাথে সাথে বন্ধ।
5. **Session Escrow:** student *Class Escrow*-এ ক্লাসের সময় (এখনকার সময় দিলে সাথে সাথে confirm করা যায়) ও bKash নম্বর (`01712345678`) দিয়ে pay করে → টাকা *held*। student ও tutor দুজনে *Class held ✔* চাপলে টাকা tutor-এর earning-এ যায়। *Report problem* চাপলে admin (*Session Escrow* পেজ) release বা refund করে।

### নতুন `.env` অপশন (সব optional, default দেওয়া আছে)
`ESCROW_SESSIONS_PER_MONTH=8`, `ESCROW_AUTO_RELEASE_HOURS=48`, `PROMISE_PERIOD_DAYS=30`, `PROMISE_BADGE_MIN=3`, `PROMISE_REVIEW_AFTER_DUE=false`, `GUARDIAN_PASS_DAYS=90`
