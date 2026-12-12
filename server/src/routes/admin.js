import express from 'express';
import { hashPassword } from '../middleware/auth.js';
import { recordAudit, createNotification } from '../services/audit.js';
import { formatINR } from '../utils/format.js';

export function createAdminRouter(db, { requireRole }) {
  const router = express.Router();

  // ─── Analytics dashboard ──────────────────────────────────────────────────────
  router.get('/analytics', requireRole('admin'), (_req, res) => {
    const totals = db
      .prepare(
        `SELECT
           (SELECT COUNT(*) FROM users WHERE role = 'student') AS total_students,
           (SELECT COUNT(*) FROM users WHERE role = 'reviewer') AS total_reviewers,
           (SELECT COUNT(*) FROM scholarships WHERE status = 'open') AS open_scholarships,
           (SELECT COALESCE(SUM(total_fund_pool), 0) FROM scholarships WHERE status != 'archived') AS total_fund_pool,
           (SELECT COUNT(*) FROM applications WHERE status != 'draft') AS submitted_applications,
           (SELECT COUNT(*) FROM applications WHERE status IN ('awarded', 'accepted')) AS total_awards,
           (SELECT COALESCE(SUM(award_amount_offered), 0) FROM applications WHERE status IN ('awarded', 'accepted')) AS total_committed_funds,
           (SELECT COALESCE(SUM(amount), 0) FROM disbursements WHERE status = 'disbursed') AS total_disbursed_funds`
      )
      .get();

    const byStatus = db
      .prepare('SELECT status, COUNT(*) AS count FROM applications GROUP BY status ORDER BY count DESC')
      .all();

    const byCategory = db
      .prepare(
        `SELECT s.category,
                COUNT(DISTINCT s.id) AS scholarship_count,
                COALESCE(SUM(s.total_fund_pool), 0) AS pool_amount,
                COUNT(a.id) AS application_count
         FROM scholarships s
         LEFT JOIN applications a ON a.scholarship_id = s.id AND a.status != 'draft'
         GROUP BY s.category`
      )
      .all();

    const reviewers = db
      .prepare(
        `SELECT u.id, u.full_name, u.email, u.department,
                (SELECT COUNT(*) FROM applications a WHERE a.assigned_reviewer_id = u.id AND a.status IN ('submitted','under_review')) AS pending_assigned,
                (SELECT COUNT(*) FROM reviews r WHERE r.reviewer_id = u.id AND r.is_recused = 0) AS completed_reviews
         FROM users u
         WHERE u.role IN ('reviewer', 'admin') AND u.is_active = 1
         ORDER BY u.role DESC, u.full_name ASC`
      )
      .all();

    res.json({ totals, byStatus, byCategory, reviewers });
  });

  // ─── Ranked applicant leaderboard ────────────────────────────────────────────
  router.get('/leaderboard', requireRole('admin'), (req, res) => {
    const { scholarship_id = '' } = req.query;
    let sql = `
      SELECT a.id, a.application_number, a.scholarship_id, a.status, a.eligibility_score,
             a.gpa_at_submission, a.income_at_submission, a.award_amount_offered, a.assigned_reviewer_id,
             s.title AS scholarship_title, s.code AS scholarship_code, s.award_amount, s.total_fund_pool, s.max_recipients,
             u.full_name AS student_name, u.email AS student_email,
             sp.student_code, sp.major, sp.academic_level,
             COALESCE(a.caste_at_submission, sp.caste_category, 'General') AS caste_category,
             rev.full_name AS assigned_reviewer_name,
             COALESCE((SELECT ROUND(AVG(r.weighted_score), 2) FROM reviews r WHERE r.application_id = a.id AND r.is_recused = 0), 0) AS avg_review_score,
             (SELECT r.recommendation FROM reviews r WHERE r.application_id = a.id AND r.is_recused = 0 ORDER BY r.reviewed_at DESC LIMIT 1) AS latest_recommendation
      FROM applications a
      JOIN scholarships s ON s.id = a.scholarship_id
      JOIN users u ON u.id = a.student_id
      LEFT JOIN student_profiles sp ON sp.user_id = a.student_id
      LEFT JOIN users rev ON rev.id = a.assigned_reviewer_id
      WHERE a.status != 'draft' AND a.status != 'withdrawn'
    `;
    const params = [];
    if (scholarship_id) {
      sql += ' AND a.scholarship_id = ?';
      params.push(scholarship_id);
    }
    sql += ' ORDER BY avg_review_score DESC, a.eligibility_score DESC, a.id ASC';

    const ranked = db.prepare(sql).all(...params);
    res.json({ ranked });
  });

  // ─── Award / shortlist / waitlist / reject decision ──────────────────────────
  router.post('/applications/:id/decision', requireRole('admin'), (req, res) => {
    const { status, award_amount_offered, decision_notes = '' } = req.body || {};
    if (!['shortlisted', 'awarded', 'waitlisted', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'Invalid decision status.' });
    }

    const app = db.prepare('SELECT * FROM applications WHERE id = ?').get(req.params.id);
    if (!app) {
      return res.status(404).json({ error: 'Application not found.' });
    }
    if (['draft', 'withdrawn', 'accepted', 'declined'].includes(app.status)) {
      return res.status(400).json({ error: `Cannot change decision for application in '${app.status}' status.` });
    }

    const scholarship = db.prepare('SELECT * FROM scholarships WHERE id = ?').get(app.scholarship_id);
    let offeredAmount = null;

    if (status === 'awarded') {
      offeredAmount = award_amount_offered !== undefined ? Number(award_amount_offered) : scholarship.award_amount;
      if (Number.isNaN(offeredAmount) || offeredAmount <= 0) {
        return res.status(400).json({ error: 'Award amount must be positive.' });
      }

      const poolStats = db
        .prepare(
          `SELECT
             COUNT(*) AS current_recipients,
             COALESCE(SUM(COALESCE(award_amount_offered, 0)), 0) AS committed
           FROM applications
           WHERE scholarship_id = ? AND id != ? AND status IN ('awarded', 'accepted')`
        )
        .get(scholarship.id, app.id);

      if ((poolStats?.current_recipients ?? 0) >= scholarship.max_recipients) {
        return res.status(400).json({
          error: `Maximum recipient limit (${scholarship.max_recipients}) reached for ${scholarship.title}.`,
        });
      }

      const committed = poolStats?.committed ?? 0;
      if (committed + offeredAmount > scholarship.total_fund_pool) {
        return res.status(400).json({
          error: `Budget pool exceeded for ${scholarship.title}. Remaining pool: ${formatINR(Math.max(0, scholarship.total_fund_pool - committed))}.`,
        });
      }
    }

    db.prepare(
      `UPDATE applications SET
        status = ?,
        award_amount_offered = ?,
        decision_notes = ?,
        decided_at = datetime('now'),
        updated_at = datetime('now')
       WHERE id = ?`
    ).run(status, offeredAmount, String(decision_notes).trim(), app.id);

    recordAudit(db, {
      actor: req.user,
      action: `APPLICATION_${status.toUpperCase()}`,
      entityType: 'application',
      entityId: app.id,
      details: {
        application_number: app.application_number,
        scholarship_code: scholarship.code,
        award_amount_offered: offeredAmount,
        decision_notes,
      },
    });

    const titleMap = {
      shortlisted: 'Application Shortlisted',
      awarded:     'Congratulations! Scholarship Awarded',
      waitlisted:  'Application Waitlisted',
      rejected:    'Application Decision Available',
    };
    const msgMap = {
      shortlisted: `Your application ${app.application_number} for ${scholarship.title} has been shortlisted.`,
      awarded:     `You have been awarded ${formatINR(offeredAmount)} for ${scholarship.title}. Please accept or decline your offer.`,
      waitlisted:  `Your application ${app.application_number} for ${scholarship.title} has been placed on the waitlist.`,
      rejected:    `A decision has been posted for your application ${app.application_number} (${scholarship.title}).`,
    };

    createNotification(db, {
      userId: app.student_id,
      title: titleMap[status],
      message: msgMap[status],
      type: status === 'awarded' ? 'action' : status === 'shortlisted' ? 'success' : 'info',
    });

    const updated = db.prepare('SELECT * FROM applications WHERE id = ?').get(app.id);
    res.json({ application: updated });
  });

  // ─── Verify / unverify a student document ────────────────────────────────────
  router.patch('/documents/:docId/verify', requireRole('admin'), (req, res) => {
    const doc = db.prepare('SELECT * FROM application_documents WHERE id = ?').get(req.params.docId);
    if (!doc) {
      return res.status(404).json({ error: 'Document not found.' });
    }
    const verified = req.body?.verified ? 1 : 0;
    db.prepare('UPDATE application_documents SET verified = ? WHERE id = ?').run(verified, doc.id);

    recordAudit(db, {
      actor: req.user,
      action: verified ? 'DOCUMENT_VERIFIED' : 'DOCUMENT_UNVERIFIED',
      entityType: 'document',
      entityId: doc.id,
      details: { application_id: doc.application_id, doc_type: doc.doc_type },
    });

    res.json({ ok: true, verified: Boolean(verified) });
  });

  // ─── Audit logs ───────────────────────────────────────────────────────────────
  router.get('/audit-logs', requireRole('admin'), (req, res) => {
    const limit = Math.min(200, Math.max(10, Number(req.query.limit) || 80));
    const logs = db
      .prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT ?')
      .all(limit)
      .map((row) => {
        let parsed = {};
        try { parsed = JSON.parse(row.details || '{}'); } catch { parsed = {}; }
        return { ...row, details: parsed };
      });
    res.json({ logs });
  });

  // ─── List all users (admin) ───────────────────────────────────────────────────
  router.get('/users', requireRole('admin'), (req, res) => {
    const { role = '', search = '' } = req.query;
    let sql = 'SELECT id, email, role, full_name, department, phone, is_active, created_at FROM users WHERE 1=1';
    const params = [];
    if (role) { sql += ' AND role = ?'; params.push(role); }
    if (search) {
      sql += ' AND (full_name LIKE ? OR email LIKE ?)';
      const term = `%${search}%`;
      params.push(term, term);
    }
    sql += ' ORDER BY role ASC, full_name ASC';
    const users = db.prepare(sql).all(...params);
    res.json({ users });
  });

  // ─── Create reviewer / admin account ─────────────────────────────────────────
  router.post('/users', requireRole('admin'), (req, res) => {
    const { email, password, full_name, role, department = '', phone = '' } = req.body || {};
    if (!email || !password || !full_name || !role) {
      return res.status(400).json({ error: 'email, password, full_name and role are required.' });
    }
    if (!['reviewer', 'admin'].includes(role)) {
      return res.status(400).json({ error: "Role must be 'reviewer' or 'admin'." });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }
    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }
    const passwordHash = hashPassword(password);
    const result = db
      .prepare(
        `INSERT INTO users (email, password_hash, role, full_name, department, phone)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(normalizedEmail, passwordHash, role, String(full_name).trim(), String(department).trim(), String(phone).trim());

    const newId = Number(result.lastInsertRowid);
    recordAudit(db, {
      actor: req.user,
      action: 'USER_CREATED_BY_ADMIN',
      entityType: 'user',
      entityId: newId,
      details: { email: normalizedEmail, role },
    });

    const created = db
      .prepare('SELECT id, email, role, full_name, department, phone, is_active, created_at FROM users WHERE id = ?')
      .get(newId);
    res.status(201).json({ user: created });
  });

  // ─── Activate / deactivate a user account ────────────────────────────────────
  router.patch('/users/:id/status', requireRole('admin'), (req, res) => {
    const { is_active } = req.body || {};
    if (typeof is_active !== 'boolean' && is_active !== 0 && is_active !== 1) {
      return res.status(400).json({ error: 'is_active must be a boolean.' });
    }
    const target = db.prepare('SELECT id, role FROM users WHERE id = ?').get(req.params.id);
    if (!target) {
      return res.status(404).json({ error: 'User not found.' });
    }
    // Prevent an admin from deactivating themselves
    if (target.id === req.user.id && !is_active) {
      return res.status(400).json({ error: 'You cannot deactivate your own account.' });
    }
    const flag = is_active ? 1 : 0;
    db.prepare('UPDATE users SET is_active = ? WHERE id = ?').run(flag, target.id);
    recordAudit(db, {
      actor: req.user,
      action: flag ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
      entityType: 'user',
      entityId: target.id,
      details: {},
    });
    res.json({ ok: true, is_active: Boolean(flag) });
  });

  return router;
}
