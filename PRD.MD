# Product Requirements Document (PRD)

**Product Name:** ScholarFlow — Student Scholarship Management System (SSMS)  
**Document File:** `PRD.MD`  
**Version:** 1.0.0  
**Date:** 2026-12-08  
**Status:** Implemented (v1.0)  
**Companion Technical Spec:** [trd.md](trd.md)  

---

## 1. Product Vision & Problem Statement

### 1.1 Background
Higher-education institutions, alumni endowments, and external foundations distribute millions of dollars in scholarships annually. In many institutions, scholarship operations still rely on disconnected PDF forms, email attachments, manual GPA/income checks in spreadsheets, and ad-hoc email approvals—leading to:
- **Students** missing scholarships they qualify for or submitting incomplete applications.
- **Faculty Reviewers** spending hours manually sorting files without standardized rubrics or blind-review protection against bias.
- **Financial Aid Administrators** risking budget pool over-allocation, duplicate awards, missing audit trails, and delayed tuition/stipend disbursements.

### 1.2 Product Vision
**ScholarFlow** provides a single, transparent, role-based web portal that guides students from eligibility discovery through award acceptance and disbursement tracking, while equipping reviewers and financial aid administrators with objective scoring rubrics, double-blind evaluation, automated budget guardrails, and an immutable institutional audit log.

---

## 2. Target Users & Personas

| Persona | Role Key | Primary Responsibilities & Goals |
|---|---|---|
| **Student Applicant** | `student` | Maintain academic/financial profile, discover matched scholarships, save programs, draft & submit applications with supporting documents, respond to award offers, print award letters, and track disbursements. |
| **Committee Reviewer** | `reviewer` | Evaluate assigned applications using program-specific weighted rubrics, review uploaded documents, maintain impartiality on double-blind programs, and declare conflicts of interest when needed. |
| **Financial Aid Administrator** | `admin` | Create/configure scholarship programs and eligibility rules, assign reviewers, review ranked applicant leaderboards, issue award/waitlist/reject decisions within fund pool limits, schedule and track disbursements, and inspect audit logs. |

---

## 3. Product Goals & Success Metrics

1. **Zero Eligibility Guesswork:** Students immediately see a `0–100%` match score and pass/fail breakdown for every open scholarship based on their live profile.
2. **Fair & Unbiased Evaluation:** Double-blind scholarships automatically conceal student identity from reviewers, and weighted rubrics eliminate manual score calculation errors.
3. **Strict Financial Integrity:** System-enforced guardrails make it impossible to exceed a scholarship's `total_fund_pool`, exceed `max_recipients`, or disburse more than `award_amount_offered`.
4. **End-to-End Traceability:** Every state change (registration, submission, upload, review, award, acceptance, disbursement) is logged chronologically in the institutional audit trail and triggers targeted user notifications.

---

## 4. Functional Requirements & User Stories

### FR-1: Account Access, Registration & Student Profiling
- **User Story:** As a student, I want to register an account with my academic and financial details and update them later so my scholarship eligibility stays accurate.
- **Requirements:**
  - Public registration creates `student` accounts only (preventing self-assignment of `reviewer` or `admin` roles).
  - Students manage `major`, `academic_level` (`Undergraduate`, `Graduate`, `Doctoral`, `Diploma`), `year_of_study`, `gpa` (`0.0–4.0`), `household_income`, `residency_status` (`Domestic`, `Permanent Resident`, `International`), `enrollment_status` (`Full-Time`, `Part-Time`), `achievements`, `financial_need_summary`, and `bank_account_last4`.
  - One-click demo sign-in buttons are available on the login screen for testing Student (`student@university.edu`), Reviewer (`reviewer@university.edu`), and Admin (`admin@university.edu`) workflows.
- **Acceptance Criteria:**
  - Invalid GPA (`< 0` or `> 4.0`) or passwords under 6 characters are rejected with clear validation messages.
  - Updating a student profile triggers immediate recalculation of eligibility match scores across the catalog.

### FR-2: Scholarship Discovery & Automated Eligibility Matching
- **User Story:** As a student, I want to search, filter, and bookmark scholarships while seeing exactly which criteria I meet or miss.
- **Requirements:**
  - Catalog supports keyword search (`title`, `sponsor`, `code`, `description`), filtering by `category` (`Merit`, `Need-Based`, `STEM`, `Research`, `Leadership`, `Diversity`), `funding_type`, **Eligible for Me**, and **Saved**.
  - Each scholarship displays award amount, deadline, funding type, blind-review indicator, required documents, rubric weights, and fund pool utilization.
  - Students can bookmark/unbookmark scholarships.
- **Acceptance Criteria:**
  - Eligibility engine checks Minimum GPA, Household Income Cap (if configured), Academic Level, Major, and Residency Status, returning `eligible` boolean, `score` (`0–100`), and per-criterion pass/fail explanations.

### FR-3: Application Lifecycle & Document Management
- **User Story:** As a student, I want to save a draft application, upload supporting documents, submit when ready, or withdraw before a final decision.
- **Requirements:**
  - Students can create one application per scholarship (`draft` or direct `submitted`).
  - Submission requires a Statement of Purpose of at least 30 characters, an `open` scholarship status, and an unexpired deadline.
  - On submission, GPA, household income, and the eligibility snapshot are captured at the point of submission.
  - Students can upload typed supporting documents (`Academic Transcript`, `Income Certificate`, `Recommendation Letter`, etc.) up to 5 MB (PDF, PNG, JPG, WEBP, TXT, DOC/DOCX), download them, or delete them prior to review decision.
  - Students can withdraw applications in `draft`, `submitted`, `under_review`, or `shortlisted` statuses.
