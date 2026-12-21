# SkillSwap — Learn something. Teach something. Build something.

**SkillSwap** is a **student-powered skill exchange and practical learning community**,
starting **student-to-student in Pune**. Students discover peers whose skills
complement theirs, exchange knowledge using skill credits, build projects together,
and turn that into verified experience. It is built with the MERN stack (MongoDB,
Express.js, React.js, Node.js) plus Socket.IO for real-time features.

> **The principle:** students exchanging with each other comes first — always.
> SkillSwap is **never a job portal or freelance marketplace**. Organisations are a
> later, optional extension of a working student community, not the product's centre.

## The three pillars (in order)

| # | Pillar | Role | What it means |
|---|---|---|---|
| 1 | **Student Skill Exchange** | **Core** | Discover complementary students (Perfect Swaps teach both ways), exchange sessions, and keep it fair with skill credits: teach 1 hour, earn 1 credit. |
| 2 | **Collaborative Learning Projects** | **Growth** | Turn swaps into team projects and campus-community building, with shared tasks and responsibilities. |
| 3 | **Real-World Opportunities** | **Expansion · optional extension** | Verified small businesses, startups and NGOs post real-world challenges for student teams — only once the student community is exchanging. |

## One connected journey

1. **Discover complementary students** — explainable matching on can-teach /
   wants-to-learn skills, availability and goals.
2. **Exchange knowledge using skill credits** — sessions where credits release when
   the learner confirms, so teaching time is always recognised.
3. **Build projects together** — team up with students you have learned with.
4. **Solve real-world challenges** — the optional organisation extension.
5. **Build verified experience** — sessions, projects, endorsements and completed
   work become a verified outcomes record, not just profile claims.

## Pune-first rollout

SkillSwap launches **student-to-student in Pune** (one-college pilot first), proves
the exchange loop — matches, confirmed sessions, fair credits, outcomes — then grows
into collaborative projects across campus communities, and only then opens the
organisation extension to a small set of verified local NGOs/startups/small
businesses before expanding across the city.

## Keep / improve / expand / optional

| Decision | Scope |
|---|---|
| **Keep** | Student matching + Perfect Swaps, skill credits with ledger, sessions/mentorships, chat after acceptance, reviews, portfolio + verified endorsements, campus communities, outcome metrics |
| **Improve** | Credit fairness & anti-abuse (confirm-to-release, dispute + admin resolution, auto-confirm, earn caps, no cash value), My Outcomes verified record, student-first navigation/landing/dashboard |
| **Expand** | Collaborative learning projects as the growth layer between exchange and real-world work; Pune rollout from one college to city-wide student exchange |
| **Optional extension** | Organisation challenges, applications, team workspaces and verified completions — valuable later, deliberately secondary, never job listings |

> Built by **Nishi Agarwal** as a technical assessment for the Software Developer Intern
> role at Frigga Cloud.

---

## The problem

Students have valuable skills (coding, design, music, languages) and equally valuable
learning goals, but no structured way to find peers whose skills complement theirs. Paid
tutoring is expensive, and informal asking-around rarely finds the right match. SkillSwap
makes every student's "can teach / wants to learn" profile searchable and matchable, and
gives learning a complete workflow: match → mentor/session → credits → project →
portfolio proof → review, inside campus communities that organise real events.
Because students teach *each other*, nobody needs to buy tutoring or sell their
time: the currency is teaching time itself (skill credits with no cash value).

**Example.** Student A (web developer) teaches React/JavaScript and wants UI/UX design.
Student B (UI/UX designer) teaches Figma and wants React. SkillSwap matches them
(both free Saturday evenings, shared goal: build a portfolio), they exchange mentorship
sessions paid in skill credits, collaborate on a website project together, and
add the finished work to their portfolios with verified endorsements. Both gain
verified experience — that outcome, not message count, is what the platform optimises for.
Later, as an optional extension, a team like theirs can take on a real-world
challenge from a verified local organisation.

## Features

### Pillar 1 (Core) — Student skill exchange
- **Authentication** — register/login with JWT, bcryptjs password hashing, protected API
  and React routes, **email verification** and **forgot/reset password** (hashed, expiring
  tokens; reset responses never reveal whether an email exists).
- **Intelligent skill matching (v2)** — weighted, explainable scoring in
  `server/src/utils/matching.js`: reciprocal fit (35), they teach what you want (30), availability overlap + session-mode fit (12), experience-level fit (8),
  shared learning goals (8), reputation (7). Signals without data are excluded and
  weights renormalised; no skill overlap = no match. Cards show the match %,
  a score breakdown and human reasons ("Teaches UI Design, which you want to learn",
  "Both free Sat evenings"). Profiles carry **availability** (day/time slots),
  **learning goals** and **preferred session mode** to feed the algorithm.
- **Perfect Swaps** — the strongest form of the core idea: a student who teaches what
  you want to learn *and* wants to learn what you teach. Browse/recommendation
  responses flag `isPerfectSwap` with `reciprocalSkills`
  (`theyTeachYou` / `youTeachThem`), cards show a **⇄ Perfect Swap** badge with the
  reciprocal line ("You teach React ↔ They teach Guitar") and highlight the
  complementary **Can teach** / **Wants to learn** chips. Discover supports a
  **Perfect swaps only** toggle (`GET /api/users?perfectSwap=true`) and a
  **Perfect swaps first** sort (`sort=perfectSwap`); the dashboard leads with them.
- **Discover students** — search (name, college, skills), category filter chips,
  minimum-match filter, **pagination** (page/limit with total/pages metadata), and
  rich profile cards with clearly labelled Can teach / Wants to learn skills.
- **Exchange requests** — propose a swap; duplicate pending and self-requests are
  rejected. Lifecycle: `pending → accepted → completed` (or rejected/cancelled), with
  server-side permission checks (only the recipient accepts/rejects, only the sender
  cancels, either party completes, decided requests are locked).

### Skill credits — fairness & anti-abuse model
- **Teach 1 hour = earn 1 credit; spend credits to learn** (0.5-hour increments).
  New students receive a **2-credit welcome grant**, so they can learn before they
  teach. Balances can never go negative; insufficient balance blocks session
  completion with a clear message.
- **Credits have no cash value and cannot be bought, sold or cashed out.** They only
  recognise teaching time inside the student community — that is what keeps
  SkillSwap an exchange, not a marketplace for tutoring.
- **Confirm to release:** a teacher marking a session taught moves it to
  `awaiting_confirmation`; credits stay pending until the **learner confirms**
  (`POST /api/sessions/:id/confirm`), or **auto-confirm** after the confirmation
  window if the learner does nothing. A learner who marks their own session
  complete releases credits immediately.
- **Disputes freeze credits:** a learner can dispute (`POST /api/sessions/:id/dispute`
  with a reason); the session becomes `disputed`, credits stay frozen, and an admin
  resolves it (`POST /api/admin/sessions/:id/resolve`, outcome `release` or
  `cancel`) from the admin dashboard's disputed-sessions queue.
- **Fair-use caps** limit credit farming: daily and weekly earn caps, plus a
  per-pair daily cap so two accounts cannot farm each other. The exact rules are
  returned by `GET /api/credits/me` (`rules`: creditsPerHour, welcomeGrant,
  autoConfirmHours, daily/weekly/pair caps, `noCashValue`) and shown in plain
  language in the wallet, together with a **fairness view** (hours taught vs
  learned, credits earned vs spent, and a gentle nudge when a student has learned
  much more than they have taught — a nudge, never a penalty).
