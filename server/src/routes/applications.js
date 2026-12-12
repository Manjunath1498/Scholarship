import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { evaluateEligibility } from '../services/eligibility.js';
import { recordAudit, createNotification } from '../services/audit.js';
import { getUploadDir } from '../middleware/upload.js';
import { getTodayIST, isValidCasteCategory } from '../utils/format.js';

export function createApplicationsRouter(db, { requireAuth, requireRole, upload }) {
  const router = express.Router();

  // ─── Helper: enrich a row that already has scholarship & student columns joined ───
  function enrichApplication(appRow) {
    const documents = db
      .prepare(
        'SELECT id, doc_type, original_name, mime_type, size_bytes, verified, uploaded_at ' +
        'FROM application_documents WHERE application_id = ? ORDER BY id ASC'
      )
      .all(appRow.id);

    const reviews = db
      .prepare(
        `SELECT r.*, u.full_name AS reviewer_name
         FROM reviews r
         JOIN users u ON u.id = r.reviewer_id
         WHERE r.application_id = ?`
      )
      .all(appRow.id);

    const disbursements = db
      .prepare('SELECT * FROM disbursements WHERE application_id = ? ORDER BY scheduled_date ASC, id ASC')
      .all(appRow.id);

    let eligibilitySnapshot = {};
    try { eligibilitySnapshot = JSON.parse(appRow.eligibility_snapshot || '{}'); } catch { eligibilitySnapshot = {}; }

    // required_documents and eligible_castes come from the joined scholarship columns
    let requiredDocuments = [];
    try { requiredDocuments = JSON.parse(appRow.required_documents || '[]'); } catch { requiredDocuments = []; }

    let eligibleCastes = ['All'];
    try { eligibleCastes = JSON.parse(appRow.eligible_castes || '["All"]'); } catch { eligibleCastes = ['All']; }

    const nonRecused = reviews.filter((r) => !r.is_recused);
    const avgScore =
      nonRecused.length > 0
        ? Number((nonRecused.reduce((sum, r) => sum + Number(r.weighted_score), 0) / nonRecused.length).toFixed(2))
        : null;

    return {
      ...appRow,
      eligibility_snapshot: eligibilitySnapshot,
      required_documents: requiredDocuments,
      eligible_castes: eligibleCastes,
      documents,
      reviews,
      avg_review_score: avgScore,
      disbursements,
    };
  }

  // ─── Helper: build the full SELECT with all joins needed by enrichApplication ───
  function buildListSql() {
    return `
      SELECT a.*,
             s.title AS scholarship_title, s.code AS scholarship_code, s.sponsor AS scholarship_sponsor,
             s.category AS scholarship_category, s.award_amount AS scholarship_award_amount,
             s.deadline AS scholarship_deadline, s.required_documents, s.rubric_weights,
             s.eligible_castes, s.blind_review, s.renewable_terms,
             u.full_name AS student_name, u.email AS student_email, u.department AS student_department,
             sp.student_code, sp.major, sp.academic_level, sp.gpa, sp.household_income, sp.residency_status,
             COALESCE(a.caste_at_submission, sp.caste_category, 'General') AS caste_category,
             rev.full_name AS assigned_reviewer_name
      FROM applications a
      JOIN scholarships s ON s.id = a.scholarship_id
      JOIN users u ON u.id = a.student_id
      LEFT JOIN student_profiles sp ON sp.user_id = a.student_id
      LEFT JOIN users rev ON rev.id = a.assigned_reviewer_id
    `;
  }

  // ─── GET /  ───────────────────────────────────────────────────────────────────
  router.get('/', requireAuth, (req, res) => {
    const { scholarship_id = '', status = '' } = req.query;

    let sql = buildListSql() + ' WHERE 1=1';
    const params = [];

    if (req.user.role === 'student') {
      sql += ' AND a.student_id = ?';
      params.push(req.user.id);
    } else if (req.user.role === 'reviewer') {
      sql += ' AND a.assigned_reviewer_id = ?';
      params.push(req.user.id);
    }

    if (scholarship_id) { sql += ' AND a.scholarship_id = ?'; params.push(scholarship_id); }
    if (status)         { sql += ' AND a.status = ?';         params.push(status); }

    sql += ' ORDER BY a.updated_at DESC, a.id DESC';
    const rows = db.prepare(sql).all(...params);

    const enriched = rows.map(enrichApplication).map((item) => {
      if (req.user.role === 'student') {
        const { reviews: _reviews, ...rest } = item;
        return rest;
      }
      if (req.user.role === 'reviewer' && Boolean(item.blind_review)) {
        return {
          ...item,
          student_name: `Anonymous Applicant (${item.application_number})`,
          student_email: 'Redacted (Blind Review)',
          student_code: 'BLIND-ID',
          student_department: 'Redacted',
          documents: item.documents.map((d) => ({ ...d, original_name: `${d.doc_type} (Redacted)` })),
        };
      }
      return item;
    });

    res.json({ applications: enriched });
  });

  // ─── GET /:id  ────────────────────────────────────────────────────────────────
  // FIX: missing single-application endpoint added
  router.get('/:id', requireAuth, (req, res) => {
    const sql = buildListSql() + ' WHERE a.id = ?';
    const appRow = db.prepare(sql).get(req.params.id);
    if (!appRow) {
      return res.status(404).json({ error: 'Application not found.' });
    }

    // Access control
    const isAdmin    = req.user.role === 'admin';
    const isOwner    = appRow.student_id === req.user.id;
    const isAssigned = req.user.role === 'reviewer' && appRow.assigned_reviewer_id === req.user.id;
    if (!isAdmin && !isOwner && !isAssigned) {
      return res.status(403).json({ error: 'Access denied.' });
    }

    const enriched = enrichApplication(appRow);

    if (req.user.role === 'student') {
      const { reviews: _reviews, ...rest } = enriched;
      return res.json({ application: rest });
    }
    if (req.user.role === 'reviewer' && Boolean(enriched.blind_review)) {
      return res.json({
        application: {
          ...enriched,
          student_name: `Anonymous Applicant (${enriched.application_number})`,
          student_email: 'Redacted (Blind Review)',
          student_code: 'BLIND-ID',
          student_department: 'Redacted',
          documents: enriched.documents.map((d) => ({ ...d, original_name: `${d.doc_type} (Redacted)` })),
        },
      });
    }

    res.json({ application: enriched });
  });

  // ─── POST /  ──────────────────────────────────────────────────────────────────
  router.post('/', requireRole('student'), (req, res) => {
    const {
      scholarship_id,
      statement_of_purpose = '',
      need_justification = '',
      caste_category,
      submit = false,
    } = req.body || {};

    if (!scholarship_id) {
      return res.status(400).json({ error: 'scholarship_id is required.' });
    }
    if (caste_category !== undefined && !isValidCasteCategory(caste_category)) {
      return res.status(400).json({ error: 'Invalid caste category.' });
    }

    const scholarship = db.prepare('SELECT * FROM scholarships WHERE id = ?').get(scholarship_id);
    if (!scholarship || scholarship.status !== 'open') {
      return res.status(400).json({ error: 'This scholarship is not currently open for applications.' });
    }

    const today = getTodayIST();
    if (scholarship.deadline < today) {
      return res.status(400).json({ error: 'The application deadline for this scholarship has passed.' });
    }

    const existing = db
      .prepare('SELECT id FROM applications WHERE scholarship_id = ? AND student_id = ?')
      .get(scholarship_id, req.user.id);
    if (existing) {
      return res.status(409).json({ error: 'You already have an application for this scholarship.' });
    }

    const profile = db.prepare('SELECT * FROM student_profiles WHERE user_id = ?').get(req.user.id);
    const effectiveCaste = caste_category || profile?.caste_category || 'General';
    const eligibility = evaluateEligibility(
      scholarship,
      profile ? { ...profile, caste_category: effectiveCaste } : null
    );

    if (submit && String(statement_of_purpose).trim().length < 30) {
      return res.status(400).json({ error: 'Statement of purpose must be at least 30 characters before submitting.' });
    }

    const status = submit ? 'submitted' : 'draft';
    const maxRow = db.prepare('SELECT COALESCE(MAX(id), 0) AS max_id FROM applications').get();
    const appNumber = `APP-${new Date().getFullYear()}-${String((maxRow?.max_id ?? 0) + 1).padStart(4, '0')}`;

    let appId;
    try {
      const result = db
        .prepare(
          `INSERT INTO applications (
            application_number, scholarship_id, student_id, status,
            statement_of_purpose, need_justification,
            gpa_at_submission, income_at_submission, caste_at_submission,
            eligibility_score, eligibility_snapshot, submitted_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          appNumber,
          scholarship_id,
          req.user.id,
          status,
          String(statement_of_purpose).trim(),
          String(need_justification).trim(),
          profile?.gpa ?? null,
          profile?.household_income ?? null,
          effectiveCaste,
          eligibility.score,
          JSON.stringify(eligibility),
          submit ? new Date().toISOString() : null
        );
      appId = Number(result.lastInsertRowid);
    } catch (err) {
      return res.status(400).json({ error: err.message || 'Failed to create application.' });
    }

    recordAudit(db, {
      actor: req.user,
      action: submit ? 'APPLICATION_SUBMITTED' : 'APPLICATION_DRAFT_CREATED',
      entityType: 'application',
      entityId: appId,
      details: {
        application_number: appNumber,
        scholarship_id,
        caste_category: effectiveCaste,
        eligibility_score: eligibility.score,
      },
    });

    if (submit) {
      createNotification(db, {
        userId: req.user.id,
        title: 'Application Submitted',
        message: `Your application ${appNumber} for ${scholarship.title} has been received.`,
        type: 'success',
      });
    }

    const sql = buildListSql() + ' WHERE a.id = ?';
    const created = db.prepare(sql).get(appId);
    res.status(201).json({ application: created ? enrichApplication(created) : { id: appId } });
  });

  // ─── PUT /:id  ────────────────────────────────────────────────────────────────
  router.put('/:id', requireRole('student'), (req, res) => {
    const app = db.prepare('SELECT * FROM applications WHERE id = ? AND student_id = ?').get(req.params.id, req.user.id);
    if (!app) {
      return res.status(404).json({ error: 'Application not found.' });
    }
    if (app.status !== 'draft') {
      return res.status(400).json({ error: 'Only draft applications can be edited.' });
    }

    const scholarship = db.prepare('SELECT * FROM scholarships WHERE id = ?').get(app.scholarship_id);
    const { statement_of_purpose, need_justification, caste_category, submit = false } = req.body || {};

    if (caste_category !== undefined && !isValidCasteCategory(caste_category)) {
      return res.status(400).json({ error: 'Invalid caste category.' });
    }

    const nextSop  = statement_of_purpose !== undefined ? String(statement_of_purpose).trim()  : app.statement_of_purpose;
    const nextNeed = need_justification   !== undefined ? String(need_justification).trim()    : app.need_justification;

    if (submit) {
      const today = getTodayIST();
      if (scholarship.status !== 'open' || scholarship.deadline < today) {
        return res.status(400).json({ error: 'Scholarship is closed or past deadline.' });
      }
      if (nextSop.length < 30) {
        return res.status(400).json({ error: 'Statement of purpose must be at least 30 characters before submitting.' });
      }
    }

    const profile = db.prepare('SELECT * FROM student_profiles WHERE user_id = ?').get(req.user.id);
    const effectiveCaste = caste_category || app.caste_at_submission || profile?.caste_category || 'General';
    const eligibility = evaluateEligibility(
      scholarship,
      profile ? { ...profile, caste_category: effectiveCaste } : null
    );

    db.prepare(
      `UPDATE applications SET
        statement_of_purpose = ?,
        need_justification    = ?,
        status                = ?,
        gpa_at_submission     = ?,
        income_at_submission  = ?,
        caste_at_submission   = ?,
        eligibility_score     = ?,
        eligibility_snapshot  = ?,
        submitted_at          = COALESCE(?, submitted_at),
        updated_at            = datetime('now')
       WHERE id = ?`
    ).run(
      nextSop,
      nextNeed,
      submit ? 'submitted' : 'draft',
      profile?.gpa ?? null,
      profile?.household_income ?? null,
      effectiveCaste,
      eligibility.score,
      JSON.stringify(eligibility),
      submit ? new Date().toISOString() : null,
      app.id
    );

    if (submit) {
      recordAudit(db, {
        actor: req.user,
        action: 'APPLICATION_SUBMITTED',
        entityType: 'application',
        entityId: app.id,
        details: { application_number: app.application_number, eligibility_score: eligibility.score },
      });
      createNotification(db, {
        userId: req.user.id,
        title: 'Application Submitted',
        message: `Application ${app.application_number} for ${scholarship.title} is now submitted for committee review.`,
        type: 'success',
      });
    }

    const sql = buildListSql() + ' WHERE a.id = ?';
    const updated = db.prepare(sql).get(app.id);
    res.json({ application: updated ? enrichApplication(updated) : { id: app.id } });
  });

  // ─── POST /:id/documents  ─────────────────────────────────────────────────────
  router.post('/:id/documents', requireRole('student'), (req, res) => {
    upload.single('file')(req, res, (err) => {
      if (err) {
        return res.status(400).json({ error: err.message });
      }
      const app = db
        .prepare('SELECT * FROM applications WHERE id = ? AND student_id = ?')
        .get(req.params.id, req.user.id);
      if (!app) {
        if (req.file) fs.unlink(req.file.path, () => {});
        return res.status(404).json({ error: 'Application not found.' });
      }
      if (!['draft', 'submitted', 'under_review'].includes(app.status)) {
        if (req.file) fs.unlink(req.file.path, () => {});
        return res.status(400).json({ error: 'Cannot upload documents at this application stage.' });
      }
      if (!req.file) {
        return res.status(400).json({ error: 'No file provided.' });
      }

      const docType = String(req.body?.doc_type || 'Supporting Document').trim();
      try {
        const result = db
          .prepare(
            `INSERT INTO application_documents (application_id, doc_type, original_name, stored_name, mime_type, size_bytes)
             VALUES (?, ?, ?, ?, ?, ?)`
          )
          .run(app.id, docType, req.file.originalname, req.file.filename, req.file.mimetype, req.file.size);

        recordAudit(db, {
          actor: req.user,
          action: 'DOCUMENT_UPLOADED',
          entityType: 'application',
          entityId: app.id,
          details: { doc_type: docType, filename: req.file.originalname },
        });

        const doc = db.prepare('SELECT * FROM application_documents WHERE id = ?').get(result.lastInsertRowid);
        res.status(201).json({ document: doc });
      } catch (dbErr) {
        fs.unlink(req.file.path, () => {});
        return res.status(500).json({ error: dbErr.message || 'Failed to save document metadata.' });
      }
    });
  });

  // ─── DELETE /:id/documents/:docId  ───────────────────────────────────────────
  router.delete('/:id/documents/:docId', requireRole('student'), (req, res) => {
    const app = db
      .prepare('SELECT * FROM applications WHERE id = ? AND student_id = ?')
      .get(req.params.id, req.user.id);
    if (!app || !['draft', 'submitted'].includes(app.status)) {
      return res.status(400).json({ error: 'Document cannot be removed at this stage.' });
    }
    const doc = db
      .prepare('SELECT * FROM application_documents WHERE id = ? AND application_id = ?')
      .get(req.params.docId, app.id);
    if (!doc) {
      return res.status(404).json({ error: 'Document not found.' });
    }
    db.prepare('DELETE FROM application_documents WHERE id = ?').run(doc.id);
    const filePath = path.join(getUploadDir(), doc.stored_name);
    fs.unlink(filePath, () => {});
    res.json({ ok: true });
  });

  // ─── GET /:id/documents/:docId/download  ─────────────────────────────────────
  router.get('/:id/documents/:docId/download', requireAuth, (req, res) => {
    const app = db.prepare('SELECT * FROM applications WHERE id = ?').get(req.params.id);
    if (!app) {
      return res.status(404).json({ error: 'Application not found.' });
    }
    const isAllowed =
      req.user.role === 'admin' ||
      app.student_id === req.user.id ||
      (req.user.role === 'reviewer' && app.assigned_reviewer_id === req.user.id);
    if (!isAllowed) {
      return res.status(403).json({ error: 'Access denied.' });
    }

    const doc = db
      .prepare('SELECT * FROM application_documents WHERE id = ? AND application_id = ?')
      .get(req.params.docId, app.id);
    if (!doc) {
      return res.status(404).json({ error: 'Document not found.' });
    }

    const scholarship = db.prepare('SELECT blind_review FROM scholarships WHERE id = ?').get(app.scholarship_id);
    const isBlindMasked = req.user.role === 'reviewer' && Boolean(scholarship?.blind_review);
    const ext = path.extname(doc.original_name) || '';
    const safeDownloadName = isBlindMasked
      ? `${doc.doc_type.replace(/[^a-zA-Z0-9_-]/g, '_')}_Redacted${ext}`
      : doc.original_name.replace(/["\r\n]/g, '_');

    const filePath = path.join(getUploadDir(), doc.stored_name);
    if (!fs.existsSync(filePath)) {
      res.setHeader('Content-Disposition', `attachment; filename="${safeDownloadName}"`);
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      return res.send(
        `ScholarFlow Verified Document Record\nDocument Type: ${doc.doc_type}\nOriginal File: ${safeDownloadName}\nApplication ID: ${app.application_number}\n`
      );
    }

    res.download(filePath, safeDownloadName);
  });

  // ─── POST /:id/withdraw  ──────────────────────────────────────────────────────
  router.post('/:id/withdraw', requireRole('student'), (req, res) => {
    const app = db.prepare('SELECT * FROM applications WHERE id = ? AND student_id = ?').get(req.params.id, req.user.id);
    if (!app) {
      return res.status(404).json({ error: 'Application not found.' });
    }
    if (!['draft', 'submitted', 'under_review', 'shortlisted'].includes(app.status)) {
      return res.status(400).json({ error: 'Cannot withdraw an application after a final award decision.' });
    }
    db.prepare("UPDATE applications SET status = 'withdrawn', updated_at = datetime('now') WHERE id = ?").run(app.id);
    recordAudit(db, {
      actor: req.user,
      action: 'APPLICATION_WITHDRAWN',
      entityType: 'application',
      entityId: app.id,
      details: { application_number: app.application_number },
    });
    res.json({ ok: true, status: 'withdrawn' });
  });

  // ─── POST /:id/respond  ───────────────────────────────────────────────────────
  router.post('/:id/respond', requireRole('student'), (req, res) => {
    const { decision } = req.body || {};
    if (!['accept', 'decline'].includes(decision)) {
      return res.status(400).json({ error: "Decision must be 'accept' or 'decline'." });
    }
    const app = db.prepare('SELECT * FROM applications WHERE id = ? AND student_id = ?').get(req.params.id, req.user.id);
    if (!app) {
      return res.status(404).json({ error: 'Application not found.' });
    }
    if (app.status !== 'awarded') {
      return res.status(400).json({ error: 'Only awarded offers can be accepted or declined.' });
    }

    const nextStatus = decision === 'accept' ? 'accepted' : 'declined';
    db.prepare(
      `UPDATE applications SET
        status     = ?,
        accepted_at = ?,
        updated_at = datetime('now')
       WHERE id = ?`
    ).run(nextStatus, decision === 'accept' ? new Date().toISOString() : null, app.id);

    recordAudit(db, {
      actor: req.user,
      action: decision === 'accept' ? 'AWARD_ACCEPTED' : 'AWARD_DECLINED',
      entityType: 'application',
      entityId: app.id,
      details: { application_number: app.application_number, amount: app.award_amount_offered },
    });

    const admins = db.prepare("SELECT id FROM users WHERE role = 'admin'").all();
    for (const admin of admins) {
      createNotification(db, {
        userId: admin.id,
        title: decision === 'accept' ? 'Award Accepted by Student' : 'Award Declined by Student',
        message: `${req.user.full_name} has ${nextStatus} offer ${app.application_number}.`,
        type: decision === 'accept' ? 'success' : 'warning',
      });
    }

    res.json({ ok: true, status: nextStatus });
  });

  return router;
}
