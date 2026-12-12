# UI Wireframes & Screen Blueprints

**Project:** ScholarFlow — Student Scholarship Management System (SSMS)  
**Document File:** `wireframes.md`  
**Date:** 2026-12-08  
**Source Components:** `client/src/pages/*` & `client/src/components/*`  

---

## 1. Authentication & Registration (`LoginPage.tsx`)

Split-screen layout (two columns on `lg`, stacked on mobile):

```
+---------------------------------------+---------------------------------------+
|  [Cap Icon] ScholarFlow               |  +---------------------------------+  |
|  Student Scholarship Management       |  | [ Sign In ] | [ Student Reg. ]  |  |
|                                       |  +---------------------------------+  |
|  Transparent scholarship matching,    |                                       |
|  committee review, and disbursement.  |  University Email                     |
|                                       |  [ you@university.edu              ]  |
|  +---------------+ +---------------+  |                                       |
|  | Rule-Based    | | Double-Blind  |  |  Password                             |
|  | Eligibility   | | Review        |  |  [ ••••••••••••                  ]  |
|  +---------------+ +---------------+  |                                       |
|  +---------------+ +---------------+  |  (In Register mode: Full Name, Major, |
|  | Budget        | | Audit &       |  |   Academic Level, GPA, Income,        |
|  | Guardrails    | | Disbursements |  |   Residency Status)                   |
|  +---------------+ +---------------+  |                                       |
|                                       |  [        Sign In to Portal        ]  |
|  ONE-CLICK DEMO ACCESS (Password123!) |                                       |
|  [Student: Maya] [Rev: Chen] [Admin]  |                                       |
+---------------------------------------+---------------------------------------+
```

---

## 2. Global Navigation Shell (`Layout.tsx`)

Shared across all authenticated roles (`student`, `reviewer`, `admin`):

```
+--------------------+----------------------------------------------------------+
| [Cap] ScholarFlow  | [=] Page Title / Subtitle               [Bell (3)]       |
| Scholarship Portal |                                          +--Dropdown--+  |
|--------------------|                                          | Notif List |  |
| > Dashboard *      |                                          | Mark Read  |  |
|   Scholarships     |                                          +------------+  |
|   My Applications  |----------------------------------------------------------|
|   Review Queue *   |                                                          |
|   Manage Programs* |                                                          |
|   Disbursements *  |                 ACTIVE PAGE CONTENT AREA                 |
|   Audit Trail *    |                   (max-w-7xl centered)                   |
|   Profile & Elig.  |                                                          |
|--------------------|                                                          |
| [ML] Maya Lin      |                                                          |
|      student       |                                                          |
| [   Sign Out   ]   |                                                          |
+--------------------+----------------------------------------------------------+
* Tabs are filtered dynamically by user.role
```

---

## 3. Student Portal Wireframes

### 3.1 Student Dashboard (`StudentDashboard.tsx`)
```
+------------------------------------------------------------------------------+
| STU-2026-1001 • Computer Science (Undergraduate)                             |
| Welcome back, Maya Lin                         [ Browse Matched Scholarships ] |
| Current GPA: 3.86 • You match 4 open scholarship programs.                   |
+------------------------------------------------------------------------------+

+------------------------------------------------------------------------------+
| [Sparkles] Action Required: Scholarship Offer of $5,500   [Review & Accept]  |
+------------------------------------------------------------------------------+

+----------------+  +----------------+  +----------------+  +------------------+
| Eligible Progs |  | Applications   |  | Total Awarded  |  | Funds Disbursed  |
|       4        |  |       3        |  |    $5,000      |  |      $2,500      |
+----------------+  +----------------+  +----------------+  +------------------+

+------------------------------------+  +--------------------------------------+
| Your Applications       [View All] |  | Disbursement Schedule                |
|------------------------------------|  |--------------------------------------|
| Presidential Merit     [Accepted]  |  | Fall 2026 Tuition Credit     $2,500  |
| NSF STEM Fellowship [Under Review] |  | Presidential Merit       [Disbursed] |
| Civic Leadership Grant     [Draft] |  | Spring 2027 Tuition Credit   $2,500  |
|                                    |  | Presidential Merit       [Scheduled] |
+------------------------------------+  +--------------------------------------+
```