- Every movement is an immutable **ledger entry** (`CreditTransaction`) with
  `balanceAfter`, counterparty and a unique idempotency reference, so completing a
  session twice can never double-charge. Wallet page shows balance, the rules card, the fairness view and a ledger where
  every entry explains why it moved (note, counterparty, date, signed amount); the balance is always visible in
  the navbar.
- **Transfer safety:** on a replica set (MongoDB Atlas always is one) the debit,
  credit and both ledger rows commit in a **MongoDB transaction**
  (`session.withTransaction`). On standalone Mongo (local dev, in-memory tests) a
  fallback uses an atomic conditional debit (`creditBalance >= amount`) plus
  compensating reversal on failure. `creditService.js` detects which path applies
  from the server's `hello` response and documents both.

### Sessions & mentorships
- Request mentorship from any student who teaches the skill (goals included); the
  mentor accepts/declines. Either party proposes sessions (topic, date/time, duration,
  online/in-person); the other confirms. Lifecycle:
  `proposed → confirmed → completed` (or declined/cancelled/no-show), plus
  `awaiting_confirmation` (teacher marked taught, credits pending learner
  confirmation/auto-confirm) and `disputed` (credits frozen pending admin review).
- **Confirmed completion transfers credits** learner → teacher and updates
  hours taught/learned. The Sessions UI shows each state explicitly: learners get
  Confirm / Dispute actions, teachers see "Waiting for learner confirmation", and
  disputed sessions show as frozen. Learning **goals checklist** with progress bar, session
  counts/hours per mentorship, chat unlocked between mentor and mentee, and
  notifications for every session event.

### Pillar 2 (Growth) — Collaborative learning projects
- Create projects (category, skills needed, roles needed, team size), browse/search/
  filter, apply to join with a role, owner accepts/rejects, team members with roles,
  **tasks/responsibilities** (create, assign to members, todo → doing → done),
  progress bar, complete project (team notified). Authorisation is enforced
  server-side: only members create tasks, only owner/creator/assignee updates them.

### Proof of skills
- **Portfolio items** on your profile: title, description, skills demonstrated,
  GitHub/demo link, image upload (same validated local/Cloudinary storage as avatars),
  optionally linked to the project or exchange that produced the work.
- **Verified endorsements:** only collaborators can endorse — someone who completed
  an exchange with you or shared a project team. The source is recorded and shown
  ("verified project"), self-endorsement is blocked, one endorsement per person
  per item. Cards show portfolio counts.

### Campus communities (part of Pillar 2)
- Create campus/club/community groups, browse/search, join/leave, member list with
  roles (owner/admin/member), **verified badge** (granted manually by an admin in
  the database after checking the institution — deliberately not self-service).
- Admins organise **skill-sharing events** (time, mode, location, capacity); members
  RSVP and are notified of new events (fan-out capped at 100).

### Outcomes — verified experience
- **My Outcomes** (`/outcomes`, student-only, backed by `GET /api/users/me/outcomes`)
  is the record a student builds by exchanging first: sessions completed, hours
  taught/learned, exchanges completed, projects joined/built, portfolio pieces,
  endorsements, verified records, credits earned/spent/balance and exchange-balance
  hours — plus per-skill learning progress (sessions, hours, goals done/total),
  per-skill teaching (learners, hours, average rating) and a **verified milestones
  timeline**. Empty states point back to Discover/Sessions/Projects.
- Public `GET /api/stats` aggregates community outcomes — students exchanging,
  exchanges/sessions completed, hours learned, projects built, verified experience,
  portfolio pieces, communities, credits circulated (organisation numbers last,
  because they are the extension) — shown live on the landing page and dashboard.
  We measure outcomes, not just feature counts.

### Pillar 3 (Expansion, optional extension) — Real-world opportunities
Organisations are deliberately **secondary**: this layer exists so students who
already exchange and build together can later solve real-world problems for verified
small businesses, startups and NGOs. It never replaces student-to-student exchange,
and SkillSwap is not a job portal or freelance marketplace — challenges are team
learning projects with terms stated up front, not job listings.

Three account roles, enforced with JWT + `requireRole` middleware (role is read from
the database on every request, so a token can never upgrade itself):

| Role | Can do |
|---|---|
| **Student** | Exchange skills and build projects first; optionally find challenges, apply with portfolio, join teams, build a verified portfolio |
| **Organisation** (small business / startup / NGO) | Post challenges, select teams, run a workspace, review submissions, give completion feedback |
| **Administrator** | Verify/reject/suspend organisations, moderate challenges, resolve reports, view metrics |

Admin accounts are **never self-service** — registration only accepts `student` or
`organisation`. The first production admin is created by the secure env-based
bootstrap below (`ADMIN_EMAIL` / `ADMIN_PASSWORD`); locally, the seed script
creates a demo admin.

- **Organisation registration & verification** — separate organisation accounts with a
  profile (type, description, website, Pune city/area, contact email, logo upload via
  the same local/Cloudinary storage as avatars, optional registration number and proof
  link). Verification status: `pending → verified / rejected / suspended`, decided by
  an admin with review notes. Editing identity fields (name, type, registration
  number, proof link) sends a verified organisation back to `pending`.
- **Challenge posting** — problem description, required skills, category, deadline,
  expected deliverables, team size, location/mode (remote / on-site in Pune / hybrid),
  and eligibility (pilot college only, or open to all). Browse/search/filter by skill,
  category, compensation, mode, city and eligibility, with pagination.
- **Student applications** — cover note, skills explanation, attached portfolio items
  and availability. Students track status (`applied → shortlisted → accepted /
  rejected / withdrawn`) in My Applications; organisations shortlist/accept/reject
  (rejection requires a reason) and team size is enforced server-side.
- **Team formation & workspace** — accepting students forms the challenge team and a
  workspace (backed by the existing project/task system): tasks with assignees,
  progress %, announcements, deliverable submissions, and organisation review
  (approve / request changes with feedback). Team members can chat in real time.
- **Verified project portfolio** — completing a challenge creates a verified
  completion record, a verified portfolio item and an organisation endorsement on each
  student's profile, with the organisation's rating and written feedback.
- **Trust & safety** — students can report suspicious organisations/challenges;
  admins work a moderation queue (verify/suspend organisations, flag/remove challenges,
  resolve reports) and reporters are notified of outcomes.

#### Trust rules — and how each is enforced
| Rule | Enforcement |
|---|---|
| Organisations must be verified before publishing public challenges | Server-side: unverified organisations can save drafts, publishing returns `403`; suspended/rejected organisations' open challenges are closed and hidden |
| Students know if a project is paid, unpaid or credit-based | `compensation.type` is required and shown as a prominent badge on every card/detail page; paid requires an amount, credit-based requires a credit amount (validated) |
| No fake certificates | A challenge may only claim a certificate if it names the issuing organisation; the UI states certificates are issued by the organisation, not SkillSwap; misleading claims can be reported and removed by an admin (policy + moderation — see limitations) |
| Students agree to project terms before starting | Accepted students must explicitly accept the terms (compensation, deliverables, deadline, certificate terms); acceptance is timestamped and workspace access returns `403` until then |
| Organisations must give feedback on completed work | Completion is blocked unless every active team member has a rating **and** written feedback |
| Students can report suspicious organisations/projects | Report flow with reason categories, status tracking for the reporter, admin moderation queue |

