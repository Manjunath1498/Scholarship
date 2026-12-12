# Technical Requirements Document (TRD)

**Project:** ScholarFlow — Student Scholarship Management System (SSMS)  
**Document File:** `trd.md`  
**Version:** 1.0.0  
**Date:** 2026-12-08  
**Status:** Implemented & Verified  

---

## 1. Executive Summary & System Scope

**ScholarFlow** is a full-stack institutional web application designed to manage the end-to-end lifecycle of university and foundation scholarships. It replaces fragmented spreadsheets and email workflows with a unified platform supporting:

- **Students:** Academic/financial profiling, automated eligibility matching, scholarship discovery and bookmarking, draft/submit application workflows, supporting document uploads, award offer acceptance/declination, disbursement tracking, and printable official award letters.
- **Committee Reviewers:** Assigned evaluation queues, double-blind identity masking (per scholarship), weighted rubric scoring, and conflict-of-interest recusal.
- **Financial Aid Administrators:** Program configuration, eligibility rule management, reviewer assignment, ranked applicant leaderboards, budget- and recipient-capped award allocation, tranche-based disbursement scheduling, analytics, and an immutable institutional audit trail.

---

## 2. Technology Stack & Runtime Environment

| Layer | Technology | Version / Implementation |
|---|---|---|
| **Runtime** | Node.js | `v26.13.0` (ES Modules, `"type": "module"`) |
| **Backend Framework** | Express | `^5.1.0` ([server/src/index.js](server/src/index.js)) |
| **Database Engine** | SQLite (`node:sqlite`) | Built-in `DatabaseSync` with WAL mode & foreign keys ([server/src/db/database.js](server/src/db/database.js)) |
| **File Upload Middleware** | Multer | `^2.0.0` ([server/src/middleware/upload.js](server/src/middleware/upload.js)) |
| **CORS Middleware** | `cors` | `^2.8.5` |
| **Frontend Framework** | React + TypeScript | React `^19.1.0`, TypeScript `^5.8.3` |
| **Build Tool** | Vite | `^6.3.5` (dev server `:5173`, `/api` proxy to `:4000`) |
| **Styling & Icons** | Tailwind CSS + Lucide | `@tailwindcss/vite` `^4.1.4`, `lucide-react` `^0.511.0` |
| **Testing** | Node Test Runner | `node --test` + `node:assert/strict` ([tests/api.test.js](tests/api.test.js)) |

---

## 3. System Architecture

```
+-------------------------------------------------------------------+
|                        Client Tier (SPA)                          |
|  React 19 + TypeScript + Tailwind CSS v4 (client/src/)            |
|  - AuthContext (JWT in localStorage: ssms_auth_token)             |
|  - Role-based Views: Student | Reviewer | Admin                   |
|  - Print-ready Award Letter (@media print)                        |
+---------------------------------+---------------------------------+
                                  | HTTP / JSON + Multipart FormData
                                  | Vite Proxy (/api -> :4000) in dev
                                  | Express Static (client/dist) in prod
+---------------------------------v---------------------------------+
|                      Application Tier (API)                       |
|  Express 5 Server (server/src/index.js, default port 4000)        |
|  - attachUser / requireAuth / requireRole middleware              |
|  - Routes: /auth, /scholarships, /applications, /reviews,         |
|            /disbursements, /admin                                 |
|  - Services: Eligibility Engine, Weighted Rubric, Audit & Notif   |
+----------------+---------------------------------+----------------+
                 |                                 |
+----------------v----------------+   +------------v----------------+
|         Database Tier           |   |      Document Storage       |
|  SQLite (server/data/           |   |  Local Disk (server/uploads |
|  scholarship.db)                |   |  or SSMS_UPLOAD_DIR)        |
|  WAL Mode + Foreign Keys ON     |   |  5 MB limit, safe filenames |
+---------------------------------+   +-----------------------------+
```