### 3.2 Scholarship Catalog & Detail Modal (`ScholarshipsPage.tsx`, `ScholarshipModal.tsx`)
```
+------------------------------------------------------------------------------+
| [ Search by title, sponsor, or code... ] [All Categories v] [Eligible] [Saved]|
+------------------------------------------------------------------------------+

+------------------------+  +------------------------+  +----------------------+
| MERIT • TUITION   [BM] |  | STEM • RENEWABLE  [BM] |  | NEED • STIPEND  [BM] |
| Presidential Merit     |  | NSF STEM Innovation    |  | First-Gen Access     |
| Board of Trustees      |  | National Science End.  |  | Alumni Endowment     |
| [$5,000] [2027-03-15]  |  | [$7,500] [2027-04-01]  |  | [$4,000] [2027-02-28]|
| Eligible (92%) [Detls] |  | Eligible (87%) [Detls] |  | Match 80%    [Detls] |
+------------------------+  +------------------------+  +----------------------+

Detail Modal (ScholarshipModal):
+------------------------------------------------------------------------------+
| SCH-STEM-2027 • STEM • Renewable Grant                                   [X] |
| NSF STEM Innovation Fellowship — National Science & Tech Endowment           |
+------------------------------------------------------------------------------+
| [Award: $7,500]  [Deadline: 2027-04-01]  [Recipients: 0/4]  [Status: Open]   |
| Program Overview + [Double-Blind Committee Review Enabled]                   |
| Your Eligibility Assessment (Match Score: 87%)                               |
|   [v] Minimum GPA: Required >= 3.50 (Yours: 3.86)                            |
|   [v] Household Income Cap: Max $75,000 (Yours: $38,000)                     |
|   [v] Academic Level / Major / Residency                                     |
| +----------------------------------+  +------------------------------------+ |
| | Required Documents               |  | Evaluation Rubric Weights          | |
| | - Academic Transcript            |  | Academic 35% | Need 25% | Essay 25%| |
| +----------------------------------+  +------------------------------------+ |
| Fund Pool Utilization ($0 of $30,000) [========================== 0% ======] |
+------------------------------------------------------------------------------+
| [ Save Scholarship ]                                   [ Start Application ] |
+------------------------------------------------------------------------------+
```

### 3.3 Applications, Document Upload & Award Letter (`ApplicationsPage.tsx`, `ApplicationModal.tsx`, `AwardLetterModal.tsx`)
```
+------------------------------------------------------------------------------+
| My Scholarship Applications                                          3 total |
|------------------------------------------------------------------------------|
| Application             | Category | Award  | Docs | Status       | Actions  |
| Presidential Merit      | Merit    | $5,000 |  2   | [Accepted]   | [Letter] |
| NSF STEM Fellowship     | STEM     | $7,500 |  2   | [Under Rev.] | [View]   |
| Civic Leadership Grant  | Leadersh | $3,000 |  0   | [Draft]      | [Edit]   |
+------------------------------------------------------------------------------+

ApplicationModal (Edit / Upload / Respond):
+------------------------------------------------------------------------------+
| APP-2026-0002 — NSF STEM Innovation Fellowship              [Under Review] [X]|
| Statement of Purpose (textarea, min 30 chars)                                |
| Financial Need & Personal Context (textarea)                                 |
| Supporting Documents: [Doc Type v] [Upload File (Max 5MB)]                   |
|   - Maya_Lin_Official_Transcript.pdf (Verified)              [Download] [Del]|
| Disbursements (if accepted)                                                  |
| [Withdraw Application]                 [Close] [Save Draft] [Submit App]     |
+------------------------------------------------------------------------------+

AwardLetterModal (Printable @media print):
+------------------------------------------------------------------------------+
| Official Scholarship Award Letter          [ Print / Save PDF ]          [X] |
|------------------------------------------------------------------------------|
| [Cap] Office of Financial Aid & Scholarships            Ref: APP-2026-0001   |
| Student: Maya Lin (STU-2026-1001) • Computer Science (Undergraduate)         |
| +--------------------------------------------------------------------------+ |
| | AWARD CONFIRMATION: Presidential Merit Honors Award — $5,000 (Accepted)  | |
| +--------------------------------------------------------------------------+ |
| Renewal & Stewardship Terms + Committee Remarks                              |
| Disbursement Schedule Table (Tranche | Date | Amount | Status)               |
+------------------------------------------------------------------------------+
```

