import React, { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { CASTE_CATEGORIES, CasteCategory } from '../utils/format';

export function ProfilePage() {
  const { user, profile, refreshUser } = useAuth();
  const isStudent = user?.role === 'student';

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [department, setDepartment] = useState(user?.department || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [major, setMajor] = useState(profile?.major || '');
  const [academicLevel, setAcademicLevel] = useState(profile?.academic_level || 'Undergraduate');
  const [yearOfStudy, setYearOfStudy] = useState(String(profile?.year_of_study ?? 1));
  const [gpa, setGpa] = useState(String(profile?.gpa ?? 0));
  const [householdIncome, setHouseholdIncome] = useState(String(profile?.household_income ?? 0));
  const [residencyStatus, setResidencyStatus] = useState(profile?.residency_status || 'Domestic');
  const [casteCategory, setCasteCategory] = useState<CasteCategory>(profile?.caste_category || 'General');
  const [enrollmentStatus, setEnrollmentStatus] = useState(profile?.enrollment_status || 'Full-Time');
  const [financialSummary, setFinancialSummary] = useState(profile?.financial_need_summary || '');
  const [achievements, setAchievements] = useState(profile?.achievements || '');
  const [bankLast4, setBankLast4] = useState(profile?.bank_account_last4 || '');
  const [busy, setBusy] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [error, setError] = useState('');

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setSavedMsg('');
    setError('');
    try {
      await apiFetch('/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          full_name: fullName,
          department,
          phone,
          ...(isStudent
            ? {
                major,
                academic_level: academicLevel,
                year_of_study: Number(yearOfStudy),
                gpa: Number(gpa),
                household_income: Number(householdIncome),
                residency_status: residencyStatus,
                caste_category: casteCategory,
                enrollment_status: enrollmentStatus,
                financial_need_summary: financialSummary,
                achievements,
                bank_account_last4: bankLast4,
              }
            : {}),
        }),
      });
      await refreshUser();
      setSavedMsg('Profile updated. Eligibility match scores have been recalculated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setBusy(false);
    }
  }

  const inp = 'w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 transition-colors';
  const sel = `${inp} cursor-pointer`;
  const lbl = 'block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1';

  return (
    <form onSubmit={handleSave} className="max-w-3xl bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 space-y-5">
      <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Account &amp; Eligibility Profile</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isStudent
              ? `Student ID: ${profile?.student_code} — Scholarship eligibility updates automatically from these metrics.`
              : `${user?.email} (${user?.role})`}
          </p>
        </div>
      </div>

      {savedMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          {savedMsg}
        </div>
      )}
      {error && (
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-400 text-xs font-medium">
          {error}
        </div>
      )}

      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className={lbl}>Full Name</label>
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className={inp}
          />
        </div>
        <div>
          <label className={lbl}>Department</label>
          <input
            type="text"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className={inp}
          />
        </div>
        <div>
          <label className={lbl}>Phone</label>
          <input
            type="text"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className={inp}
          />
        </div>
        <div>
          <label className={lbl}>Email</label>
          <input
            type="email"
            disabled
            value={user?.email || ''}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 px-3.5 py-2 text-sm text-slate-500 dark:text-slate-500"
          />
        </div>
      </div>

      {isStudent && (
        <>
          <div className="pt-2 border-t border-slate-200 dark:border-slate-700 grid sm:grid-cols-3 gap-4">
            <div>
              <label className={lbl}>Major / Field of Study</label>
              <input type="text" value={major} onChange={(e) => setMajor(e.target.value)} className={inp} />
            </div>
            <div>
              <label className={lbl}>Academic Level</label>
              <select value={academicLevel} onChange={(e) => setAcademicLevel(e.target.value as typeof academicLevel)} className={sel}>
                <option value="Undergraduate">Undergraduate</option>
                <option value="Graduate">Graduate</option>
                <option value="Doctoral">Doctoral</option>
                <option value="Diploma">Diploma</option>
              </select>
            </div>
            <div>
              <label className={lbl}>Year of Study</label>
              <input type="number" min={1} max={8} value={yearOfStudy} onChange={(e) => setYearOfStudy(e.target.value)} className={inp} />
            </div>
            <div>
              <label className={lbl}>Cumulative GPA (0 - 4.0)</label>
              <input type="number" step="0.01" min={0} max={4} value={gpa} onChange={(e) => setGpa(e.target.value)} className={inp} />
            </div>
            <div>
              <label className={lbl}>Household Income (INR)</label>
              <input type="number" min={0} value={householdIncome} onChange={(e) => setHouseholdIncome(e.target.value)} className={inp} />
            </div>
            <div>
              <label className={lbl}>Residency Status</label>
              <select value={residencyStatus} onChange={(e) => setResidencyStatus(e.target.value as typeof residencyStatus)} className={sel}>
                <option value="Domestic">Domestic</option>
                <option value="Permanent Resident">Permanent Resident</option>
                <option value="International">International</option>
              </select>
            </div>
            <div>
              <label className={lbl}>Caste / Social Category</label>
              <select value={casteCategory} onChange={(e) => setCasteCategory(e.target.value as CasteCategory)} className={sel}>
                {CASTE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={lbl}>Enrollment Status</label>
              <select value={enrollmentStatus} onChange={(e) => setEnrollmentStatus(e.target.value as typeof enrollmentStatus)} className={sel}>
                <option value="Full-Time">Full-Time</option>
                <option value="Part-Time">Part-Time</option>
              </select>
            </div>
            <div>
              <label className={lbl}>Direct Deposit Last 4</label>
              <input type="text" maxLength={4} value={bankLast4} onChange={(e) => setBankLast4(e.target.value)} placeholder="4821" className={inp} />
            </div>
          </div>

          <div>
            <label className={lbl}>Honors &amp; Achievements</label>
            <textarea rows={2} value={achievements} onChange={(e) => setAchievements(e.target.value)} className={inp} />
          </div>
          <div>
            <label className={lbl}>Financial Need Summary</label>
            <textarea rows={2} value={financialSummary} onChange={(e) => setFinancialSummary(e.target.value)} className={inp} />
          </div>
        </>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={busy}
          className="px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 text-sm font-semibold hover:bg-slate-800 dark:hover:bg-amber-400 disabled:opacity-50 transition-colors"
        >
          {busy ? 'Saving...' : 'Save Profile'}
        </button>
      </div>
    </form>
  );
}
