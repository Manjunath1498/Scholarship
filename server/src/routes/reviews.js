import express from 'express';
import { computeWeightedScore } from '../services/eligibility.js';
import { recordAudit, createNotification } from '../services/audit.js';

export function createReviewsRouter(db, { requireRole }) {
  const router = express.Router();

  // Reviewer queue (supports blind review masking when scholarship.blind_review = 1)
  router.get('/queue', requireRole('reviewer', 'admin'), (req, res) => {
    const isReviewer = req.user.role === 'reviewer';
    let sql = `
      SELECT a.*,
             s.title AS scholarship_title, s.code AS scholarship_code, s.rubric_weights, s.blind_review,
             s.award_amount AS scholarship_award_amount, s.required_documents,
             u.full_name AS student_name, u.email AS student_email, u.department AS student_department,
             sp.student_code, sp.major, sp.academic_level, sp.gpa, sp.household_income,
             sp.residency_status, sp.caste_category, sp.achievements, sp.financial_need_summary
      FROM applications a
      JOIN scholarships s ON s.id = a.scholarship_id
      JOIN users u ON u.id = a.student_id
      LEFT JOIN student_profiles sp ON sp.user_id = a.student_id
      WHERE a.status IN ('submitted', 'under_review', 'shortlisted', 'awarded', 'accepted', 'waitlisted', 'rejected')
    `;
    const params = [];
    if (isReviewer) {
      sql += ' AND a.assigned_reviewer_id = ?';
      params.push(req.user.id);
    }
    sql += ' ORDER BY a.submitted_at ASC, a.id ASC';

    const rows = db.prepare(sql).all(...params);

    const queue = rows.map((row) => {
      const documents = db
        .prepare('SELECT id, doc_type, original_name, verified, uploaded_at FROM application_documents WHERE application_id = ?')
        .all(row.id);
      const myReview = db
        .prepare('SELECT * FROM reviews WHERE application_id = ? AND reviewer_id = ?')
        .get(row.id, req.user.id);

      let rubricWeights = {};
      try {
        rubricWeights = JSON.parse(row.rubric_weights || '{}');
      } catch {
        rubricWeights = {};
      }

      const masked = Boolean(row.blind_review) && isReviewer;
      const safeDocuments = masked
        ? documents.map((d) => ({ ...d, original_name: `${d.doc_type} (Redacted)` }))
        : documents;

      return {
        id: row.id,
        application_number: row.application_number,
        scholarship_id: row.scholarship_id,
        scholarship_title: row.scholarship_title,
        scholarship_code: row.scholarship_code,
        scholarship_award_amount: row.scholarship_award_amount,
        blind_review: Boolean(row.blind_review),
        rubric_weights: rubricWeights,
        status: row.status,
        submitted_at: row.submitted_at,
        eligibility_score: row.eligibility_score,
        statement_of_purpose: row.statement_of_purpose,
        need_justification: row.need_justification,
        student_name: masked ? `Anonymous Applicant (${row.application_number})` : row.student_name,
        student_email: masked ? 'Redacted (Blind Review)' : row.student_email,
        student_code: masked ? 'BLIND-ID' : row.student_code,
        major: row.major,
        academic_level: row.academic_level,
        gpa: row.gpa_at_submission ?? row.gpa,
        household_income: row.income_at_submission ?? row.household_income,
        residency_status: row.residency_status,
        caste_category: row.caste_at_submission ?? row.caste_category ?? 'General',
        achievements: row.achievements,
        financial_need_summary: row.financial_need_summary,
        documents: safeDocuments,
        my_review: myReview || null,
      };
    });

    res.json({ queue });
  });

  // Assign or unassign reviewer to application (Admin)
  router.post('/:applicationId/assign', requireRole('admin'), (req, res) => {
    const { reviewer_id } = req.body || {};
    const app = db.prepare('SELECT * FROM applications WHERE id = ?').get(req.params.applicationId);
    if (!app) {
      return res.status(404).json({ error: 'Application not found.' });
    }

    if (reviewer_id === null || reviewer_id === '' || reviewer_id === undefined) {
      const reviewCount =
        db.prepare('SELECT COUNT(*) AS count FROM reviews WHERE application_id = ? AND is_recused = 0').get(app.id)
          ?.count ?? 0;
      const nextStatus = app.status === 'under_review' && reviewCount === 0 ? 'submitted' : app.status;
      db.prepare(
        `UPDATE applications SET assigned_reviewer_id = NULL, status = ?, updated_at = datetime('now') WHERE id = ?`
      ).run(nextStatus, app.id);

      recordAudit(db, {
        actor: req.user,
        action: 'REVIEWER_UNASSIGNED',
        entityType: 'application',
        entityId: app.id,
        details: { application_number: app.application_number },
      });

      return res.json({ ok: true, assigned_reviewer_id: null, status: nextStatus });
    }

    const reviewer = db
      .prepare("SELECT id, full_name, role FROM users WHERE id = ? AND role IN ('reviewer', 'admin')")
      .get(reviewer_id);
    if (!reviewer) {
      return res.status(400).json({ error: 'Valid reviewer not found.' });
    }

    const nextStatus = app.status === 'submitted' ? 'under_review' : app.status;
    db.prepare(
      `UPDATE applications SET assigned_reviewer_id = ?, status = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(reviewer.id, nextStatus, app.id);

    recordAudit(db, {
      actor: req.user,
      action: 'REVIEWER_ASSIGNED',
      entityType: 'application',
      entityId: app.id,
      details: { application_number: app.application_number, reviewer_id: reviewer.id, reviewer_name: reviewer.full_name },
    });

    createNotification(db, {
      userId: reviewer.id,
      title: 'New Application Assigned',
      message: `Application ${app.application_number} has been assigned to you for committee evaluation.`,
      type: 'action',
    });

    res.json({ ok: true, assigned_reviewer_id: reviewer.id, status: nextStatus });
  });

  // Submit or update rubric evaluation
  router.post('/:applicationId/evaluate', requireRole('reviewer', 'admin'), (req, res) => {
    const app = db.prepare('SELECT * FROM applications WHERE id = ?').get(req.params.applicationId);
    if (!app) {
      return res.status(404).json({ error: 'Application not found.' });
    }
    if (req.user.role === 'reviewer' && app.assigned_reviewer_id !== req.user.id) {
      return res.status(403).json({ error: 'You are not assigned to review this application.' });
    }
    if (!['submitted', 'under_review', 'shortlisted', 'waitlisted'].includes(app.status)) {
      return res.status(400).json({ error: `Cannot evaluate application in '${app.status}' status.` });
    }

    const scholarship = db.prepare('SELECT * FROM scholarships WHERE id = ?').get(app.scholarship_id);
    const {
      academic_score = 0,
      financial_need_score = 0,
      essay_score = 0,
      recommendation_score = 0,
      recommendation,
      comments = '',
      is_recused = false,
    } = req.body || {};

    if (is_recused) {
      db.prepare(
        `INSERT INTO reviews (
          application_id, reviewer_id, academic_score, financial_need_score,
          essay_score, recommendation_score, weighted_score, recommendation, comments, is_recused
        ) VALUES (?, ?, 0, 0, 0, 0, 0, 'recused', ?, 1)
        ON CONFLICT(application_id, reviewer_id) DO UPDATE SET
          academic_score = 0, financial_need_score = 0, essay_score = 0, recommendation_score = 0,
          weighted_score = 0, recommendation = 'recused', comments = excluded.comments,
          is_recused = 1, reviewed_at = datetime('now')`
      ).run(app.id, req.user.id, String(comments || 'Conflict of interest recusal.'));

      // Unassign so admin can reassign another reviewer
      db.prepare("UPDATE applications SET assigned_reviewer_id = NULL, updated_at = datetime('now') WHERE id = ?").run(app.id);

      recordAudit(db, {
        actor: req.user,
        action: 'REVIEWER_RECUSED',
        entityType: 'application',
        entityId: app.id,
        details: { application_number: app.application_number, comments },
      });

      return res.json({ ok: true, recused: true });
    }

    const scores = [academic_score, financial_need_score, essay_score, recommendation_score].map(Number);
    if (scores.some((s) => Number.isNaN(s) || s < 0 || s > 100)) {
      return res.status(400).json({ error: 'All rubric scores must be between 0 and 100.' });
    }
    if (!['recommend_award', 'shortlist', 'waitlist', 'not_recommended'].includes(recommendation)) {
      return res.status(400).json({ error: 'Invalid recommendation value.' });
    }

    const weightedScore = computeWeightedScore(
      { academic_score, financial_need_score, essay_score, recommendation_score },
      scholarship.rubric_weights
    );

    db.prepare(
      `INSERT INTO reviews (
        application_id, reviewer_id, academic_score, financial_need_score,
        essay_score, recommendation_score, weighted_score, recommendation, comments, is_recused
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
      ON CONFLICT(application_id, reviewer_id) DO UPDATE SET
        academic_score = excluded.academic_score,
        financial_need_score = excluded.financial_need_score,
        essay_score = excluded.essay_score,
        recommendation_score = excluded.recommendation_score,
        weighted_score = excluded.weighted_score,
        recommendation = excluded.recommendation,
        comments = excluded.comments,
        is_recused = 0,
        reviewed_at = datetime('now')`
    ).run(
      app.id,
      req.user.id,
      Number(academic_score),
      Number(financial_need_score),
      Number(essay_score),
      Number(recommendation_score),
      weightedScore,
      recommendation,
      String(comments).trim()
    );

    // Move submitted -> under_review or shortlist if recommended
    if (app.status === 'submitted') {
      db.prepare("UPDATE applications SET status = 'under_review', updated_at = datetime('now') WHERE id = ?").run(app.id);
    }

    recordAudit(db, {
      actor: req.user,
      action: 'APPLICATION_REVIEWED',
      entityType: 'application',
      entityId: app.id,
      details: { application_number: app.application_number, weighted_score: weightedScore, recommendation },
    });

    const review = db
      .prepare('SELECT * FROM reviews WHERE application_id = ? AND reviewer_id = ?')
      .get(app.id, req.user.id);
    res.json({ review });
  });

  return router;
}