### Repository Structure
- `package.json` — Root scripts (`install:all`, `seed`, `dev`, `build`, `start`, `test`)
- `scripts/dev.mjs` — Concurrent dev launcher for server (`--watch`) and Vite client
- `server/src/index.js` — Express app factory (`createApp({ dbPath, autoSeed })`) and HTTP entrypoint
- `server/src/db/database.js` — Connection manager and DDL schema initializer
- `server/src/db/seed.js` — Idempotent seed script (`seedIfEmpty(db)`)
- `server/src/middleware/auth.js` — Password hashing, JWT signing/verification, RBAC guards
- `server/src/middleware/upload.js` — Multer configuration and MIME/size filtering
- `server/src/services/eligibility.js` — Eligibility evaluation & weighted rubric scorer
- `server/src/services/audit.js` — Audit log & notification persistence helpers
- `server/src/routes/*.js` — Domain REST routers
- `client/src/` — React frontend (`api/`, `context/`, `components/`, `pages/`, `types/`)
- `tests/api.test.js` — Unit and end-to-end HTTP integration tests
- `docs/ARCHITECTURE.md` & `README.md` — Supplementary design and usage guides

---

## 4. Database Schema & Data Model

Configured with `PRAGMA foreign_keys = ON` and `PRAGMA journal_mode = WAL` (for file-backed DBs).

### 4.1 Entity-Relationship Summary
- `users` `1 ─── 0..1` `student_profiles`
- `users` `1 ─── N` `applications` `N ─── 1` `scholarships`
- `applications` `1 ─── N` `application_documents`
- `applications` `1 ─── N` `reviews` `N ─── 1` `users` (reviewer)
- `applications` `1 ─── N` `disbursements`
- `users` `N ─── N` `scholarships` via `bookmarks`
- `users` `1 ─── N` `notifications`
- `users` `1 ─── N` `audit_logs`

### 4.2 Table Specifications

1. **`users`**
   - `id` (PK), `email` (UNIQUE NOT NULL), `password_hash` (NOT NULL), `role` (`'student' | 'reviewer' | 'admin'`), `full_name`, `department`, `phone`, `is_active` (DEFAULT `1`), `created_at`.
2. **`student_profiles`**
   - `user_id` (PK, FK → `users.id` ON DELETE CASCADE), `student_code` (UNIQUE NOT NULL, format `STU-YYYY-NNNN`), `major`, `academic_level` (`'Undergraduate' | 'Graduate' | 'Doctoral' | 'Diploma'`), `year_of_study`, `gpa` (`0.0–4.0`), `household_income`, `residency_status` (`'Domestic' | 'International' | 'Permanent Resident'`), `enrollment_status` (`'Full-Time' | 'Part-Time'`), `financial_need_summary`, `achievements`, `bank_account_last4`, `updated_at`.
3. **`scholarships`**
   - `id` (PK), `code` (UNIQUE NOT NULL), `title`, `sponsor`, `category` (`'Merit' | 'Need-Based' | 'STEM' | 'Research' | 'Leadership' | 'Diversity'`), `funding_type` (`'Tuition Waiver' | 'Stipend' | 'One-Time Grant' | 'Renewable Grant'`), `award_amount` (`> 0`), `total_fund_pool` (`> 0`), `max_recipients` (`> 0`), `min_gpa`, `max_income` (nullable), `eligible_levels` (JSON array), `eligible_majors` (JSON array), `eligible_residency` (JSON array), `required_documents` (JSON array), `rubric_weights` (JSON object), `blind_review` (`0 | 1`), `renewable_terms`, `description`, `deadline` (`YYYY-MM-DD`), `status` (`'draft' | 'open' | 'closed' | 'archived'`), `created_by` (FK → `users.id`), `created_at`.
4. **`bookmarks`**
   - Composite PK (`user_id`, `scholarship_id`) with cascading deletes.
