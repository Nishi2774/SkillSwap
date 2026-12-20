# SkillSwap — Trade Skills, Not Money

**SkillSwap** is a peer skill-exchange platform for students, built with the MERN stack
(MongoDB, Express.js, React.js, Node.js). Students list skills they can teach and skills
they want to learn, discover other students through search and category filters, and send
exchange requests. The recipient can accept or reject; the sender can cancel. No money
changes hands — just a fair swap of knowledge.

> Built by **Nishi Agarwal** as a technical assessment for the Software Developer Intern
> role at Frigga Cloud.

---

## The problem

Students have valuable skills (coding, design, music, languages) and equally valuable
learning goals, but no structured way to find peers on campus whose skills complement
theirs. Paid tutoring is expensive, and informal asking-around rarely finds the right
match. SkillSwap solves this by making every student's "can teach / wants to learn"
profile searchable, and by giving the exchange a clear request → accept/reject workflow.

## Features

- **Authentication** — register/login with JWT; passwords hashed with bcryptjs; protected
  API routes and protected React routes.
- **Student profiles** — name, college, bio, skills offered and skills wanted, each skill
  with a category (Programming, Design, Music, Languages, Academics, Sports, Business,
  Other) and a level (Beginner / Intermediate / Advanced).
- **Browse, search & filter** — search matches name, college and skill names; filter by
  category; results exclude your own profile.
- **Exchange requests** — propose a swap (skill you offer ↔ skill you want, optional
  message); duplicate pending requests and self-requests are rejected.
- **Dashboard** — sent and received requests in tabs with live status
  (pending / accepted / rejected / cancelled); accept, reject and cancel actions with
  server-side permission checks (only the recipient can accept/reject, only the sender
  can cancel, decided requests are locked).
- **Validation & error handling** — `express-validator` on every write endpoint,
  centralised error middleware, consistent JSON error shape, correct HTTP status codes
  (201/400/401/403/404/409).
- **Polished UI** — responsive React frontend with loading states, empty states, toast
  notifications and inline form errors.
- **Seed data** — 7 demo students and 2 sample requests so the app is explorable
  immediately.
- **Automated API tests** — integration tests (Node's built-in test runner + Supertest +
  mongodb-memory-server) covering auth, validation, protected routes, search/filter and
  the full request lifecycle.

## Tech stack

| Layer    | Technology |
|----------|------------|
| Frontend | React 18 (Vite), React Router 6, plain CSS |
| Backend  | Node.js, Express 4 |
| Database | MongoDB with Mongoose 8 |
| Auth     | JSON Web Tokens (`jsonwebtoken`), `bcryptjs` password hashing |
| Validation | `express-validator` |
| Testing  | `node:test`, Supertest, `mongodb-memory-server` |
| Config   | `dotenv`, CORS |

## Architecture

```
┌─────────────────────────────┐        HTTPS / JSON        ┌──────────────────────────────┐
│  React client (Vite)        │  ───────────────────────▶  │  Express API (Node.js)       │
│  pages · components         │   Authorization: Bearer    │  routes → controllers        │
│  context (auth, toasts)     │        <JWT>               │  middleware (auth, validate, │
│  services/api.js (fetch)    │  ◀───────────────────────  │  error handler)              │
└─────────────────────────────┘        JSON responses      └──────────────┬───────────────┘
                                                                          │ Mongoose ODM
                                                               ┌──────────▼───────────────┐
                                                               │  MongoDB                 │
                                                               │  users · exchangerequests│
                                                               └──────────────────────────┘
```

Request flow example: the Browse page calls `GET /api/users?search=guitar`. The `protect`
middleware verifies the JWT and loads the current user, the validator checks the query
params, the controller builds a Mongoose filter (excluding self, regex search across name/
college/skills, optional category), and the response is `{ success, count, users }`.
Any thrown `ApiError` is formatted by the central error handler.

### Data models

- **User** — `name`, `email` (unique), `password` (bcrypt hash, never returned by the API),
  `college`, `bio`, `skillsOffered[]`, `skillsWanted[]` (each `{ name, category, level }`),
  timestamps.
- **ExchangeRequest** — `from` (User ref), `to` (User ref), `offeredSkill`, `wantedSkill`,
  `message`, `status` (`pending | accepted | rejected | cancelled`), timestamps.

## Folder structure

```
skillswap-mern/
├── client/                  # React frontend (Vite)
│   └── src/
│       ├── components/      # Navbar, UserCard, SkillTag, SkillInput, ProtectedRoute
│       ├── context/         # AuthContext, ToastContext
│       ├── pages/           # Landing, Login, Register, Browse, Dashboard, Profile
│       ├── services/        # api.js — fetch wrapper + endpoint helpers
│       ├── App.jsx          # Route definitions
│       └── index.css        # Design system / styles
├── server/                  # Express backend
│   ├── src/
│   │   ├── config/          # db.js — MongoDB connection
│   │   ├── controllers/     # auth, user, request business logic
│   │   ├── middleware/      # auth (JWT), validate, errorHandler
│   │   ├── models/          # User, ExchangeRequest (Mongoose schemas)
│   │   ├── routes/          # authRoutes, userRoutes, requestRoutes
│   │   ├── utils/           # ApiError, asyncHandler, generateToken
│   │   ├── app.js           # Express app (exported for tests)
│   │   ├── server.js        # Entry point: connect DB + listen
│   │   └── seed.js          # Demo data seeder
│   └── tests/               # API integration tests
├── docs/screenshots/        # Screenshots for this README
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

| Variable         | Description                                   | Example |
|------------------|-----------------------------------------------|---------|
| `PORT`           | API port                                      | `5000` |
| `MONGO_URI`      | MongoDB connection string                     | `mongodb://127.0.0.1:27017/skillswap` |
| `JWT_SECRET`     | Secret used to sign JWTs (use a long random value) | `replace_with_a_long_random_secret` |
| `JWT_EXPIRES_IN` | Token lifetime                                | `7d` |
| `CLIENT_ORIGIN`  | Allowed CORS origin                           | `http://localhost:5173` |

