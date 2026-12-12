import express from 'express';
import crypto from 'node:crypto';
import { recordAudit, createNotification } from '../services/audit.js';
import { formatINR } from '../utils/format.js';

// FIX: sanitize a free-text reference code to alphanumeric + safe punctuation
function sanitizeRefCode(raw) {
  return String(raw || '').replace(/[^A-Za-z0-9\-_]/g, '').slice(0, 64);
}

export function createDisbursementsRouter(db, { requireAuth, requireRole }) {
  const router = express.Router();

  // ─── GET /  ───────────────────────────────────────────────────────────────────
  router.get('/', requireAuth, (req, res) => {
    let sql = `
      SELECT d.*,
             a.application_number, a.award_amount_offered,
             s.title AS scholarship_title, s.code AS scholarship_code,
             u.full_name AS student_name, u.email AS student_email,
             sp.student_code, sp.bank_account_last4
      FROM disbursements d
      JOIN applications a ON a.id = d.application_id
      JOIN scholarships s ON s.id = d.scholarship_id
      JOIN users u ON u.id = d.student_id
      LEFT JOIN student_profiles sp ON sp.user_id = d.student_id
      WHERE 1=1
    `;
    const params = [];

    if (req.user.role === 'student') {
      sql += ' AND d.student_id = ?';
      params.push(req.user.id);
    } else if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Access denied.' });
    }

    sql += ' ORDER BY d.scheduled_date ASC, d.id DESC';
    const rows = db.prepare(sql).all(...params);
    res.json({ disbursements: rows });
  });

  // ─── POST /  ──────────────────────────────────────────────────────────────────
  router.post('/', requireRole('admin'), (req, res) => {
    const { application_id, tranche_label, amount, scheduled_date, notes = '' } = req.body || {};
    if (!application_id || !tranche_label || !amount || !scheduled_date) {
      return res.status(400).json({ error: 'application_id, tranche_label, amount, and scheduled_date are required.' });
    }

    const app = db.prepare('SELECT * FROM applications WHERE id = ?').get(application_id);
    if (!app) {
      return res.status(404).json({ error: 'Application not found.' });
    }
    if (app.status !== 'accepted') {
      return res.status(400).json({ error: 'Disbursements can only be scheduled after the student accepts the award.' });
    }

    const numericAmount = Number(amount);
    if (Number.isNaN(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({ error: 'Disbursement amount must be greater than 0.' });
    }

    const existingSumRow = db
      .prepare("SELECT COALESCE(SUM(amount), 0) AS total FROM disbursements WHERE application_id = ? AND status != 'cancelled'")
      .get(app.id);
    const committed = existingSumRow?.total ?? 0;
    const offered   = app.award_amount_offered ?? 0;

    if (committed + numericAmount > offered) {
      return res.status(400).json({
        error: `Exceeds offered award amount (${formatINR(offered)}). Remaining unscheduled balance: ${formatINR(Math.max(0, offered - committed))}.`,
      });
    }

    const refCode = `TXN-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const result = db
      .prepare(
        `INSERT INTO disbursements (
          application_id, scholarship_id, student_id, tranche_label, amount,
          status, scheduled_date, reference_code, notes, created_by
        ) VALUES (?, ?, ?, ?, ?, 'scheduled', ?, ?, ?, ?)`
      )
      .run(
        app.id,
        app.scholarship_id,
        app.student_id,
        String(tranche_label).trim(),
        numericAmount,
        scheduled_date,
        refCode,
        String(notes).trim(),
        req.user.id
      );

    const newId = Number(result.lastInsertRowid);
    recordAudit(db, {
      actor: req.user,
      action: 'DISBURSEMENT_SCHEDULED',
      entityType: 'disbursement',
      entityId: newId,
      details: { application_number: app.application_number, tranche_label, amount: numericAmount, scheduled_date },
    });

    createNotification(db, {
      userId: app.student_id,
      title: 'Disbursement Scheduled',
      message: `${tranche_label} (${formatINR(numericAmount)}) is scheduled for ${scheduled_date}.`,
      type: 'info',
    });

    const created = db.prepare('SELECT * FROM disbursements WHERE id = ?').get(newId);
    res.status(201).json({ disbursement: created });
  });

  // ─── PATCH /:id  ──────────────────────────────────────────────────────────────
  router.patch('/:id', requireRole('admin'), (req, res) => {
    const existing = db.prepare('SELECT * FROM disbursements WHERE id = ?').get(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Disbursement not found.' });
    }

    const { status, notes, reference_code } = req.body || {};
    if (!['scheduled', 'processing', 'disbursed', 'on_hold', 'cancelled'].includes(status)) {
      return res.status(400).json({ error: 'Invalid disbursement status.' });
    }

    // FIX: sanitize reference_code before storing
    const safeRef = reference_code
      ? sanitizeRefCode(reference_code)
      : existing.reference_code || `TXN-${Date.now().toString().slice(-6)}`;

    if (existing.status === 'cancelled' && status !== 'cancelled') {
      const app = db.prepare('SELECT award_amount_offered FROM applications WHERE id = ?').get(existing.application_id);
      const otherCommitted =
        db
          .prepare(
            "SELECT COALESCE(SUM(amount), 0) AS total FROM disbursements WHERE application_id = ? AND id != ? AND status != 'cancelled'"
          )
          .get(existing.application_id, existing.id)?.total ?? 0;
      const offered = app?.award_amount_offered ?? 0;
      if (otherCommitted + existing.amount > offered) {
        return res.status(400).json({
          error: `Cannot reactivate cancelled tranche: total would exceed offered award (${formatINR(offered)}).`,
        });
      }
    }

    const disbursedDate =
      status === 'disbursed'
        ? existing.disbursed_date || new Date().toISOString().slice(0, 10)
        : existing.disbursed_date;

    db.prepare(
      `UPDATE disbursements SET
        status         = ?,
        disbursed_date = ?,
        reference_code = ?,
        notes          = COALESCE(?, notes)
       WHERE id = ?`
    ).run(status, disbursedDate, safeRef, notes ?? null, existing.id);

    recordAudit(db, {
      actor: req.user,
      action: 'DISBURSEMENT_STATUS_UPDATED',
      entityType: 'disbursement',
      entityId: existing.id,
      details: { previous_status: existing.status, new_status: status, amount: existing.amount, reference_code: safeRef },
    });

    if (status === 'disbursed' || status === 'on_hold') {
      createNotification(db, {
        userId: existing.student_id,
        title: status === 'disbursed' ? 'Scholarship Funds Disbursed' : 'Disbursement Placed On Hold',
        message:
          status === 'disbursed'
            ? `${existing.tranche_label} (${formatINR(existing.amount)}) has been disbursed (Ref: ${safeRef}).`
            : `${existing.tranche_label} (${formatINR(existing.amount)}) is currently on hold. Contact financial aid.`,
        type: status === 'disbursed' ? 'success' : 'warning',
      });
    }

    const updated = db.prepare('SELECT * FROM disbursements WHERE id = ?').get(existing.id);
    res.json({ disbursement: updated });
  });

  return router;
}
