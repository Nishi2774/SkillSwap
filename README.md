# SkillSwap — Trade Skills, Not Money

**SkillSwap** is a peer skill-exchange platform for students, built with the MERN stack
(MongoDB, Express.js, React.js, Node.js) plus Socket.IO for real-time features. Students
list skills they can teach and skills they want to learn, get **smart-matched** with
compatible peers, send exchange requests, **chat in real time** once a swap is accepted,
mark exchanges complete, and **rate/review** each other. Live notifications keep everyone
in the loop. No money changes hands — just a fair swap of knowledge.

> Built by **Nishi Agarwal** as a technical assessment for the Software Developer Intern
> role at Frigga Cloud.

---

## The problem

Students have valuable skills (coding, design, music, languages) and equally valuable
learning goals, but no structured way to find peers whose skills complement theirs. Paid
tutoring is expensive, and informal asking-around rarely finds the right match. SkillSwap
makes every student's "can teach / wants to learn" profile searchable and matchable, and
gives the exchange a complete workflow: match → request → accept → chat → complete → review.

## Features

### Core exchange flow
- **Authentication** — register/login with JWT, bcryptjs password hashing, protected API
  and React routes, **email verification** and **forgot/reset password** (hashed, expiring
  tokens; reset responses never reveal whether an email exists).
- **Smart skill matching** — every student card shows a **match percentage** based on
  two-directional overlap (they teach what you want = 60%, you teach what they want =
  40%), matched-skill hints, a **Recommended partners** section, sort by
  match/rating/newest, and a minimum-match filter.
- **Explore students** — search (name, college, skills), category filter chips,
  **pagination** (page/limit with total/pages metadata), and rich profile cards.
- **Exchange requests** — propose a swap; duplicate pending and self-requests are
  rejected. Lifecycle: `pending → accepted → completed` (or rejected/cancelled), with
  server-side permission checks (only the recipient accepts/rejects, only the sender
  cancels, either party completes, decided requests are locked).

### Profiles
- **Profile pictures** — avatar upload with validation (PNG/JPG/JPEG/WebP only, max
  2 MB), initials fallback, served from `/uploads`.
- **Better profiles** — bio, college, **experience**, **social links**
  (GitHub/LinkedIn/portfolio), skill badges with category + level, and a computed
  **profile completion percentage** with a progress bar.

### Real-time (Socket.IO)
- **Chat after acceptance** — chat unlocks only between students with an accepted (or
  completed) exchange; enforced on both REST and socket paths. Persisted message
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
  dashboard, cards, navigation, profiles, chat and auth; fully responsive —
  collapsible mobile nav, stacked cards, chat list ↔ conversation views on phones,
  44px tap targets, no horizontal scrolling.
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
- **Deployment-ready** — Dockerfiles + docker-compose, Render blueprint for the API,
  Vercel/Netlify configs for the client, production env handling (CORS origins, API and
  socket URLs from env), and a health endpoint.
- **Seed data** — 8 demo students, pending/accepted/completed exchanges, reviews, a
  sample chat conversation and notifications, so every feature is explorable immediately.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 18 (Vite), React Router 6, Socket.IO client, plain CSS |
| Backend | Node.js, Express 4, Socket.IO |
| Database | MongoDB with Mongoose 8 |
| Auth | JWT (`jsonwebtoken`), `bcryptjs`, hashed email/reset tokens |
| Uploads | `multer` (disk storage, type + size validation) |
| Email | `nodemailer` (SMTP via env; dev mode logs links to the console) |
| Validation / security | `express-validator`, `express-rate-limit`, CORS |
| API docs | OpenAPI 3 + `swagger-ui-express` at `/api/docs` |
| Testing | `node:test`, Supertest, `mongodb-memory-server`; Vitest, React Testing Library |
| Deployment | Docker / docker-compose, Render (API), Vercel or Netlify (client), MongoDB Atlas |

## Architecture

```
┌──────────────────────────────┐   HTTPS/JSON + WebSocket   ┌───────────────────────────────┐
│  React client (Vite)         │ ─────────────────────────▶ │  Express API + Socket.IO      │
│  pages · components          │   Authorization: Bearer    │  routes → controllers         │
│  context (auth, socket,      │        <JWT>               │  services (chat, notify, mail)│
│  toasts) · services/api.js   │ ◀───────────────────────── │  middleware (auth, validate,  │
│  services/socket.js          │   JSON + real-time events  │  upload, rate-limit, errors)  │
└──────────────────────────────┘                            └───────────────┬───────────────┘
                                                                            │ Mongoose ODM
                                                                 ┌──────────▼───────────────┐
                                                                 │  MongoDB                 │
                                                                 │  users · requests ·      │
                                                                 │  conversations · messages│
                                                                 │  notifications · reviews │
                                                                 └──────────────────────────┘
```

Key flows:

- **Matching** — `GET /api/users?sort=match` computes each student's match % against the
  current user (`server/src/utils/matching.js`), then filters/sorts/paginates.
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

## Folder structure

