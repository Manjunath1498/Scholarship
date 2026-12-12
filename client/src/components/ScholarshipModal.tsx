import { Bookmark, CheckCircle2, FileText, Shield, X, XCircle } from 'lucide-react';
import { Scholarship } from '../types';
import { formatINR, getTodayIST } from '../utils/format';
import { StatusBadge } from './StatusBadge';

interface ScholarshipModalProps {
  scholarship: Scholarship;
  isStudent: boolean;
  onClose: () => void;
  onToggleBookmark: (id: number) => void;
  onStartApply: (scholarship: Scholarship) => void;
}

export function ScholarshipModal({
  scholarship,
  isStudent,
  onClose,
  onToggleBookmark,
  onStartApply,
}: ScholarshipModalProps) {
  const poolPercent = Math.min(
    100,
    Math.round((scholarship.allocated_amount / Math.max(1, scholarship.total_fund_pool)) * 100)
  );
  const isExpired = scholarship.deadline < getTodayIST();
  const canApply = scholarship.status === 'open' && !isExpired;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-3xl w-full shadow-2xl border border-slate-200 overflow-hidden my-8">
        <div className="px-6 py-5 bg-slate-900 text-white flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-amber-300 font-medium">
              <span>{scholarship.code}</span>
              <span>&bull;</span>
              <span>{scholarship.category}</span>
              <span>&bull;</span>
              <span>{scholarship.funding_type}</span>
            </div>
            <h2 className="text-xl font-bold mt-1">{scholarship.title}</h2>
            <p className="text-sm text-slate-300 mt-0.5">Sponsored by {scholarship.sponsor}</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-xs text-slate-500">Award Amount</div>
              <div className="text-lg font-bold text-slate-900">{formatINR(scholarship.award_amount)}</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-xs text-slate-500">Deadline</div>
              <div className="text-sm font-semibold text-slate-900 mt-1">{scholarship.deadline}</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-xs text-slate-500">Max Recipients</div>
              <div className="text-lg font-bold text-slate-900">
                {scholarship.awarded_count} / {scholarship.max_recipients}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-xs text-slate-500">Status</div>
              <div className="mt-1">
                <StatusBadge value={scholarship.status} />
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900 mb-1.5">Program Overview</h3>
            <p className="text-sm text-slate-600 leading-relaxed">{scholarship.description}</p>
            {scholarship.renewable_terms && (
              <p className="text-xs text-slate-500 mt-2 bg-slate-50 p-3 rounded-lg border border-slate-200">
                <strong>Renewal Terms:</strong> {scholarship.renewable_terms}
              </p>
            )}
            {scholarship.blind_review && (
              <div className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-indigo-700 bg-indigo-50 px-3 py-1 rounded-full border border-indigo-200">
                <Shield className="w-3.5 h-3.5" />
                Double-Blind Committee Review Enabled
              </div>
            )}
            <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-600">
              <span className="px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200">
                Eligible Categories:{' '}
                <strong className="text-slate-900">
                  {scholarship.eligible_castes?.includes('All') || !scholarship.eligible_castes?.length
                    ? 'All Categories'
                    : scholarship.eligible_castes.join(', ')}
                </strong>
              </span>
            </div>
          </div>

          {scholarship.eligibility && (
            <div className="rounded-xl border border-slate-200 p-4 bg-slate-50/70">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-slate-900">Your Eligibility Assessment</h3>
                <span
                  className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                    scholarship.eligibility.eligible
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  Match Score: {scholarship.eligibility.score}%
                </span>
              </div>
              <div className="space-y-2">
                {scholarship.eligibility.checks.map((chk) => (
                  <div key={chk.criterion} className="flex items-start gap-2 text-xs">
                    {chk.passed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <span className="font-semibold text-slate-800">{chk.criterion}: </span>
                      <span className="text-slate-600">{chk.detail}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="border border-slate-200 rounded-xl p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Required Documents
              </h3>
              <ul className="space-y-1.5 text-sm text-slate-700">
                {scholarship.required_documents.map((doc) => (
                  <li key={doc} className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-slate-400" />
                    {doc}
                  </li>
                ))}
              </ul>
            </div>

            <div className="border border-slate-200 rounded-xl p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Evaluation Rubric Weights
              </h3>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-600">Academic Merit</span>
                  <span className="font-semibold">{scholarship.rubric_weights.academic ?? 35}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Financial Need</span>
                  <span className="font-semibold">{scholarship.rubric_weights.financial_need ?? 30}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Statement / Proposal</span>
                  <span className="font-semibold">{scholarship.rubric_weights.essay ?? 20}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Recommendations</span>
                  <span className="font-semibold">{scholarship.rubric_weights.recommendations ?? 15}%</span>
                </div>
              </div>
            </div>
          </div>

          <div className="border border-slate-200 rounded-xl p-4">
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-medium text-slate-700">
                Fund Pool Utilization ({formatINR(scholarship.allocated_amount)} of{' '}
                {formatINR(scholarship.total_fund_pool)})
              </span>
              <span className="text-slate-500">{poolPercent}% allocated</span>
            </div>
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${poolPercent}%` }} />
            </div>
          </div>
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          {isStudent ? (
            <>
              <button
                onClick={() => onToggleBookmark(scholarship.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border transition-colors ${
                  scholarship.is_bookmarked
                    ? 'bg-amber-50 border-amber-300 text-amber-800'
                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Bookmark className="w-4 h-4" />
                {scholarship.is_bookmarked ? 'Saved' : 'Save Scholarship'}
              </button>

              {scholarship.my_application ? (
                <div className="flex items-center gap-2 text-sm">
                  <span className="text-slate-600">
                    Application {scholarship.my_application.application_number}:
                  </span>
                  <StatusBadge value={scholarship.my_application.status} />
                </div>
              ) : (
                <button
                  disabled={!canApply}
                  onClick={() => onStartApply(scholarship)}
                  className="px-5 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-50"
                >
                  {canApply ? 'Start Application' : isExpired ? 'Deadline Passed' : 'Applications Closed'}
                </button>
              )}
            </>
          ) : (
            <div className="ml-auto">
              <button
                onClick={onClose}
                className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
              >
                Close
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
