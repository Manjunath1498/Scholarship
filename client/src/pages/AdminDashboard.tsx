import { useEffect, useState } from 'react';
import { Award, FileText, IndianRupee, Users, X } from 'lucide-react';
import { apiFetch } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';
import { formatINR } from '../utils/format';

interface AnalyticsResponse {
  totals: {
    total_students: number;
    total_reviewers: number;
    open_scholarships: number;
    total_fund_pool: number;
    submitted_applications: number;
    total_awards: number;
    total_committed_funds: number;
    total_disbursed_funds: number;
  };
  byStatus: { status: string; count: number }[];
  byCategory: { category: string; scholarship_count: number; pool_amount: number; application_count: number }[];
  reviewers: { id: number; full_name: string; department: string; pending_assigned: number; completed_reviews: number }[];
}

interface RankedApp {
  id: number;
  application_number: string;
  scholarship_id: number;
  status: string;
  eligibility_score: number;
  gpa_at_submission: number;
  income_at_submission: number;
  award_amount_offered: number | null;
  assigned_reviewer_id: number | null;
  assigned_reviewer_name: string | null;
  scholarship_title: string;
  scholarship_code: string;
  award_amount: number;
  total_fund_pool: number;
  max_recipients: number;
  student_name: string;
  student_code: string;
  major: string;
  caste_category?: string;
  avg_review_score: number;
  latest_recommendation: string | null;
}