Credit-based challenges pay skill credits from the organisation's balance through the
existing credit ledger (idempotent per challenge+student; insufficient balance blocks
completion before any state changes). Paid challenges record the stated amount only —
**SkillSwap does not process money** (see limitations).

**Pune pilot plan:** launch with one pilot college (seeded as *Pune Pilot College*;
pilot-only challenges check the student's college), a small set of verified local
NGOs/startups/small businesses, and outcome metrics (`/api/stats`: organisations by
type, challenges posted/completed, applications, teams formed, verified completions,
reports resolved). Once the pilot shows completed challenges and feedback quality,
open eligibility beyond the pilot college and onboard organisations across Pune.

### Profiles
- **Profile pictures** — avatar upload with validation (PNG/JPG/JPEG/WebP only, max
  2 MB), initials fallback, served from `/uploads`.
- **Better profiles** — bio, college, **experience**, **social links**
  (GitHub/LinkedIn/portfolio), skill badges with category + level, and a computed
  **profile completion percentage** with a progress bar.

### Real-time (Socket.IO)
- **Chat after acceptance** — chat unlocks between students with an accepted (or
  completed) exchange **or an active mentorship**; enforced on both REST and socket paths. Persisted message
  history, conversation list, **online presence**, typing indicator, **unread counts**
  and mark-as-read. The socket handshake is JWT-authenticated.
- **Notification system** — new request, accepted/rejected/cancelled, completed, new
  message and new review notifications; bell with unread badge and dropdown, full
  history page, mark read / mark all read, and **real-time push** over Socket.IO.

### Ratings & reviews
- After an exchange is marked **completed**, each party can rate (1–5 stars) and review
  the other **once per exchange**. Profiles/cards show average rating, review count and
  **verified completed-exchanges count**; reviews are listed on the student profile page.

### Professional UI
- Startup-style dashboard with statistics cards (pending, active swaps, verified
  completed, unread messages/notifications, rating), profile-completion progress,
  recommended partners and request management; polished login/register onboarding;
  responsive layout, loading/empty states, toasts and inline form errors.

- Consistent design system (colour/spacing/typography tokens) across landing,
  dashboard, cards, navigation, profiles, chat and auth; responsive layout —
  collapsible mobile nav, stacked cards, chat list ↔ conversation views on phones,
  44px primary/small button and icon tap targets (CSS-audited; real-device visual
  testing still recommended before launch).
- Trust & usability: verified-swap badges (only from mutually confirmed completions),
  confirmation dialogs before reject/cancel/complete/remove-photo, clear empty states
  with next actions, loading skeletons, and human-readable error messages.

### Technical
- **Pagination** on the students API, **rate limiting** (`express-rate-limit` on auth +
  general API, relaxed under tests), **image-upload validation**, **API documentation**
  (OpenAPI/Swagger UI at `/api/docs`), **database indexes** (email unique, skill
  name/category, request participants/status, message conversation/time, notification
  user/read/time, review reviewee, plus a text search index).
- **Automated tests** — backend integration tests (node:test + Supertest +
  mongodb-memory-server + socket.io-client) and frontend tests (Vitest + React Testing
  Library).
- **Deployment configs included (not yet deployed)** — Dockerfiles + docker-compose, Render blueprint for the API,
  Vercel/Netlify configs for the client, production env handling (CORS origins, API and
  socket URLs from env), and a health endpoint.
- **Seed data** — 8 demo students with availability/goals, starter credits, exchanges,
  reviews, chat, mentorships + sessions (one completed, credits already moved),
  2 projects with teams/tasks, portfolio items with verified endorsements, and
  2 communities (one verified) with events — every feature explorable immediately.
  The demo account starts with **2 credits** (taught 1h, learned 1h in the seed), an active React mentorship (as mentor),
  a guitar mentorship (as mentee), a project it leads, and a verified community.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 18 (Vite), React Router 6, Socket.IO client, plain CSS design system (Tailwind is a possible future migration, deliberately not adopted mid-project) |
| Backend | Node.js, Express 4, Socket.IO |
| Database | MongoDB with Mongoose 8 |
| Auth | JWT (`jsonwebtoken`), `bcryptjs`, hashed email/reset tokens |
| Uploads | `multer` memory storage → local disk or Cloudinary (signed REST), type + size validation |
| Credits | MongoDB transactions on replica sets (Atlas); atomic conditional-update fallback on standalone Mongo |
| Email | `nodemailer` (SMTP via env; dev mode logs links to the console) |
| Validation / security | `express-validator`, `express-rate-limit`, CORS |
| API docs | OpenAPI 3 + `swagger-ui-express` at `/api/docs` |
| Testing | `node:test`, Supertest, `mongodb-memory-server`; Vitest, React Testing Library |
| Deployment | Docker / docker-compose, Render (API), Vercel or Netlify (client), MongoDB Atlas |

## Architecture


## Architecture

```mermaid
flowchart LR

    subgraph CLIENT["React Client (Vite)"]
        A["Pages · Components<br/><br/>Context:<br/>Auth · Socket · Toasts<br/><br/>services/api.js<br/>services/socket.js"]
    end

    subgraph SERVER["Express API + Socket.IO"]
        B["Routes → Controllers<br/><br/>Services:<br/>Chat · Notifications · Mail<br/><br/>Middleware:<br/>Auth · Validation · Upload<br/>Rate Limiting · Error Handling"]
    end

    subgraph DATABASE["MongoDB"]
        C[("Users · Requests · Chat<br/>Credits Ledger<br/>Mentorships · Sessions<br/>Projects · Portfolio<br/>Endorsements<br/>Communities · Events")]
    end

    A -->|"HTTPS / JSON<br/>Authorization: Bearer JWT"| B
    B -->|"JSON Responses<br/>Real-time Events"| A
    A <-->|"WebSocket"| B
    B -->|"Mongoose ODM"| C
```


Key flows:

- **Matching** — `GET /api/users?sort=match` computes each student's explainable match
  score against the current user (`server/src/utils/matching.js`: skill fit, reciprocal
  fit, availability, experience, goals, reputation), flags Perfect Swaps
  (`isPerfectSwap` + `reciprocalSkills`), then filters
  (`perfectSwap=true`, category, minMatch) / sorts (`match`, `perfectSwap`,
  `rating`, `newest`) / paginates.
- **Credits** — confirmed session completion atomically claims the session, then
  `creditService.transferCredits` moves credits (transaction on Atlas, atomic
  fallback locally) with unique ledger references for idempotency; failure rolls the
  session back to `confirmed`. Teacher-marked completion parks the session in
  `awaiting_confirmation` (credits pending learner confirm/auto-confirm); a dispute
  freezes it as `disputed` until an admin releases or cancels. Earn caps and the
  no-cash-value rule are enforced server-side and exposed via `GET /api/credits/me`.
- **Authorisation** — project/community/session/endorsement rules are checked in
  controllers against membership/roles/collaboration history, never trusted from
  the client. Endorsement eligibility is derived from completed exchanges or shared
  project teams.
- **Chat authorisation** — `chatService.assertCanChat` requires an accepted/completed
  exchange between the pair; it guards the REST endpoints and the `message:send` socket
  event, so the rule cannot be bypassed from the client.
- **Notifications** — domain events call `notificationService.notify`, which persists a
  notification and pushes `notification:new` to the recipient's socket room if online.
- **Presence** — the socket layer tracks connected user ids and broadcasts
  `presence:update`; clients also receive a `presence:list` snapshot on connect.

### Data models

- **User** — name, email (unique), password hash (never returned), college, bio,
  experience, avatarUrl, socialLinks, skillsOffered/skillsWanted
  (`{ name, category, level }`), averageRating, ratingCount, completedExchangesCount,
  isEmailVerified + hashed verification/reset token fields.
- **ExchangeRequest** — from, to, offeredSkill, wantedSkill, message,
  status (`pending | accepted | rejected | cancelled | completed`), completedAt/By.
- **Conversation** — participants, unique pairKey, exchangeRequest, lastMessage/At/By.
- **Message** — conversation, sender, recipient, text, readAt.
- **Notification** — user, actor, type, title, body, link, isRead.
- **Review** — exchangeRequest, reviewer, reviewee, rating (1–5), comment;
  unique per (exchangeRequest, reviewer).
- **User (extended)** — availability `[{day, slots}]`, learningGoals, sessionMode,
  creditBalance, hoursTaught, hoursLearned.
- **CreditTransaction** — user, type (`grant|earn|spend|adjust`), signed amount,
  balanceAfter, counterparty, session, unique idempotency reference, note.
- **Mentorship** — mentor, mentee, skill, status, goals `[{text, done}]`.
- **LearningSession** — mentorship, teacher, learner, topic, scheduledAt,
  durationHours (0.5 steps), mode, status (`proposed | confirmed |
  awaiting_confirmation | disputed | completed | declined | cancelled | no-show`),
  creditsTransferred, dispute reason/resolution fields.
- **Project** — owner, title, description, category, skillsNeeded, rolesNeeded,
  maxTeamSize, status, members `[{user, role}]`, applications, tasks
  `[{title, assignee, status}]`.
- **PortfolioItem / Endorsement** — work + skills + link/image + optional
  project/exchange link; endorsements record endorser, feedback and verified
  source (exchange/project), unique per (item, endorser).
- **Community / CommunityEvent** — owner, name, institution, type, isVerified,
  members with roles; events with startsAt, mode, location, capacity, attendees.

## Folder structure

```
skillswap-mern/
├── client/                      # React frontend (Vite)
│   ├── src/
│   │   ├── components/          # Navbar, UserCard, Avatar, StarRating, NotificationBell,
│   │   │                        #   SkillTag, SkillInput, StatusBadge, ReviewForm, ProtectedRoute
│   │   ├── context/             # AuthContext, SocketContext, ToastContext
│   │   ├── pages/               # Landing, Login, Register, Forgot/ResetPassword, VerifyEmail,
│   │   │                        #   Browse (Discover), Dashboard, Sessions, Projects, Communities,
│   │   │                        #   Wallet, Outcomes, Profile, StudentProfile, Chat, Notifications,
│   │   │                        #   Challenges/Organisations (Opportunities), Admin
│   │   ├── services/            # api.js (fetch wrapper), socket.js (Socket.IO client)
│   │   ├── test/                # Vitest + React Testing Library tests
│   │   ├── App.jsx              # Route definitions
│   │   └── index.css            # Design system / styles
│   ├── Dockerfile · nginx.conf · vercel.json · netlify.toml
├── server/                      # Express + Socket.IO backend
│   ├── src/
│   │   ├── config/              # db.js — MongoDB connection
│   │   ├── controllers/         # auth, user, request, chat, notification, review,
│   │   │                        #   credit, mentorship, session, project, portfolio,
│   │   │                        #   community, stats
│   │   ├── docs/                # openapi.js — OpenAPI spec for /api/docs
│   │   ├── middleware/          # auth, validate, skillValidation, upload, rateLimit, errorHandler
│   │   ├── models/              # User, ExchangeRequest, Conversation, Message, Notification,
│   │   │                        #   Review, CreditTransaction, Mentorship, LearningSession,
│   │   │                        #   Project, PortfolioItem, Endorsement, Community, CommunityEvent
│   │   ├── routes/              # one router per resource (auth … stats)
│   │   ├── services/            # chatService, notificationService, mailer, storage,
│   │   │                        #   creditService (transactions + fallback)
│   │   ├── utils/               # ApiError, asyncHandler, generateToken, matching, profile, tokens
│   │   ├── realtime.js          # Socket.IO server: JWT handshake, presence, emitToUser
│   │   ├── app.js               # Express app (exported for tests)
│   │   ├── server.js            # Entry point: HTTP server + Socket.IO + DB
│   │   └── seed.js              # Demo data seeder
│   ├── tests/                   # api, features, storage, platform (six-feature) tests
│   └── Dockerfile
├── docker-compose.yml           # mongo + server + client
├── render.yaml                  # Render blueprint for the API
├── docs/screenshots/            # Screenshots for this README
└── README.md
```

## Setup & installation

### Prerequisites

- Node.js 20 LTS recommended (18+ works) and npm
- MongoDB running locally (`mongodb://127.0.0.1:27017`) **or** a MongoDB Atlas connection string

### 1. Install dependencies

```bash
git clone <your-repo-url>
cd skillswap-mern
npm install                 # root (concurrently, for running both apps)
npm run install:all         # installs server/ and client/ dependencies
```

### 2. Configure environment variables

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

`server/.env`:

| Variable | Description | Example |
|---|---|---|
| `PORT` | API port | `5000` |
| `MONGO_URI` | MongoDB connection string | `mongodb://127.0.0.1:27017/skillswap` |
| `JWT_SECRET` | Secret used to sign JWTs (long random value) | `replace_with_a_long_random_secret` |
| `JWT_EXPIRES_IN` | Token lifetime | `7d` |
| `CLIENT_ORIGIN` | Allowed CORS origin(s), comma-separated; also used in email links | `http://localhost:5173` |
| `API_RATE_LIMIT` / `AUTH_RATE_LIMIT` | Optional: requests per 15 min (defaults 300 / 30) | `300` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Optional SMTP for real verification/reset emails. Without them, email links are logged to the server console (dev mode) | — |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Optional persistent avatar storage. When all three are set, avatars upload to Cloudinary (signed REST upload) and survive redeploys; otherwise local disk (`server/uploads/`) is used | — |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` (optional) | Optional admin bootstrap: on startup, creates an admin with this email (password set only at creation), or promotes an existing account with that email to admin **without changing its password**. Password must be 12+ characters using 3 of lowercase/uppercase/digit/symbol, or bootstrap refuses. No vars = no-op. See *Production admin account* under Deployment | — |

> 🔐 **Security — never commit or share `.env`.** Only `.env.example` files (placeholders)
> belong in git. `.gitignore` covers `.env` and `.env.*` (except examples), and
> `npm run check:secrets` fails if a real `.env` is tracked or staged — run it before
> every push. If a `.env` was ever included in a shared ZIP/repo, treat its `JWT_SECRET`
> as compromised: rotate it (generate a new long random value) everywhere it was used.
> The local secret for this project has been rotated; production platforms should
> generate their own (Render does this automatically via `render.yaml`).

`client/.env`:

| Variable | Description | Example |
|---|---|---|
| `VITE_API_URL` | Base URL of the API | `http://localhost:5000/api` |
| `VITE_SOCKET_URL` | Socket.IO origin (defaults to the API origin) | `http://localhost:5000` |

**Email verification behaviour:** unverified users *can* log in, but see a verification
banner with a resend button on the dashboard, and verification counts toward profile
completion. In dev mode (no SMTP), open the server console to copy the verification /
reset link.

### 3. Seed demo data (recommended)

```bash
npm run seed
```

Creates 8 demo students (availability, goals, starter credits), exchanges, reviews,
chat, mentorships + sessions, projects, portfolio + endorsements, communities with
events, **and the Pune pilot organisation layer**: a verified NGO (Pune Community
Trust), a verified startup (QuickKart Labs), a pending small business, open paid /
unpaid / credit-based challenges, applications, an in-progress team workspace with
tasks and a submission, a completed challenge with verified portfolio feedback, and
one open report in the admin queue. Demo student: 2 credits, teaches React to Priya,
learns guitar from Kabir, leads the bakery-website project, studies at Pune Pilot
College, and is on an active challenge team.

**Demo logins** (all `Demo@123`)

| Role | Email | Password |
|---|---|---|
| Student | `demo@skillswap.dev` | `Demo@123` |
| Organisation (verified NGO) | `ngo@skillswap.dev` | `Demo@123` |
| Organisation (verified startup) | `startup@skillswap.dev` | `Demo@123` |
| Organisation (pending small business) | `smallbiz@skillswap.dev` | `Demo@123` |
| Administrator | `admin@skillswap.dev` | `Demo@123` |

All seeded accounts (`aarav@`, `priya@`, `kabir@`, `ananya@`, `rohan@`, `sneha@`,
`meera@skillswap.dev`) use the same password, so you can log in as the other side of a
request, chat, complete an exchange and review it.

### 4. Run the application

```bash
npm run dev                   # API + Socket.IO :5000, web :5173
# or separately:
npm run dev --prefix server
npm run dev --prefix client
```

Open <http://localhost:5173>. Health check: <http://localhost:5000/api/health> ·
Interactive API docs: <http://localhost:5000/api/docs>

### Production build (frontend)

```bash
npm run build                 # outputs client/dist
```

### Docker (optional)

```bash
JWT_SECRET=$(openssl rand -hex 32) docker compose up --build   # mongo + API (:5000) + web (:5173)
docker compose up --build
```

Docker Compose refuses to start without `JWT_SECRET` set — no secret is hardcoded.

## API endpoints

Full interactive documentation (OpenAPI/Swagger) is served at **`/api/docs`**
(machine-readable spec at `/api/docs.json`). Summary:

All responses are JSON: `{ success: true, ... }` on success and
`{ success: false, message, errors? }` on failure. Protected endpoints require
`Authorization: Bearer <token>`.

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/health` | No | Health check |
| POST | `/api/auth/register` | No | Register → JWT (sends verification email) |
| POST | `/api/auth/login` | No | Login → JWT |
| GET | `/api/auth/me` | Yes | Current user (incl. profile completion) |
| POST | `/api/auth/verify-email` | No | Verify email `{ token }` |
| POST | `/api/auth/resend-verification` | Yes | Resend verification email |
| POST | `/api/auth/forgot-password` | No | Request reset link (generic response) |
| POST | `/api/auth/reset-password` | No | Reset password `{ token, password }` |
| GET | `/api/users?search=&category=&sort=&minMatch=&perfectSwap=&page=&limit=` | Yes | Discover students with match %, Perfect Swap flags (`isPerfectSwap`, `reciprocalSkills`), pagination; `sort=match\|perfectSwap\|rating\|newest`, `perfectSwap=true` = Perfect Swaps only |
| GET | `/api/users/recommendations?limit=` | Yes | Recommended swap partners by match % (incl. Perfect Swap flags) |
| GET | `/api/users/me/outcomes` | Student | My Outcomes: summary, skills learning/teaching, verified milestones timeline |
| GET | `/api/users/:id` | Yes | One student (match %, rating, social links) |
| PUT | `/api/users/me` | Yes | Update profile, experience, social links, skills |
| POST | `/api/users/me/avatar` | Yes | Upload avatar (multipart `avatar`, PNG/JPG/WebP, ≤2 MB) |
| POST | `/api/requests` | Yes | Create exchange request |
| GET | `/api/requests?box=sent\|received&status=` | Yes | List requests |
| PATCH | `/api/requests/:id` | Yes | `{ status: accepted \| rejected \| cancelled \| completed }` |
| GET | `/api/chat/partners` | Yes | Chat-eligible partners + online status |
| GET | `/api/chat/conversations` | Yes | Conversations with unread counts |
| GET | `/api/chat/conversations/:id/messages` | Yes | Message history (marks read) |
| PATCH | `/api/chat/conversations/:id/read` | Yes | Mark conversation read |
| GET | `/api/chat/with/:userId` | Yes | Messages with a partner (403 until accepted) |
| POST | `/api/chat/messages` | Yes | Send message (REST fallback) |
| GET | `/api/notifications?page=&limit=&unreadOnly=` | Yes | Notification history + unread count |
| PATCH | `/api/notifications/:id/read` | Yes | Mark one notification read |
| PATCH | `/api/notifications/read-all` | Yes | Mark all notifications read |
| POST | `/api/reviews` | Yes | Rate/review a completed exchange (once per party) |
| GET | `/api/reviews/user/:id` | Yes | Reviews + average rating + verified count |

| GET | `/api/stats` | No | Public outcome metrics |
| GET | `/api/credits/me?page=&limit=` | Yes | Wallet balance, totals, credit ledger (counterparty + note), `rules` (per-hour, welcome grant, auto-confirm, caps, no cash value) and `fairness` (taught/learned, earned/spent) |
| POST/GET | `/api/mentorships` | Yes | Request mentorship / list mine with progress |
| PATCH | `/api/mentorships/:id` | Yes | Accept/decline/complete/cancel |
| PUT | `/api/mentorships/:id/goals` | Yes | Update learning-goals checklist |
| POST/GET | `/api/sessions` | Yes | Propose session / list (`?when=upcoming\|past`) |
| PATCH | `/api/sessions/:id` | Yes | Confirm/decline/cancel/no-show; `completed` by teacher → `awaiting_confirmation` (credits pending), by learner → completed + credits |
| POST | `/api/sessions/:id/confirm` | Learner | Confirm a taught session — releases credits to the teacher |
| POST | `/api/sessions/:id/dispute` | Learner | Dispute `{ reason }` — credits freeze pending admin review |
| POST | `/api/admin/sessions/:id/resolve` | Admin | Resolve a dispute `{ outcome: release \| cancel }` |
| POST/GET | `/api/projects` | Yes | Create / browse-search-filter projects |
| GET/PATCH | `/api/projects/:id` | Yes | Project detail / owner edits + complete |
| POST | `/api/projects/:id/apply` | Yes | Apply to join with a role |
| PATCH | `/api/projects/:id/applications/:applicationId` | Yes | Owner accepts/rejects |
| POST/PATCH | `/api/projects/:id/tasks[/:taskId]` | Yes | Create / update tasks (members) |
| POST | `/api/portfolio` | Yes | Add portfolio item (multipart, optional image) |
| GET | `/api/portfolio/user/:id` | Yes | Portfolio + verified endorsements |
| DELETE | `/api/portfolio/:id` | Yes | Delete own item |
| POST | `/api/portfolio/:id/endorse` | Yes | Endorse (verified collaborators only) |
| POST/GET | `/api/communities` | Yes | Create / browse-search communities |
| GET/PATCH | `/api/communities/:id` | Yes | Community + events / admin edits |
| POST | `/api/communities/:id/join` · `/leave` | Yes | Join / leave community |
| POST | `/api/communities/:id/events` | Yes | Admin creates event (members notified) |
| POST | `/api/communities/:id/events/:eventId/rsvp` | Yes | RSVP attending/not |
| GET | `/api/organisations` · `/:id` | No | Browse organisations (type/city/search/verifiedOnly) / public profile |
| GET/PUT | `/api/organisations/me` | Org | Own organisation profile (identity edits reset verification) |
| POST | `/api/organisations/me/logo` | Org | Upload logo (validated image, local/Cloudinary) |
| GET | `/api/organisations/me/dashboard` | Org | Challenge/application/team/completion counts |
| POST/GET | `/api/challenges` | Org / No | Create draft or publish (verified orgs only) / browse-filter-paginate |
| GET/PUT | `/api/challenges/:id` | No* / Org | Detail (*drafts owner/admin only) / owner edits |
| POST | `/api/challenges/:id/publish` · `/close` | Org | Publish (verified only) / close |
| GET | `/api/challenges/mine` | Org | Own challenges, all statuses |
| POST | `/api/challenges/:id/apply` | Student | Apply (cover note, skills, portfolio, availability) |
| GET | `/api/applications/mine` | Student | My applications + statuses |
| GET | `/api/challenges/:id/applications` | Org | Applicants for own challenge |
| PATCH | `/api/applications/:id/status` | Org | Shortlist/accept/reject (reject needs reason; team cap) |
| POST | `/api/applications/:id/withdraw` | Student | Withdraw application |
| POST | `/api/challenges/:id/accept-terms` | Student | Accept project terms (gates workspace access) |
| GET | `/api/challenges/:id/workspace` | Org/Team | Team, tasks, submissions, announcements, progress % |
| POST/PATCH | `/api/challenges/:id/tasks[/:taskId]` | Org/Team | Create / update workspace tasks |
| POST | `/api/challenges/:id/announcements` | Org | Post team announcement |
| POST/GET | `/api/challenges/:id/submissions` | Team | Submit deliverable / list submissions |
| PATCH | `/api/submissions/:id/review` | Org | Approve / request changes (feedback required) |
| POST | `/api/challenges/:id/complete` | Org | Complete with per-student rating+feedback; credit payout |
| GET | `/api/verified-completions/student/:id` | No | Verified organisation completions for a student |
| POST/GET | `/api/reports` · `/api/reports/mine` | Student | Report org/challenge / track report status |
| GET/PATCH | `/api/admin/organisations[/:id/verify]` | Admin | Verification queue / verify-reject-suspend |
| GET/PATCH | `/api/admin/challenges[/:id/moderate]` | Admin | Challenge moderation (flag/remove/restore/close) |
| GET/PATCH | `/api/admin/reports[/:id]` | Admin | Reports queue / resolve-dismiss |
| GET | `/api/admin/metrics` | Admin | Extended platform metrics |

**Socket.IO events** (JWT in handshake `auth.token`): client → server
`message:send` (with ack), `message:read`, `typing`; server → client `message:new`,
`notification:new`, `presence:list`, `presence:update`, `typing`.

## Testing

```bash
npm test              # backend + frontend
npm run test:server   # API/socket integration tests only
npm run test:client   # Vitest component/page tests only
```

- **Backend** (`server/tests/`): integration tests against an in-memory MongoDB
  (`mongodb-memory-server`; first run downloads a MongoDB binary). Covered: health,
  register/login/validation/duplicate email, protected routes, browse/search/filter,
  request lifecycle, matching score, pagination + min-match, recommendations, profile
  completion + social links, avatar upload validation, email verification, forgot/reset
  password (incl. no user enumeration), chat authorisation before/after acceptance,
  notifications creation + mark-read, complete → review rules + rating aggregates, rate
  limiting, Swagger docs, and Socket.IO handshake rejection + real-time chat round-trip.
  The platform suite (`platform.test.js`) covers matching v2 (availability/goals/
  experience/reasons, no-overlap = 0), starter grant + wallet, mentorship lifecycle,
  session completion moving credits exactly once, insufficient-credit rollback,
  credit-service transaction detection + idempotent replay, mentorship chat unlock,
  project apply/accept/tasks/authorisation/complete, portfolio + endorsement rules
  (self/outsider/duplicate), community join/admin-only events/RSVP, and outcome metrics.
  The organisation suite (`organisation-challenges.test.js`) covers the RBAC matrix,
  admin self-registration block, unverified draft-but-cannot-publish, compensation and
  certificate validation, application lifecycle/duplicates/rejection-reason/team cap,
  the terms-acceptance workspace gate, task/submission authorisation, feedback-required
  completion, idempotent credit payout, report + admin moderation, suspend-closes-
  challenges, and extended stats. **Current counts: backend 71/71, frontend 38/38**, all green after integration.
- **Frontend** (`client/src/test/`): Vitest + React Testing Library — student card
  (match/rating/verified/social/initials, swap form), login validation + error handling,
  browse pagination + search/category filters, notification bell unread badge + dropdown,
  confirmation dialog, empty states, verified-swap badge, and the platform components
  (project card, community card + verified badge, session card credit cost, wallet
  summary, live stats bar), and the organisation components (paid/unpaid/credit
  compensation badges, org verification badges/banner, application statuses, register
  account-type chooser, extended stats), and the vision-alignment suite
  (`VisionAlignment.test.jsx`: landing tagline + pillar order + journey, Perfect Swap
  badge/reciprocal line/matched chips, Perfect-swaps-only toggle + sort reaching the
  API, wallet rules/fairness/ledger rendering, My Outcomes rendering + empty state,
  and session confirm/dispute actions with teacher-waiting and disputed-frozen states).

**Clean-clone test run:** `npm install && npm run install:all && npm test`.
Notes: the backend suite uses `mongodb-memory-server`, which downloads a MongoDB
binary on first run (needs internet once; it is then cached under
`node_modules/.cache/mongodb-memory-server` — if a download is interrupted, delete
that cache folder and re-run). Tests run sequentially (`--test-concurrency=1`) because
parallel in-memory MongoDB instances are memory-heavy on small machines. Nothing in
the test setup depends on executable bits, so tests also work from an extracted ZIP
after a fresh `npm install` (never run tests from archived `node_modules`).

Manual testing performed: seeded demo flows end to end — login, matched browse,
propose/accept/complete exchanges, real-time chat between two accounts, notifications,
reviews, avatar upload, verification/reset links from the dev mailer log, and error
cases (invalid input, duplicate requests, chatting before acceptance).

## Deployment

Deployment configs and a step-by-step guide are included; actually deploying needs your own accounts (nothing is
deployed automatically from this repo). Recommended free-tier story, click by click:

1. **Database — MongoDB Atlas** (mongodb.com/atlas): create a free M0 cluster →
   *Database Access* → add a user with a strong password → *Network Access* → allow
   `0.0.0.0/0` (or Render's IPs) → *Connect → Drivers* → copy the
   `mongodb+srv://...` connection string and add `/skillswap` before the `?`.
2. **Avatar storage — Cloudinary** (cloudinary.com, free tier): sign up → Dashboard
   shows **Cloud Name**, **API Key** and **API Secret**. You will paste these into
   Render in step 3. This makes profile photos persistent across redeploys.
3. **API — Render** (render.com): *New → Blueprint* → select this repo (`render.yaml`
   is included). When prompted, set `MONGO_URI` (Atlas string), `CLIENT_ORIGIN`
   (temporarily `http://localhost:5173`, updated in step 5), the three
   `CLOUDINARY_*` values, and optionally `SMTP_*` / `MAIL_FROM` for real emails.
   `JWT_SECRET` is generated for you — never reuse a local/dev secret in production.
   Health check: `https://<your-api>.onrender.com/api/health`.
4. **Client — Vercel** (vercel.com; for Netlify set the site base directory to `client` so `client/netlify.toml` is picked up): *Add New → Project* →
   import this repo → set **Root Directory** to `client` → env vars
   `VITE_API_URL=https://<your-api>.onrender.com/api` and
   `VITE_SOCKET_URL=https://<your-api>.onrender.com` → Deploy.
   `client/vercel.json` / `client/netlify.toml` handle SPA routing.
5. **Wire CORS:** back in Render, set `CLIENT_ORIGIN` to your exact Vercel URL
   (e.g. `https://skillswap.vercel.app`, no trailing slash; comma-separate multiple
   origins) and redeploy the API. This one variable controls REST CORS, Socket.IO
   CORS and email links.
6. **Seed (optional):** `MONGO_URI=<atlas-uri> npm run seed --prefix server` once,
   locally, to load demo data into Atlas.
7. **Email (optional but recommended):** set `SMTP_HOST/PORT/USER/PASS` + `MAIL_FROM`
   on Render (e.g. Gmail with an App Password, or Brevo/Mailtrap free tiers). Without
   them, verification/reset links are only logged in Render's log stream.

### Production admin account (no demo seed needed)

Production must not be seeded with demo data, so the first admin is created
from environment variables on server startup
(`server/src/services/adminBootstrap.js`):

1. Render dashboard → your API service → **Environment** → add:
   - `ADMIN_EMAIL` — an email you control that is **not already registered**
     (recommended, so the password below is the one you log in with)
   - `ADMIN_PASSWORD` — invent a strong password yourself, directly in
     Render: **12+ characters, at least 3 of lowercase / uppercase / digit /
     symbol**. Never share it in chat, git or screenshots.
   - `ADMIN_NAME` (optional) — display name, e.g. your name
2. **Save / Deploy** (Render redeploys automatically). In the Render logs
   look for `[admin-bootstrap] Created admin account <your email>`.
   A weak password or missing variable logs a clear warning and creates
   nothing — the API still starts.
3. Log in on the live site with that email + password. You land with the
   **Admin** dashboard (organisation verification queue, reports, metrics).
4. **Recommended:** delete `ADMIN_PASSWORD` from Render's environment after
   the first successful boot. It is no longer needed.

Security behaviour, by design:

- The password is bcrypt-hashed and **only set at creation**. Changing
  `ADMIN_PASSWORD` later does **not** change the admin's password (use
  Forgot Password for that), so a rotated/leaked env value can never take
  over the account.