5. **`applications`**
   - `id` (PK), `application_number` (UNIQUE NOT NULL, format `APP-YYYY-NNNN`), `scholarship_id` (FK), `student_id` (FK), `UNIQUE(scholarship_id, student_id)`.
   - `status` (`'draft' | 'submitted' | 'under_review' | 'shortlisted' | 'awarded' | 'accepted' | 'declined' | 'waitlisted' | 'rejected' | 'withdrawn'`).
   - `statement_of_purpose`, `need_justification`, `gpa_at_submission`, `income_at_submission`, `eligibility_score`, `eligibility_snapshot` (JSON), `assigned_reviewer_id` (FK → `users.id`), `award_amount_offered`, `decision_notes`, `submitted_at`, `decided_at`, `accepted_at`, `created_at`, `updated_at`.
6. **`application_documents`**
   - `id` (PK), `application_id` (FK ON DELETE CASCADE), `doc_type`, `original_name`, `stored_name`, `mime_type`, `size_bytes`, `verified` (`0 | 1`), `uploaded_at`.
7. **`reviews`**
   - `id` (PK), `application_id` (FK), `reviewer_id` (FK), `UNIQUE(application_id, reviewer_id)`.
   - `academic_score`, `financial_need_score`, `essay_score`, `recommendation_score` (each `0–100`), `weighted_score` (REAL), `recommendation` (`'recommend_award' | 'shortlist' | 'waitlist' | 'not_recommended' | 'recused'`), `comments`, `is_recused` (`0 | 1`), `reviewed_at`.
8. **`disbursements`**
   - `id` (PK), `application_id` (FK), `scholarship_id` (FK), `student_id` (FK), `tranche_label`, `amount` (`> 0`), `status` (`'scheduled' | 'processing' | 'disbursed' | 'on_hold' | 'cancelled'`), `scheduled_date`, `disbursed_date`, `reference_code` (`TXN-YYYY-XXXXXX`), `notes`, `created_by`, `created_at`.
9. **`audit_logs`**
   - `id` (PK), `actor_id`, `actor_name`, `actor_role`, `action`, `entity_type`, `entity_id`, `details` (JSON), `created_at`.
10. **`notifications`**
    - `id` (PK), `user_id` (FK), `title`, `message`, `type` (`'info' | 'success' | 'warning' | 'action'`), `is_read` (`0 | 1`), `created_at`.

### 4.3 Indexes
- `idx_applications_student` on `applications(student_id)`
- `idx_applications_scholarship` on `applications(scholarship_id)`
- `idx_applications_reviewer` on `applications(assigned_reviewer_id)`
- `idx_disbursements_student` on `disbursements(student_id)`
- `idx_audit_entity` on `audit_logs(entity_type, entity_id)`
- `idx_notifications_user` on `notifications(user_id, is_read)`

---

## 5. Business Logic & Workflow Specifications

### 5.1 Automated Eligibility Engine (`evaluateEligibility`)
Evaluates 5 deterministic criteria against a student's `student_profiles` record:
1. **Minimum GPA:** `student.gpa >= scholarship.min_gpa`
2. **Household Income Cap:** If `scholarship.max_income` is non-null, `student.household_income <= scholarship.max_income`
3. **Academic Level:** `'All'` in `eligible_levels` or case-insensitive match on `student.academic_level`
4. **Major / Field of Study:** `'All'` in `eligible_majors` or case-insensitive match on `student.major`
5. **Residency Status:** `'All'` in `eligible_residency` or case-insensitive match on `student.residency_status`

**Match Score Formula (`0–100`):**
- Base score: `round((passedCount / 5) * 70)`
- If all 5 checks pass (`eligible === true`):
  - `gpaBonus = min(20, round(max(0, studentGpa - minGpa) * 20))`
  - `needBonus = 10` (or `round((1 - min(1, income / max_income)) * 10)` when `max_income` is set)
  - `score = min(100, 70 + gpaBonus + needBonus)`