---

## 4. Committee Reviewer Portal (`ReviewerDashboard.tsx`, `ReviewModal.tsx`)

```
+----------------------+  +----------------------+  +--------------------------+
| Assigned Queue: 2    |  | Pending Eval: 2      |  | Completed Reviews: 1     |
+----------------------+  +----------------------+  +--------------------------+

+------------------------------------------------------------------------------+
| Committee Review Queue                                                       |
|------------------------------------------------------------------------------|
| Applicant / ID              | Scholarship     | Metrics   | Status | Action  |
| Anonymous Applicant [Shield]| NSF STEM Fellow | GPA 3.86  | [Rev.] | [Eval]  |
| Anonymous Applicant [Shield]| NSF STEM Fellow | GPA 3.65  | [Rev.] | [Eval]  |
+------------------------------------------------------------------------------+

ReviewModal (2-Column Dossier + Rubric Scoring):
+--------------------------------------+---------------------------------------+
| APPLICANT DOSSIER                    | COMMITTEE RUBRIC SCORING [89.00/100]  |
| [Shield] Double-blind review active  | Academic Merit (35%)    [====o==] 90  |
| Major: CS | GPA: 3.86 | Income: $38k | Financial Need (25%)    [===o===] 85  |
| Statement of Purpose                 | Essay & Vision (25%)    [====o==] 92  |
| Financial Need & Achievements        | Recommendations (15%)   [===o===] 88  |
| Uploaded Documents [Download]        | Recommendation: [Recommend Award   v] |
|                                      | Comments: [                         ] |
|                                      | [Declare Conflict/Recuse] [Save Eval] |
+--------------------------------------+---------------------------------------+
```

---

## 5. Financial Aid Administrator Portal

### 5.1 Admin Dashboard & Leaderboard (`AdminDashboard.tsx`)
```
+----------------+  +----------------+  +----------------+  +------------------+
| Total Pool     |  | Committed/Disb |  | Submitted Apps |  | Registered Users |
|   $128,500     |  |    $10,500     |  |       6        |  | 3 Stu / 2 Rev    |
+----------------+  +----------------+  +----------------+  +------------------+

+------------------------------------+  +--------------------------------------+
| Funding Pools by Category          |  | Reviewer Workload                    |
| Merit | STEM | Need | Research     |  | Prof. Marcus Chen   2 pending • 1 ok |
| [████████████      ] progress bars |  | Dr. Priya Nair      0 pending • 2 ok |
+------------------------------------+  +--------------------------------------+

+------------------------------------------------------------------------------+
| Ranked Applicant Leaderboard & Allocation                                    |
|------------------------------------------------------------------------------|
| Applicant      | Program         | Scores        | Reviewer     | Decision   |
| Sofia Alvarez  | BioHealth Grant | Rev: 94.75    | [Dr. Nair v] | [Decide]   |
| Maya Lin       | Pres. Merit     | Rev: 91.85    | [Prof. Chen] | $5k Final  |
+------------------------------------------------------------------------------+
```

### 5.2 Programs, Disbursements & Audit Pages
- **`AdminScholarshipsPage.tsx`**: Program table (`Rules`, `Fund Pool`, `Apps/Awards`, inline `Status` selector) + `+ New Scholarship Program` modal.
- **`AdminDisbursementsPage.tsx`**: Top form to schedule tranche (`Accepted Award` select, `Tranche Label`, `Amount`, `Scheduled Date`) + bottom ledger table with inline status updates (`scheduled`, `processing`, `disbursed`, `on_hold`, `cancelled`).
- **`AdminAuditPage.tsx`**: Chronological audit log table (`Timestamp`, `Actor (Role)`, `Action`, `Entity`, `JSON Details`).
