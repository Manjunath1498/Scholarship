import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createApp } from '../server/src/index.js';
import { initializeSchema } from '../server/src/db/database.js';
import { evaluateEligibility, computeWeightedScore } from '../server/src/services/eligibility.js';

describe('ScholarFlow SSMS Integration & Unit Tests', () => {
  let server;
  let baseUrl;
  let tempDir;
  let dbInstance;

  before(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ssms-test-'));
    const dbPath = path.join(tempDir, 'test.db');
    process.env.SSMS_UPLOAD_DIR = path.join(tempDir, 'uploads');

    const { app, db } = createApp({ dbPath, autoSeed: true });
    dbInstance = db;
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}/api`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    dbInstance.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  async function api(route, { method = 'GET', token, body } = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`${baseUrl}${route}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = await res.json();
    return { status: res.status, data };
  }

  it('evaluates eligibility rules including caste category and weighted rubric scores accurately', () => {
    const scholarship = {
      min_gpa: 3.5,
      max_income: 500000,
      eligible_levels: '["Undergraduate"]',
      eligible_majors: '["Computer Science","Data Science"]',
      eligible_residency: '["Domestic"]',
      eligible_castes: '["OBC","SC","ST"]',
      rubric_weights: '{"academic":40,"financial_need":30,"essay":20,"recommendations":10}',
    };

    const passing = evaluateEligibility(scholarship, {
      gpa: 3.85,
      household_income: 350000,
      academic_level: 'Undergraduate',
      major: 'Computer Science',
      residency_status: 'Domestic',
      caste_category: 'OBC',
    });
    assert.equal(passing.eligible, true);
    assert.ok(passing.score >= 70 && passing.score <= 100);
    const incomeCheck = passing.checks.find((c) => c.criterion === 'Household Income Cap');
    assert.match(incomeCheck.detail, /₹/);

    const failing = evaluateEligibility(scholarship, {
      gpa: 3.2,
      household_income: 600000,
      academic_level: 'Graduate',
      major: 'History',
      residency_status: 'International',
      caste_category: 'General',
    });
    assert.equal(failing.eligible, false);
    assert.equal(failing.checks.filter((c) => !c.passed).length, 6);

    const weighted = computeWeightedScore(
      { academic_score: 90, financial_need_score: 80, essay_score: 85, recommendation_score: 100 },
      scholarship.rubric_weights
    );
    assert.equal(weighted, 87);
  });

  it('migrates legacy database tables safely without conflicts', () => {
    const legacyDb = new DatabaseSync(':memory:');
    legacyDb.exec(`
      CREATE TABLE users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL,
        full_name TEXT NOT NULL,
        department TEXT NOT NULL DEFAULT '',
        phone TEXT NOT NULL DEFAULT '',
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE TABLE student_profiles (
        user_id INTEGER PRIMARY KEY,
        student_code TEXT UNIQUE NOT NULL,
        major TEXT NOT NULL DEFAULT '',
        academic_level TEXT NOT NULL DEFAULT 'Undergraduate',
        year_of_study INTEGER NOT NULL DEFAULT 1,
        gpa REAL NOT NULL DEFAULT 0.0,
        household_income INTEGER NOT NULL DEFAULT 0,
        residency_status TEXT NOT NULL DEFAULT 'Domestic',
        enrollment_status TEXT NOT NULL DEFAULT 'Full-Time',
        financial_need_summary TEXT NOT NULL DEFAULT '',
        achievements TEXT NOT NULL DEFAULT '',
        bank_account_last4 TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE TABLE scholarships (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        code TEXT UNIQUE NOT NULL,
        title TEXT NOT NULL,
        sponsor TEXT NOT NULL,
        category TEXT NOT NULL,
        funding_type TEXT NOT NULL,
        award_amount INTEGER NOT NULL,
        total_fund_pool INTEGER NOT NULL,
        max_recipients INTEGER NOT NULL,
        min_gpa REAL NOT NULL DEFAULT 0.0,
        max_income INTEGER,
        eligible_levels TEXT NOT NULL DEFAULT '["Undergraduate"]',
        eligible_majors TEXT NOT NULL DEFAULT '["All"]',
        eligible_residency TEXT NOT NULL DEFAULT '["Domestic"]',
        required_documents TEXT NOT NULL DEFAULT '[]',
        rubric_weights TEXT NOT NULL DEFAULT '{}',
        blind_review INTEGER NOT NULL DEFAULT 0,
        renewable_terms TEXT NOT NULL DEFAULT '',
        description TEXT NOT NULL,
        deadline TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'open',
        created_by INTEGER,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE TABLE applications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        application_number TEXT UNIQUE NOT NULL,
        scholarship_id INTEGER NOT NULL,
        student_id INTEGER NOT NULL,
        status TEXT NOT NULL DEFAULT 'draft',
        statement_of_purpose TEXT NOT NULL DEFAULT '',
        need_justification TEXT NOT NULL DEFAULT '',
        gpa_at_submission REAL,
        income_at_submission INTEGER,
        eligibility_score INTEGER NOT NULL DEFAULT 0,
        eligibility_snapshot TEXT NOT NULL DEFAULT '{}',
        assigned_reviewer_id INTEGER,
        award_amount_offered INTEGER,
        decision_notes TEXT NOT NULL DEFAULT '',
        submitted_at TEXT,
        decided_at TEXT,
        accepted_at TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
    `);
    initializeSchema(legacyDb);
    const profCols = legacyDb.prepare('PRAGMA table_info(student_profiles)').all().map((c) => c.name);
    const schCols = legacyDb.prepare('PRAGMA table_info(scholarships)').all().map((c) => c.name);
    const appCols = legacyDb.prepare('PRAGMA table_info(applications)').all().map((c) => c.name);
    assert.ok(profCols.includes('caste_category'));
    assert.ok(schCols.includes('eligible_castes'));
    assert.ok(appCols.includes('caste_at_submission'));
    legacyDb.close();
  });

  it('enforces RBAC across student, reviewer, and admin roles', async () => {
    const studentLogin = await api('/auth/login', {
      method: 'POST',
      body: { email: 'student@university.edu', password: 'Password123!' },
    });
    assert.equal(studentLogin.status, 200);
    const studentToken = studentLogin.data.token;

    const adminForbidden = await api('/admin/analytics', { token: studentToken });
    assert.equal(adminForbidden.status, 403);

    const reviewForbidden = await api('/reviews/queue', { token: studentToken });
    assert.equal(reviewForbidden.status, 403);

    const reviewerLogin = await api('/auth/login', {
      method: 'POST',
      body: { email: 'reviewer@university.edu', password: 'Password123!' },
    });
    assert.equal(reviewerLogin.status, 200);
    const reviewerAdminForbidden = await api('/admin/analytics', { token: reviewerLogin.data.token });
    assert.equal(reviewerAdminForbidden.status, 403);
  });

  it('masks applicant identity on blind-review scholarships for reviewers', async () => {
    const reviewerLogin = await api('/auth/login', {
      method: 'POST',
      body: { email: 'reviewer@university.edu', password: 'Password123!' },
    });
    const queueRes = await api('/reviews/queue', { token: reviewerLogin.data.token });
    assert.equal(queueRes.status, 200);

    const blindApp = queueRes.data.queue.find((q) => q.blind_review === true);
    assert.ok(blindApp, 'Expected at least one blind-review application in reviewer queue');
    assert.match(blindApp.student_name, /^Anonymous Applicant/);
    assert.equal(blindApp.student_email, 'Redacted (Blind Review)');
    if (blindApp.documents.length > 0) {
      assert.match(blindApp.documents[0].original_name, /\(Redacted\)$/);
    }

    // Verify GET /api/applications also enforces blind-review masking for reviewers
    const appsRes = await api('/applications', { token: reviewerLogin.data.token });
    assert.equal(appsRes.status, 200);
    const blindViaApps = appsRes.data.applications.find((a) => a.id === blindApp.id);
    assert.ok(blindViaApps, 'Expected blind-review application in /applications');
    assert.match(blindViaApps.student_name, /^Anonymous Applicant/);
    assert.equal(blindViaApps.student_email, 'Redacted (Blind Review)');
    if (blindViaApps.documents.length > 0) {
      assert.match(blindViaApps.documents[0].original_name, /\(Redacted\)$/);
    }
  });

  it('runs full scholarship lifecycle with budget and disbursement guardrails', async () => {
    const adminLogin = await api('/auth/login', {
      method: 'POST',
      body: { email: 'admin@university.edu', password: 'Password123!' },
    });
    const adminToken = adminLogin.data.token;

    // 1. Admin creates a tight-budget scholarship (₹50,000 pool, ₹50,000 award, max 1 recipient) for SC/OBC
    const createSch = await api('/scholarships', {
      method: 'POST',
      token: adminToken,
      body: {
        title: 'Quantum Computing Research Prize',
        sponsor: 'Quantum Institute',
        category: 'STEM',
        funding_type: 'One-Time Grant',
        award_amount: 50000,
        total_fund_pool: 50000,
        max_recipients: 1,
        min_gpa: 3.5,
        eligible_levels: ['Undergraduate'],
        eligible_majors: ['Computer Science'],
        eligible_castes: ['SC', 'OBC'],
        deadline: '2027-06-01',
        description: 'Supports undergraduate quantum algorithms research.',
      },
    });
    assert.equal(createSch.status, 201);
    assert.deepEqual(createSch.data.scholarship.eligible_castes, ['SC', 'OBC']);
    const schId = createSch.data.scholarship.id;

    // 2. Register a new student with caste_category and apply (draft -> update caste -> submit)
    const regStudent = await api('/auth/register', {
      method: 'POST',
      body: {
        email: 'new.quantum@university.edu',
        password: 'Password123!',
        full_name: 'Aria Quantum',
        major: 'Computer Science',
        academic_level: 'Undergraduate',
        gpa: 3.9,
        household_income: 400000,
        residency_status: 'Domestic',
        caste_category: 'General',
      },
    });
    assert.equal(regStudent.status, 201);
    assert.equal(regStudent.data.profile.caste_category, 'General');
    const studentToken = regStudent.data.token;

    // Invalid caste category during application must be rejected
    const invalidCasteApp = await api('/applications', {
      method: 'POST',
      token: studentToken,
      body: {
        scholarship_id: schId,
        statement_of_purpose: 'I am researching variational quantum eigensolvers for molecular simulation.',
        caste_category: 'InvalidCategory',
        submit: false,
      },
    });
    assert.equal(invalidCasteApp.status, 400);

    // Save draft first, then update with OBC caste category and submit
    const draftApp = await api('/applications', {
      method: 'POST',
      token: studentToken,
      body: {
        scholarship_id: schId,
        statement_of_purpose: 'Draft statement of purpose for quantum computing.',
        caste_category: 'General',
        submit: false,
      },
    });
    assert.equal(draftApp.status, 201);
    const appId = draftApp.data.application.id;
    assert.equal(draftApp.data.application.caste_at_submission, 'General');

    const submitApp = await api(`/applications/${appId}`, {
      method: 'PUT',
      token: studentToken,
      body: {
        statement_of_purpose: 'I am researching variational quantum eigensolvers for molecular simulation.',
        caste_category: 'OBC',
        submit: true,
      },
    });
    assert.equal(submitApp.status, 200);
    assert.equal(submitApp.data.application.caste_at_submission, 'OBC');
    assert.equal(submitApp.data.application.eligibility_score >= 70, true);

    // 3. Admin assigns reviewer & reviewer scores it
    const revLogin = await api('/auth/login', {
      method: 'POST',
      body: { email: 'reviewer@university.edu', password: 'Password123!' },
    });
    const revId = revLogin.data.user.id;

    const assignRes = await api(`/reviews/${appId}/assign`, {
      method: 'POST',
      token: adminToken,
      body: { reviewer_id: revId },
    });
    assert.equal(assignRes.status, 200);

    const evalRes = await api(`/reviews/${appId}/evaluate`, {
      method: 'POST',
      token: revLogin.data.token,
      body: {
        academic_score: 96,
        financial_need_score: 85,
        essay_score: 94,
        recommendation_score: 90,
        recommendation: 'recommend_award',
        comments: 'Exceptional quantum algorithms research.',
      },
    });
    assert.equal(evalRes.status, 200);
    assert.ok(evalRes.data.review.weighted_score > 90);

    // 4. Budget guardrail check: awarding ₹60,000 when pool is ₹50,000 must fail with INR message
    const overBudget = await api(`/admin/applications/${appId}/decision`, {
      method: 'POST',
      token: adminToken,
      body: { status: 'awarded', award_amount_offered: 60000 },
    });
    assert.equal(overBudget.status, 400);
    assert.match(overBudget.data.error, /Budget pool exceeded.*₹50,000/);

    // 5. Valid award within ₹50,000 pool succeeds
    const validAward = await api(`/admin/applications/${appId}/decision`, {
      method: 'POST',
      token: adminToken,
      body: { status: 'awarded', award_amount_offered: 50000, decision_notes: 'Top finalist' },
    });
    assert.equal(validAward.status, 200);
    assert.equal(validAward.data.application.status, 'awarded');

    // 6. Student accepts the award
    const acceptRes = await api(`/applications/${appId}/respond`, {
      method: 'POST',
      token: studentToken,
      body: { decision: 'accept' },
    });
    assert.equal(acceptRes.status, 200);
    assert.equal(acceptRes.data.status, 'accepted');

    // 7. Disbursement guardrail: scheduling ₹55,000 on a ₹50,000 award must fail with INR message
    const overDisb = await api('/disbursements', {
      method: 'POST',
      token: adminToken,
      body: {
        application_id: appId,
        tranche_label: 'Full Tranche',
        amount: 55000,
        scheduled_date: '2027-02-01',
      },
    });
    assert.equal(overDisb.status, 400);
    assert.match(overDisb.data.error, /₹50,000/);

    // 8. Valid disbursement scheduled & marked disbursed
    const validDisb = await api('/disbursements', {
      method: 'POST',
      token: adminToken,
      body: {
        application_id: appId,
        tranche_label: 'Spring 2027 Full Award',
        amount: 50000,
        scheduled_date: '2027-02-01',
      },
    });
    assert.equal(validDisb.status, 201);
    const disbId = validDisb.data.disbursement.id;

    const markDisbursed = await api(`/disbursements/${disbId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'disbursed' },
    });
    assert.equal(markDisbursed.status, 200);
    assert.equal(markDisbursed.data.disbursement.status, 'disbursed');

    // 9. Regression guards: cannot reduce pool below allocated funds or evaluate accepted application
    const shrinkPool = await api(`/scholarships/${schId}`, {
      method: 'PUT',
      token: adminToken,
      body: { total_fund_pool: 30000, award_amount: 30000 },
    });
    assert.equal(shrinkPool.status, 400);
    assert.match(shrinkPool.data.error, /₹50,000/);

    const lateEval = await api(`/reviews/${appId}/evaluate`, {
      method: 'POST',
      token: revLogin.data.token,
      body: {
        academic_score: 50,
        financial_need_score: 50,
        essay_score: 50,
        recommendation_score: 50,
        recommendation: 'waitlist',
      },
    });
    assert.equal(lateEval.status, 400);
  });

  it('validates bad inputs, upload extensions, header-only auth, reviewer unassign, and app number uniqueness', async () => {
    const adminLogin = await api('/auth/login', {
      method: 'POST',
      body: { email: 'admin@university.edu', password: 'Password123!' },
    });
    const adminToken = adminLogin.data.token;

    const studentLogin = await api('/auth/login', {
      method: 'POST',
      body: { email: 'student@university.edu', password: 'Password123!' },
    });
    const studentToken = studentLogin.data.token;

    // 1. Reject NaN / invalid numbers & enums cleanly with 400
    const badProfile = await api('/auth/profile', {
      method: 'PUT',
      token: studentToken,
      body: { household_income: 'not-a-number' },
    });
    assert.equal(badProfile.status, 400);

    const badScholarship = await api('/scholarships', {
      method: 'POST',
      token: adminToken,
      body: {
        title: 'Bad Award',
        sponsor: 'Test',
        category: 'Merit',
        funding_type: 'Stipend',
        award_amount: 'abc',
        total_fund_pool: 10000,
        max_recipients: 1,
        deadline: '2027-05-01',
        description: 'Invalid award amount test',
      },
    });
    assert.equal(badScholarship.status, 400);

    // 2. Reject mismatched upload extension even with application/pdf MIME
    const formData = new FormData();
    formData.append('doc_type', 'Academic Transcript');
    formData.append('file', new Blob(['<html>bad</html>'], { type: 'application/pdf' }), 'spoofed.html');
    const badUpload = await fetch(`${baseUrl}/applications/3/documents`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: formData,
    });
    assert.equal(badUpload.status, 400);

    // 3. Query-string ?token= must NOT authenticate document download; Bearer header must work
    const queryDl = await fetch(`${baseUrl}/applications/1/documents/1/download?token=${encodeURIComponent(studentToken)}`);
    assert.equal(queryDl.status, 401);

    const headerDl = await fetch(`${baseUrl}/applications/1/documents/1/download`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.equal(headerDl.status, 200);

    // 4. Reviewer unassign moves under_review without reviews back to submitted
    const revLogin = await api('/auth/login', {
      method: 'POST',
      body: { email: 'reviewer@university.edu', password: 'Password123!' },
    });
    const unassignRes = await api('/reviews/2/assign', {
      method: 'POST',
      token: adminToken,
      body: { reviewer_id: null },
    });
    assert.equal(unassignRes.status, 200);
    assert.equal(unassignRes.data.assigned_reviewer_id, null);
    assert.equal(unassignRes.data.status, 'submitted');

    // Re-assign back to reviewer so state remains consistent
    const reassignRes = await api('/reviews/2/assign', {
      method: 'POST',
      token: adminToken,
      body: { reviewer_id: revLogin.data.user.id },
    });
    assert.equal(reassignRes.status, 200);

    // 5. Application number remains unique even if a prior row is deleted
    dbInstance.prepare('DELETE FROM applications WHERE id = 3').run();
    const newDraft = await api('/applications', {
      method: 'POST',
      token: studentToken,
      body: {
        scholarship_id: 5,
        statement_of_purpose: 'Recreated draft after deletion.',
        submit: false,
      },
    });
    assert.equal(newDraft.status, 201);
    assert.ok(newDraft.data.application.application_number);
  });
});