### 5.2 Weighted Committee Rubric (`computeWeightedScore`)
Default weights (overridden by `scholarship.rubric_weights`): `academic: 35`, `financial_need: 30`, `essay: 20`, `recommendations: 15`.
$$\text{weighted\_score} = \frac{S_{acad}W_{acad} + S_{need}W_{need} + S_{essay}W_{essay} + S_{rec}W_{rec}}{W_{acad} + W_{need} + W_{essay} + W_{rec}}$$
Rounded to 2 decimal places.

### 5.3 Application Lifecycle State Machine
- **Creation:** Student creates `draft` or submits directly (`submitted`). Duplicate applications for the same `(scholarship_id, student_id)` are rejected (`409`). Submission requires `statement_of_purpose.length >= 30`, `scholarship.status === 'open'`, and `scholarship.deadline >= today`.
- **Assignment:** Admin assigns reviewer (`submitted` transitions to `under_review`).
- **Evaluation:** Reviewer submits weighted rubric scores or declares conflict (`is_recused: true`), which sets `assigned_reviewer_id = NULL` so an admin can reassign.
- **Decision:** Admin transitions non-final applications to `shortlisted`, `awarded`, `waitlisted`, or `rejected`.
- **Student Response:** On `awarded` offers, student calls `/respond` with `accept` (`accepted`) or `decline` (`declined`).
- **Withdrawal:** Student may withdraw from `draft`, `submitted`, `under_review`, or `shortlisted` (`withdrawn`).

### 5.4 Financial & Allocation Guardrails
1. **Recipient Cap Guardrail:** Cannot award if count of existing `awarded` or `accepted` applications for that scholarship is `>= scholarship.max_recipients` (`400`).
2. **Budget Pool Guardrail:** Cannot award if `committed_amount + award_amount_offered > scholarship.total_fund_pool` (`400`).
3. **Disbursement Pre-Condition:** Disbursements can only be scheduled for applications in `accepted` status (`400`).
4. **Disbursement Cap Guardrail:** Sum of non-cancelled tranches for an application plus the new tranche amount must not exceed `application.award_amount_offered` (`400`).

---

## 6. REST API Specification

Base URL: `/api` (Protected routes require `Authorization: Bearer <token>`, or `?token=<jwt>` for document downloads).

### 6.1 Health & Auth (`/api/health`, `/api/auth`)
| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/health` | Public | Health check returning service status & timestamp |
| `POST` | `/api/auth/register` | Public | Register `student` account + profile; returns JWT & user |
| `POST` | `/api/auth/login` | Public | Verify credentials; returns JWT, user, profile, unread count |
| `GET` | `/api/auth/me` | Authenticated | Fetch current user, student profile, and unread notification count |
| `PUT` | `/api/auth/profile` | Authenticated | Update contact info and (for students) GPA/income/major/achievements |
| `GET` | `/api/auth/notifications` | Authenticated | Fetch latest 30 notifications for current user |
| `POST` | `/api/auth/notifications/read` | Authenticated | Mark one (`{ id }`) or all notifications as read |

### 6.2 Scholarships (`/api/scholarships`)
| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/scholarships` | Public / Role-aware | Filter by `search`, `category`, `funding_type`, `status` (admin), `eligible_only`, `bookmarked_only`; attaches `eligibility`, `is_bookmarked`, `my_application` for students |
| `GET` | `/api/scholarships/:id` | Public / Role-aware | Detailed scholarship record with pool utilization & eligibility breakdown |
| `POST` | `/api/scholarships` | `admin` | Create scholarship program (`total_fund_pool >= award_amount`) |
| `PUT` | `/api/scholarships/:id` | `admin` | Update scholarship criteria, weights, blind review flag, or status |
| `POST` | `/api/scholarships/:id/bookmark` | `student` | Toggle scholarship bookmark |

