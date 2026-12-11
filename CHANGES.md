# TutorConnect – what changed in this version

## New: Reports system (user reports + admin moderation)
- **Report a user:** tutor profile has a new **⚑ Report** button (modal: reason + details). Students can report a tutor from *My Requests*,
  tutors can report a student from *My Students*. Backend: `POST /api/reports` (now also blocks invalid reasons, >1000 char details and duplicate
  active reports against the same user, and notifies every admin).
- **My Reports** (new sidebar item for student + tutor, `view.html?v=myreports`): list of the reports you sent with status + admin note.
- **Admin > Reports page** upgraded: status filter tabs (All / Open / Reviewing / Resolved / Dismissed), admin note + date columns,
  reporter/against role, and a **Block user** button. Changing a report's status now sends a notification to the reporter.
- **Admin dashboard:** new **Open Reports** counter card (links to the open reports).
- `seed.js` creates 4 sample reports (open / reviewing / resolved / dismissed) so the page is not empty. Run `npm run seed` again to get them.
- Nothing was removed: existing routes, views and buttons are unchanged.

## Fix: data (promises, escrow, reports ...) disappeared after restart / new zip
- Cause: the seed scripts wipe the database, and `start-*.bat/sh` run `seed:all` whenever the local `.seeded` file is missing
  (it is never inside a zip). A fresh folder therefore wiped the shared Atlas database.
- Now `seed`, `seed:tutors`, `seed:jobs` **skip automatically if the data already exists**. To wipe on purpose: `npm run seed:reset`.

## Base
Everything comes from `tutorconnect-final` (categories, badges, view.html, info.html, seed-tutors, avatar upload...),
**except the home page**, which is the original one again (`public/index.html`; the "Browse all tutors" block and `browse.js` are removed).

## New: tutor avatars (Male/Female x Online/Offline)
- `npm run avatars` generates 96 illustrated avatars into `public/avatars/{male,female}/{online,offline}/` (24 each, already included).
  Online tutors = headset + laptop + green dot. Offline tutors = book + chalkboard + orange dot.
- The API (`src/utils/shape.js`) picks one per tutor automatically (by gender, teaching mode and tutor id), so all ~1012 tutors
  (12 from `seed.js` + 1000 from `seed-tutors.js`) get a picture, with no DB change. A real uploaded photo always wins.
  Tutors who teach both ways get an online or offline picture. `mode` (Online/Offline/Both) is now also in the tutor JSON.
- Tutors page: quick chips **All / Male·Online / Male·Offline / Female·Online / Female·Offline**.
- **Real AI photos:** `set OPENAI_API_KEY=...` then `npm i -D sharp` and `npm run avatars:ai` (script: `tools/generate-ai-photos.js`) creates photo-style
  profile pictures per group (24 each by default) into the same folders. Any .jpg/.png/.webp found in `public/avatars/<gender>/<mode>/` is used instead of the SVGs.
  (Not run in the build sandbox - try `node tools/generate-ai-photos.js 2` first.)
- Quick option without any key: `AVATAR_SOURCE=randomuser` in `.env` uses free real-person placeholder portraits (split by gender only).
- The bundled SVGs are illustrations, not photographs. To use real/AI photos later, put the file in `/uploads` and set `User.avatar`.

## Problems found in tutorconnect-final (and fixed)
1. `tuitionJobs.js` / `tuition-jobs.html` were an older version: free-text search, several job ids ("1500, 1501"), status filter were gone -> restored.
2. With 1000+ tutors only the first 60 are loaded in the browser, so **request / payment / chat pages for any other tutor silently
   behaved as "no tutor"** (default ৳5000 and a fake "Payment successful", open request sent to nobody) -> `TC.ensureTutor()` loads the tutor on demand.
3. "Show more" kept growing the page size after you changed a filter -> reset on filter change.
4. Avatar upload accepted PDF files -> only JPG/PNG.
5. The "Genius" badge filter silently overwrote the rating filter.
6. All earlier bug fixes were missing in this zip and are applied again (see below).

## Earlier bug fixes (re-applied)
- CSP `upgrade-insecure-requests` broke CSS/JS on http://localhost in Safari/Firefox (dev only now).
- Login by phone number (the login page promised it); register form checks the "number in password" rule and shows errors under the right field.
- Orphan user if a tutor profile failed to create -> rolled back.
- Trial-class endpoint had no ownership check; request status transitions (no re-opening, `completed` only once).
- Payments: request ownership check, payment now activates the student's request (so reviews work); refund guards; admin refund approval reduces tutor earnings.
- Paging with `?page=abc`; favorites/chat/report with non-existent ids; admin verify/report validation.
- Upload: wrong file type returned 500; strict extension check; malformed JSON / oversized body -> 4xx.

## Setup
`npm install` -> `npm run seed:all` -> `npm run dev`   (Atlas: allow your IP in Network Access).
Note: `src/controllers/tutorController.js` still loads all tutors into memory per request (fine for ~1000, move filtering into Mongo if you go far beyond that).

## Member 1 (Team Leader) – Admin moderation module
New:
- `src/models/Certificate.js` – student course-completion certificate (pending / approved / rejected).
- `src/controllers/certificateController.js`, `src/routes/certificates.js` – student upload / list / delete (registered in `src/routes/index.js`).
- Admin API: `GET /api/admin/certificates`, `PUT /api/admin/certificates/:id`, `PUT /api/admin/verification/:tutorId/documents/:docId`, `GET /api/admin/activity`.
- Frontend: student "My Certificates" page, admin "Certificates" approval page, per-document "Review documents" modal on Tutor Verification, live pending counters + real "Recent Activities" on the admin dashboard.
Updated:
- `Tutor.certificates[]` now has `type` (identity / qualification / certificate), `status`, `note`; the identity / qualification / certificate ticks are re-computed from approved documents.
- `adminController` (stats, verification queue, final tutor decision also closes pending documents), `tutorController.uploadCertificate` (document type), `Notification` type `certificate`.
- `public/js/api.js`, `ui.js` (sidebar links), `views.js`, `pages.js`, `admin-dashboard.html`.