`client/.env`:

| Variable       | Description        | Example |
|----------------|--------------------|---------|
| `VITE_API_URL` | Base URL of the API | `http://localhost:5000/api` |

### 3. Seed demo data (recommended)

```bash
npm run seed
```

This creates 7 demo students and 2 sample exchange requests.

**Demo login**

| Email | Password |
|-------|----------|
| `demo@skillswap.dev` | `Demo@123` |

All seeded accounts (`aarav@`, `priya@`, `kabir@`, `ananya@`, `rohan@`, `sneha@skillswap.dev`)
use the same password, `Demo@123`, so you can log in as the other side of a request and
accept/reject it.

### 4. Run the application

Both together (from the project root):

```bash
npm run dev
```

Or separately:

```bash
npm run dev --prefix server   # API  → http://localhost:5000
npm run dev --prefix client   # Web  → http://localhost:5173
```

Open <http://localhost:5173>, log in with the demo account, browse students, and propose
a swap. The API health check is at <http://localhost:5000/api/health>.

### Production build (frontend)

```bash
npm run build                 # outputs client/dist
```

## API endpoints

All responses are JSON: `{ success: true, ... }` on success and
`{ success: false, message, errors? }` on failure. Protected endpoints require the header
`Authorization: Bearer <token>`.

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET    | `/api/health` | No | Health check |
| POST   | `/api/auth/register` | No | Register (name, email, password, college, skills) → JWT |
| POST   | `/api/auth/login` | No | Login → JWT |
| GET    | `/api/auth/me` | Yes | Current user's profile |
| GET    | `/api/users?search=&category=` | Yes | Browse/search/filter other students |
| GET    | `/api/users/:id` | Yes | One student's profile |
| PUT    | `/api/users/me` | Yes | Update own profile & skills |
| POST   | `/api/requests` | Yes | Create exchange request `{ to, offeredSkill, wantedSkill, message }` |
| GET    | `/api/requests?box=sent\|received` | Yes | List requests (default: both) |
| PATCH  | `/api/requests/:id` | Yes | Update status `{ status: accepted \| rejected \| cancelled }` |

## Testing

API integration tests live in `server/tests/api.test.js`. They run against an in-memory
MongoDB (`mongodb-memory-server`), so no local database is needed. (The first run
downloads a MongoDB binary for the in-memory server.)

```bash
npm test            # from project root, or: npm test --prefix server
```

Covered: health check, registration (success, validation errors, duplicate email),
login (success/failure), protected-route rejection (missing/invalid token),
browse + search + category filter, the full request lifecycle
(create → duplicate blocked → sender cannot self-accept → recipient accepts → decided
request locked), profile update + validation, and JSON 404s.

Manual testing performed: registered and logged in as seeded users, searched by skill
and category, sent/accepted/rejected/cancelled requests from both sides, edited profile
skills, and verified error messages for invalid input and duplicate requests.

## Screenshots

<!-- TODO (Nishi): run the app, take screenshots, save them in docs/screenshots/
     with these filenames, then delete this comment. The image links below
     will then render on GitHub. -->

| Landing page | Browse students |
|---|---|
| ![Landing page](docs/screenshots/landing.png) | ![Browse students](docs/screenshots/browse.png) |

| Dashboard (requests) | Profile |
|---|---|
| ![Dashboard](docs/screenshots/dashboard.png) | ![Profile](docs/screenshots/profile.png) |

How to capture: run `npm run seed` and `npm run dev`, open http://localhost:5173,
log in as the demo user, and screenshot the Landing, Browse, Dashboard and Profile pages
into `docs/screenshots/` as `landing.png`, `browse.png`, `dashboard.png`, `profile.png`.

## Known limitations

- No real-time chat — after a request is accepted, students coordinate via the email shown
  on the dashboard.
- No email verification or password-reset flow.
- Search is regex-based (fine at this scale; a text index / Atlas Search would be the next
  step), and browse results are capped at 100 without pagination.
- JWTs are stored in `localStorage`; an httpOnly-cookie flow would be more hardened for
  production.
- No image uploads/avatars (initials are shown instead) and no ratings/reviews yet.
- The API is not rate-limited.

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
  coloured pill for pending/accepted/rejected/cancelled, matching the existing CSS classes
  in `index.css`. Use it in `client/src/pages/Dashboard.jsx` instead of the inline span."
- **How it helped:** _[fill in after running]_
- **What I independently verified:** _[e.g. checked the component props, ran the client,
  confirmed all four statuses render with the right colours]_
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