### 6.3 Applications & Documents (`/api/applications`)
| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/applications` | Authenticated | Scoped list (`student`: own; `reviewer`: assigned; `admin`: all). Redacts internal `reviews` array for students |
| `POST` | `/api/applications` | `student` | Create `draft` or submit (`submit: true`) with eligibility snapshot |
| `PUT` | `/api/applications/:id` | `student` | Edit `draft` or transition `draft -> submitted` |
| `POST` | `/api/applications/:id/documents` | `student` | Upload supporting file (`multipart/form-data`, `file` + `doc_type`) |
| `DELETE` | `/api/applications/:id/documents/:docId` | `student` | Remove document during `draft` or `submitted` state |
| `GET` | `/api/applications/:id/documents/:docId/download` | Owner / Assigned Reviewer / Admin | Download uploaded document (or generated summary record for seeded demo files) |
| `POST` | `/api/applications/:id/withdraw` | `student` | Withdraw application prior to final decision |
| `POST` | `/api/applications/:id/respond` | `student` | Accept or decline an `awarded` offer |

### 6.4 Committee Reviews (`/api/reviews`)
| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/reviews/queue` | `reviewer`, `admin` | Fetch evaluation queue; masks `student_name`, `student_email`, `student_code` when `blind_review` is enabled for reviewers |
| `POST` | `/api/reviews/:applicationId/assign` | `admin` | Assign reviewer and transition `submitted -> under_review` |
| `POST` | `/api/reviews/:applicationId/evaluate` | `reviewer`, `admin` | Upsert rubric scores + recommendation, or declare conflict recusal |

### 6.5 Disbursements (`/api/disbursements`)
| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/disbursements` | `student`, `admin` | List disbursements (`student`: own only; `admin`: all) |
| `POST` | `/api/disbursements` | `admin` | Schedule tranche for `accepted` application with cap validation |
| `PATCH` | `/api/disbursements/:id` | `admin` | Update status (`scheduled`, `processing`, `disbursed`, `on_hold`, `cancelled`), auto-setting `disbursed_date` |

### 6.6 Administration & Audit (`/api/admin`)
| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/admin/analytics` | `admin` | Totals (students, reviewers, pools, committed, disbursed), breakdowns by status/category, reviewer workload |
| `GET` | `/api/admin/leaderboard` | `admin` | Applications ranked by `avg_review_score DESC, eligibility_score DESC` |
| `POST` | `/api/admin/applications/:id/decision` | `admin` | Issue `shortlisted`, `awarded`, `waitlisted`, or `rejected` with budget/recipient guardrails |
| `PATCH` | `/api/admin/documents/:docId/verify` | `admin` | Toggle document verification flag |
| `GET` | `/api/admin/audit-logs` | `admin` | Fetch latest audit trail records (`limit` up to 200) |

---

## 7. Security & Non-Functional Requirements

1. **Password Storage:** `crypto.scryptSync` with 64-byte derived key and unique 16-byte random hex salt per user; verified via `crypto.timingSafeEqual`.
2. **Token Security:** HS256 JWT signed with `process.env.SSMS_JWT_SECRET` (fallback dev secret in code; must be overridden via environment variable in production), 7-day TTL (`604800` seconds).
3. **Privilege Escalation Prevention:** Public `/api/auth/register` hardcodes `role = 'student'`; elevated roles (`reviewer`, `admin`) cannot be self-assigned.
4. **File Upload Hardening:** Strictly whitelisted MIME types (`application/pdf`, `image/png`, `image/jpeg`, `image/webp`, `text/plain`, `application/msword`, `application/vnd.openxmlformats-officedocument.wordprocessingml.document`), 5 MB size cap, sanitized extensions, and cryptographic random filenames.
5. **Blind Review Privacy:** Reviewers querying `/api/reviews/queue` receive `"Anonymous Applicant (APP-...)"` and `"Redacted (Blind Review)"` on blind-review programs.
6. **Auditability:** All key state transitions (`USER_REGISTERED`, `PROFILE_UPDATED`, `SCHOLARSHIP_CREATED`, `SCHOLARSHIP_UPDATED`, `APPLICATION_DRAFT_CREATED`, `APPLICATION_SUBMITTED`, `DOCUMENT_UPLOADED`, `DOCUMENT_VERIFIED`, `APPLICATION_WITHDRAWN`, `REVIEWER_ASSIGNED`, `APPLICATION_REVIEWED`, `REVIEWER_RECUSED`, `APPLICATION_*`, `AWARD_ACCEPTED`, `AWARD_DECLINED`, `DISBURSEMENT_SCHEDULED`, `DISBURSEMENT_STATUS_UPDATED`) are written to `audit_logs`.
7. **Database Integrity:** Transactional writes (`BEGIN` / `COMMIT` / `ROLLBACK`) for multi-table operations such as user registration and system seeding.

