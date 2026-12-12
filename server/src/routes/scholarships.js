import express from 'express';
import { evaluateEligibility } from '../services/eligibility.js';
import { recordAudit } from '../services/audit.js';
import {
  CASTE_CATEGORIES,
  FUNDING_TYPES,
  SCHOLARSHIP_CATEGORIES,
  SCHOLARSHIP_STATUSES,
  formatINR,
  isNonEmptyStringArray,
  isPlainObject,
} from '../utils/format.js';

function validateEligibleCastes(value) {
  if (!Array.isArray(value) || value.length === 0) return false;
  return value.every((c) => c === 'All' || CASTE_CATEGORIES.includes(c));
}

function parseJson(raw, fallback) {
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function formatScholarshipRow(db, row, studentProfile = null, userId = null) {
  const stats = db
    .prepare(
      `SELECT
         COUNT(CASE WHEN status IN ('submitted','under_review','shortlisted','awarded','accepted','waitlisted') THEN 1 END) AS active_applications,
         COUNT(CASE WHEN status IN ('awarded','accepted') THEN 1 END) AS awarded_count,
         COALESCE(SUM(CASE WHEN status IN ('awarded','accepted') THEN COALESCE(award_amount_offered, 0) ELSE 0 END), 0) AS allocated_amount
       FROM applications
       WHERE scholarship_id = ?`
    )
    .get(row.id);

  const formatted = {
    ...row,
    blind_review: Boolean(row.blind_review),
    eligible_levels: parseJson(row.eligible_levels, []),
    eligible_majors: parseJson(row.eligible_majors, []),
    eligible_residency: parseJson(row.eligible_residency, []),
    eligible_castes: parseJson(row.eligible_castes, ['All']),
    required_documents: parseJson(row.required_documents, []),
    rubric_weights: parseJson(row.rubric_weights, {}),
    active_applications: stats?.active_applications ?? 0,
    awarded_count: stats?.awarded_count ?? 0,
    allocated_amount: stats?.allocated_amount ?? 0,
    remaining_pool: Math.max(0, row.total_fund_pool - (stats?.allocated_amount ?? 0)),
  };

  if (studentProfile) {
    formatted.eligibility = evaluateEligibility(row, studentProfile);
  }

  if (userId) {
    const bookmark = db
      .prepare('SELECT 1 FROM bookmarks WHERE user_id = ? AND scholarship_id = ?')
      .get(userId, row.id);
    formatted.is_bookmarked = Boolean(bookmark);

    const app = db
      .prepare('SELECT id, application_number, status FROM applications WHERE scholarship_id = ? AND student_id = ?')
      .get(row.id, userId);
    formatted.my_application = app || null;
  }

  return formatted;
}

export function createScholarshipsRouter(db, { requireRole }) {
  const router = express.Router();

  router.get('/', (req, res) => {
    const { search = '', category = '', funding_type = '', status = '', eligible_only = '', bookmarked_only = '' } = req.query;
    const isAdmin = req.user?.role === 'admin';

    let sql = 'SELECT * FROM scholarships WHERE 1=1';
    const params = [];

    if (!isAdmin) {
      sql += " AND status IN ('open', 'closed')";
    } else if (status) {
      sql += ' AND status = ?';
      params.push(status);
    }

    if (category) {
      sql += ' AND category = ?';
      params.push(category);
    }

    if (funding_type) {
      sql += ' AND funding_type = ?';
      params.push(funding_type);
    }

    if (search) {
      sql += ' AND (title LIKE ? OR sponsor LIKE ? OR code LIKE ? OR description LIKE ?)';
      const term = `%${search}%`;
      params.push(term, term, term, term);
    }

    sql += " ORDER BY CASE WHEN status = 'open' THEN 0 ELSE 1 END, deadline ASC, id DESC";
    const rows = db.prepare(sql).all(...params);

    const studentProfile =
      req.user?.role === 'student'
        ? db.prepare('SELECT * FROM student_profiles WHERE user_id = ?').get(req.user.id)
        : null;

    let items = rows.map((row) => formatScholarshipRow(db, row, studentProfile, req.user?.id));

    if (eligible_only === 'true' && studentProfile) {
      items = items.filter((item) => item.eligibility?.eligible);
    }

    if (bookmarked_only === 'true' && req.user) {
      items = items.filter((item) => item.is_bookmarked);
    }

    res.json({ scholarships: items });
  });

  router.get('/:id', (req, res) => {
    const row = db.prepare('SELECT * FROM scholarships WHERE id = ?').get(req.params.id);
    if (!row) {
      return res.status(404).json({ error: 'Scholarship not found.' });
    }
    if (req.user?.role !== 'admin' && !['open', 'closed'].includes(row.status)) {
      return res.status(404).json({ error: 'Scholarship not available.' });
    }
    const studentProfile =
      req.user?.role === 'student'
        ? db.prepare('SELECT * FROM student_profiles WHERE user_id = ?').get(req.user.id)
        : null;

    res.json({ scholarship: formatScholarshipRow(db, row, studentProfile, req.user?.id) });
  });

  router.post('/', requireRole('admin'), (req, res) => {
    const body = req.body || {};
    const {
      code,
      title,
      sponsor,
      category,
      funding_type,
      award_amount,
      total_fund_pool,
      max_recipients,
      min_gpa = 0,
      max_income = null,
      eligible_levels = ['Undergraduate', 'Graduate'],
      eligible_majors = ['All'],
      eligible_residency = ['Domestic', 'International', 'Permanent Resident'],
      eligible_castes = ['All'],
      required_documents = ['Academic Transcript', 'Statement of Purpose'],
      rubric_weights = { academic: 35, financial_need: 30, essay: 20, recommendations: 15 },
      blind_review = false,
      renewable_terms = '',
      description,
      deadline,
      status = 'open',
    } = body;

    if (!title || !sponsor || !category || !funding_type || award_amount === undefined || total_fund_pool === undefined || max_recipients === undefined || !description || !deadline) {
      return res.status(400).json({ error: 'Missing required scholarship fields.' });
    }
    if (!SCHOLARSHIP_CATEGORIES.includes(category)) {
      return res.status(400).json({ error: 'Invalid scholarship category.' });
    }
    if (!FUNDING_TYPES.includes(funding_type)) {
      return res.status(400).json({ error: 'Invalid funding type.' });
    }
    if (!SCHOLARSHIP_STATUSES.includes(status)) {
      return res.status(400).json({ error: 'Invalid scholarship status.' });
    }

    const numAward = Number(award_amount);
    const numPool = Number(total_fund_pool);
    const numRecip = Number(max_recipients);
    const numMinGpa = Number(min_gpa);
    if (!Number.isFinite(numAward) || numAward <= 0 || !Number.isFinite(numPool) || numPool <= 0 || !Number.isInteger(numRecip) || numRecip <= 0) {
      return res.status(400).json({ error: 'Award amount, fund pool, and max recipients must be positive numbers.' });
    }
    if (numPool < numAward) {
      return res.status(400).json({ error: 'Total fund pool must be at least the single award amount.' });
    }
    if (!Number.isFinite(numMinGpa) || numMinGpa < 0 || numMinGpa > 4.0) {
      return res.status(400).json({ error: 'Minimum GPA must be between 0.0 and 4.0.' });
    }
    if (max_income !== '' && max_income !== null && max_income !== undefined) {
      const numIncome = Number(max_income);
      if (!Number.isFinite(numIncome) || numIncome < 0) {
        return res.status(400).json({ error: 'Max income must be a non-negative number.' });
      }
    }
    if (!isNonEmptyStringArray(eligible_levels) || !isNonEmptyStringArray(eligible_majors) || !isNonEmptyStringArray(eligible_residency) || !isNonEmptyStringArray(required_documents)) {
      return res.status(400).json({ error: 'Eligibility lists and required documents must be non-empty string arrays.' });
    }
    if (!isPlainObject(rubric_weights)) {
      return res.status(400).json({ error: 'Rubric weights must be an object.' });
    }
    if (!validateEligibleCastes(eligible_castes)) {
      return res.status(400).json({ error: 'Invalid eligible caste categories.' });
    }

    const generatedCode =
      code && String(code).trim()
        ? String(code).trim().toUpperCase()
        : `SCH-${category.slice(0, 4).toUpperCase()}-${Date.now().toString().slice(-4)}`;

    try {
      const result = db
        .prepare(
          `INSERT INTO scholarships (
            code, title, sponsor, category, funding_type, award_amount, total_fund_pool,
            max_recipients, min_gpa, max_income, eligible_levels, eligible_majors,
            eligible_residency, eligible_castes, required_documents, rubric_weights, blind_review,
            renewable_terms, description, deadline, status, created_by
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          generatedCode,
          String(title).trim(),
          String(sponsor).trim(),
          category,
          funding_type,
          Number(award_amount),
          Number(total_fund_pool),
          Number(max_recipients),
          Number(min_gpa),
          max_income === '' || max_income === null ? null : Number(max_income),
          JSON.stringify(eligible_levels),
          JSON.stringify(eligible_majors),
          JSON.stringify(eligible_residency),
          JSON.stringify(eligible_castes),
          JSON.stringify(required_documents),
          JSON.stringify(rubric_weights),
          blind_review ? 1 : 0,
          String(renewable_terms || ''),
          String(description).trim(),
          deadline,
          status,
          req.user.id
        );

      const newId = Number(result.lastInsertRowid);
      recordAudit(db, {
        actor: req.user,
        action: 'SCHOLARSHIP_CREATED',
        entityType: 'scholarship',
        entityId: newId,
        details: { code: generatedCode, title, award_amount, total_fund_pool },
      });

      const created = db.prepare('SELECT * FROM scholarships WHERE id = ?').get(newId);
      res.status(201).json({ scholarship: formatScholarshipRow(db, created) });
    } catch (err) {
      res.status(400).json({ error: err.message || 'Failed to create scholarship.' });
    }
  });

  router.put('/:id', requireRole('admin'), (req, res) => {
    const existing = db.prepare('SELECT * FROM scholarships WHERE id = ?').get(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Scholarship not found.' });
    }

    const body = req.body || {};
    const nextAwardAmount = body.award_amount !== undefined ? Number(body.award_amount) : existing.award_amount;
    const nextPool = body.total_fund_pool !== undefined ? Number(body.total_fund_pool) : existing.total_fund_pool;
    const nextMaxRecip = body.max_recipients !== undefined ? Number(body.max_recipients) : existing.max_recipients;
    const nextMinGpa = body.min_gpa !== undefined ? Number(body.min_gpa) : existing.min_gpa;

    if (body.category !== undefined && !SCHOLARSHIP_CATEGORIES.includes(body.category)) {
      return res.status(400).json({ error: 'Invalid scholarship category.' });
    }
    if (body.funding_type !== undefined && !FUNDING_TYPES.includes(body.funding_type)) {
      return res.status(400).json({ error: 'Invalid funding type.' });
    }
    if (body.status !== undefined && !SCHOLARSHIP_STATUSES.includes(body.status)) {
      return res.status(400).json({ error: 'Invalid scholarship status.' });
    }
    if (!Number.isFinite(nextAwardAmount) || nextAwardAmount <= 0 || !Number.isFinite(nextPool) || nextPool <= 0 || !Number.isInteger(nextMaxRecip) || nextMaxRecip <= 0) {
      return res.status(400).json({ error: 'Award amount, fund pool, and max recipients must be positive numbers.' });
    }
    if (!Number.isFinite(nextMinGpa) || nextMinGpa < 0 || nextMinGpa > 4.0) {
      return res.status(400).json({ error: 'Minimum GPA must be between 0.0 and 4.0.' });
    }
    if (nextPool < nextAwardAmount) {
      return res.status(400).json({ error: 'Total fund pool must be at least the single award amount.' });
    }
    if (body.max_income !== undefined && body.max_income !== '' && body.max_income !== null) {
      const nextIncome = Number(body.max_income);
      if (!Number.isFinite(nextIncome) || nextIncome < 0) {
        return res.status(400).json({ error: 'Max income must be a non-negative number.' });
      }
    }
    if (
      (body.eligible_levels !== undefined && !isNonEmptyStringArray(body.eligible_levels)) ||
      (body.eligible_majors !== undefined && !isNonEmptyStringArray(body.eligible_majors)) ||
      (body.eligible_residency !== undefined && !isNonEmptyStringArray(body.eligible_residency)) ||
      (body.required_documents !== undefined && !isNonEmptyStringArray(body.required_documents))
    ) {
      return res.status(400).json({ error: 'Eligibility lists and required documents must be non-empty string arrays.' });
    }
    if (body.rubric_weights !== undefined && !isPlainObject(body.rubric_weights)) {
      return res.status(400).json({ error: 'Rubric weights must be an object.' });
    }

    const currentStats = db
      .prepare(
        `SELECT
           COUNT(CASE WHEN status IN ('awarded','accepted') THEN 1 END) AS awarded_count,
           COALESCE(SUM(CASE WHEN status IN ('awarded','accepted') THEN COALESCE(award_amount_offered, 0) ELSE 0 END), 0) AS allocated_amount
         FROM applications WHERE scholarship_id = ?`
      )
      .get(existing.id);

    if (nextPool < (currentStats?.allocated_amount ?? 0)) {
      return res.status(400).json({
        error: `Cannot reduce total fund pool below already allocated funds (${formatINR(currentStats?.allocated_amount ?? 0)}).`,
      });
    }
    if (nextMaxRecip < (currentStats?.awarded_count ?? 0)) {
      return res.status(400).json({
        error: `Cannot reduce max recipients below current awarded count (${currentStats?.awarded_count ?? 0}).`,
      });
    }
    if (body.eligible_castes !== undefined && !validateEligibleCastes(body.eligible_castes)) {
      return res.status(400).json({ error: 'Invalid eligible caste categories.' });
    }

    try {
      db.prepare(
        `UPDATE scholarships SET
          title = COALESCE(?, title),
          sponsor = COALESCE(?, sponsor),
          category = COALESCE(?, category),
          funding_type = COALESCE(?, funding_type),
          award_amount = COALESCE(?, award_amount),
          total_fund_pool = COALESCE(?, total_fund_pool),
          max_recipients = COALESCE(?, max_recipients),
          min_gpa = COALESCE(?, min_gpa),
          max_income = ?,
          eligible_levels = COALESCE(?, eligible_levels),
          eligible_majors = COALESCE(?, eligible_majors),
          eligible_residency = COALESCE(?, eligible_residency),
          eligible_castes = COALESCE(?, eligible_castes),
          required_documents = COALESCE(?, required_documents),
          rubric_weights = COALESCE(?, rubric_weights),
          blind_review = COALESCE(?, blind_review),
          renewable_terms = COALESCE(?, renewable_terms),
          description = COALESCE(?, description),
          deadline = COALESCE(?, deadline),
          status = COALESCE(?, status)
        WHERE id = ?`
      ).run(
        body.title ?? null,
        body.sponsor ?? null,
        body.category ?? null,
        body.funding_type ?? null,
        body.award_amount !== undefined ? Number(body.award_amount) : null,
        body.total_fund_pool !== undefined ? Number(body.total_fund_pool) : null,
        body.max_recipients !== undefined ? Number(body.max_recipients) : null,
        body.min_gpa !== undefined ? Number(body.min_gpa) : null,
        body.max_income === undefined
          ? existing.max_income
          : body.max_income === '' || body.max_income === null
            ? null
            : Number(body.max_income),
        body.eligible_levels ? JSON.stringify(body.eligible_levels) : null,
        body.eligible_majors ? JSON.stringify(body.eligible_majors) : null,
        body.eligible_residency ? JSON.stringify(body.eligible_residency) : null,
        body.eligible_castes ? JSON.stringify(body.eligible_castes) : null,
        body.required_documents ? JSON.stringify(body.required_documents) : null,
        body.rubric_weights ? JSON.stringify(body.rubric_weights) : null,
        body.blind_review !== undefined ? (body.blind_review ? 1 : 0) : null,
        body.renewable_terms ?? null,
        body.description ?? null,
        body.deadline ?? null,
        body.status ?? null,
        req.params.id
      );

      recordAudit(db, {
        actor: req.user,
        action: 'SCHOLARSHIP_UPDATED',
        entityType: 'scholarship',
        entityId: req.params.id,
        details: { status: body.status ?? existing.status },
      });

      const updated = db.prepare('SELECT * FROM scholarships WHERE id = ?').get(req.params.id);
      res.json({ scholarship: formatScholarshipRow(db, updated) });
    } catch (err) {
      res.status(400).json({ error: err.message || 'Failed to update scholarship.' });
    }
  });

  router.post('/:id/bookmark', requireRole('student'), (req, res) => {
    const scholarship = db.prepare('SELECT id FROM scholarships WHERE id = ?').get(req.params.id);
    if (!scholarship) {
      return res.status(404).json({ error: 'Scholarship not found.' });
    }
    const existing = db
      .prepare('SELECT 1 FROM bookmarks WHERE user_id = ? AND scholarship_id = ?')
      .get(req.user.id, req.params.id);

    if (existing) {
      db.prepare('DELETE FROM bookmarks WHERE user_id = ? AND scholarship_id = ?').run(req.user.id, req.params.id);
      return res.json({ bookmarked: false });
    }

    db.prepare('INSERT INTO bookmarks (user_id, scholarship_id) VALUES (?, ?)').run(req.user.id, req.params.id);
    res.json({ bookmarked: true });
  });

  return router;
}
