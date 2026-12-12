import { useEffect, useState } from 'react';
import { ArrowRight, Award, CheckCircle2, FileText, IndianRupee, Sparkles } from 'lucide-react';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Application, Disbursement, Scholarship } from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { NavTab } from '../components/Layout';
import { ApplicationModal } from '../components/ApplicationModal';
import { AwardLetterModal } from '../components/AwardLetterModal';
import { formatINR } from '../utils/format';

export function StudentDashboard({ onNavigate }: { onNavigate: (tab: NavTab) => void }) {
  const { user, profile } = useAuth();
  const [scholarships, setScholarships] = useState<Scholarship[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [disbursements, setDisbursements] = useState<Disbursement[]>([]);
  const [activeApp, setActiveApp] = useState<Application | null>(null);
  const [letterApp, setLetterApp] = useState<Application | null>(null);
  const [error, setError] = useState('');

  async function loadAll() {
    setError('');
    try {
      const [schRes, appRes, disbRes] = await Promise.all([
        apiFetch<{ scholarships: Scholarship[] }>('/scholarships'),
        apiFetch<{ applications: Application[] }>('/applications'),
        apiFetch<{ disbursements: Disbursement[] }>('/disbursements'),
      ]);
      setScholarships(schRes.scholarships);
      setApplications(appRes.applications);
      setDisbursements(disbRes.disbursements);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard.');
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  const openScholarships = scholarships.filter((s) => s.status === 'open');
  const eligibleScholarships = openScholarships.filter((s) => s.eligibility?.eligible);
  const awardedTotal = applications
    .filter((a) => ['awarded', 'accepted'].includes(a.status))
    .reduce((sum, a) => sum + Number(a.award_amount_offered ?? 0), 0);
  const disbursedTotal = disbursements
    .filter((d) => d.status === 'disbursed')
    .reduce((sum, d) => sum + Number(d.amount), 0);
  const pendingOffer = applications.find((a) => a.status === 'awarded');

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>
      )}
      {/* Greeting Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-slate-900 to-indigo-950 text-white p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-wider text-amber-300 font-semibold">
            {profile?.student_code} &bull; {profile?.major} ({profile?.academic_level})
          </div>
          <h2 className="text-2xl font-bold mt-1">Welcome back, {user?.full_name}</h2>
          <p className="text-sm text-slate-300 mt-1">
            Current GPA: <strong>{Number(profile?.gpa ?? 0).toFixed(2)}</strong> &bull; You match{' '}
            <strong>{eligibleScholarships.length}</strong> open scholarship programs.
          </p>
        </div>
        <button
          onClick={() => onNavigate('scholarships')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 text-slate-950 text-sm font-bold hover:bg-amber-400"
        >
          Browse Matched Scholarships
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {pendingOffer && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Sparkles className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-emerald-950">
                Action Required: Scholarship Offer of{' '}
                {formatINR(pendingOffer.award_amount_offered ?? 0)}
              </div>
              <div className="text-xs text-emerald-800 mt-0.5">
                {pendingOffer.scholarship_title} ({pendingOffer.application_number}) is awaiting your acceptance.
              </div>
            </div>
          </div>
          <button
            onClick={() => setActiveApp(pendingOffer)}
            className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
          >
            Review &amp; Accept Offer
          </button>
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Eligible Programs</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">{eligibleScholarships.length}</div>
          <div className="text-xs text-slate-500 mt-0.5">of {openScholarships.length} total open</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Applications</span>
            <FileText className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">{applications.length}</div>
          <div className="text-xs text-slate-500 mt-0.5">
            {applications.filter((a) => a.status === 'draft').length} draft(s)
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Total Awarded</span>
            <Award className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">{formatINR(awardedTotal)}</div>
          <div className="text-xs text-slate-500 mt-0.5">Committed institutional aid</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Funds Disbursed</span>
            <IndianRupee className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">{formatINR(disbursedTotal)}</div>
          <div className="text-xs text-slate-500 mt-0.5">
            {disbursements.filter((d) => d.status === 'scheduled').length} scheduled tranche(s)
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Recent Applications */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-900">Your Applications</h3>
            <button
              onClick={() => onNavigate('applications')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
            >
              View All
            </button>
          </div>
          {applications.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">No applications started yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {applications.slice(0, 5).map((app) => (
                <div
                  key={app.id}
                  onClick={() => setActiveApp(app)}
                  className="py-3 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50 -mx-2 px-2 rounded-lg"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">{app.scholarship_title}</div>
                    <div className="text-xs text-slate-500">
                      {app.application_number} &bull; Match {app.eligibility_score}%
                    </div>
                  </div>
                  <StatusBadge value={app.status} />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Disbursement Timeline */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <h3 className="text-sm font-bold text-slate-900 mb-4">Disbursement Schedule</h3>
          {disbursements.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              Disbursement tranches appear here once an award is accepted.
            </p>
          ) : (
            <div className="space-y-3">
              {disbursements.map((d) => (
                <div key={d.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-slate-900">{d.tranche_label}</div>
                    <div className="text-[11px] text-slate-500">
                      {d.scholarship_title} &bull; {d.scheduled_date}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-bold text-slate-900">{formatINR(d.amount)}</div>
                    <StatusBadge value={d.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {activeApp && (
        <ApplicationModal
          mode="edit"
          application={activeApp}
          onClose={() => setActiveApp(null)}
          onSaved={loadAll}
          onOpenAwardLetter={(app) => {
            setActiveApp(null);
            setLetterApp(app);
          }}
        />
      )}

      {letterApp && <AwardLetterModal application={letterApp} onClose={() => setLetterApp(null)} />}
    </div>
  );
}