---

## 8. Frontend UI & Component Architecture

- **State & Auth:** `AuthProvider` ([client/src/context/AuthContext.tsx](client/src/context/AuthContext.tsx)) manages session bootstrap via `/auth/me`, login/register, and token persistence in `localStorage`.
- **Navigation Shell:** [Layout.tsx](client/src/components/Layout.tsx) renders role-filtered tabs (`overview`, `scholarships`, `applications`, `review_queue`, `admin_programs`, `admin_disbursements`, `admin_audit`, `profile`) and a live unread notification bell drawer.
- **Modals & Print Support:**
  - [ScholarshipModal.tsx](client/src/components/ScholarshipModal.tsx) — Full eligibility checklist, rubric weights, pool bar, and bookmark/apply actions.
  - [ApplicationModal.tsx](client/src/components/ApplicationModal.tsx) — Draft editor, document uploader, withdrawal, and offer accept/decline controls.
  - [ReviewModal.tsx](client/src/components/ReviewModal.tsx) — Interactive sliders (`0–100`), live weighted score calculation, recommendation select, and recusal button.
  - [AwardLetterModal.tsx](client/src/components/AwardLetterModal.tsx) — Official printable award determination notice (`window.print()`, `.no-print` CSS rules in [client/src/index.css](client/src/index.css)).

---

## 9. Environment Variables, Build & Deployment

| Variable | Default | Description |
|---|---|---|
| `PORT` | `4000` | Express HTTP server port |
| `SSMS_JWT_SECRET` | Dev fallback string | HMAC-SHA256 signing secret (set strong secret in production) |
| `SSMS_DB_PATH` | `server/data/scholarship.db` | SQLite database file path (or `:memory:` for tests) |
| `SSMS_UPLOAD_DIR` | `server/uploads` | Directory for uploaded applicant supporting documents |

### Commands
- `npm run install:all` — Install server and client dependencies
- `npm run seed` — Seed demo users, scholarships, applications, reviews, and disbursements
- `npm run dev` — Start backend watch server (`:4000`) and Vite dev server (`:5173`)
- `npm run build` — Run TypeScript type check (`tsc -b`) and build Vite bundle into `client/dist/`
- `npm start` — Run production Express server serving both `/api/*` and `client/dist/`
- `npm test` — Execute automated test suite (`tests/api.test.js`)

---

## 10. Verification & Test Coverage

Implemented in [tests/api.test.js](tests/api.test.js) using an isolated temporary SQLite database and upload directory:
1. **Eligibility & Rubric Calculation:** Validates passing/failing criterion checks, match score bounds, and weighted rubric computation.
2. **RBAC Enforcement:** Confirms `403 Forbidden` when students call `/admin/analytics` or `/reviews/queue`, and when reviewers call `/admin/analytics`.
3. **Blind Review Masking:** Verifies `student_name` and `student_email` redaction on blind-review programs in `/reviews/queue`.
4. **End-to-End Lifecycle & Guardrails:** Tests program creation → student registration → application submission → reviewer assignment & evaluation → budget pool overrun rejection (`400`) → valid award → student acceptance → over-disbursement rejection (`400`) → valid tranche scheduling and disbursement completion.
