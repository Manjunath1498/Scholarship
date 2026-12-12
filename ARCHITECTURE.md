# System Architecture Document

**Project:** ScholarFlow — Student Scholarship Management System (SSMS)  
**Document File:** `ARCHITECTURE.md`  
**Date:** 2026-12-08  
**Related Docs:** [PRD.MD](PRD.MD) | [trd.md](trd.md) | [PHASES.MD](PHASES.MD) | [CHECKLIST.MD](CHECKLIST.MD)  

---

## 1. Architectural Overview

**ScholarFlow** follows a modular **three-tier monolithic client-server architecture** engineered for zero-config local execution and straightforward single-binary production deployment:

```
+-------------------------------------------------------------------------+
|                        Presentation Tier (SPA)                          |
|  React 19 + TypeScript + Tailwind CSS v4 (client/src/)                  |
|  - AuthContext (JWT session state in localStorage: ssms_auth_token)     |
|  - Role-Scoped Navigation: Student | Reviewer | Admin                   |
|  - Print Stylesheet (@media print) for Official Award Letters           |
+------------------------------------+------------------------------------+
                                     | REST (JSON) & Multipart FormData
                                     | Dev: Vite proxy (/api -> :4000)
                                     | Prod: Same-origin Express static
+------------------------------------v------------------------------------+
|                      Application & API Tier                             |
|  Node.js v26 + Express 5 (server/src/index.js, default port 4000)       |
|  +-------------------------------------------------------------------+  |
|  | Middleware: cors | express.json (2mb) | attachUser | requireRole  |  |
|  |             Multer upload filter (MIME whitelist, 5 MB limit)     |  |
|  +-------------------------------------------------------------------+  |
|  | Route Layer: /auth | /scholarships | /applications | /reviews     |  |
|  |              /disbursements | /admin                              |  |
|  +-------------------------------------------------------------------+  |
|  | Domain Services: Eligibility Engine | Rubric Scorer | Audit/Notif |  |
|  +-------------------------------------------------------------------+  |
+------------------+-----------------------------------+------------------+
                   |                                   |
+------------------v------------------+   +------------v------------------+
|        Persistence Tier             |   |      File Storage Tier        |
|  SQLite via node:sqlite             |   |  Local Filesystem             |
|  (server/data/scholarship.db)       |   |  (server/uploads/ or          |
|  WAL mode + Foreign Keys ON         |   |   SSMS_UPLOAD_DIR)            |
+-------------------------------------+   +-------------------------------+
```

---

## 2. Module & File Architecture

### 2.1 Backend (`server/src/`)
| File | Responsibility |
|---|---|
| [server/src/index.js](server/src/index.js) | `createApp({ dbPath, autoSeed })` factory; wires middleware, `/api/*` routers, error handler, and production static serving (`client/dist`) |
| [server/src/db/database.js](server/src/db/database.js) | Opens `DatabaseSync`, enables `PRAGMA foreign_keys = ON` and `WAL`, initializes all 10 tables and 6 indexes |
| [server/src/db/seed.js](server/src/db/seed.js) | Idempotent `seedIfEmpty(db)` creating realistic university users, scholarships, applications, documents, reviews, and disbursements |
| [server/src/middleware/auth.js](server/src/middleware/auth.js) | `scryptSync` password hashing, `timingSafeEqual` verification, HS256 JWT sign/verify, `attachUser`, `requireAuth`, `requireRole` |
| [server/src/middleware/upload.js](server/src/middleware/upload.js) | Multer disk storage with MIME type allow-list, 5 MB limit, sanitized extensions, and random filenames |
| [server/src/services/eligibility.js](server/src/services/eligibility.js) | `evaluateEligibility(scholarship, profile)` and `computeWeightedScore(scores, rawWeights)` |
| [server/src/services/audit.js](server/src/services/audit.js) | `recordAudit` (immutable `audit_logs` writer) and `createNotification` (`notifications` writer) |
| [server/src/routes/auth.js](server/src/routes/auth.js) | Registration (`student` role enforced), login, `/me`, profile updates, notifications |
| [server/src/routes/scholarships.js](server/src/routes/scholarships.js) | Search/filter catalog, live eligibility injection, pool metrics, bookmarking, admin CRUD |
| [server/src/routes/applications.js](server/src/routes/applications.js) | Draft/submit/withdraw, file upload/download/delete, student award `accept`/`decline` |
| [server/src/routes/reviews.js](server/src/routes/reviews.js) | Reviewer queue with double-blind masking, reviewer assignment, rubric scoring, conflict recusal |
| [server/src/routes/disbursements.js](server/src/routes/disbursements.js) | Tranche creation (requiring `accepted` offer & cap compliance) and status progression |
| [server/src/routes/admin.js](server/src/routes/admin.js) | Analytics, ranked leaderboard, decisioning with budget/recipient guardrails, doc verification, audit logs |