## New: 4 features (Learning Continuity, Promise Tracker, Guardian Pass, Session Escrow)
Nothing existing was removed. Existing models only received NEW optional fields.

### 1. Smart Backup Tutor + Learning Continuity
- Model `LearningTrack` (one record per tuition: chapters with pending / in_progress / done).
- Tutor adds chapters and marks them done; the student sees the progress bar. A record is created automatically for every accepted / running tuition.
- If the tutor stops (tutor cancels the request, presses "I can no longer teach", or the student reports it) the track becomes `tutor_left` and the student's request is cancelled.
- `GET /api/continuity/:id/backup-tutors` suggests verified tutors of the same subject, ranked by the existing smart-match score (the old tutor is excluded).
- `POST /api/continuity/:id/continue` sends a request to the new tutor. Only if the student ticks "share my progress" the chapter record is copied to the new tutor, who then sees the chapter to resume from.
- API: `/api/continuity/*` - UI: sidebar **Learning Progress** (student and tutor).
- Small hook in `requestController.updateStatus` (via `utils/continuity.js`) keeps the track in sync. Request got `continuityOf`.

### 2. Promise Tracker
- Model `TutorPromise`. A tutor makes up to 3 promises per tuition; the student marks each one kept / not kept.
- `Tutor.promiseStats` stores kept / total / rate. The public badge **"Promise Kept: 87%"** appears on tutor cards, the tutor profile and category pages after `PROMISE_BADGE_MIN` (default 3) reviewed promises.
- API: `/api/promises/*` (public `GET /api/promises/tutor/:id`) - UI: sidebar **Promises**.

### 3. Guardian Pass
- Models `ClassNote` (3 lines: taught / homework / weak areas) and `GuardianPass`.
- The tutor writes a note after each class (sidebar **Class Notes**). The student creates a read-only link (sidebar **Guardian Pass**) and sends it to a parent.
- The parent opens `/guardian.html?t=<token>` with NO login. The page shows the chapter progress, promises and class notes only - no email, phone or payment data.
- Security: 192-bit random token, only its SHA-256 hash is stored, the link expires (`GUARDIAN_PASS_DAYS`, default 90), the student can revoke it, the public endpoint is rate limited, `no-store` + `noindex`, and every text is escaped on the page.
- API: `/api/guardian/*`.

### 4. Session Escrow
- Model `EscrowSession` (price of one class = monthly fee / `ESCROW_SESSIONS_PER_MONTH`, plus the platform commission like normal payments).
- Money is `held` -> when BOTH student and tutor confirm after the class it is `released` to the tutor's earnings. If only one side confirms, the other has `ESCROW_AUTO_RELEASE_HOURS` (48h) before an automatic release; if nobody responds the release happens 48h after the class time.
- Either side can report a problem -> `disputed` (auto-release stops) -> an admin releases or refunds (sidebar **Session Escrow** for admins). Student can cancel before the class, tutor can decline -> full refund.
- Releases are atomic (`findOneAndUpdate` on the status), so the tutor can never be paid twice. A background sweeper (every 10 min) plus a lazy sweep on every list call handle the auto-release.
- Released escrow money is included in the tutor's earnings / dashboard and in the admin platform revenue and revenue chart.
- API: `/api/escrow/*` and `/api/admin/escrow*`.

### New / changed files
- New: `src/models/{LearningTrack,TutorPromise,ClassNote,GuardianPass,EscrowSession}.js`, `src/controllers/{continuity,promise,guardian,escrow}Controller.js`, `src/routes/{continuity,promises,guardian,escrow}.js`, `src/utils/{continuity,promiseStats,escrow}.js`, `public/guardian.html`.
- Changed (additive): `src/routes/index.js`, `src/routes/admin.js`, `src/models/{Request,Tutor,Notification}.js`, `src/controllers/{requestController,adminController,paymentController,dashboardController}.js`, `src/utils/shape.js`, `server.js` (rate limit + sweeper), `public/js/{api,ui,views}.js`, `public/css/style.css`, `public/tutor-profile.html`, `public/categories.html`, `.env.example`.

## Round 3 – full review & bug fixes (nothing removed, only fixed)
- **Admin > Finance**: the stat cards were always empty (the page looked for field names the API never sends). It now shows Platform revenue, Total paid by students, Transactions, Students and Tutors.
- **Security (stored XSS)**: a tutor's subject / location / education text was put into the tutor cards and profile page without escaping. Fixed in `ui.js` + `pages.js`, and the `User` / `Tutor` models now reject `<` and `>` in name, subject, location, education, university and bio.
- **Top bar** showed a fixed sample name ("Tanvir Rahman" / "Nusrat Jahan") and fake notifications for every account. It now shows the logged-in user's name + photo style and the real latest notifications (red dot only when something is unread). Demo mode keeps the sample items.
- **Revenue chart** drew a broken line (NaN) when there was no revenue yet (fresh database).
- **Favourites**: hearts now match the database after login / on another device (saved tutors are synced into the browser), and demo-mode hearts survive a reload.
- **Request page**: a tutor whose subject / location is not in the dropdown list no longer leaves the form blocked ("Please choose an option").
- **Seed (`npm run seed`)**: also clears the newer collections (learning tracks, promises, class notes, guardian links, escrow, certificates) so no orphan records stay behind, and waits for the rating recalculation before exiting (tutor ratings could stay 0).