```
skillswap-mern/
├── client/                      # React frontend (Vite)
│   ├── src/
│   │   ├── components/          # Navbar, UserCard, Avatar, StarRating, NotificationBell,
│   │   │                        #   SkillTag, SkillInput, StatusBadge, ReviewForm, ProtectedRoute
│   │   ├── context/             # AuthContext, SocketContext, ToastContext
│   │   ├── pages/               # Landing, Login, Register, Forgot/ResetPassword, VerifyEmail,
│   │   │                        #   Browse, Dashboard, Profile, StudentProfile, Chat, Notifications
│   │   ├── services/            # api.js (fetch wrapper), socket.js (Socket.IO client)
│   │   ├── test/                # Vitest + React Testing Library tests
│   │   ├── App.jsx              # Route definitions
│   │   └── index.css            # Design system / styles
│   ├── Dockerfile · nginx.conf · vercel.json · netlify.toml
├── server/                      # Express + Socket.IO backend
│   ├── src/
│   │   ├── config/              # db.js — MongoDB connection
│   │   ├── controllers/         # auth, user, request, chat, notification, review
│   │   ├── docs/                # openapi.js — OpenAPI spec for /api/docs
│   │   ├── middleware/          # auth, validate, skillValidation, upload, rateLimit, errorHandler
│   │   ├── models/              # User, ExchangeRequest, Conversation, Message, Notification, Review
│   │   ├── routes/              # auth, user, request, chat, notification, review routes
│   │   ├── services/            # chatService, notificationService, mailer
│   │   ├── utils/               # ApiError, asyncHandler, generateToken, matching, profile, tokens
│   │   ├── realtime.js          # Socket.IO server: JWT handshake, presence, emitToUser
│   │   ├── app.js               # Express app (exported for tests)
│   │   ├── server.js            # Entry point: HTTP server + Socket.IO + DB
│   │   └── seed.js              # Demo data seeder
│   ├── tests/                   # api.test.js, features.test.js
│   └── Dockerfile
├── docker-compose.yml           # mongo + server + client
├── render.yaml                  # Render blueprint for the API
├── docs/screenshots/            # Screenshots for this README
└── README.md
```

## Setup & installation

### Prerequisites

- Node.js 18+ and npm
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

Creates 8 demo students, pending/accepted/completed exchanges, reviews, a sample chat
and notifications.

**Demo login**

| Email | Password |
|---|---|
| `demo@skillswap.dev` | `Demo@123` |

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
| GET | `/api/users?search=&category=&sort=&minMatch=&page=&limit=` | Yes | Browse students with match %, pagination |
| GET | `/api/users/recommendations?limit=` | Yes | Recommended partners by match % |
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
- **Frontend** (`client/src/test/`): Vitest + React Testing Library — student card
  (match/rating/verified/social/initials, swap form), login validation + error handling,
  browse pagination + search/category filters, notification bell unread badge + dropdown,
  confirmation dialog, empty states and verified-swap badge.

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

The app is deployment-ready; actually deploying needs your own accounts (nothing is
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
4. **Client — Vercel** (vercel.com; Netlify works the same): *Add New → Project* →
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

**Post-deploy verification checklist**

- [ ] `GET /api/health` returns `{"status":"ok"}` and `/api/docs` loads
- [ ] Register a new account → verification email arrives (or link in Render logs)
- [ ] Upload a profile photo → redeploy/restart the API → photo still loads (Cloudinary)
- [ ] Two accounts: propose → accept → real-time chat + notification arrives live
- [ ] Complete the swap → review each other → verified badge + rating update
- [ ] Forgot password → reset link works and old password no longer logs in

Alternative: `docker compose up --build` runs mongo + API + client anywhere Docker
runs (uploads persist in a Docker volume).

## Screenshots

<!-- TODO (Nishi): run the app, take screenshots, save them in docs/screenshots/
     with these filenames, then delete this comment. The image links below
     will then render on GitHub. -->

| Landing page | Explore students (match %) |
|---|---|
| ![Landing page](docs/screenshots/landing.png) | ![Explore students](docs/screenshots/browse.png) |

| Dashboard (stats + requests) | Profile (completion + avatar) |
|---|---|
| ![Dashboard](docs/screenshots/dashboard.png) | ![Profile](docs/screenshots/profile.png) |

| Real-time chat | Notifications |
|---|---|
| ![Chat](docs/screenshots/chat.png) | ![Notifications](docs/screenshots/notifications.png) |

How to capture: run `npm run seed` and `npm run dev`, open http://localhost:5173,
log in as the demo user, and screenshot the Landing, Explore, Dashboard, Profile, Chat
and Notifications pages into `docs/screenshots/` as `landing.png`, `browse.png`,
`dashboard.png`, `profile.png`, `chat.png`, `notifications.png`.

## Known limitations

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
- **Matching is exact skill-name overlap** (case-insensitive), computed in memory before
  pagination — simple and explainable, fine at campus scale; synonyms/levels and a
  database-side ranking would be the next step.
- **JWTs are stored in `localStorage`**; an httpOnly-cookie flow would be more hardened
  for production. Presence is in-memory per server instance (multi-instance deployment
  would need the Socket.IO Redis adapter).
- Search is regex-based with a text index available; Atlas Search would be the next step
  at larger scale.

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
