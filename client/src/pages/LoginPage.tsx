import React, { useState } from 'react';
import { Award, CheckCircle2, GraduationCap, Moon, ShieldCheck, Sun, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { CASTE_CATEGORIES } from '../utils/format';

/* ── Login preloader overlay ─────────────────────────────────────────────── */
function LoginPreloader({ message }: { message: string }) {
  return (
    <div className="sf-preloader-overlay">
      <div className="sf-preloader-logo">
        <div className="w-14 h-14 rounded-2xl bg-amber-500 text-slate-950 flex items-center justify-center shadow-xl">
          <GraduationCap className="w-7 h-7" />
        </div>
      </div>
      <div className="sf-preloader-ring" />
      <span className="sf-preloader-text">{message}</span>
    </div>
  );
}

export function LoginPage() {
  const { login, register } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [mode, setMode]                     = useState<'login' | 'register'>('login');
  const [email, setEmail]                   = useState('');
  const [password, setPassword]             = useState('');
  const [fullName, setFullName]             = useState('');
  const [major, setMajor]                   = useState('Computer Science');
  const [academicLevel, setAcademicLevel]   = useState('Undergraduate');
  const [gpa, setGpa]                       = useState('3.75');
  const [householdIncome, setHouseholdIncome] = useState('450000');
  const [residencyStatus, setResidencyStatus] = useState('Domestic');
  const [casteCategory, setCasteCategory]   = useState('General');
  const [busy, setBusy]                     = useState(false);
  const [preloaderMsg, setPreloaderMsg]     = useState('');
  const [error, setError]                   = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    setPreloaderMsg(mode === 'login' ? 'Signing you in…' : 'Creating your account…');
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register({
          email,
          password,
          full_name: fullName,
          department: major,
          major,
          academic_level: academicLevel,
          gpa: Number(gpa),
          household_income: Number(householdIncome),
          residency_status: residencyStatus,
          caste_category: casteCategory,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
      setBusy(false);
      setPreloaderMsg('');
    }
    // on success the AuthContext will redirect — no need to clear busy
  }

  async function demoSignIn(demoEmail: string, label: string) {
    setError('');
    setBusy(true);
    setPreloaderMsg(`Signing in as ${label}…`);
    try {
      await login(demoEmail, 'Password123!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login failed.');
      setBusy(false);
      setPreloaderMsg('');
    }
  }

  /* shared input classes */
  const inp =
    'w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 dark:focus:ring-amber-500 transition-colors';

  return (
    <>
      {/* ── Preloader overlay ──────────────────────────────────────────── */}
      {busy && preloaderMsg && <LoginPreloader message={preloaderMsg} />}

      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col lg:flex-row relative">

        {/* ── Dark/Light toggle (top-right corner) ───────────────────── */}
        <button
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="absolute top-4 right-4 z-10 p-2 rounded-lg bg-slate-800/70 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
          title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
        >
          {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
        </button>

        {/* ── Left Hero Panel ────────────────────────────────────────── */}
        <div className="lg:w-1/2 p-8 lg:p-14 flex flex-col justify-between bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950 border-b lg:border-b-0 lg:border-r border-slate-800">
          <div>
            <div className="inline-flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shadow-lg">
                <GraduationCap className="w-6 h-6" />
              </div>
              <div>
                <div className="text-xl font-bold tracking-tight text-white">ScholarFlow</div>
                <div className="text-xs text-slate-400">Student Scholarship Management System</div>
              </div>
            </div>

            <h1 className="mt-10 text-3xl lg:text-4xl font-bold tracking-tight text-white leading-tight">
              Transparent scholarship matching, committee review, and fund disbursement.
            </h1>
            <p className="mt-4 text-slate-300 text-sm lg:text-base max-w-xl leading-relaxed">
              Built for universities and foundations to automate eligibility verification, support
              double-blind rubric evaluation, enforce budget pool guardrails, and track every
              disbursement tranche.
            </p>

            <div className="mt-8 grid sm:grid-cols-2 gap-4 max-w-xl">
              {[
                {
                  icon: <CheckCircle2 className="w-5 h-5 text-emerald-400" />,
                  title: 'Rule-Based Eligibility',
                  desc: 'Live GPA, major, category, residency, and income matching.',
                },
                {
                  icon: <Users className="w-5 h-5 text-amber-400" />,
                  title: 'Double-Blind Review',
                  desc: 'Weighted rubrics with conflict-of-interest recusal.',
                },
                {
                  icon: <Award className="w-5 h-5 text-sky-400" />,
                  title: 'Budget Guardrails',
                  desc: 'Automatic fund pool & recipient cap enforcement.',
                },
                {
                  icon: <ShieldCheck className="w-5 h-5 text-indigo-400" />,
                  title: 'Audit & Disbursements',
                  desc: 'Immutable ledger & printable award letters.',
                },
              ].map((f) => (
                <div
                  key={f.title}
                  className="p-4 rounded-xl bg-slate-800/60 border border-slate-700/60"
                >
                  <div className="flex items-center gap-2.5 font-semibold text-sm text-white">
                    {f.icon}
                    {f.title}
                  </div>
                  <p className="text-xs text-slate-400 mt-1">{f.desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* One-click demo logins */}
          <div className="mt-10 pt-6 border-t border-slate-800">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
              One-Click Demo Access (Password: Password123!)
            </div>
            <div className="grid sm:grid-cols-3 gap-2.5">
              {[
                {
                  email: 'student@university.edu',
                  label: 'Student Portal',
                  name: 'Priya Nambiar',
                  color: 'text-amber-400',
                },
                {
                  email: 'reviewer@university.edu',
                  label: 'Committee Reviewer',
                  name: 'Prof. Raghavendra Iyengar',
                  color: 'text-sky-400',
                },
                {
                  email: 'admin@university.edu',
                  label: 'Aid Administrator',
                  name: 'Dr. Sujata Krishnamurthy',
                  color: 'text-emerald-400',
                },
              ].map((d) => (
                <button
                  key={d.email}
                  type="button"
                  disabled={busy}
                  onClick={() => demoSignIn(d.email, d.label)}
                  className="text-left p-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 transition-colors disabled:opacity-50"
                >
                  <div className={`text-xs font-bold ${d.color}`}>{d.label}</div>
                  <div className="text-xs text-white font-medium mt-0.5 truncate">{d.name}</div>
                  <div className="text-[11px] text-slate-400 truncate">{d.email}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* ── Right Form Panel ───────────────────────────────────────── */}
        <div className="lg:w-1/2 flex items-center justify-center p-6 sm:p-12 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white">
          <div className="w-full max-w-md bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 p-7">

            {/* Sign in / Register tab switcher */}
            <div className="flex rounded-xl bg-slate-100 dark:bg-slate-700/50 p-1 mb-6">
              {(['login', 'register'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => { setMode(m); setError(''); }}
                  className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-colors ${
                    mode === m
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {m === 'login' ? 'Sign In' : 'Student Registration'}
                </button>
              ))}
            </div>

            {/* Error message */}
            {error && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-400 text-xs font-medium">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Anjali Sharma"
                    className={inp}
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  University Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@university.edu"
                  className={inp}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className={inp}
                />
              </div>

              {mode === 'register' && (
                <div className="grid grid-cols-2 gap-3 pt-1">
                  {[
                    {
                      label: 'Major',
                      node: (
                        <input
                          type="text"
                          value={major}
                          onChange={(e) => setMajor(e.target.value)}
                          className={inp}
                        />
                      ),
                    },
                    {
                      label: 'Academic Level',
                      node: (
                        <select
                          value={academicLevel}
                          onChange={(e) => setAcademicLevel(e.target.value)}
                          className={inp}
                        >
                          <option>Undergraduate</option>
                          <option>Graduate</option>
                          <option>Doctoral</option>
                          <option>Diploma</option>
                        </select>
                      ),
                    },
                    {
                      label: 'GPA (0.0 – 4.0)',
                      node: (
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          max="4"
                          value={gpa}
                          onChange={(e) => setGpa(e.target.value)}
                          className={inp}
                        />
                      ),
                    },
                    {
                      label: 'Household Income (₹)',
                      node: (
                        <input
                          type="number"
                          min="0"
                          value={householdIncome}
                          onChange={(e) => setHouseholdIncome(e.target.value)}
                          className={inp}
                        />
                      ),
                    },
                    {
                      label: 'Residency Status',
                      node: (
                        <select
                          value={residencyStatus}
                          onChange={(e) => setResidencyStatus(e.target.value)}
                          className={inp}
                        >
                          <option>Domestic</option>
                          <option>Permanent Resident</option>
                          <option>International</option>
                        </select>
                      ),
                    },
                    {
                      label: 'Caste / Social Category',
                      node: (
                        <select
                          value={casteCategory}
                          onChange={(e) => setCasteCategory(e.target.value)}
                          className={inp}
                        >
                          {CASTE_CATEGORIES.map((cat) => (
                            <option key={cat}>{cat}</option>
                          ))}
                        </select>
                      ),
                    },
                  ].map(({ label, node }) => (
                    <div key={label}>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {label}
                      </label>
                      {node}
                    </div>
                  ))}
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-xl bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 text-sm font-semibold hover:bg-slate-800 dark:hover:bg-amber-400 disabled:opacity-50 transition-colors"
              >
                {busy
                  ? 'Please wait…'
                  : mode === 'login'
                  ? 'Sign In to Portal'
                  : 'Create Student Account'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </>
  );
}