- If `ADMIN_EMAIL` matches an existing student/organisation account, that
  account is **promoted to admin and its password is left unchanged** — log
  in with its original password, not `ADMIN_PASSWORD`.
- Bootstrap is idempotent across restarts/redeploys, never logs the
  password, and a bootstrap failure never takes the API down.

**Complete organisation challenge workflow — live test script**

Run this once the admin exists, to prove the whole Pillar-3 loop in
production (use clearly-labelled test accounts):

1. **NGO/startup registers** (Sign Up → Organisation) → verification status
   is `pending`; it can save a challenge **draft** but publishing is blocked
   (`403`).
2. **Admin verifies**: log in as admin → Admin dashboard → verification
   queue → **Verify** the organisation (add review notes).
3. **Organisation publishes** the challenge (compensation type paid /
   unpaid / credit-based stated up front) → it appears publicly under
   Opportunities.
4. **Student applies** with cover note, skills and portfolio items →
   application shows in My Applications as `applied`.
5. **Organisation accepts** the student (team forms) → student must
   **accept the project terms** before the workspace unlocks.
6. **Workspace**: organisation assigns a task; student submits a
   deliverable; organisation reviews (approve, or request changes with
   feedback); team chat works.
7. **Completion**: organisation completes the challenge — blocked until
   every team member has a **rating + written feedback**. Credit-based
   challenges pay skill credits through the ledger.
