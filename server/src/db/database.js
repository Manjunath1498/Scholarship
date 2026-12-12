import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SERVER_ROOT = path.resolve(__dirname, '..', '..');

export function getDbPath() {
  if (process.env.SSMS_DB_PATH) {
    return process.env.SSMS_DB_PATH;
  }
  return path.join(SERVER_ROOT, 'data', 'scholarship.db');
}

export function createDatabase(dbPath = getDbPath()) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (dbPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }
  initializeSchema(db);
  return db;
}

function ensureColumn(db, tableName, columnName, columnDef) {
  const columns = db.prepare(`PRAGMA table_info(${tableName})`).all();
  if (!columns.some((col) => col.name === columnName)) {
    db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${columnDef}`);
  }
}

export function initializeSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('student', 'reviewer', 'admin')),
      full_name TEXT NOT NULL,
      department TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS student_profiles (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      student_code TEXT UNIQUE NOT NULL,
      major TEXT NOT NULL DEFAULT '',
      academic_level TEXT NOT NULL DEFAULT 'Undergraduate' CHECK(academic_level IN ('Undergraduate', 'Graduate', 'Doctoral', 'Diploma')),
      year_of_study INTEGER NOT NULL DEFAULT 1,
      gpa REAL NOT NULL DEFAULT 0.0 CHECK(gpa >= 0.0 AND gpa <= 4.0),
      household_income INTEGER NOT NULL DEFAULT 0,
      residency_status TEXT NOT NULL DEFAULT 'Domestic' CHECK(residency_status IN ('Domestic', 'International', 'Permanent Resident')),
      caste_category TEXT NOT NULL DEFAULT 'General' CHECK(caste_category IN ('General', 'OBC', 'SC', 'ST', 'EWS')),
      enrollment_status TEXT NOT NULL DEFAULT 'Full-Time' CHECK(enrollment_status IN ('Full-Time', 'Part-Time')),
      financial_need_summary TEXT NOT NULL DEFAULT '',
      achievements TEXT NOT NULL DEFAULT '',
      bank_account_last4 TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS scholarships (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      sponsor TEXT NOT NULL,
      category TEXT NOT NULL CHECK(category IN ('Merit', 'Need-Based', 'STEM', 'Research', 'Leadership', 'Diversity')),
      funding_type TEXT NOT NULL CHECK(funding_type IN ('Tuition Waiver', 'Stipend', 'One-Time Grant', 'Renewable Grant')),
      award_amount INTEGER NOT NULL CHECK(award_amount > 0),
      total_fund_pool INTEGER NOT NULL CHECK(total_fund_pool > 0),
      max_recipients INTEGER NOT NULL CHECK(max_recipients > 0),
      min_gpa REAL NOT NULL DEFAULT 0.0,
      max_income INTEGER,
      eligible_levels TEXT NOT NULL DEFAULT '["Undergraduate","Graduate"]',
      eligible_majors TEXT NOT NULL DEFAULT '["All"]',
      eligible_residency TEXT NOT NULL DEFAULT '["Domestic","International","Permanent Resident"]',
      eligible_castes TEXT NOT NULL DEFAULT '["All"]',
      required_documents TEXT NOT NULL DEFAULT '["Academic Transcript","Statement of Purpose"]',
      rubric_weights TEXT NOT NULL DEFAULT '{"academic":35,"financial_need":30,"essay":20,"recommendations":15}',
      blind_review INTEGER NOT NULL DEFAULT 0,
      renewable_terms TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL,
      deadline TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('draft', 'open', 'closed', 'archived')),
      created_by INTEGER REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS bookmarks (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      scholarship_id INTEGER NOT NULL REFERENCES scholarships(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, scholarship_id)
    );

    CREATE TABLE IF NOT EXISTS applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      application_number TEXT UNIQUE NOT NULL,
      scholarship_id INTEGER NOT NULL REFERENCES scholarships(id) ON DELETE CASCADE,
      student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN (
        'draft', 'submitted', 'under_review', 'shortlisted',
        'awarded', 'accepted', 'declined', 'waitlisted', 'rejected', 'withdrawn'
      )),
      statement_of_purpose TEXT NOT NULL DEFAULT '',
      need_justification TEXT NOT NULL DEFAULT '',
      gpa_at_submission REAL,
      income_at_submission INTEGER,
      caste_at_submission TEXT,
      eligibility_score INTEGER NOT NULL DEFAULT 0,
      eligibility_snapshot TEXT NOT NULL DEFAULT '{}',
      assigned_reviewer_id INTEGER REFERENCES users(id),
      award_amount_offered INTEGER,
      decision_notes TEXT NOT NULL DEFAULT '',
      submitted_at TEXT,
      decided_at TEXT,
      accepted_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(scholarship_id, student_id)
    );

    CREATE TABLE IF NOT EXISTS application_documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      application_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
      doc_type TEXT NOT NULL,
      original_name TEXT NOT NULL,
      stored_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      verified INTEGER NOT NULL DEFAULT 0,
      uploaded_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      application_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
      reviewer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      academic_score INTEGER NOT NULL CHECK(academic_score BETWEEN 0 AND 100),
      financial_need_score INTEGER NOT NULL CHECK(financial_need_score BETWEEN 0 AND 100),
      essay_score INTEGER NOT NULL CHECK(essay_score BETWEEN 0 AND 100),
      recommendation_score INTEGER NOT NULL CHECK(recommendation_score BETWEEN 0 AND 100),
      weighted_score REAL NOT NULL,
      recommendation TEXT NOT NULL CHECK(recommendation IN ('recommend_award', 'shortlist', 'waitlist', 'not_recommended', 'recused')),
      comments TEXT NOT NULL DEFAULT '',
      is_recused INTEGER NOT NULL DEFAULT 0,
      reviewed_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(application_id, reviewer_id)
    );

    CREATE TABLE IF NOT EXISTS disbursements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      application_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
      scholarship_id INTEGER NOT NULL REFERENCES scholarships(id) ON DELETE CASCADE,
      student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      tranche_label TEXT NOT NULL,
      amount INTEGER NOT NULL CHECK(amount > 0),
      status TEXT NOT NULL DEFAULT 'scheduled' CHECK(status IN ('scheduled', 'processing', 'disbursed', 'on_hold', 'cancelled')),
      scheduled_date TEXT NOT NULL,
      disbursed_date TEXT,
      reference_code TEXT,
      notes TEXT NOT NULL DEFAULT '',
      created_by INTEGER REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_id INTEGER REFERENCES users(id),
      actor_name TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'info' CHECK(type IN ('info', 'success', 'warning', 'action')),
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_applications_student ON applications(student_id);
    CREATE INDEX IF NOT EXISTS idx_applications_scholarship ON applications(scholarship_id);
    CREATE INDEX IF NOT EXISTS idx_applications_reviewer ON applications(assigned_reviewer_id);
    CREATE INDEX IF NOT EXISTS idx_disbursements_student ON disbursements(student_id);
    CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_logs(entity_type, entity_id);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);
  `);

  // Safe migrations for pre-existing databases
  ensureColumn(
    db,
    'student_profiles',
    'caste_category',
    "TEXT NOT NULL DEFAULT 'General' CHECK(caste_category IN ('General', 'OBC', 'SC', 'ST', 'EWS'))"
  );
  ensureColumn(db, 'scholarships', 'eligible_castes', `TEXT NOT NULL DEFAULT '["All"]'`);
  ensureColumn(db, 'applications', 'caste_at_submission', 'TEXT');
}
