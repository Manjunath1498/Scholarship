import express from 'express';
import { hashPassword, verifyPassword, signToken } from '../middleware/auth.js';
import { recordAudit, createNotification } from '../services/audit.js';
import {
  ACADEMIC_LEVELS,
  ENROLLMENT_STATUSES,
  RESIDENCY_STATUSES,
  isValidCasteCategory,
} from '../utils/format.js';

export function createAuthRouter(db, { requireAuth }) {
  const router = express.Router();

  function getUserWithProfile(userId) {
    const user = db
      .prepare('SELECT id, email, role, full_name, department, phone, is_active, created_at FROM users WHERE id = ?')
      .get(userId);
    if (!user) return null;
    const profile =
      user.role === 'student'
        ? db.prepare('SELECT * FROM student_profiles WHERE user_id = ?').get(user.id)
        : null;
    const unreadRow = db
      .prepare('SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = 0')
      .get(user.id);
    return { user, profile, unreadNotifications: unreadRow?.count ?? 0 };
  }

  router.post('/register', (req, res) => {
    const {
      email,
      password,
      full_name,
      department = '',
      phone = '',
      major = 'Computer Science',
      academic_level = 'Undergraduate',
      year_of_study = 1,
      gpa = 3.0,
      household_income = 450000,
      residency_status = 'Domestic',
      caste_category = 'General',
      enrollment_status = 'Full-Time',
    } = req.body || {};

    if (!email || !password || !full_name) {
      return res.status(400).json({ error: 'Email, password, and full name are required.' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }
    if (!isValidCasteCategory(caste_category)) {
      return res.status(400).json({ error: 'Invalid caste category.' });
    }
    if (!ACADEMIC_LEVELS.includes(academic_level)) {
      return res.status(400).json({ error: 'Invalid academic level.' });
    }
    if (!RESIDENCY_STATUSES.includes(residency_status)) {
      return res.status(400).json({ error: 'Invalid residency status.' });
    }
    if (!ENROLLMENT_STATUSES.includes(enrollment_status)) {
      return res.status(400).json({ error: 'Invalid enrollment status.' });
    }
    const numericYear = Number(year_of_study);
    if (!Number.isInteger(numericYear) || numericYear < 1 || numericYear > 8) {
      return res.status(400).json({ error: 'Year of study must be an integer between 1 and 8.' });
    }
    const numericIncome = Number(household_income);
    if (!Number.isFinite(numericIncome) || numericIncome < 0) {
      return res.status(400).json({ error: 'Household income must be a non-negative number.' });
    }
    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const numericGpa = Number(gpa);
    if (Number.isNaN(numericGpa) || numericGpa < 0 || numericGpa > 4.0) {
      return res.status(400).json({ error: 'GPA must be between 0.0 and 4.0.' });
    }

    const passwordHash = hashPassword(password);
    let createdUserId;

    db.exec('BEGIN');
    try {
      const result = db
        .prepare(
          `INSERT INTO users (email, password_hash, role, full_name, department, phone)
           VALUES (?, ?, 'student', ?, ?, ?)`
        )
        .run(normalizedEmail, passwordHash, String(full_name).trim(), String(department).trim(), String(phone).trim());

      createdUserId = Number(result.lastInsertRowid);
      const studentCode = `STU-${new Date().getFullYear()}-${String(1000 + createdUserId)}`;

      db.prepare(
        `INSERT INTO student_profiles (
          user_id, student_code, major, academic_level, year_of_study, gpa,
          household_income, residency_status, caste_category, enrollment_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        createdUserId,
        studentCode,
        String(major || department || 'Undeclared'),
        academic_level,
        numericYear,
        numericGpa,
        Math.round(numericIncome),
        residency_status,
        caste_category,
        enrollment_status
      );

      recordAudit(db, {
        actor: { id: createdUserId, full_name: String(full_name).trim(), role: 'student' },
        action: 'USER_REGISTERED',
        entityType: 'user',
        entityId: createdUserId,
        details: { email: normalizedEmail, studentCode },
      });

      createNotification(db, {
        userId: createdUserId,
        title: 'Welcome to ScholarFlow',
        message: 'Complete your academic profile and explore scholarships matched to your GPA and major.',
        type: 'info',
      });

      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      return res.status(400).json({ error: err.message || 'Registration failed.' });
    }

    const payload = getUserWithProfile(createdUserId);
    const token = signToken({ sub: createdUserId, role: 'student' });
    res.status(201).json({ token, ...payload });
  });

  router.post('/login', (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }
    const normalizedEmail = String(email).trim().toLowerCase();
    const userRow = db.prepare('SELECT * FROM users WHERE email = ?').get(normalizedEmail);
    if (!userRow || !verifyPassword(password, userRow.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    if (!userRow.is_active) {
      return res.status(403).json({ error: 'This account has been deactivated.' });
    }

    const payload = getUserWithProfile(userRow.id);
    const token = signToken({ sub: userRow.id, role: userRow.role });
    res.json({ token, ...payload });
  });

  router.get('/me', requireAuth, (req, res) => {
    const payload = getUserWithProfile(req.user.id);
    res.json(payload);
  });

  router.put('/profile', requireAuth, (req, res) => {
    const body = req.body || {};
    const {
      full_name,
      department,
      phone,
      major,
      academic_level,
      year_of_study,
      gpa,
      household_income,
      residency_status,
      caste_category,
      enrollment_status,
      financial_need_summary,
      achievements,
      bank_account_last4,
    } = body;

    if (gpa !== undefined) {
      const numericGpa = Number(gpa);
      if (!Number.isFinite(numericGpa) || numericGpa < 0 || numericGpa > 4.0) {
        return res.status(400).json({ error: 'GPA must be between 0.0 and 4.0.' });
      }
    }
    if (year_of_study !== undefined) {
      const numericYear = Number(year_of_study);
      if (!Number.isInteger(numericYear) || numericYear < 1 || numericYear > 8) {
        return res.status(400).json({ error: 'Year of study must be an integer between 1 and 8.' });
      }
    }
    if (household_income !== undefined) {
      const numericIncome = Number(household_income);
      if (!Number.isFinite(numericIncome) || numericIncome < 0) {
        return res.status(400).json({ error: 'Household income must be a non-negative number.' });
      }
    }
    if (academic_level !== undefined && !ACADEMIC_LEVELS.includes(academic_level)) {
      return res.status(400).json({ error: 'Invalid academic level.' });
    }
    if (residency_status !== undefined && !RESIDENCY_STATUSES.includes(residency_status)) {
      return res.status(400).json({ error: 'Invalid residency status.' });
    }
    if (enrollment_status !== undefined && !ENROLLMENT_STATUSES.includes(enrollment_status)) {
      return res.status(400).json({ error: 'Invalid enrollment status.' });
    }
    if (caste_category !== undefined && !isValidCasteCategory(caste_category)) {
      return res.status(400).json({ error: 'Invalid caste category.' });
    }

    db.exec('BEGIN');
    try {
      db.prepare(
        `UPDATE users SET
          full_name = COALESCE(?, full_name),
          department = COALESCE(?, department),
          phone = COALESCE(?, phone)
         WHERE id = ?`
      ).run(
        full_name !== undefined ? String(full_name).trim() : null,
        department !== undefined ? String(department).trim() : null,
        phone !== undefined ? String(phone).trim() : null,
        req.user.id
      );

      if (req.user.role === 'student') {
        db.prepare(
          `UPDATE student_profiles SET
            major = COALESCE(?, major),
            academic_level = COALESCE(?, academic_level),
            year_of_study = COALESCE(?, year_of_study),
            gpa = COALESCE(?, gpa),
            household_income = COALESCE(?, household_income),
            residency_status = COALESCE(?, residency_status),
            caste_category = COALESCE(?, caste_category),
            enrollment_status = COALESCE(?, enrollment_status),
            financial_need_summary = COALESCE(?, financial_need_summary),
            achievements = COALESCE(?, achievements),
            bank_account_last4 = COALESCE(?, bank_account_last4),
            updated_at = datetime('now')
           WHERE user_id = ?`
        ).run(
          major ?? null,
          academic_level ?? null,
          year_of_study !== undefined ? Number(year_of_study) : null,
          gpa !== undefined ? Number(gpa) : null,
          household_income !== undefined ? Math.round(Number(household_income)) : null,
          residency_status ?? null,
          caste_category ?? null,
          enrollment_status ?? null,
          financial_need_summary ?? null,
          achievements ?? null,
          bank_account_last4 ?? null,
          req.user.id
        );
      }

      recordAudit(db, {
        actor: req.user,
        action: 'PROFILE_UPDATED',
        entityType: 'user',
        entityId: req.user.id,
        details: { fields_updated: Object.keys(body).filter((k) => body[k] !== undefined) },
      });

      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      return res.status(400).json({ error: err.message || 'Failed to update profile.' });
    }

    res.json(getUserWithProfile(req.user.id));
  });

  router.get('/notifications', requireAuth, (req, res) => {
    const notifications = db
      .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 30')
      .all(req.user.id);
    res.json({ notifications });
  });

  router.post('/notifications/read', requireAuth, (req, res) => {
    const { id } = req.body || {};
    if (id) {
      db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(id, req.user.id);
    } else {
      db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user.id);
    }
    res.json({ ok: true });
  });

  return router;
}