8. **Verified portfolio**: the student's profile now shows the verified
   completion record, portfolio item and organisation endorsement; My
   Outcomes reflects it. Admin metrics show the organisation/challenge
   counts.

**Post-deploy verification checklist**

- [ ] `GET /api/health` returns `{"status":"ok"}` and `/api/docs` loads
- [ ] Register a new account → verification email arrives (or link in Render logs)
- [ ] Upload a profile photo → redeploy/restart the API → photo still loads (Cloudinary)
- [ ] Two accounts: propose → accept → real-time chat + notification arrives live
- [ ] Complete the swap → review each other → verified badge + rating update
- [ ] Forgot password → reset link works and old password no longer logs in
- [ ] Admin bootstrap: set `ADMIN_EMAIL`/`ADMIN_PASSWORD` on Render → log shows `[admin-bootstrap] Created admin account` → admin login works → verify a test NGO/startup → run the organisation challenge workflow script above → remove `ADMIN_PASSWORD`

Alternative: `docker compose up --build` runs mongo + API + client anywhere Docker
runs (uploads persist in a Docker volume).

## Screenshots

> **TODO (Nishi):** screenshots are not captured yet, so the table below lists the
> filenames to add instead of embedding broken images. Capture them (instructions
> below), save into `docs/screenshots/`, then replace each filename with an image
> embed like `![Landing page](docs/screenshots/landing.png)`.

