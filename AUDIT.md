# SkillSwap — Final-Quality Audit

Date: 2026-12-21 · Auditor: Muse (live verification, not code reading alone)

Principle: a feature listed in code or README is **not** automatically a working
feature. Every workflow below was exercised live against a seeded, running
server (real HTTP + Socket.IO), including negative/edge cases, in addition to
the automated suites. Bugs found were fixed and re-verified.

**Method**

1. Existing suites run first: backend `npm run test:server`, frontend
   `npm run test:client`.
2. Live harness: fresh in-memory MongoDB → `npm run seed` from scratch →
   server boot → 94 scripted checks as real users (new student/org accounts
   registered during the audit, plus seeded demo/org/admin logins), covering
   happy paths and refusals (403/400/409/429).
3. Separate rate-limit probe: production-mode server with
   `AUTH_RATE_LIMIT=3`, repeated failed logins.
4. UI/deployment/README audit by code inspection with file:line evidence.
5. Fixes applied, then suites + production build + live harness re-run.

**Final results**

| Check | Result |
|---|---|
| Live workflow checks | **94/94 PASS** |
| Backend automated tests | **63/63 PASS** |
| Frontend automated tests | **38/38 PASS** (35 existing + 3 audit regression tests) |
| Client production build | **Green** (116 modules) |
| Seed from scratch | **PASS** (exit 0, all demo logins work) |
| `npm run check:secrets` | **PASS** (no `.env` tracked/staged) |
| Auth rate limiting | **Enforced live** (401,401,401,429,429,429 at limit 3) |

---

## 1. Registration, login, profiles — PASS (20/20 live)

Verified live: student register (201, token, no password leak), welcome
credits = 2, duplicate email 409, invalid input 400 with field errors,
admin self-registration blocked 400, organisation registration starts
`pending` verification, wrong password 401, seeded demo login, protected
routes reject missing/garbage tokens 401, profile edit (skills, socials),
profile-completion % computed (75% for the audit profile), avatar upload
(valid PNG accepted; `.txt` rejected 400; >2MB rejected), remove avatar,
email verification via the dev-mailer link token, resend verification,
forgot-password generic response (no user enumeration — identical message
for real and ghost emails), reset password then login with the new password,
rate-limit headers present and enforcement proven separately (above).

## 2. Matching & exchange requests — PASS (13/13 live)

