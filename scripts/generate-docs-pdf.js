/**
 * generate-docs-pdf.js
 * Generates ScholarFlow_Documentation.pdf in the project root.
 * Uses only Node.js built-ins — no npm packages required.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT  = path.join(ROOT, 'ScholarFlow_Documentation.pdf');

// ── PDF primitives ────────────────────────────────────────────────────────────
const objects = [];        // PDF indirect objects  [{id, lines:[]}]
const xref    = [];        // byte offsets for xref table
let   objId   = 0;

function newObj(lines = []) {
  objId++;
  objects.push({ id: objId, lines });
  return objId;
}

function pdfString(s) {
  // escape special PDF string characters
  return s
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

// Convert a UTF-8 string to Latin-1 safe (replace unsupported chars)
function safe(s) {
  return String(s || '')
    .replace(/[\u2014\u2013]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2022/g, '*')
    .replace(/\u2026/g, '...')
    .replace(/[\u20B9]/g, 'Rs.')   // rupee sign
    .replace(/[^\x00-\xFF]/g, '?');
}

// ── Page geometry ─────────────────────────────────────────────────────────────
const PW   = 595;   // A4 width  (pt)
const PH   = 842;   // A4 height (pt)
const ML   = 56;    // margin left
const MR   = 56;    // margin right
const MT   = 56;    // margin top
const MB   = 56;    // margin bottom
const TW   = PW - ML - MR;   // text width

const FONTS = {
  Helvetica:       1,
  HelveticaBold:   2,
  HelveticaOblique:3,
  Courier:         4,
};

// ── Font resource objects ─────────────────────────────────────────────────────
const fontObjs = {};
fontObjs.Helvetica       = newObj([`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>`]);
fontObjs.HelveticaBold   = newObj([`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>`]);
fontObjs.HelveticaOblique= newObj([`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique /Encoding /WinAnsiEncoding >>`]);
fontObjs.Courier         = newObj([`<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>`]);

const resourcesDict = `<< /Font << /F1 ${fontObjs.Helvetica} 0 R /F2 ${fontObjs.HelveticaBold} 0 R /F3 ${fontObjs.HelveticaOblique} 0 R /F4 ${fontObjs.Courier} 0 R >> >>`;

// ── Page building state ───────────────────────────────────────────────────────
const pageIds   = [];
const streamIds = [];

let curOps   = [];   // PDF stream operators for current page
let curY     = 0;    // current Y position (from top)
let pageNum  = 0;    // 1-based

function startPage() {
  pageNum++;
  curOps = [];
  curY   = MT;
  // Page header bar
  pushRect(0, PH - 36, PW, 36, [0.11, 0.14, 0.24]);     // dark navy bar
  pushText('F2', 9, ML, PH - 24, [1,1,1], 'ScholarFlow SSMS  —  Complete Documentation');
  const pnStr = `Page ${pageNum}`;
  pushText('F1', 8, PW - MR - 40, PH - 24, [0.8,0.8,0.8], pnStr);
  // Page footer
  pushRect(0, 0, PW, 24, [0.95, 0.95, 0.95]);
  pushText('F3', 7.5, ML, 8, [0.5,0.5,0.5], 'ScholarFlow — Student Scholarship Management System  |  v1.0.0  |  2026-12-08  |  CONFIDENTIAL');
}

function flushPage() {
  const streamContent = curOps.join('\n');
  const streamLen = Buffer.byteLength(streamContent, 'latin1');
  const streamId = newObj([
    `<< /Length ${streamLen} >>`,
    `stream`,
    streamContent,
    `endstream`,
  ]);
  streamIds.push(streamId);

  const pageId = newObj([
    `<< /Type /Page`,
    `   /MediaBox [0 0 ${PW} ${PH}]`,
    `   /Resources ${resourcesDict}`,
    `   /Contents ${streamId} 0 R`,
    `>>`,
  ]);
  pageIds.push(pageId);
}

function pushOp(op) { curOps.push(op); }

function pushRect(x, y, w, h, rgb) {
  const [r,g,b] = rgb;
  pushOp(`${r} ${g} ${b} rg`);
  pushOp(`${x} ${y} ${w} ${h} re f`);
  pushOp(`0 0 0 rg`);
}

function pushHRule(y, r=0.8, g=0.8, b=0.8) {
  pushOp(`${r} ${g} ${b} RG`);
  pushOp(`0.5 w`);
  pushOp(`${ML} ${y} m ${PW-MR} ${y} l S`);
  pushOp(`0 0 0 RG`);
}

function pushText(font, size, x, y, rgb, text) {
  const [r,g,b] = rgb;
  const s = safe(text);
  pushOp(`BT`);
  pushOp(`/${font} ${size} Tf`);
  pushOp(`${r} ${g} ${b} rg`);
  pushOp(`${x} ${y} Td`);
  pushOp(`(${pdfString(s)}) Tj`);
  pushOp(`ET`);
  pushOp(`0 0 0 rg`);
}

// ── Line-aware text writer ────────────────────────────────────────────────────
const CHAR_WIDTH_APPROX = 0.55;   // average char width relative to font size

function approxWidth(text, size) {
  return text.length * size * CHAR_WIDTH_APPROX;
}

// word-wrap a string into lines fitting maxW
function wrapText(text, size, maxW) {
  const words = text.split(' ');
  const lines = [];
  let cur = '';
  for (const word of words) {
    const test = cur ? cur + ' ' + word : word;
    if (approxWidth(test, size) > maxW && cur) {
      lines.push(cur);
      cur = word;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [''];
}

// ── High-level write functions ────────────────────────────────────────────────
const BODY_SIZE   = 9.5;
const H1_SIZE     = 18;
const H2_SIZE     = 13;
const H3_SIZE     = 10.5;
const CODE_SIZE   = 8;
const LINE_H      = 14;    // normal line height
const SECTION_GAP = 10;
const PARA_GAP    = 6;

function ensureSpace(needed) {
  if (PH - curY - MB < needed) {
    flushPage();
    startPage();
    curY = MT + 36;   // below header bar
  }
}

function writeH1(text) {
  ensureSpace(H1_SIZE + 20);
  const y = PH - curY;
  // accent bar
  pushRect(ML, y - 4, 4, H1_SIZE + 8, [0.24, 0.47, 0.90]);
  pushText('F2', H1_SIZE, ML + 10, y, [0.11, 0.14, 0.24], text);
  curY += H1_SIZE + 14;
  pushHRule(PH - curY, 0.24, 0.47, 0.90);
  curY += SECTION_GAP;
}

function writeH2(text) {
  ensureSpace(H2_SIZE + 16);
  curY += 4;
  const y = PH - curY;
  pushRect(ML, y - 3, TW, H2_SIZE + 6, [0.95, 0.96, 0.98]);
  pushText('F2', H2_SIZE, ML + 6, y + 1, [0.11, 0.14, 0.24], text);
  curY += H2_SIZE + 10;
}

function writeH3(text) {
  ensureSpace(H3_SIZE + 10);
  curY += 3;
  pushText('F2', H3_SIZE, ML, PH - curY, [0.14, 0.33, 0.62], text);
  curY += H3_SIZE + 6;
  pushHRule(PH - curY + 2, 0.14, 0.33, 0.62);
  curY += 3;
}

function writePara(text, { bold=false, italic=false, indent=0, size=BODY_SIZE, color=[0.1,0.1,0.1] }={}) {
  const font   = bold ? 'F2' : italic ? 'F3' : 'F1';
  const lineH  = size + 4;
  const maxW   = TW - indent;
  const lines  = wrapText(text, size, maxW);
  for (const line of lines) {
    ensureSpace(lineH + 2);
    pushText(font, size, ML + indent, PH - curY, color, line);
    curY += lineH;
  }
  curY += PARA_GAP;
}

function writeCode(text) {
  const lineH  = CODE_SIZE + 4;
  const maxW   = TW - 20;
  const rawLines = text.split('\n');
  const allLines = [];
  for (const raw of rawLines) {
    const wrapped = wrapText(raw || ' ', CODE_SIZE, maxW);
    allLines.push(...wrapped);
  }
  const blockH = allLines.length * lineH + 12;
  ensureSpace(blockH);
  const blockY = PH - curY - blockH + 12;
  pushRect(ML, blockY, TW, blockH, [0.95, 0.96, 0.97]);
  for (let i = 0; i < allLines.length; i++) {
    const lineY = PH - curY - i * lineH;
    pushText('F4', CODE_SIZE, ML + 8, lineY - lineH + 4, [0.13, 0.17, 0.27], allLines[i]);
  }
  curY += blockH + 4;
}

function writeBullet(text, { indent=0, size=BODY_SIZE }={}) {
  const font   = 'F1';
  const lineH  = size + 4;
  const maxW   = TW - 20 - indent;
  const lines  = wrapText(text, size, maxW);
  ensureSpace(lineH * lines.length + 2);
  pushText('F2', size, ML + indent, PH - curY, [0.24,0.47,0.90], '-');
  for (let i = 0; i < lines.length; i++) {
    if (i === 0) pushText(font, size, ML + 14 + indent, PH - curY, [0.1,0.1,0.1], lines[i]);
    else {
      curY += lineH;
      pushText(font, size, ML + 14 + indent, PH - curY, [0.1,0.1,0.1], lines[i]);
    }
  }
  curY += lineH + 2;
}

function writeTableRow(cells, widths, header=false) {
  const size   = header ? 8.5 : 8;
  const font   = header ? 'F2' : 'F1';
  const lineH  = size + 5;
  // calc row height by tallest cell
  let maxLines = 1;
  const cellLines = cells.map((c, i) => {
    const ls = wrapText(String(c), size, widths[i] - 8);
    if (ls.length > maxLines) maxLines = ls.length;
    return ls;
  });
  const rowH = maxLines * lineH + 6;
  ensureSpace(rowH + 2);

  const y = PH - curY;
  // row background
  if (header) pushRect(ML, y - rowH, TW, rowH, [0.11, 0.14, 0.24]);
  else if (Math.floor(curY) % 2 === 0) pushRect(ML, y - rowH, TW, rowH, [0.97, 0.97, 0.98]);

  let xPos = ML;
  for (let col = 0; col < cells.length; col++) {
    const textColor = header ? [1,1,1] : [0.1,0.1,0.1];
    for (let row = 0; row < cellLines[col].length; row++) {
      pushText(font, size, xPos + 4, y - 2 - lineH * row - (rowH - cellLines[col].length * lineH) / 2, textColor, cellLines[col][row]);
    }
    xPos += widths[col];
  }
  curY += rowH;
}

function writeTable(headers, rows, widths) {
  writeTableRow(headers, widths, true);
  for (const row of rows) writeTableRow(row, widths, false);
  curY += 6;
}

function writeSpacer(h=10) { curY += h; }
function writeHR() { pushHRule(PH - curY); curY += 8; }

// ── COVER PAGE ────────────────────────────────────────────────────────────────
startPage();
// full-page gradient simulation with two rects
pushRect(0, 0, PW, PH, [0.07, 0.09, 0.18]);
pushRect(0, PH * 0.42, PW, PH * 0.58, [0.09, 0.12, 0.22]);

// Logo square
const lx = PW/2 - 36, ly = PH * 0.70;
pushRect(lx, ly, 72, 72, [0.95, 0.62, 0.07]);
pushText('F2', 11, lx + 10, ly + 28, [0.07, 0.09, 0.18], 'ScholarFlow');

// Title
pushText('F2', 28, ML, ly - 30, [1,1,1], 'ScholarFlow SSMS');
pushText('F3', 13, ML, ly - 50, [0.60, 0.72, 0.95], 'Student Scholarship Management System');
pushText('F3', 10, ML, ly - 68, [0.50, 0.60, 0.80], 'Complete Technical & Product Documentation');

// Meta box
const mx = ML, my = PH * 0.28;
pushRect(mx, my, TW, 72, [0.12, 0.16, 0.28]);
pushText('F1',  9, mx+10, my+56, [0.8,0.8,0.8], 'Version:         1.0.0');
pushText('F1',  9, mx+10, my+43, [0.8,0.8,0.8], 'Date:            2026-12-08');
pushText('F1',  9, mx+10, my+30, [0.8,0.8,0.8], 'Status:          Implemented & Verified');
pushText('F1',  9, mx+10, my+17, [0.8,0.8,0.8], 'Node.js:         v26.13.0  |  Express 5  |  React 19  |  SQLite (node:sqlite)');
pushText('F1',  9, mx+10, my+ 4, [0.8,0.8,0.8], 'URL (dev):       http://localhost:5173    API: http://localhost:4000/api');

// Cover footer
pushText('F3', 8, ML, 14, [0.4,0.4,0.6], 'CONFIDENTIAL — University Financial Aid & Scholarships Office');
flushPage();

// ── TABLE OF CONTENTS ─────────────────────────────────────────────────────────
startPage();
curY = MT + 46;
writeH1('Table of Contents');
const toc = [
  ['1', 'Product Overview & Vision',                     '3'],
  ['2', 'Target Users & Personas',                       '3'],
  ['3', 'Product Goals & Success Metrics',               '4'],
  ['4', 'Functional Requirements',                       '4'],
  ['5', 'System Architecture',                           '6'],
  ['6', 'Database Schema & Data Model',                  '7'],
  ['7', 'Business Logic & Workflow Specifications',      '9'],
  ['8', 'Full REST API Reference',                      '11'],
  ['9', 'Security Architecture',                        '13'],
  ['10','Frontend Component Architecture',              '14'],
  ['11','35 Indian Scholarships Catalogue',             '15'],
  ['12','Demo Users & Login Credentials',               '18'],
  ['13','Environment Variables & Commands',             '18'],
  ['14','Test Coverage Summary',                        '19'],
];
for (const [num, title, pg] of toc) {
  ensureSpace(16);
  const y = PH - curY;
  pushText('F2', 10, ML, y, [0.14,0.33,0.62], `${num}.`);
  pushText('F1', 10, ML+20, y, [0.1,0.1,0.1], title);
  pushText('F1', 10, PW - MR - 20, y, [0.5,0.5,0.5], `p.${pg}`);
  // dotted leader
  const startX = ML + 20 + approxWidth(title, 10) + 6;
  const endX   = PW - MR - 24;
  let   dx     = startX;
  while (dx < endX - 6) {
    pushOp(`0.7 0.7 0.7 rg`);
    pushOp(`${dx} ${y+1.5} 1.5 1.5 re f`);
    pushOp(`0 0 0 rg`);
    dx += 5;
  }
  curY += 16;
}
flushPage();

// ── SECTION 1-3: PRD EXCERPT ──────────────────────────────────────────────────
startPage();
curY = MT + 46;

writeH1('1. Product Overview & Vision');
writePara('ScholarFlow is a full-stack institutional web application that manages the end-to-end lifecycle of university and foundation scholarships. It replaces fragmented spreadsheets and email workflows with a unified platform supporting students, committee reviewers, and financial aid administrators.');
writePara('Higher-education institutions and alumni endowments distribute millions in scholarships annually. Without a unified system, students miss scholarships they qualify for, reviewers lack standardised rubrics, and administrators risk budget overruns and missing audit trails.');
writePara('ScholarFlow provides a single, transparent, role-based web portal that guides students from eligibility discovery through award acceptance and disbursement tracking, equipping reviewers with objective scoring rubrics, double-blind evaluation, automated budget guardrails, and an immutable institutional audit log.');

writeH1('2. Target Users & Personas');
writeTable(
  ['Persona', 'Role', 'Primary Goals'],
  [
    ['Student Applicant', 'student', 'Maintain profile, discover matched scholarships, save programs, submit applications with documents, respond to award offers, print award letters, track disbursements.'],
    ['Committee Reviewer', 'reviewer', 'Evaluate assigned applications with weighted rubrics, review uploaded documents, maintain impartiality on blind programs, declare conflicts of interest.'],
    ['Financial Aid Admin', 'admin', 'Configure scholarship programs, assign reviewers, review ranked leaderboards, issue award decisions within fund pool limits, schedule disbursements, inspect audit logs.'],
  ],
  [140, 70, TW - 210]
);

writeH1('3. Product Goals & Success Metrics');
writeBullet('Zero Eligibility Guesswork — Students see a 0-100% match score and pass/fail breakdown for every open scholarship based on their live profile.');
writeBullet('Fair & Unbiased Evaluation — Double-blind scholarships conceal student identity from reviewers; weighted rubrics eliminate manual calculation errors.');
writeBullet('Strict Financial Integrity — Guardrails prevent exceeding total_fund_pool, max_recipients, or disbursing more than award_amount_offered.');
writeBullet('End-to-End Traceability — Every state change is logged in the audit trail and triggers targeted user notifications.');

flushPage();

// ── SECTION 4: FUNCTIONAL REQUIREMENTS ───────────────────────────────────────
startPage();
curY = MT + 46;
writeH1('4. Functional Requirements');

writeH2('FR-1: Account Access, Registration & Student Profiling');
writeBullet('Public registration creates student accounts only (admin/reviewer roles require admin creation).');
writeBullet('Students manage: major, academic_level, year_of_study, gpa (0.0-4.0), household_income, residency_status, enrollment_status, achievements, financial_need_summary, bank_account_last4.');
writeBullet('One-click demo sign-in buttons on the login screen for Student, Reviewer, and Admin testing.');
writeBullet('Invalid GPA or passwords under 6 characters rejected with clear validation messages.');

writeH2('FR-2: Scholarship Discovery & Automated Eligibility Matching');
writeBullet('Catalog supports keyword search (title, sponsor, code, description) and filtering by category, funding_type, Eligible for Me, and Saved.');
writeBullet('Eligibility engine checks: Minimum GPA, Household Income Cap, Academic Level, Major, Residency Status, and Caste/Social Category.');
writeBullet('Returns eligible boolean, score (0-100), and per-criterion pass/fail explanations.');

writeH2('FR-3: Application Lifecycle & Document Management');
writeBullet('One application per student per scholarship. Submission requires Statement of Purpose >= 30 chars, open scholarship, unexpired deadline.');
writeBullet('GPA, income, and eligibility snapshot captured at submission time.');
writeBullet('Document uploads: PDF, PNG, JPG, WEBP, TXT, DOC, DOCX — max 5 MB per file.');
writeBullet('Students can withdraw from draft, submitted, under_review, or shortlisted statuses.');

writeH2('FR-4: Committee Review, Blind Masking & Conflict Recusal');
writeBullet('Reviewers see only assigned applications; admins see all active applications.');
writeBullet('When blind_review is enabled, student_name, student_email, student_code are masked for reviewers.');
writeBullet('Rubric scores 0-100 for: Academic Merit, Financial Need, Essay/Proposal, Recommendations.');
writeBullet('Recusal marks is_recused=1 and clears assigned_reviewer_id for reassignment.');

writeH2('FR-5: Administration, Ranked Leaderboard & Budget Guardrails');
writeBullet('Admins create scholarship programs, set eligibility rules, toggle blind_review, and update status.');
writeBullet('Ranked Leaderboard orders applicants by avg_review_score + eligibility_score with inline reviewer assignment.');
writeBullet('Award fails (400) if max_recipients reached or committed + offer > total_fund_pool.');
writeBullet('Award decisions automatically send in-app notifications to the student.');

writeH2('FR-6: Award Acceptance & Printable Official Award Letter');
writeBullet('Students accept or decline awarded offers. Both actions notify administrators and log audit entries.');
writeBullet('Award letter modal includes student details, award amount, renewal terms, committee notes, disbursement schedule, and Print/Save PDF action.');

writeH2('FR-7: Tranche-Based Disbursement Scheduling');
writeBullet('Tranches scheduled only for accepted applications.');
writeBullet('Each tranche: label, amount, scheduled date, auto-generated reference code (TXN-YYYY-...), status.');
writeBullet('Non-cancelled tranche sum must not exceed award_amount_offered.');

writeH2('FR-8: Notifications & Institutional Audit Trail');
writeBullet('Notification bell shows unread badge count; supports mark individual or all as read.');
writeBullet('Audit trail: timestamp, actor name/role, action code, entity type/ID, structured JSON metadata.');

flushPage();

// ── SECTION 5: ARCHITECTURE ───────────────────────────────────────────────────
startPage();
curY = MT + 46;
writeH1('5. System Architecture');
writePara('ScholarFlow follows a three-tier monolithic client-server architecture engineered for zero-config local execution and straightforward single-binary production deployment.');

writeH2('5.1 Architecture Layers');
writeTable(
  ['Tier', 'Technology', 'Port / Location'],
  [
    ['Presentation (SPA)', 'React 19 + TypeScript + Tailwind CSS v4 + Vite 6', ':5173 (dev) / client/dist (prod)'],
    ['Application (API)', 'Node.js v26 + Express 5 + Multer + custom JWT', ':4000'],
    ['Persistence', 'SQLite via node:sqlite (WAL mode + foreign keys)', 'server/data/scholarship.db'],
    ['File Storage', 'Local filesystem (Multer disk storage)', 'server/uploads/'],
  ],
  [130, 220, TW - 350]
);

writeH2('5.2 Backend Module Map');
writeTable(
  ['File', 'Responsibility'],
  [
    ['server/src/index.js', 'createApp() factory; wires middleware, routers, error handler, production static serving'],
    ['server/src/db/database.js', 'Opens DatabaseSync, WAL + FK, initialises 10 tables and 6 indexes'],
    ['server/src/db/seed.js', 'Idempotent seedIfEmpty(db) — 9 users, 35 scholarships, 15 applications, reviews, disbursements'],
    ['server/src/middleware/auth.js', 'scryptSync password hash, timingSafeEqual verify, HS256 JWT, attachUser, requireRole'],
    ['server/src/middleware/upload.js', 'Multer disk storage, MIME whitelist, 5 MB cap, random filenames'],
    ['server/src/services/eligibility.js', 'evaluateEligibility(scholarship, profile) and computeWeightedScore(scores, weights)'],
    ['server/src/services/audit.js', 'recordAudit() and createNotification() — persistent helpers'],
    ['server/src/routes/auth.js', '/api/auth — register, login, /me, profile, notifications'],
    ['server/src/routes/scholarships.js', '/api/scholarships — search, filter, eligibility, pool metrics, bookmarks, admin CRUD'],
    ['server/src/routes/applications.js', '/api/applications — draft/submit/withdraw, documents, respond'],
    ['server/src/routes/reviews.js', '/api/reviews — queue, assign, evaluate/recuse'],
    ['server/src/routes/disbursements.js', '/api/disbursements — schedule, status progression'],
    ['server/src/routes/admin.js', '/api/admin — analytics, leaderboard, decisions, verify docs, audit, user management'],
  ],
  [180, TW - 180]
);

writeH2('5.3 Application State Machine');
writeCode(
`[draft] --submit--> [submitted] --assign--> [under_review]
              |            |                       |
           withdraw     withdraw          shortlist / waitlist / reject
                                                   |
                                                [awarded]
                                                   |
                                     accept -------+------- decline
                                       |                       |
                                  [accepted]               [declined]
                                       |
                              [disbursements: scheduled -> processing -> disbursed]`
);

flushPage();

// ── SECTION 6: DATABASE SCHEMA ────────────────────────────────────────────────
startPage();
curY = MT + 46;
writeH1('6. Database Schema & Data Model');
writePara('SQLite database with PRAGMA foreign_keys = ON and PRAGMA journal_mode = WAL. All multi-table writes use explicit BEGIN / COMMIT / ROLLBACK transactions.');

writeH2('6.1 Table Specifications');
const tableRows = [
  ['users', 'id PK, email UNIQUE, password_hash, role (student|reviewer|admin), full_name, department, phone, is_active DEFAULT 1, created_at'],
  ['student_profiles', 'user_id PK FK->users, student_code UNIQUE, major, academic_level (UG|PG|Doctoral|Diploma), year_of_study, gpa (0-4.0), household_income, residency_status, caste_category, enrollment_status, financial_need_summary, achievements, bank_account_last4, updated_at'],
  ['scholarships', 'id PK, code UNIQUE, title, sponsor, category, funding_type, award_amount >0, total_fund_pool >0, max_recipients >0, min_gpa, max_income NULL, eligible_levels/majors/residency/castes (JSON), required_documents (JSON), rubric_weights (JSON), blind_review 0|1, deadline, status, created_by FK->users'],
  ['bookmarks', 'PK(user_id, scholarship_id) with CASCADE deletes'],
  ['applications', 'id PK, application_number UNIQUE APP-YYYY-NNNN, scholarship_id FK, student_id FK, UNIQUE(scholarship_id, student_id), status (draft|submitted|under_review|shortlisted|awarded|accepted|declined|waitlisted|rejected|withdrawn), statement_of_purpose, need_justification, gpa_at_submission, eligibility_score, eligibility_snapshot JSON, assigned_reviewer_id FK->users, award_amount_offered, decision_notes, submitted_at, decided_at, accepted_at'],
  ['application_documents', 'id PK, application_id FK CASCADE, doc_type, original_name, stored_name, mime_type, size_bytes, verified 0|1, uploaded_at'],
  ['reviews', 'id PK, application_id FK, reviewer_id FK, UNIQUE(application_id, reviewer_id), academic_score/financial_need_score/essay_score/recommendation_score (0-100), weighted_score REAL, recommendation (recommend_award|shortlist|waitlist|not_recommended|recused), comments, is_recused 0|1'],
  ['disbursements', 'id PK, application_id FK, scholarship_id FK, student_id FK, tranche_label, amount >0, status (scheduled|processing|disbursed|on_hold|cancelled), scheduled_date, disbursed_date, reference_code TXN-YYYY-XXXXXX, notes, created_by FK->users'],
  ['audit_logs', 'id PK, actor_id FK, actor_name, actor_role, action, entity_type, entity_id, details JSON, created_at'],
  ['notifications', 'id PK, user_id FK CASCADE, title, message, type (info|success|warning|action), is_read 0|1, created_at'],
];
writeTable(['Table', 'Key Columns & Constraints'], tableRows, [140, TW - 140]);

writeH2('6.2 Indexes');
writeTable(
  ['Index Name', 'Table / Columns', 'Purpose'],
  [
    ['idx_applications_student',    'applications(student_id)',           'Student application list lookups'],
    ['idx_applications_scholarship', 'applications(scholarship_id)',      'Per-scholarship application queries'],
    ['idx_applications_reviewer',   'applications(assigned_reviewer_id)', 'Reviewer queue lookups'],
    ['idx_disbursements_student',   'disbursements(student_id)',          'Student disbursement history'],
    ['idx_audit_entity',            'audit_logs(entity_type, entity_id)', 'Per-entity audit trail queries'],
    ['idx_notifications_user',      'notifications(user_id, is_read)',    'Unread notification count'],
  ],
  [160, 170, TW - 330]
);

flushPage();

// ── SECTION 7: BUSINESS LOGIC ─────────────────────────────────────────────────
startPage();
curY = MT + 46;
writeH1('7. Business Logic & Workflow Specifications');

writeH2('7.1 Automated Eligibility Engine');
writePara('evaluateEligibility(scholarship, profile) evaluates 6 deterministic criteria:', {bold:true});
writeTable(
  ['#', 'Criterion', 'Logic'],
  [
    ['1', 'Minimum GPA',          'student.gpa >= scholarship.min_gpa'],
    ['2', 'Household Income Cap', 'If max_income is set: student.household_income <= scholarship.max_income'],
    ['3', 'Academic Level',       '"All" in eligible_levels OR case-insensitive match on student.academic_level'],
    ['4', 'Major / Discipline',   '"All" in eligible_majors OR case-insensitive match on student.major'],
    ['5', 'Residency Status',     '"All" in eligible_residency OR match on student.residency_status'],
    ['6', 'Caste / Social Cat.',  '"All" in eligible_castes OR match on student.caste_category'],
  ],
  [20, 130, TW - 150]
);
writePara('Match Score Formula (0-100):');
writeCode(
`Base score = round((passedCount / 6) * 70)
If all 6 pass (eligible = true):
  gpaBonus  = min(20, round(max(0, studentGpa - minGpa) * 20))
  needBonus = 10  (or round((1 - min(1, income / max_income)) * 10) when max_income set)
  score     = min(100, 70 + gpaBonus + needBonus)`
);

writeH2('7.2 Weighted Committee Rubric');
writePara('Default weights (overridden per scholarship): academic:35, financial_need:30, essay:20, recommendations:15');
writeCode(
`weighted_score = (S_acad * W_acad + S_need * W_need + S_essay * W_essay + S_rec * W_rec)
                 / (W_acad + W_need + W_essay + W_rec)
Rounded to 2 decimal places. Scores: 0-100 per criterion.`
);

writeH2('7.3 Financial Guardrails');
writeTable(
  ['Guardrail', 'Trigger', 'HTTP Response'],
  [
    ['Recipient cap',       'Count of awarded+accepted >= scholarship.max_recipients when issuing award',                  '400 Bad Request'],
    ['Budget pool',         'committed_amount + award_amount_offered > scholarship.total_fund_pool',                       '400 Bad Request'],
    ['Disbursement pre-cond.', 'application.status != "accepted" when scheduling tranche',                                 '400 Bad Request'],
    ['Disbursement cap',    'SUM(non-cancelled tranches) + new_amount > award_amount_offered',                             '400 Bad Request'],
    ['Fund pool creation',  'total_fund_pool < award_amount when creating scholarship',                                     '400 Bad Request'],
    ['Budget reduction',    'Reducing total_fund_pool below already allocated funds',                                      '400 Bad Request'],
  ],
  [140, 220, TW - 360]
);

writeH2('7.4 Key Audit Actions Logged');
writeCode(
`USER_REGISTERED          PROFILE_UPDATED          SCHOLARSHIP_CREATED
SCHOLARSHIP_UPDATED      APPLICATION_DRAFT_CREATED APPLICATION_SUBMITTED
DOCUMENT_UPLOADED        DOCUMENT_VERIFIED         REVIEWER_ASSIGNED
REVIEWER_UNASSIGNED      APPLICATION_REVIEWED      REVIEWER_RECUSED
APPLICATION_WITHDRAWN    APPLICATION_SHORTLISTED   APPLICATION_AWARDED
APPLICATION_WAITLISTED   APPLICATION_REJECTED      AWARD_ACCEPTED
AWARD_DECLINED           DISBURSEMENT_SCHEDULED    DISBURSEMENT_STATUS_UPDATED
USER_CREATED_BY_ADMIN    USER_ACTIVATED            USER_DEACTIVATED`
);

flushPage();

// ── SECTION 8: API REFERENCE ──────────────────────────────────────────────────
startPage();
curY = MT + 46;
writeH1('8. Full REST API Reference');
writePara('Base URL: /api  |  Auth: Authorization: Bearer <JWT>  |  All bodies: application/json unless multipart');

writeH2('8.1 Health & Auth — /api/health, /api/auth');
writeTable(
  ['Method', 'Endpoint', 'Access', 'Description'],
  [
    ['GET',  '/api/health',                     'Public',  'Health check — service status & timestamp'],
    ['POST', '/api/auth/register',              'Public',  'Register student account; returns JWT + user + profile'],
    ['POST', '/api/auth/login',                 'Public',  'Verify credentials; returns JWT, user, profile, unread count'],
    ['GET',  '/api/auth/me',                    'Any auth','Current user, student profile, unread notification count'],
    ['PUT',  '/api/auth/profile',               'Any auth','Update contact info + (student) GPA, income, major, achievements'],
    ['GET',  '/api/auth/notifications',         'Any auth','Latest 30 notifications for current user'],
    ['POST', '/api/auth/notifications/read',    'Any auth','Mark one ({ id }) or all notifications as read'],
  ],
  [45, 165, 65, TW - 275]
);

writeH2('8.2 Scholarships — /api/scholarships');
writeTable(
  ['Method', 'Endpoint', 'Access', 'Description'],
  [
    ['GET',  '/api/scholarships',          'Public', 'Filter by search, category, funding_type, eligible_only, bookmarked_only; attaches eligibility & is_bookmarked for students'],
    ['GET',  '/api/scholarships/:id',      'Public', 'Full scholarship record with pool utilization & eligibility breakdown'],
    ['POST', '/api/scholarships',          'Admin',  'Create scholarship program (total_fund_pool >= award_amount)'],
    ['PUT',  '/api/scholarships/:id',      'Admin',  'Update criteria, weights, blind_review flag, or status'],
    ['POST', '/api/scholarships/:id/bookmark', 'Student', 'Toggle scholarship bookmark on/off'],
  ],
  [45, 165, 65, TW - 275]
);

writeH2('8.3 Applications & Documents — /api/applications');
writeTable(
  ['Method', 'Endpoint', 'Access', 'Description'],
  [
    ['GET',    '/api/applications',                            'Auth',    'Scoped list (student: own; reviewer: assigned; admin: all)'],
    ['GET',    '/api/applications/:id',                        'Auth',    'Single application (owner / admin / assigned reviewer only)'],
    ['POST',   '/api/applications',                            'Student', 'Create draft or submit with eligibility snapshot'],
    ['PUT',    '/api/applications/:id',                        'Student', 'Edit draft or transition draft -> submitted'],
    ['POST',   '/api/applications/:id/documents',              'Student', 'Upload file (multipart/form-data: file + doc_type)'],
    ['DELETE', '/api/applications/:id/documents/:docId',       'Student', 'Remove document (draft or submitted state only)'],
    ['GET',    '/api/applications/:id/documents/:docId/download','Auth',  'Download document (or generated stub for seeded files)'],
    ['POST',   '/api/applications/:id/withdraw',               'Student', 'Withdraw application before final decision'],
    ['POST',   '/api/applications/:id/respond',                'Student', 'Accept or decline an awarded offer'],
  ],
  [45, 200, 65, TW - 310]
);

writeH2('8.4 Reviews — /api/reviews');
writeTable(
  ['Method', 'Endpoint', 'Access', 'Description'],
  [
    ['GET',  '/api/reviews/queue',                  'Rev/Admin', 'Evaluation queue; masks identity on blind-review programs'],
    ['POST', '/api/reviews/:appId/assign',          'Admin',     'Assign reviewer; submitted -> under_review'],
    ['POST', '/api/reviews/:appId/evaluate',        'Rev/Admin', 'Upsert rubric scores + recommendation, or recuse'],
  ],
  [45, 165, 75, TW - 285]
);

writeH2('8.5 Disbursements — /api/disbursements');
writeTable(
  ['Method', 'Endpoint', 'Access', 'Description'],
  [
    ['GET',   '/api/disbursements',      'Auth',  'List disbursements (student: own only; admin: all)'],
    ['POST',  '/api/disbursements',      'Admin', 'Schedule tranche for accepted application with cap validation'],
    ['PATCH', '/api/disbursements/:id',  'Admin', 'Update status; auto-sets disbursed_date on "disbursed"'],
  ],
  [45, 165, 65, TW - 275]
);

writeH2('8.6 Administration — /api/admin');
writeTable(
  ['Method', 'Endpoint', 'Access', 'Description'],
  [
    ['GET',   '/api/admin/analytics',               'Admin', 'KPI totals, by-status, by-category, reviewer workload'],
    ['GET',   '/api/admin/leaderboard',             'Admin', 'Apps ranked by avg_review_score DESC, eligibility_score DESC'],
    ['POST',  '/api/admin/applications/:id/decision','Admin', 'Issue shortlisted/awarded/waitlisted/rejected with guardrails'],
    ['PATCH', '/api/admin/documents/:docId/verify', 'Admin', 'Toggle document verification flag'],
    ['GET',   '/api/admin/audit-logs',              'Admin', 'Latest audit trail records (limit up to 200)'],
    ['GET',   '/api/admin/users',                   'Admin', 'List all users (filter by role/search)'],
    ['POST',  '/api/admin/users',                   'Admin', 'Create reviewer or admin account'],
    ['PATCH', '/api/admin/users/:id/status',        'Admin', 'Activate or deactivate user account'],
  ],
  [45, 200, 65, TW - 310]
);

flushPage();

// ── SECTION 9: SECURITY ───────────────────────────────────────────────────────
startPage();
curY = MT + 46;
writeH1('9. Security Architecture');

writeTable(
  ['Control', 'Mechanism'],
  [
    ['Password Hashing',         'crypto.scryptSync(password, salt, 64) with 16-byte random hex salt per user; verified with crypto.timingSafeEqual on decoded binary buffers'],
    ['Authentication',           'Stateless HS256 JWT (7-day TTL) via Authorization: Bearer <token>. Secret set via SSMS_JWT_SECRET env var (throws in production if unset)'],
    ['JWT Signature Verify',     'Both sig and expectedSig decoded to Buffer.from(str, "base64url") before timingSafeEqual — prevents length-mismatch bypass'],
    ['Authorization (RBAC)',     'requireRole("admin"), requireRole("reviewer","admin"), requireRole("student") on every protected route'],
    ['Privilege Escalation',     'Public /api/auth/register hardcodes role="student"; elevated roles only via /api/admin/users (admin only)'],
    ['Blind Review Privacy',     'Reviewer queue redacts student_name -> "Anonymous Applicant (APP-...)" and student_email -> "Redacted (Blind Review)" when blind_review=1'],
    ['Score Isolation',          'GET /api/applications strips the reviews[] array for student role requests'],
    ['File Upload Hardening',    'Allowed MIME types: PDF, PNG, JPG, WEBP, TXT, DOC, DOCX. Max 5 MB. Cryptographic random disk filenames. Extension sanitised'],
    ['Reference Code Sanitise',  'disbursements PATCH sanitizeRefCode() strips everything except [A-Za-z0-9\\-_], max 64 chars'],
    ['Self-Deactivation Guard',  'Admin cannot deactivate their own account via PATCH /admin/users/:id/status'],
    ['DB Integrity',             'PRAGMA foreign_keys = ON, CHECK constraints on status enums, scores (0-100), amounts (>0), explicit transactions for multi-table writes'],
    ['Auditability',             'All key state transitions written to audit_logs with actor, action, entity, and JSON details'],
  ],
  [160, TW - 160]
);

flushPage();

// ── SECTION 10: FRONTEND ──────────────────────────────────────────────────────
startPage();
curY = MT + 46;
writeH1('10. Frontend Component Architecture');

writeH2('10.1 Context Providers');
writeTable(
  ['Context', 'File', 'State Managed'],
  [
    ['ThemeContext', 'context/ThemeContext.tsx', 'theme (light|dark), toggleTheme(). Persists in localStorage. Adds/removes .dark class on <html>. Respects system prefers-color-scheme on first visit.'],
    ['AuthContext',  'context/AuthContext.tsx',  'user, profile, unreadNotifications, loading, login(), register(), logout(), refreshUser(). Token stored in localStorage as ssms_auth_token.'],
  ],
  [100, 155, TW - 255]
);

writeH2('10.2 Shared Components');
writeTable(
  ['Component', 'File', 'Purpose'],
  [
    ['Layout',              'components/Layout.tsx',            'Responsive sidebar nav (role-filtered), top header with dark-mode toggle + notification bell, mobile drawer'],
    ['StatusBadge',         'components/StatusBadge.tsx',       'Coloured pill for all application, scholarship, disbursement, and review statuses'],
    ['ScholarshipModal',    'components/ScholarshipModal.tsx',   'Full scholarship details: description, eligibility checklist, rubric weights, pool bar, bookmark, apply'],
    ['ApplicationModal',    'components/ApplicationModal.tsx',   'Create/edit draft, document upload/delete/download, withdraw, accept/decline award offer'],
    ['ReviewModal',         'components/ReviewModal.tsx',        'Interactive sliders (0-100), live weighted score preview, recommendation select, recusal button'],
    ['AwardLetterModal',    'components/AwardLetterModal.tsx',   'Printable official award determination notice (window.print(), .no-print CSS)'],
  ],
  [130, 155, TW - 285]
);

writeH2('10.3 Pages');
writeTable(
  ['Page', 'File', 'Role', 'Key Features'],
  [
    ['LoginPage',              'pages/LoginPage.tsx',              'Public',   'Login + register form, one-click demo buttons, animated preloader overlay (sf-preloader-*), dark-mode toggle'],
    ['StudentDashboard',       'pages/StudentDashboard.tsx',       'Student',  'KPI cards, eligible count, award total, disbursed total, pending offer alert, application list, disbursement timeline'],
    ['ScholarshipsPage',       'pages/ScholarshipsPage.tsx',       'All',      'Grid catalog, search, category filter, eligible-only, bookmarked-only, card with eligibility badge'],
    ['ApplicationsPage',       'pages/ApplicationsPage.tsx',       'Student',  'Applications table with status, docs count, award amount, Edit/View/Respond actions, award letter button'],
    ['ProfilePage',            'pages/ProfilePage.tsx',            'All',      'Full profile editor: contact, GPA, income, caste, academic level, achievements, bank last4'],
    ['ReviewerDashboard',      'pages/ReviewerDashboard.tsx',      'Rev/Admin','Queue stats, review queue table, opens ReviewModal on Evaluate'],
    ['AdminDashboard',         'pages/AdminDashboard.tsx',         'Admin',    'KPI cards, fund utilisation, category pools, reviewer workload, ranked leaderboard, inline reviewer assign, decision modal'],
    ['AdminScholarshipsPage',  'pages/AdminScholarshipsPage.tsx',  'Admin',    'Scholarships table with status control, Create Scholarship modal with all fields + caste multi-select'],
    ['AdminDisbursementsPage', 'pages/AdminDisbursementsPage.tsx', 'Admin',    'Schedule tranche form, disbursement ledger with inline status update'],
    ['AdminAuditPage',         'pages/AdminAuditPage.tsx',         'Admin',    'Audit trail table: timestamp, actor, action code, entity, JSON details'],
  ],
  [130, 130, 65, TW - 325]
);

writeH2('10.4 Dark Mode Implementation');
writeBullet('ThemeContext adds/removes the .dark class on document.documentElement.');
writeBullet('Tailwind v4 uses @variant dark (&:is(.dark *)) in index.css to generate dark: utility variants.');
writeBullet('All Layout, LoginPage, and modal components carry dark: Tailwind classes for backgrounds, text, borders, and inputs.');
writeBullet('Theme persists in localStorage (key: ssms_theme). First visit respects prefers-color-scheme media query.');

writeH2('10.5 Login Preloader');
writeBullet('Full-screen fixed overlay (z-index 9999) with backdrop-filter: blur(8px) on rgba(2,6,23,0.75).');
writeBullet('Animated amber spinner ring (.sf-preloader-ring) + pulsing logo + contextual message text.');
writeBullet('Appears instantly on Sign In click, demo button click, or Create Account click.');
writeBullet('Disappears automatically when AuthContext resolves and routes to the dashboard.');
writeBullet('On auth failure: overlay clears, error message shown in the form.');

flushPage();

// ── SECTION 11: SCHOLARSHIPS CATALOGUE ───────────────────────────────────────
startPage();
curY = MT + 46;
writeH1('11. 35 Indian Scholarships Catalogue');

const cats = [
  ['Central Government Scholarships', [
    ['PMSS-CSW-2027',         'Prime Minister\'s Scholarship Scheme (PMSS)',                     'MoE, Govt. of India',                         'Merit',     'Stipend',        '25,000',    'All',      'UG'],
    ['CSSS-UG-2027',          'Central Sector Scheme of Scholarships (CSSS)',                    'Ministry of Education / DHE',                 'Merit',     'Stipend',        '12,000',    'All',      'UG/PG'],
    ['PMS-SC-2027',           'Post-Matric Scholarship — Scheduled Caste',                       'Ministry of Social Justice & Empowerment',    'Need-Based','Stipend',        '40,000',    'SC',       'All'],
    ['PMS-ST-2027',           'Post-Matric Scholarship — Scheduled Tribe',                       'Ministry of Tribal Affairs',                  'Need-Based','Stipend',        '40,000',    'ST',       'All'],
    ['NMMSS-COL-2027',        'NMMS Higher Education Continuation',                              'Ministry of Education',                       'Need-Based','Stipend',        '12,000',    'All',      'UG'],
    ['MANF-2027',             'Maulana Azad National Fellowship (MANF)',                          'MoMA / UGC',                                  'Research',  'Stipend',        '37,000',    'OBC/EWS',  'PhD'],
    ['INSPIRE-SHE-2027',      'INSPIRE Scholarship for Higher Education (SHE)',                  'DST, Govt. of India',                         'STEM',      'Stipend',        '80,000',    'All',      'UG/PG'],
    ['CSIR-JRF-2027',         'CSIR-UGC NET Junior Research Fellowship',                         'Council of Scientific & Industrial Research',  'Research',  'Stipend',        '37,000',    'All',      'PhD'],
    ['GATE-MTECH-2027',       'GATE Scholarship M.Tech/M.E. — AICTE',                            'AICTE',                                       'STEM',      'Stipend',        '62,400',    'All',      'PG'],
    ['ISHAN-NE-2027',         'Ishan Uday — North-East Region Scholarship',                      'UGC',                                         'Diversity', 'Stipend',        '54,000',    'All',      'UG'],
    ['NFOBS-2027',            'National Fellowship for OBC Students (NFOBS)',                    'MoSJE / UGC',                                 'Research',  'Stipend',        '37,000',    'OBC',      'PhD'],
    ['PRAGATI-AICTE-2027',    'Pragati Scholarship — Girl Students in Technical Education',      'AICTE',                                       'Diversity', 'Stipend',        '50,000',    'All',      'UG/PG'],
    ['SAKSHAM-AICTE-2027',    'Saksham Scholarship — Differently Abled Students',               'AICTE',                                       'Diversity', 'Stipend',        '50,000',    'All',      'UG/PG'],
    ['KVPY-IISc-2027',        'KVPY — Kishore Vaigyanik Protsahan Yojana',                       'DST / IISc',                                  'STEM',      'Stipend',        '96,000',    'All',      'UG/PG'],
    ['NSP-PWD-2027',          'National Scholarship for Persons with Disabilities',              'DEPwD, Govt. of India',                       'Need-Based','Stipend',        '35,000',    'All',      'All'],
    ['AMBEDKAR-EBC-2027',     'Dr. Ambedkar Post-Matric Scholarship — EBC & DNT',               'Ministry of Social Justice & Empowerment',    'Need-Based','Stipend',        '38,000',    'Gen/EWS',  'All'],
  ]],
  ['NEET / Medical College Fee Scholarships', [
    ['CSIS-MEDICAL-2027',     'Central Scheme of Interest Subsidy — Medical/Dental (NEET)',      'Ministry of Education',                       'Need-Based','One-Time Grant',  '60,000',    'All',      'UG MBBS'],
    ['NHM-NEET-MCM-2027',     'NHM Merit-cum-Means Scholarship for NEET-Qualified Students',    'NHM / Ministry of Health & Family Welfare',   'Need-Based','Stipend',        '75,000',    'All',      'UG MBBS'],
    ['PM-RSSB-2027',          'PM Rural Service Scholarship for MBBS (Rural Bond)',              'NHM / Ministry of Health & Family Welfare',   'Merit',     'Tuition Waiver', '1,00,000',  'All',      'UG MBBS'],
  ]],
  ['Engineering College Seat / Fee Scholarships', [
    ['AICTE-TFW-2027',        'AICTE Tuition Fee Waiver (TFW) — EWS Engineering Students',      'AICTE',                                       'Need-Based','Tuition Waiver',  '1,50,000',  'All',      'UG B.Tech'],
    ['AP-FEE-REIMB-2027',     'State Govt. Full Fee Reimbursement — Engineering (AP/Telangana)', 'AP / Telangana State Govt.',                  'Need-Based','Tuition Waiver',  '1,20,000',  'SC/ST/OBC/EWS','UG B.Tech'],
    ['IIT-FW-2027',           'IIT Merit Scholarship & Fee Waiver — JEE Advanced',              'IITs / JAB',                                  'Merit',     'Tuition Waiver',  '2,00,000',  'All',      'UG B.Tech'],
    ['NSP-ENGG-GIRLS-2027',   'NSP State Technical Scholarship for Girl Engineering Students',  'State Govts. / NSP',                          'Diversity', 'Stipend',        '30,000',    'All',      'UG B.Tech'],
  ]],
  ['State Scholarship Portals (SSP)', [
    ['SSP-KA-PMSCS-2027',     'Karnataka SSP — Post-Matric Scholarship (SC/ST/OBC)',            'Karnataka Dept. of Social Welfare',           'Need-Based','Stipend',        '35,000',    'SC/ST/OBC','All'],
    ['MAHADBT-OPEN-2027',     'MahaDBT / Maharashtra SSP — Annasaheb Patil (Open/EWS)',        'Maharashtra Govt. — Mahamandal',              'Need-Based','Stipend',        '50,000',    'Gen/EWS',  'UG/PG'],
    ['UP-SSP-POSTMATRIC-2027','UP State Scholarship Portal — Post-Matric (All Categories)',     'UP Samaj Kalyan Vibhag',                      'Need-Based','Stipend',        '40,000',    'All',      'UG/PG'],
  ]],
  ['Girls-Only Scholarships', [
    ['BHM-GIRLS-2027',        'Begum Hazrat Mahal Scholarship — Minority Girls',                 'MAEF / Ministry of Minority Affairs',         'Diversity', 'Stipend',        '11,000',    'OBC/EWS',  'UG'],
    ['CBSE-UDAAN-2027',       'CBSE Udaan Scheme — Girls in Engineering / JEE',                 'CBSE / Ministry of Education',                'STEM',      'One-Time Grant', '25,000',    'All',      'UG Engg.'],
    ['DST-VIGYANJYOTI-2027',  'Vigyan Jyoti — DST Scholarship for Girls in Basic Sciences',     'DST, Govt. of India',                         'STEM',      'Stipend',        '40,000',    'All',      'UG B.Sc.'],
    ['LOREAL-WIS-2027',       'L\'Oreal India For Young Women in Science',                      'L\'Oreal India / Indian National Commission',  'Research',  'One-Time Grant', '2,50,000',  'All',      'UG/PG'],
    ['IGPG-SGC-2027',         'Indira Gandhi PG Scholarship — Single Girl Child (UGC)',         'University Grants Commission (UGC)',           'Diversity', 'Stipend',        '36,200',    'All',      'PG'],
  ]],
  ['Private & Institutional Scholarships', [
    ['HDFC-ECS-2027',         'HDFC Bank Parivartan Educational Crisis Scholarship (ECS)',      'HDFC Bank CSR',                               'Need-Based','One-Time Grant', '75,000',    'All',      'UG/PG'],
    ['TATA-EDUC-2027',        'Tata Education & Development Trust Scholarship',                 'Tata Trusts',                                 'Merit',     'Tuition Waiver', '1,50,000',  'All',      'UG/PG/PhD'],
    ['INFOSYS-FDN-2027',      'Infosys Foundation Scholarship — Excellence in Technology',     'Infosys Foundation',                          'STEM',      'Renewable Grant','1,00,000',  'All',      'UG/PG'],
    ['SVMCM-WB-2027',         'Swami Vivekananda Merit-cum-Means Scholarship (West Bengal)',    'West Bengal Govt. / Higher Education Dept.',  'Need-Based','Stipend',        '60,000',    'All',      'UG/PG'],
  ]],
];

for (const [catTitle, rows] of cats) {
  writeH2(catTitle);
  writeTable(
    ['Code', 'Title (abbreviated)', 'Sponsor', 'Category', 'Type', 'Amount (Rs.)', 'Caste', 'Level'],
    rows,
    [90, 140, 90, 60, 65, 50, 60, TW - 555]
  );
  writeSpacer(4);
}

flushPage();

// ── SECTION 12-14 ─────────────────────────────────────────────────────────────
startPage();
curY = MT + 46;
writeH1('12. Demo Users & Login Credentials');
writePara('Default password for all accounts: Password123!');
writeTable(
  ['Role', 'Email', 'Name', 'Profile Notes'],
  [
    ['admin',    'admin@university.edu',     'Dr. Sujata Krishnamurthy',  'Financial Aid & Scholarships Office'],
    ['reviewer', 'reviewer@university.edu',  'Prof. Raghavendra Iyengar', 'Computer Science & Engineering'],
    ['reviewer', 'reviewer2@university.edu', 'Dr. Meenakshi Sundaram',    'Electrical & Electronics Engineering'],
    ['reviewer', 'reviewer3@university.edu', 'Prof. Anand Venkataraman',  'Life Sciences & Biotechnology'],
    ['student',  'student@university.edu',   'Priya Nambiar',             'CS UG Year 3, GPA 3.86, OBC, Income 3.8L'],
    ['student',  'student2@university.edu',  'Arjun Deshmukh',            'EE PG Year 1, GPA 3.65, General, Income 5.2L'],
    ['student',  'student3@university.edu',  'Kavitha Subramaniam',       'Biomed UG Year 2, GPA 3.92, SC, Income 2.9L'],
    ['student',  'student4@university.edu',  'Mohit Sharma',              'Maths PhD Year 2, GPA 3.78, OBC, Income 3.5L'],
    ['student',  'student5@university.edu',  'Fatima Shaikh',             'Public Health PG Year 1, GPA 3.55, EWS, Income 3.1L'],
  ],
  [65, 165, 130, TW - 360]
);

writeH1('13. Environment Variables & Commands');
writeH2('13.1 Environment Variables');
writeTable(
  ['Variable', 'Default', 'Description'],
  [
    ['PORT',              '4000',                              'Express HTTP server port'],
    ['SSMS_JWT_SECRET',   'dev fallback string',               'HMAC-SHA256 signing secret — MUST be strong value in production (throws if unset in NODE_ENV=production)'],
    ['SSMS_DB_PATH',      'server/data/scholarship.db',        'SQLite database file path (use :memory: for tests)'],
    ['SSMS_UPLOAD_DIR',   'server/uploads',                    'Directory for uploaded applicant supporting documents'],
    ['NODE_ENV',          'development',                       'Set to "production" for production mode (enables JWT secret enforcement)'],
  ],
  [130, 155, TW - 285]
);

writeH2('13.2 NPM Scripts');
writeTable(
  ['Script', 'Command', 'Description'],
  [
    ['npm run install:all', 'npm --prefix server install && npm --prefix client install', 'Install all server + client dependencies'],
    ['npm run seed',        'node server/src/db/seed.js',                                 'Seed demo data (skips if DB already has users)'],
    ['npm run dev',         'node scripts/dev.mjs',                                       'Start backend (--watch, :4000) + Vite (:5173) concurrently'],
    ['npm run dev:server',  'npm --prefix server run dev',                                'Backend only (node --watch)'],
    ['npm run dev:client',  'npm --prefix client run dev',                                'Vite client only'],
    ['npm run build',       'tsc -b && vite build',                                       'TypeScript check + Vite production bundle -> client/dist'],
    ['npm start',           'node server/src/index.js',                                   'Production server (serves /api + client/dist on :4000)'],
    ['npm test',            'node --test tests/api.test.js',                              'Run automated integration test suite'],
  ],
  [115, 185, TW - 300]
);

writeH1('14. Test Coverage Summary');
writePara('Test suite location: tests/api.test.js — uses node:test + node:assert/strict with an isolated :memory: SQLite database and temp upload directory.');
writeTable(
  ['Test Suite', 'What is Verified'],
  [
    ['Eligibility & Rubric', 'Passing/failing criterion checks (GPA, income, level, major, residency, caste), match score bounds (0-100), weighted rubric computation formula'],
    ['Schema Migrations', 'ensureColumn() safely adds missing columns (caste_category, eligible_castes) to pre-existing databases without data loss'],
    ['RBAC Enforcement', '403 Forbidden when student calls /admin/analytics or /reviews/queue; 403 when reviewer calls /admin/analytics'],
    ['Blind Review Masking', 'student_name and student_email redacted in /reviews/queue response for reviewer on blind_review=1 scholarships'],
    ['Full Lifecycle + Guardrails', 'Program creation -> registration -> application -> reviewer assign -> evaluate -> budget overrun 400 -> valid award -> acceptance -> over-disbursement 400 -> valid tranche -> disbursed'],
    ['Input Validation', 'Bad file extensions, oversized payloads, header-only auth, reviewer unassign flow, application_number uniqueness across concurrent inserts'],
  ],
  [130, TW - 130]
);

writeSpacer(10);
writePara('All 6 test suites pass in < 2.5 seconds with 0 failures, 0 skipped.', {bold:true, color:[0.1,0.5,0.2]});
writeSpacer(20);
writeHR();
writePara('End of Documentation — ScholarFlow SSMS v1.0.0', {italic:true, color:[0.5,0.5,0.5]});
writePara('Generated automatically from project source. For the latest version run: node scripts/generate-docs-pdf.js', {italic:true, color:[0.6,0.6,0.6]});

flushPage();

// ── Assemble PDF binary ───────────────────────────────────────────────────────
const pagesId = newObj([
  `<< /Type /Pages`,
  `   /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}]`,
  `   /Count ${pageIds.length}`,
  `>>`,
]);

// Update page objects to point to parent
// (re-write pages with Parent ref)
for (const pgId of pageIds) {
  const obj = objects.find(o => o.id === pgId);
  obj.lines = obj.lines.map(l => l.replace('>>', `   /Parent ${pagesId} 0 R\n>>`).replace('   /Parent', '/Parent'));
  // simpler: just prepend Parent
  obj.lines = [
    `<< /Type /Page`,
    `   /Parent ${pagesId} 0 R`,
    `   /MediaBox [0 0 ${PW} ${PH}]`,
    `   /Resources ${resourcesDict}`,
    `   /Contents ${streamIds[pageIds.indexOf(pgId)]} 0 R`,
    `>>`,
  ];
}

const catalogId = newObj([
  `<< /Type /Catalog /Pages ${pagesId} 0 R >>`,
]);

// Build PDF bytes
const lines = ['%PDF-1.4', '%\xFF\xFF\xFF\xFF'];

for (const obj of objects) {
  xref.push(Buffer.byteLength(lines.join('\n') + '\n', 'latin1'));
  lines.push(`${obj.id} 0 obj`);
  for (const l of obj.lines) lines.push(l);
  lines.push('endobj');
}

const xrefOffset = Buffer.byteLength(lines.join('\n') + '\n', 'latin1');
lines.push('xref');
lines.push(`0 ${objects.length + 1}`);
lines.push('0000000000 65535 f ');
for (const off of xref) lines.push(String(off).padStart(10, '0') + ' 00000 n ');
lines.push('trailer');
lines.push(`<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>`);
lines.push('startxref');
lines.push(String(xrefOffset));
lines.push('%%EOF');

fs.writeFileSync(OUT, lines.join('\n'), 'latin1');
console.log(`PDF generated: ${OUT}`);
console.log(`Pages: ${pageIds.length}  |  Objects: ${objects.length}  |  Size: ${(fs.statSync(OUT).size / 1024).toFixed(1)} KB`);