| Landing page (Learn. Teach. Build.) | Discover students (match %) |
|---|---|
| `docs/screenshots/landing.png` | `docs/screenshots/browse.png` |

| Discover — Perfect Swap badge + filter | My Outcomes (verified experience) |
|---|---|
| `docs/screenshots/perfect-swap.png` | `docs/screenshots/outcomes.png` |

| Dashboard (stats + requests) | Profile (completion + avatar) |
|---|---|
| `docs/screenshots/dashboard.png` | `docs/screenshots/profile.png` |

| Real-time chat | Notifications |
|---|---|
| `docs/screenshots/chat.png` | `docs/screenshots/notifications.png` |

| Mentorship & sessions | Projects |
|---|---|
| `docs/screenshots/sessions.png` | `docs/screenshots/projects.png` |

| Wallet (skill credits) | Communities |
|---|---|
| `docs/screenshots/wallet.png` | `docs/screenshots/communities.png` |

| Challenges (compensation badges) | Organisation dashboard (verification) |
|---|---|
| `docs/screenshots/challenges.png` | `docs/screenshots/organisation.png` |

| Challenge workspace | Admin moderation queue |
|---|---|
| `docs/screenshots/workspace.png` | `docs/screenshots/admin.png` |

How to capture: run `npm run seed` and `npm run dev`, open http://localhost:5173,
log in as the demo user, and screenshot Landing, Discover (incl. a Perfect Swap card
with the Perfect-swaps-only toggle on), Dashboard, My Outcomes, Profile, Chat,
Notifications, Sessions, Projects, Wallet, Communities, Challenges, Organisation
dashboard (log in as `ngo@skillswap.dev`), Workspace and Admin (log in as
`admin@skillswap.dev`) into `docs/screenshots/`
with the filenames used above.