Browse/search finds the reciprocal student with match % (100 for the audit
pair), human match reasons ("Perfect swap: you teach Python ↔ they teach
UI Design", availability, goals) and breakdown; Perfect-Swap filter returns
only flagged reciprocal fits; pagination meta correct; recommendations
endpoint works. Exchange lifecycle: self-request blocked 400, send 201
pending, duplicate pending 409, sender cannot accept own request 403,
recipient notified, recipient accepts, decided request locked 409, reject
and cancel flows both work.

## 3. Credits & mentorship sessions — PASS (13/13 live)

Mentorship request pending, mentee cannot accept own mentorship 403, mentor
accepts. Session propose/confirm, teacher-complete →
`awaiting_confirmation` with **zero credit movement** (balance checked
before/after), learner confirm releases exactly 1 credit (balances checked
both sides), double-confirm idempotent 409 with no double charge, wallet
exposes rules + fairness + ledger with reasons/counterparties, dispute
freezes credits and appears in the admin disputed queue, admin release pays
the teacher, decline and no-show move no credits, and a release that would
break the rules is blocked with no negative balance (the live run hit the
same-pair daily earn cap: **429, credits stay pending** — caps proven live;
insufficient-balance refusal is additionally covered by the backend suite).
Auto-confirm sweep and weekly/daily cap arithmetic are covered by the
backend suite (`vision.test.js`) rather than live time manipulation.

## 4. Chat, projects, communities, portfolios — PASS (22/22 live)

Chat: unauthorised pair blocked 403 over REST, authorised pair (accepted
exchange) sends, conversation unread count increments, mark-as-read clears
it, Socket.IO bad token rejected ("Not authorised"), authorised socket
round-trip delivered, presence list/update received. Projects: create,
apply, owner accepts, task create + assignee completes, outsider task
creation 403, complete. Communities: create (unverified by default), join,
admin event creation, member RSVP, leave. Portfolio: add with link/project,
self-endorsement blocked, non-collaborator endorsement blocked 403,
collaborator endorsement accepted, duplicate endorsement 409. Outcomes
endpoint returns sessions/hours/timeline from real data.

## 5. Admin & organisation permissions — PASS (20/20 live)

RBAC matrix live: student cannot post challenges 403, organisation blocked
from student applications 403, student blocked from admin 403. Unverified
organisation can draft but publish is blocked 403; paid challenge without
amount rejected 400; certificate claim without issuer rejected 400; admin
verifies organisation → publish works; student applies, organisation
accepts, workspace returns 403 before terms acceptance and 200 after,
deliverable submission works, completion without feedback blocked 400,
completion with feedback pays skill credits (balance verified before/after)
and creates a verified completion visible to the student; student report →
admin resolution; suspending an organisation hides its open challenges from
the public list.

## 6. Automated tests, build, docs — PASS

Backend 63/63, frontend 38/38, production build green, seed from scratch
green, `check:secrets` green. Swagger/OpenAPI loads (89 paths) and Swagger
UI serves; spot-checked documented endpoints match live behaviour (the live
harness used the documented shapes — see "harness notes" below). Public
stats endpoint and JSON 404 verified. `package.json` scripts verified by
actually running them (`test:server`, `test:client`, `build`, `seed`,
`check:secrets`).

## 7. UI & deployment prep — PASS WITH FIXES (below)

Code-inspection audit of UI consistency, responsiveness, accessibility
basics, deployment configs, and README claims. The design system, empty
states, skeletons, and alt text were already strong; the following real
issues were found and **fixed in this audit**:

### Bugs / issues found and fixed

1. **Infinite loading skeletons on API failure** (Projects, Communities,
   Wallet, Sessions): a failed fetch left a pulsing skeleton forever after
   the error toast dismissed — exactly what an evaluator hits on a cold API.
   Fixed with error states + "Try again" retry on all four pages.
2. **ConfirmDialog focused the danger button** (Enter would confirm a
   delete), no focus trap/restore, Escape/backdrop ignored `busy`, fixed
   duplicate-prone IDs. Fixed: Cancel focused for danger dialogs, Tab trap,
   focus restore, busy-safe dismissal, `useId` IDs. Regression tests added.
3. **Destructive actions without confirmation**: session
   withdraw/decline/cancel, mentorship decline, project-application decline
   fired on one click (README claimed confirmations). All now confirm first.
4. **Notification bell** flashed "No notifications yet" while loading and on
   fetch error, no `aria-expanded`, no Escape. Fixed with loading/error
   states, `aria-expanded`, Escape-to-close with focus return. Regression
   test added.
5. **Unlabelled controls**: SkillInput rows (placeholder-only), session goal
   input, ReviewForm label/textarea; StarRating `aria-label` on a role-less
   span with disabled buttons; Avatar presence dot role-less. All labelled /
   given proper roles.
6. **Tap targets below the claimed 44px**: `.btn-small` 38px, `.icon-btn`
   40px. Raised to 44px; README wording made precise.
7. **Production client silently fell back to `localhost:5000`** if
   `VITE_API_URL` was missing at build time. Now logs a loud console error
   in production builds.
8. **No `.dockerignore`**: client image build copied host `node_modules`/
   `dist`/`.env` over the container install. Added `client/.dockerignore`
   and `server/.dockerignore`.
9. **Render blueprint**: `npm install` → `npm ci`, Node version pinned
   (`NODE_VERSION: 20`, `engines` in package.json files), missing
   `SMTP_SECURE` env var added.
10. **Health endpoint never checked the database** and no graceful
    shutdown. `/api/health` now reports database state (503 when
    disconnected); SIGTERM closes server + DB; `trust proxy` only in
    production; CORS/socket origins tolerate a trailing slash.
11. **docker-compose**: Mongo published on all interfaces with no auth and
    API could die on first boot racing Mongo. Mongo now binds
    `127.0.0.1`, API has `restart: unless-stopped`.
12. **README overclaims / broken presentation**: 16 screenshot embeds
    pointed at files that don't exist (broken images on GitHub) — replaced
    with a filename checklist + capture instructions until Nishi captures
    them; "deployment-ready" → "deployment configs included (not yet
    deployed)"; responsive/tap-target wording scoped to what was verified;
    Netlify base-directory requirement stated; Docker snippet completed;
    demo-seed-on-public-deployment password warning added; test counts
    updated (frontend 38/38).
13. **Build caught an audit-introduced syntax error** in Communities.jsx
    (duplicated Skeleton props) that frontend tests didn't catch because no
    test imports that page — fixed; build green. Noted as evidence the
    build step matters.

### Harness notes (not product bugs)

The first live run failed 12 checks because the audit script used wrong
payload shapes (`to` instead of `recipientId`, flat instead of nested
`compensation`, `status` instead of `decision`/`outcome`, `scheduledAt`
instead of `startsAt`). The API's validation correctly rejected them; the
harness was corrected to the documented shapes and all checks then passed.
No tests were weakened; three frontend regression tests were added.

## NOT verified in this environment (honest list)

- **Live Cloudinary uploads** — storage path is unit-tested with a mocked
  HTTP layer; no live Cloudinary account was available.
- **Live SMTP email delivery** — verification/reset flows verified via the
  dev mailer (links logged); real inbox delivery needs SMTP credentials.
- **MongoDB Atlas multi-document transactions** — credit transfer uses
  transactions when the deployment is a replica set (Atlas) and an atomic
  fallback locally; only the fallback path ran live here. Transaction
  detection/idempotency are covered in the backend suite.
- **Real-device visual/responsive check** — responsiveness was CSS-audited
  (breakpoints, collapsible nav, chat list↔conversation, tap targets); no
  headless browser/device was available for pixel screenshots. This is also
  why README screenshots are still TODO.
- **Actual deployment** — Render/Vercel/Netlify/Atlas configs verified by
  inspection and local build; deploying needs Nishi's accounts.
- **Code0 usage** — README section remains an honest fill-in; only Nishi can
  run the extension and document it.
- Remaining known UI nits not fixed this round (documented, low severity):
  no skip link / route-change title-focus / dedicated 404 page, hand-rolled
  dispute/reject dialogs lack full focus management, tablet-width nav wraps,
  no `prefers-reduced-motion` handling. None block submission.

## Verdict

**Ready to submit as a codebase**, once Nishi completes the items only she
can do: push to her public GitHub, capture screenshots, run/document the
Code0 tasks, and (optionally) deploy to her own accounts. Every workflow
claimed in the README was either verified live in this audit, covered by a
passing automated test, or explicitly listed above as unverified.