- **Acceptance Criteria:**
  - Duplicate applications by the same student for the same scholarship are blocked (`409`).
  - Disallowed file MIME types or oversized files (`> 5 MB`) are rejected cleanly.

### FR-4: Committee Review, Blind Masking & Conflict Recusal
- **User Story:** As a committee reviewer, I want a structured queue with applicant documents and a weighted rubric so I can score candidates fairly and recuse myself if there is a conflict of interest.
- **Requirements:**
  - Reviewers view only applications assigned to them; administrators can view all active applications.
  - When `blind_review` is enabled on a scholarship, `student_name`, `student_email`, and `student_code` are masked for reviewers.
  - Rubric scores (`0–100` for Academic Merit, Financial Need, Essay/Proposal, Recommendations) compute a live weighted total using the scholarship's `rubric_weights`.
  - Reviewers select a recommendation (`recommend_award`, `shortlist`, `waitlist`, `not_recommended`) and record comments, or choose **Declare Conflict / Recuse**.
- **Acceptance Criteria:**
  - Recusal marks the review `is_recused = 1` and clears `assigned_reviewer_id` so the administrator can assign another reviewer.
  - Students cannot access internal reviewer scores or comments (`reviews` array stripped on student `GET /api/applications`).

### FR-5: Program Administration, Ranked Leaderboard & Budget Guardrails
- **User Story:** As a financial aid administrator, I want to launch scholarship programs, assign reviewers, rank applicants by committee score, and issue awards without overspending the fund pool.
- **Requirements:**
  - Admins can create new scholarship programs, set eligibility rules, toggle `blind_review`, and update program status (`open`, `closed`, `draft`, `archived`).
  - Admin Dashboard displays total fund pool, committed/disbursed totals, utilization %, application counts, funding pools by category, and reviewer workload.
  - Ranked Applicant Leaderboard orders applicants by `avg_review_score` and `eligibility_score`, with inline reviewer assignment and a Decision modal (`shortlisted`, `awarded`, `waitlisted`, `rejected`).
- **Acceptance Criteria:**
  - Issuing `awarded` fails (`400`) if `max_recipients` is reached or if `committed + award_amount_offered > total_fund_pool`.
  - Issuing a decision automatically sends an in-app notification to the student.

### FR-6: Student Award Acceptance & Printable Official Award Letter
- **User Story:** As an awarded student, I want to formally accept or decline my scholarship offer and print an official award letter for my records.
- **Requirements:**
  - Students with `awarded` applications see a prominent action prompt to **Accept Award Offer** (`accepted`) or **Decline Offer** (`declined`).
  - Accepting or declining notifies administrators and logs an audit entry.
  - `awarded` and `accepted` applications provide an **Official Scholarship Award Letter** modal with student details, award amount, renewal terms, committee notes, disbursement schedule, and a **Print / Save PDF** action (`window.print()`).

### FR-7: Tranche-Based Disbursement Scheduling & Tracking
- **User Story:** As an administrator, I want to split accepted awards into semester tranches and track payment statuses, while giving students visibility into upcoming and paid funds.
- **Requirements:**
  - Disbursement tranches can only be scheduled for `accepted` applications.
  - Each tranche has a label (e.g., `Fall 2026 Tuition Credit (Tranche 1)`), amount, scheduled date, auto-generated reference code (`TXN-YYYY-...`), and status (`scheduled`, `processing`, `disbursed`, `on_hold`, `cancelled`).
  - Marking a tranche `disbursed` records `disbursed_date` and notifies the student.
- **Acceptance Criteria:**
  - Scheduling tranches whose non-cancelled sum exceeds `award_amount_offered` is rejected (`400`).

### FR-8: Notifications & Institutional Audit Trail
- **User Story:** As a user, I want timely notifications for status changes, and as an administrator, I want a chronological audit log for compliance reviews.
- **Requirements:**
  - Notification bell in the top header shows unread badge count and allows marking individual or all notifications as read.
  - Admin **Audit Trail** page displays timestamp, actor name/role, action code, entity type/ID, and structured JSON metadata.

---

## 5. Non-Functional Requirements

| Category | Requirement |
|---|---|
| **Security** | Per-user salted `scrypt` password hashing, HMAC-SHA256 JWT authentication, strict server-side RBAC on every route, and sanitized file uploads. |
| **Data Integrity** | Foreign-key enforcement (`PRAGMA foreign_keys = ON`), check constraints on statuses/scores/amounts, and atomic transactions for multi-table writes. |
| **Usability** | Responsive layout supporting desktop and mobile viewports with collapsible navigation drawer and clear status badges. |
| **Portability** | Zero external database dependencies required to run locally; runs out-of-the-box with Node.js v26 built-in `node:sqlite` and auto-seeded demo data. |
| **Testability** | Automated test suite ([tests/api.test.js](tests/api.test.js)) verifying eligibility math, RBAC, blind review, and financial guardrails. |

---

## 6. Out of Scope for v1.0 & Future Roadmap

The following enhancements are deferred to future releases:
1. **University SSO / SAML / OAuth2 Integration** for institutional directory login and automated SIS GPA/enrollment sync.
2. **Automated Payment Gateway / Bursar ERP Integration** for real ACH/wire execution upon `disbursed` status.
3. **Multi-Reviewer Consensus & Tie-Breaker Workflows** (e.g., requiring 2+ independent reviews before admin allocation).
4. **Transactional Email / SMS Delivery** mirroring in-app notifications.
5. **Cloud Database & Object Storage Migration** (PostgreSQL + S3/GCS) for multi-node horizontal scaling.

---

## 7. Related Documentation

- **Technical Requirements Document:** [trd.md](trd.md)
- **System Architecture & ER Diagram:** [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- **Setup & API Quick Reference:** [README.md](README.md)