## Known limitations

- **Demo seed accounts:** seeding creates accounts with the published demo password
  (including an admin). Never seed a public deployment with demo data, or rotate/
  delete those accounts immediately after seeding.

- **Avatar storage:** local disk by default (`server/uploads/`), which is ephemeral on
  hosts like Render's free tier. Set the three `CLOUDINARY_*` env vars for persistent
  cloud storage (signed REST upload, no SDK); the Docker setup persists uploads in a
  volume. The Cloudinary path is unit-tested with a mocked HTTP layer; it has not been
  run against a live Cloudinary account from this repo.
- **Email needs SMTP config for real delivery.** Without `SMTP_*` env vars the mailer
  logs verification/reset links to the server console (dev/demo mode) instead of sending.
- **Unverified users can log in** (with a dashboard banner + resend). This is a
  deliberate UX choice for a student platform; blocking login would be a one-line change
  in the login controller.
- **Matching** combines exact skill-name overlap with availability, experience, goals
  and reputation, computed in memory before pagination — explainable and fine at
  campus scale. Synonym handling (e.g. "JS" = "JavaScript"), database-side ranking
  and AI-based personalised recommendations are future work; the core platform works
  without AI by design.
- **Credit transactions need a replica set** for true multi-document atomicity
  (MongoDB Atlas provides this). On standalone Mongo the service falls back to an
  atomic conditional debit + compensation, which is safe against negative balances
  and double-charging (unique ledger references) but is not a formal transaction.