export function AdminDashboard() {
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [ranked, setRanked] = useState<RankedApp[]>([]);
  const [decidingApp, setDecidingApp] = useState<RankedApp | null>(null);
  const [decisionStatus, setDecisionStatus] = useState('awarded');
  const [offerAmount, setOfferAmount] = useState('');
  const [decisionNotes, setDecisionNotes] = useState('');
  const [pageError, setPageError] = useState('');
  const [modalError, setModalError] = useState('');
  const [busy, setBusy] = useState(false);

  async function loadDashboard() {
    setPageError('');
    try {
      const [aRes, lRes] = await Promise.all([
        apiFetch<AnalyticsResponse>('/admin/analytics'),
        apiFetch<{ ranked: RankedApp[] }>('/admin/leaderboard'),
      ]);
      setAnalytics(aRes);
      setRanked(lRes.ranked);
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'Failed to load dashboard data.');
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  async function assignReviewer(appId: number, reviewerId: string) {
    setPageError('');
    try {
      await apiFetch(`/reviews/${appId}/assign`, {
        method: 'POST',
        body: JSON.stringify({ reviewer_id: reviewerId ? Number(reviewerId) : null }),
      });
      await loadDashboard();
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'Failed to update reviewer assignment.');
    }
  }

  function openDecision(app: RankedApp) {
    setDecidingApp(app);
    setDecisionStatus('awarded');
    setOfferAmount(String(app.award_amount));
    setDecisionNotes('');
    setModalError('');
  }

  async function submitDecision() {
    if (!decidingApp) return;
    setBusy(true);
    setModalError('');
    try {
      await apiFetch(`/admin/applications/${decidingApp.id}/decision`, {
        method: 'POST',
        body: JSON.stringify({
          status: decisionStatus,
          award_amount_offered: decisionStatus === 'awarded' ? Number(offerAmount) : undefined,
          decision_notes: decisionNotes,
        }),
      });
      setDecidingApp(null);
      await loadDashboard();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Decision failed.');
    } finally {
      setBusy(false);
    }
  }

  const t = analytics?.totals;
  const utilization = t && t.total_fund_pool > 0 ? Math.round((t.total_committed_funds / t.total_fund_pool) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total Scholarship Pool</span>
            <IndianRupee className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">
            {formatINR(t?.total_fund_pool ?? 0)}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">{t?.open_scholarships ?? 0} open programs</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Committed / Disbursed</span>
            <Award className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">
            {formatINR(t?.total_committed_funds ?? 0)}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            {utilization}% allocated &bull; {formatINR(t?.total_disbursed_funds ?? 0)} disbursed
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Submitted Applications</span>
            <FileText className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">{t?.submitted_applications ?? 0}</div>
          <div className="text-xs text-slate-500 mt-0.5">{t?.total_awards ?? 0} awards offered/accepted</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Registered Students</span>
            <Users className="w-4 h-4 text-sky-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">{t?.total_students ?? 0}</div>
          <div className="text-xs text-slate-500 mt-0.5">{t?.total_reviewers ?? 0} committee reviewers</div>
        </div>
      </div>

      {/* Category & Status Overview */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <h3 className="text-sm font-bold text-slate-900 mb-3">Funding Pools by Category</h3>
          <div className="space-y-3">
            {analytics?.byCategory.map((cat) => (
              <div key={cat.category} className="text-xs">
                <div className="flex justify-between mb-1">
                  <span className="font-semibold text-slate-800">
                    {cat.category} ({cat.scholarship_count} programs)
                  </span>
                  <span className="text-slate-600">
                    {formatINR(cat.pool_amount)} &bull; {cat.application_count} apps
                  </span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-slate-900 rounded-full"
                    style={{
                      width: `${Math.min(100, Math.round((cat.pool_amount / Math.max(1, t?.total_fund_pool || 1)) * 100))}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <h3 className="text-sm font-bold text-slate-900 mb-3">Reviewer Workload</h3>
          <div className="divide-y divide-slate-100">
            {analytics?.reviewers.map((rev) => (
              <div key={rev.id} className="py-2.5 flex items-center justify-between text-xs">
                <div>
                  <div className="font-semibold text-slate-900">{rev.full_name}</div>
                  <div className="text-slate-500">{rev.department || 'Committee'}</div>
                </div>
                <div className="text-right">
                  <span className="font-semibold text-amber-700">{rev.pending_assigned} pending</span>
                  <span className="text-slate-400 mx-1.5">&bull;</span>
                  <span className="text-emerald-700 font-semibold">{rev.completed_reviews} scored</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Ranked Applicant Allocation Leaderboard */}
      {pageError && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">{pageError}</div>
      )}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-base font-bold text-slate-900">Ranked Applicant Leaderboard &amp; Allocation</h3>
          <p className="text-xs text-slate-500">
            Assign reviewers, review weighted committee scores, and issue award decisions with automatic budget guardrails.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="text-left px-6 py-3">Applicant</th>
                <th className="text-left px-4 py-3">Program</th>
                <th className="text-left px-4 py-3">Scores</th>
                <th className="text-left px-4 py-3">Reviewer</th>
                <th className="text-left px-4 py-3">Status</th>
                <th className="text-right px-6 py-3">Decision</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ranked.map((app) => (
                <tr key={app.id} className="hover:bg-slate-50">
                  <td className="px-6 py-3.5">
                    <div className="font-semibold text-slate-900">{app.student_name}</div>
                    <div className="text-xs text-slate-500">
                      {app.application_number} &bull; GPA {Number(app.gpa_at_submission ?? 0).toFixed(2)} &bull;{' '}
                      {app.caste_category || 'General'}
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="font-medium text-slate-800">{app.scholarship_title}</div>
                    <div className="text-xs text-slate-500">Default {formatINR(app.award_amount)}</div>
                  </td>
                  <td className="px-4 py-3.5 text-xs">
                    <div className="font-bold text-slate-900">
                      Review: {app.avg_review_score > 0 ? `${app.avg_review_score}/100` : 'Pending'}
                    </div>
                    <div className="text-slate-500">Eligibility: {app.eligibility_score}%</div>
                  </td>
                  <td className="px-4 py-3.5">
                    <select
                      value={app.assigned_reviewer_id ?? ''}
                      onChange={(e) => assignReviewer(app.id, e.target.value)}
                      className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs bg-white"
                    >
                      <option value="">Unassigned</option>
                      {analytics?.reviewers.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.full_name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge value={app.status} />
                  </td>
                  <td className="px-6 py-3.5 text-right">
                    {!['accepted', 'declined'].includes(app.status) ? (
                      <button
                        onClick={() => openDecision(app)}
                        className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                      >
                        Decide
                      </button>
                    ) : (
                      <span className="text-xs font-semibold text-emerald-700">
                        {formatINR(app.award_amount_offered ?? 0)} Final
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Decision Modal */}
      {decidingApp && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <div className="text-xs text-amber-300">{decidingApp.application_number}</div>
                <h3 className="font-bold text-base">{decidingApp.student_name}</h3>
              </div>
              <button onClick={() => setDecidingApp(null)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              {modalError && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">{modalError}</div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Decision Status</label>
                <select
                  value={decisionStatus}
                  onChange={(e) => setDecisionStatus(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="awarded">Award Scholarship</option>
                  <option value="shortlisted">Shortlist</option>
                  <option value="waitlisted">Waitlist</option>
                  <option value="rejected">Reject</option>
                </select>
              </div>
              {decisionStatus === 'awarded' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Award Offer Amount (INR / ₹)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={offerAmount}
                    onChange={(e) => setOfferAmount(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Decision Notes</label>
                <textarea
                  rows={3}
                  value={decisionNotes}
                  onChange={(e) => setDecisionNotes(e.target.value)}
                  placeholder="Optional remarks shared on award letter..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  onClick={() => setDecidingApp(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  disabled={busy}
                  onClick={submitDecision}
                  className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50"
                >
                  Confirm Decision
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
