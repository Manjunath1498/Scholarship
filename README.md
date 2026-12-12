<<<<<<< HEAD
# ScholarFlow — Student Scholarship Management System

A full-stack, real-world **Student Scholarship Management System (SSMS)** designed for universities, colleges, and institutional foundations. It manages the complete scholarship lifecycle: student profiling, automated rule-based eligibility matching, application & document submission, double-blind committee rubric evaluation, budget-guarded award allocation, tranche-based fund disbursement, printable award letters, and an immutable audit trail.

---

## Core Capabilities

### 1. Student Portal
- **Smart Eligibility Matching**: Evaluates student GPA, household income, major, academic level, and residency against every scholarship's rules to compute a **0–100% Match Score** and criterion-by-criterion checklist.
- **Scholarship Discovery**: Search, filter by category (`Merit`, `Need-Based`, `STEM`, `Research`, `Leadership`, `Diversity`), filter to eligible-only, and bookmark programs.
- **Draft & Submit Workflow**: Save drafts, upload supporting documents (PDF, PNG, JPG, DOCX up to 5 MB), submit applications, or withdraw before final decision.
- **Award Acceptance & Official Letter**: Accept or decline offers, track disbursement tranches, and print an official **Scholarship Award Letter**.

### 2. Committee Reviewer Portal
- **Assigned Review Queue**: Structured evaluation queue for assigned applications.
- **Double-Blind Review Support**: Automatically redacts applicant name, email, and student ID when a scholarship enables `blind_review`.
- **Weighted Rubric Scoring**: Scores Academic Merit, Financial Need, Essay/Proposal, and Recommendations (0–100) using program-specific weights to compute an exact weighted total.
- **Conflict-of-Interest Recusal**: Reviewers can declare a conflict and recuse themselves, automatically unassigning the file for reassignment.

### 3. Financial Aid Administrator Portal
- **Program Management**: Create and manage scholarships, eligibility criteria, required document checklists, rubric weights, total fund pools, and recipient caps.
- **Ranked Applicant Leaderboard**: Sort candidates by weighted committee review score and eligibility score, assign reviewers, and issue decisions (`Award`, `Shortlist`, `Waitlist`, `Reject`).
- **Budget & Recipient Guardrails**: Server-side enforcement prevents awarding more funds than the program's remaining `total_fund_pool` or exceeding `max_recipients`.
- **Disbursement Ledger**: Schedule semester tranches only for `accepted` awards (enforcing total tranches <= offered amount) and track status (`Scheduled` → `Processing` → `Disbursed` / `On Hold`).
- **Immutable Audit Trail**: Records every registration, submission, document upload, review, award decision, and disbursement event.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons |
| **Backend** | Node.js (v26), Express 5, Multer (file uploads) |
| **Database** | SQLite via Node built-in `node:sqlite` (WAL mode, foreign keys) |
| **Security** | `crypto.scryptSync` per-user salted password hashing, HMAC-SHA256 JWT tokens, RBAC middleware |
| **Testing** | Node.js built-in test runner (`node --test`) |

---

## Quick Start

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Seed Demo Data (Optional — server also auto-seeds on first boot if empty)
```bash
npm run seed
```

### 3. Run in Development (Backend on `:4000` + Vite Frontend on `:5173`)
```bash
npm run dev
```

### 4. Run Automated Tests
```bash
npm test
```

### 5. Production Build & Single-Server Start
```bash
npm run build
npm start
```
In production mode, Express serves both `/api/*` and the compiled React app (`client/dist`) on `http://localhost:4000`.

---

## Demo Accounts (Password: `Password123!`)

| Role | Email | Name |
|---|---|---|
| **Student** | `student@university.edu` | Maya Lin (CS Undergrad, GPA 3.86) |
| **Student** | `student2@university.edu` | Liam O'Connor (EE Grad, GPA 3.65) |
| **Student** | `student3@university.edu` | Sofia Alvarez (Biomed Undergrad, GPA 3.92) |
| **Reviewer** | `reviewer@university.edu` | Prof. Marcus Chen |
| **Reviewer** | `reviewer2@university.edu` | Dr. Priya Nair |
| **Admin** | `admin@university.edu` | Dr. Elena Vance |

---

## API Reference

- `POST /api/auth/register` — Register a student account
- `POST /api/auth/login` — Authenticate and receive JWT
- `GET /api/auth/me` — Current user, student profile, unread notifications
- `PUT /api/auth/profile` — Update user and student eligibility metrics
- `GET /api/scholarships` — List scholarships with live eligibility match
- `POST /api/scholarships` — Create scholarship program *(Admin)*
- `PUT /api/scholarships/:id` — Update scholarship rules/status *(Admin)*
- `POST /api/scholarships/:id/bookmark` — Toggle bookmark *(Student)*
- `GET /api/applications` — List applications scoped by role
- `POST /api/applications` — Create draft or submit application *(Student)*
- `PUT /api/applications/:id` — Update draft or submit *(Student)*
- `POST /api/applications/:id/documents` — Upload supporting document *(Student)*
- `GET /api/applications/:id/documents/:docId/download` — Download document *(Authorized)*
- `POST /api/applications/:id/respond` — Accept or decline award *(Student)*
- `GET /api/reviews/queue` — Assigned evaluation queue with blind masking *(Reviewer/Admin)*
- `POST /api/reviews/:applicationId/assign` — Assign reviewer *(Admin)*
- `POST /api/reviews/:applicationId/evaluate` — Submit weighted rubric score or recusal *(Reviewer/Admin)*
- `GET /api/admin/analytics` — Fund pool, category, and workload analytics *(Admin)*
- `GET /api/admin/leaderboard` — Ranked applicant leaderboard *(Admin)*
- `POST /api/admin/applications/:id/decision` — Issue award/waitlist/reject with budget guardrails *(Admin)*
- `GET /api/disbursements` — View disbursement tranches *(Student/Admin)*
- `POST /api/disbursements` — Schedule disbursement tranche *(Admin)*
- `PATCH /api/disbursements/:id` — Update disbursement status *(Admin)*
- `GET /api/admin/audit-logs` — View institutional audit trail *(Admin)*

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the complete database ER diagram, workflow state machine, and production scaling recommendations.
=======
# Scholarship
>>>>>>> 047b29e6e482adb3cf3c983e4a0d19632ce1743f