- **Community verification is manual** — an admin sets `isVerified` in the database
  after checking the institution/club. There is no self-service verification flow yet.
- **Tailwind CSS was not adopted** in this round; the existing CSS design system was
  kept so feature work stayed reliable. Migrating is a mechanical future option.
- **Mentorship sessions are not video calls** — students meet online/in person and
  coordinate via chat; calendar invites and reminders are future work.
- **JWTs are stored in `localStorage`**; an httpOnly-cookie flow would be more hardened
  for production. Presence is in-memory per server instance (multi-instance deployment
  would need the Socket.IO Redis adapter).
- **No payment processing.** Paid challenges display and record the organisation's
  stated amount; payment happens outside SkillSwap. Credit-based challenges move
  skill credits only.
- **Certificate authenticity is organisation attestation + moderation.** SkillSwap
  requires the issuer to be named and disclaims issuing certificates itself, and
  admins can remove misleading challenges after reports — it cannot independently
  verify every certificate an organisation claims to offer.
- **Organisation verification is manual admin review** of the profile, registration
  number and proof link provided. There is no automated registry check (e.g. MCA/NGO
  Darpan) yet; that integration is the natural next step before scaling beyond Pune.
- Search is regex-based with a text index available; Atlas Search would be the next step
  at larger scale.
- **Credit anti-abuse is rules + moderation, not perfect detection.** Confirm-to-release,
  disputes with admin resolution, auto-confirm, daily/weekly/per-pair earn caps and
  no-cash-value credits make farming hard and visible in the ledger, but determined
  collusion between real students (e.g. confirming sessions that never happened) can
  only be caught by moderation signals (reports, ledger review, ratings), not proven
  automatically. Dispute resolution is a manual admin decision.
- **Admin disputed-session queue** is served by `GET /api/admin/sessions?status=disputed`.
  (from a report/notification) via `POST /api/admin/sessions/:id/resolve`.

## Roadmap status

| Phase | Work | Status |
|---|---|---|
| 1 | Professional UI redesign | ✅ Done (design system + mobile) |
| 2 | Skill-credit economy | ✅ Done (ledger, transactions + fallback) |
| 3 | Intelligent matching | ✅ Done (weighted, explainable, reasons) |
| 4 | Project collaboration | ✅ Done (teams, applications, tasks) |
| 5 | Proof of skills & reputation | ✅ Done (portfolio, verified endorsements, reviews) |
| 6 | Mentorship, sessions & campus communities | ✅ Done (goals, events, RSVP) |
| 7 | Security, testing & deployment | ✅ Code-ready (tests green, deploy configs + steps) |
| 8 | Pilot with actual students & collect feedback | ⏳ Next — needs real students; outcome metrics (`/api/stats`) are ready to measure it |
| 9 | Organisation challenges (businesses/startups/NGOs) — Pillar 3, optional extension | ✅ Done (RBAC, verification, applications, workspace, verified completions, reports/admin); deliberately secondary to student exchange |
| 9b | Vision alignment: Perfect Swaps, credit fairness/anti-abuse, My Outcomes, student-first UI | ✅ Done (landing/pillars/journey, Discover filters, confirm/dispute/auto-confirm/caps, outcomes record) |
| 10 | Pune student-exchange pilot → projects → organisation extension | ⏳ Next — prove student-to-student exchange in one college, grow projects/communities, then onboard verified organisations across Pune |

## AI development experience — Code0

This project was developed with AI assistance, and the assessment requires documenting
use of the **Code0 VS Code extension**
(<https://marketplace.visualstudio.com/items?itemName=frigga.code0>).

> **⚠️ To be completed by Nishi:** the four tasks below are ready to run in VS Code with
> Code0 installed. Run each one, then fill in *What I verified* and *Outcome* in your own
> words and delete this note before submitting. Do not submit claims about Code0 usage
> that you have not actually performed.

### Task 1 — Component generation (frontend)

- **Prompt to Code0:** "In `client/src/components/UserCard.jsx`, explain how the
  propose-a-swap form works, then generate a small `StatusBadge` component that renders a
  coloured pill for pending/accepted/rejected/cancelled/completed, matching the existing
  CSS classes in `index.css`. Use it in `client/src/pages/Dashboard.jsx` instead of the
  inline span."
- **How it helped:** _[fill in after running]_
- **What I independently verified:** _[e.g. checked the component props, ran the client,
  confirmed all five statuses render with the right colours]_
- **Outcome:** _[fill in]_

### Task 2 — API debugging (backend)

- **Prompt to Code0:** "Explain the request lifecycle in
  `server/src/controllers/requestController.js`. Why does the API return 403 when the
  sender tries to accept their own request, and 409 when a decided request is changed
  again? Trace the exact code path."
- **How it helped:** _[fill in after running]_
- **What I independently verified:** _[e.g. reproduced both cases with the API tests /
  manual requests and confirmed the status codes]_
- **Outcome:** _[fill in]_

### Task 3 — Refactoring (code quality)

- **Prompt to Code0:** "The skill-array validation in `server/src/routes/authRoutes.js`
  and `server/src/routes/userRoutes.js` is duplicated. Refactor it into a shared helper in
  `server/src/middleware/` (or `utils/`) and update both route files without changing
  behaviour."
- **How it helped:** _[fill in after running]_
- **What I independently verified:** _[e.g. ran `npm test` before and after; all tests
  still pass; manually tested an invalid category returns 400]_
- **Outcome:** _[fill in]_

### Task 4 — Test generation (testing)

- **Prompt to Code0:** "Look at `server/tests/api.test.js` and add tests for: cancelling a
  pending request as the sender, rejecting a request as the recipient, and sending a
  request to yourself (expect 400). Follow the existing style."
- **How it helped:** _[fill in after running]_
- **What I independently verified:** _[e.g. read each assertion, ran `npm test`, confirmed
  the new tests pass and fail when the logic is intentionally broken]_
- **Outcome:** _[fill in]_

## Author

**Nishi Agarwal** — Software Developer Intern applicant, Frigga Cloud assessment.