### 2.2 Frontend (`client/src/`)
| Layer | Files | Responsibility |
|---|---|---|
| **Bootstrap & Styles** | [main.tsx](client/src/main.tsx), [App.tsx](client/src/App.tsx), [index.css](client/src/index.css) | Root mount, role-based tab routing, Tailwind v4 & `@media print` rules |
| **API & State** | [client.ts](client/src/api/client.ts), [AuthContext.tsx](client/src/context/AuthContext.tsx), [types/index.ts](client/src/types/index.ts) | Typed `apiFetch` wrapper, JWT header injection, session state, TypeScript domain interfaces |
| **Shared Components** | [Layout.tsx](client/src/components/Layout.tsx), [StatusBadge.tsx](client/src/components/StatusBadge.tsx), [ScholarshipModal.tsx](client/src/components/ScholarshipModal.tsx), [ApplicationModal.tsx](client/src/components/ApplicationModal.tsx), [ReviewModal.tsx](client/src/components/ReviewModal.tsx), [AwardLetterModal.tsx](client/src/components/AwardLetterModal.tsx) | Navigation shell, notification drawer, interactive rubric sliders, document manager, printable Award Letter |
| **Pages** | [LoginPage.tsx](client/src/pages/LoginPage.tsx), [StudentDashboard.tsx](client/src/pages/StudentDashboard.tsx), [ScholarshipsPage.tsx](client/src/pages/ScholarshipsPage.tsx), [ApplicationsPage.tsx](client/src/pages/ApplicationsPage.tsx), [ProfilePage.tsx](client/src/pages/ProfilePage.tsx), [ReviewerDashboard.tsx](client/src/pages/ReviewerDashboard.tsx), [AdminDashboard.tsx](client/src/pages/AdminDashboard.tsx), [AdminScholarshipsPage.tsx](client/src/pages/AdminScholarshipsPage.tsx), [AdminDisbursementsPage.tsx](client/src/pages/AdminDisbursementsPage.tsx), [AdminAuditPage.tsx](client/src/pages/AdminAuditPage.tsx) | Role-tailored screens for every workflow |

---

## 3. Database Entity-Relationship Architecture

```
+--------------+       1:0..1      +-------------------+
|    users     |------------------>| student_profiles  |
+--------------+                   +-------------------+
   |   |   |   \
   |   |   |    \ 1:N              +-------------------+
   |   |   |     +---------------->|    audit_logs     |
   |   |   |                       +-------------------+
   |   |   | 1:N                   +-------------------+
   |   |   +---------------------->|   notifications   |
   |   |                           +-------------------+
   |   | N:M (bookmarks)           +-------------------+
   |   +-------------------------->|   scholarships    |
   |                               +-------------------+
   | 1:N                                     | 1:N
   v                                         v
+------------------------------------------------------+
|                    applications                      |
|  UNIQUE(scholarship_id, student_id)                  |
+--------+-------------------+-------------------+-----+
         | 1:N               | 1:N               | 1:N
         v                   v                   v
+-------------------+ +-------------+ +----------------+
| application_      | |   reviews   | | disbursements  |
| documents         | | (UNIQUE     | | (tranche       |
+-------------------+ |  app, rev)  | |  ledger)       |
                      +-------------+ +----------------+
```

---

## 4. Core Domain Pipelines & State Machines

### 4.1 Application & Award State Machine
```
[draft] ──submit──> [submitted] ──assign reviewer──> [under_review]
   |                     |                                 |
   └──withdraw           └──withdraw                       ├──shortlist──> [shortlisted]
                                                           │                    │
                                                           ├──waitlist──> [waitlisted]
                                                           ├──reject────> [rejected]
                                                           └──award─────> [awarded]
                                                                             │
                                                              ┌──accept──────┴──────decline──┐
                                                              v                              v
                                                         [accepted]                     [declined]
                                                              │
                                                              v
                                                    [disbursements scheduled -> disbursed]
```

### 4.2 Financial Guardrail Architecture
All financial invariants are enforced server-side inside the route handlers before database mutation:
1. **Program Creation Guardrail:** `total_fund_pool >= award_amount`.
2. **Award Decision Guardrails (`POST /api/admin/applications/:id/decision`):**
   - `COUNT(awarded + accepted) < scholarship.max_recipients`
   - `SUM(award_amount_offered for awarded + accepted) + new_offer <= scholarship.total_fund_pool`
3. **Disbursement Tranche Guardrails (`POST /api/disbursements`):**
   - `application.status === 'accepted'`
   - `SUM(non-cancelled tranches) + new_tranche <= application.award_amount_offered`

---

## 5. Security & Privacy Architecture

| Control | Mechanism |
|---|---|
| **Password Hashing** | `crypto.scryptSync(password, salt, 64)` with per-user 16-byte random hex salt; verified with `crypto.timingSafeEqual` |
| **Authentication** | Stateless HS256 JWT (`7d` TTL) via `Authorization: Bearer <token>` (or `?token=` for direct browser file downloads) |
| **Authorization (RBAC)** | `requireRole('admin')`, `requireRole('reviewer', 'admin')`, `requireRole('student')`; public registration restricted to `student` |
| **Blind Review Privacy** | `GET /api/reviews/queue` redacts `student_name`, `student_email`, and `student_code` when `scholarship.blind_review === 1` for `reviewer` role |
| **Internal Score Isolation** | `GET /api/applications` strips the `reviews` array for `student` requests |
| **File Upload Validation** | Allowed MIME types only (`PDF`, `PNG`, `JPG`, `WEBP`, `TXT`, `DOC`, `DOCX`), 5 MB max size, cryptographic random disk filenames |
| **Auditability** | Chronological `audit_logs` entries on auth, profile updates, program changes, submissions, uploads, reviews, awards, and disbursements |

---

## 6. Deployment Topologies

1. **Local Development (`npm run dev`):**
   - Vite dev server (`:5173`) serves React HMR and proxies `/api/*` to Express (`:4000`).
2. **Single-Server Production (`npm run build && npm start`):**
   - Express (`:4000` or `PORT`) serves both `/api/*` and the compiled SPA bundle in `client/dist/`.
   - Uses `SSMS_DB_PATH` and `SSMS_UPLOAD_DIR` pointing to persistent disk storage behind an HTTPS reverse proxy.
3. **Scaled Institutional Deployment (v2 Roadmap):**
   - Stateless Node/Express instances behind a load balancer, backed by managed PostgreSQL and S3/GCS object storage, integrated with campus SSO (SAML/OAuth2) and Bursar ACH systems.
