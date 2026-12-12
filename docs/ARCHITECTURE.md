# System Architecture & Technical Design

## 1. High-Level Architecture

```
+-----------------------+        HTTP / JSON + Multipart       +-----------------------------+
|   React 19 + Vite     | <----------------------------------> |   Express 5 REST API        |
|   Tailwind CSS UI     |    Authorization: Bearer <JWT>       |   RBAC & Validation Layer   |
+-----------------------+                                      +--------------+--------------+
                                                                              |
                                              +-------------------------------+-------------------------------+
                                              |                               |                               |
                                     +--------v--------+             +--------v--------+             +--------v--------+
                                     | Eligibility     |             | Audit & Notif   |             | Multer Document |
                                     | & Rubric Engine |             | Service         |             | Storage         |
                                     +--------+--------+             +--------+--------+             +--------+--------+
                                              |                               |                               |
                                              +-------------------------------+-------------------------------+
                                                                              |
                                                                     +--------v--------+
                                                                     | SQLite Database |
                                                                     | (node:sqlite)   |
                                                                     +-----------------+
```

## 2. Database Entity-Relationship Model

```
users (1) ────── (0..1) student_profiles
  │
  ├──── (N) applications ──── (1) scholarships
  │            │                     │
  │            ├── (N) application_documents
  │            ├── (N) reviews ──── (1) users (reviewer)
  │            └── (N) disbursements
  │
  ├──── (N) bookmarks ──── (N) scholarships
  ├──── (N) notifications
  └──── (N) audit_logs
```

## 3. Application State Machine

```
[draft] ──submit──> [submitted] ──assign reviewer──> [under_review]
   │                     │                                 │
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

## 4. Security & Integrity Controls
1. **Password Hashing**: `crypto.scryptSync(password, salt, 64)` with unique 16-byte random salt per user and constant-time comparison (`crypto.timingSafeEqual`).
2. **Token Authentication**: Stateless HMAC-SHA256 JWTs with expiration validation.
3. **Privilege Separation**: Public registration always assigns `role = 'student'`. Reviewer and Admin endpoints enforce `requireRole(...)`.
4. **Blind Review Privacy**: When `scholarships.blind_review = 1`, the `/api/reviews/queue` endpoint masks `student_name`, `student_email`, and `student_code` for reviewers.
5. **Financial Guardrails**:
   - Awards cannot exceed `scholarships.max_recipients` or `scholarships.total_fund_pool`.
   - Disbursements can only be created for `accepted` applications and total non-cancelled tranches cannot exceed `award_amount_offered`.
6. **File Upload Safety**: Whitelisted MIME types (PDF, PNG, JPG, WEBP, TXT, DOC/DOCX), 5 MB size cap, and randomized storage filenames.

## 5. Production Deployment Checklist
- Set `SSMS_JWT_SECRET` to a strong 256-bit secret in environment variables.
- Back up `server/data/scholarship.db` and `server/uploads/` or swap SQLite for PostgreSQL and S3/GCS object storage for multi-instance horizontal scaling.
- Place behind HTTPS reverse proxy (Nginx / Caddy / Cloud Load Balancer).
