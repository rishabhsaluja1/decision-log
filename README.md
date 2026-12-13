# ◆ DecisionLog

A MERN-stack tracker for **architecture decision records (ADRs)**. Teams record *what* they decided, *which options they weighed*, and *why*, then see how decisions replace each other over time.

## The problem it solves

Engineering teams lose the reasoning behind technical choices. Six months later nobody remembers why the team picked MongoDB, or whether the REST API was ever replaced. DecisionLog keeps that history searchable, enforces a lightweight review workflow, and links decisions that supersede one another.

## Features

- **Create / edit / delete** decisions with context, multiple options (pros & cons), outcome, rationale and tags.
- **Sequential IDs** (ADR-001, ADR-002, …) generated atomically with a counter collection, so concurrent requests can't produce duplicates.
- **Status workflow** enforced by a state machine: `proposed → accepted | rejected`, `accepted → deprecated`, `rejected → proposed`.
- **Accept rules**: an outcome is mandatory. Once a decision leaves *proposed*, its core fields (title, context, options, outcome, rationale, author) are locked. Tags and related links stay editable.
- **Supersede workflow**: replace an accepted decision with a new one. Both records are linked, the old one becomes `superseded`, and circular chains are rejected.
- **Search & filters**: text search, status, tag, and pagination.
- **Dashboard stats**: counts by status, top tags, and average days from proposal to decision (MongoDB aggregation pipelines).
- **Timeline view** showing the order of decisions and what replaced what.
- **Validation & error handling** on both layers: consistent JSON errors with field-level details, friendly messages in the UI.

## Tech stack

| Layer | Technology |
|---|---|
| Database | MongoDB + Mongoose |
| Backend | Node.js, Express 4, Zod (validation) |
| Frontend | React 18, React Router 6, Vite |
| Testing | Node's built-in test runner, Supertest, mongodb-memory-server |

## Architecture

```
decision-log/
├── server/
│   ├── src/
│   │   ├── app.js                  # Express app factory (used by server + tests)
│   │   ├── server.js               # entry point: connect DB, listen
│   │   ├── config/db.js
│   │   ├── models/Decision.js      # schema, counter, indexes
│   │   ├── routes/                 # URL → controller mapping + validation middleware
│   │   ├── controllers/            # request handling + Zod schemas
│   │   ├── services/decisionRules.js  # business rules: transitions, cycle check
│   │   ├── middleware/             # validate(), error handler
│   │   ├── utils/                  # AppError, asyncHandler
│   │   └── seed.js                 # demo data
│   └── tests/decisions.test.js     # API integration tests
└── client/
    └── src/
        ├── api.js                  # single fetch wrapper
        ├── pages/                  # List, Detail, Editor, Timeline
        └── components/             # DecisionForm, StatusBadge, ErrorMessage
```

Request flow: `route → validate (Zod) → controller → rules/model → errorHandler`. Business rules live in `services/` so they can be reasoned about separately from HTTP.

### API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/decisions?status=&tag=&q=&page=&limit=` | List with filters and pagination |
| POST | `/api/decisions` | Create (always starts as `proposed`) |
| GET | `/api/decisions/:id` | Detail with linked decisions populated |
| PATCH | `/api/decisions/:id` | Update fields (core fields locked after acceptance) |
| PATCH | `/api/decisions/:id/status` | Change status `{ status, outcome? }` |
| POST | `/api/decisions/:id/supersede` | `{ by: <id> }`: mark as superseded by another decision |
| DELETE | `/api/decisions/:id` | Delete (blocked for decisions in a supersede chain) |
| GET | `/api/decisions/stats` | Aggregated statistics |
| GET | `/api/decisions/timeline` | Chronological list |

Error format: `{ "error": { "message": "...", "details": [{ "field": "title", "message": "..." }] } }`
Status codes: `400` validation, `404` not found, `409` rule violation (illegal transition, locked field, cycle).

## Setup

**Prerequisites:** Node.js 18+ and a running MongoDB (local, or a free MongoDB Atlas cluster).

```bash
git clone <your-repo-url> && cd decision-log
npm run install:all
cp server/.env.example server/.env     # edit MONGO_URI if needed
npm run seed                           # optional demo data
```

## Run

Use two terminals:

```bash
npm run dev:server   # API on http://localhost:5000
npm run dev:client   # UI  on http://localhost:5173 (proxies /api to the server)
```

## Tests

```bash
npm test
```

Runs 10 integration tests against a real MongoDB (in-memory by default). Covered: validation errors, sequential numbering, status transitions, locked fields, supersede and cycle prevention, filters/pagination, delete rules, stats aggregation.

If the in-memory binary can't be downloaded in your environment, point the tests at any MongoDB instead:
`TEST_MONGO_URI=mongodb://127.0.0.1:27017/dl-test npm test`
(the tests clear the `decisions` and `counters` collections, so use a throwaway database).

## Screenshots

### Decision list and stats
![Decision list](screenshots/002_homeList.png)

### Decision detail with supersede link
![Decision detail](screenshots/adr002.png)

### Validation errors
![Validation](screenshots/new_form.png)

### Timeline
![Timeline](screenshots/timeline.png)


## Known limitations

- **No authentication**: the author is a free-text field. Next step would be JWT auth and per-user permissions.
- **Supersede is not transactional**: it saves two documents sequentially. On a replica set, wrap them in a Mongoose transaction.
- The related-decisions field exists in the API but has no picker in the UI yet.
- Search uses case-insensitive regex (fine for small datasets); a MongoDB text index would scale better.
- The frontend has no automated tests; it was tested manually in the browser.

---

## AI development experience: Code0

I installed the Code0 (CodeZero) extension, signed in with Frigga and connected this repository. Code0's default Claude provider required a paid Claude Code plan that my account doesn't have, so I switched the AI Provider to OpenRouter and used a free model (LiquidAI LFM3-1.7B). Code0 runs in "asks first" mode, so it explains and proposes changes but needs my approval.

### Code0 task

| # | Task | How Code0 helped | What I verified independently | Outcome |
|---|---|---|---|---|
| 1 | Understanding the supersede cycle check (`wouldCreateCycle` in `server/src/services/decisionRules.js`) | I asked it to explain how the function works and why it's needed, with a concrete example. It walked through a three-decision chain in a step-by-step trace table. | I read the function myself and traced the example by hand: the loop follows `supersedes` links backwards from the decision being replaced and returns true if it reaches the replacement. I also checked the cycle-prevention test in `server/tests/decisions.test.js`. | The explanation matched the code. I now understand how circular supersede chains are prevented (the API returns 409). |

**Prompt used:** "Explain how wouldCreateCycle in server/src/services/decisionRules.js works and why it is needed when superseding a decision. Walk through a concrete example."

![Code0 task 1, prompt and start of the answer](screenshots/code0-task1-a.png)

![Code0 task 1, trace table and rest of the answer](screenshots/code0-task1-b.png)

**What I learned:** A free, small model is good for explanations, but its output still needs checking against the real code.