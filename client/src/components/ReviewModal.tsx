import { useState } from 'react';
import { Download, Shield, X } from 'lucide-react';
import { apiFetch, downloadDocument } from '../api/client';
import { ApplicationDocument } from '../types';
import { formatINR } from '../utils/format';
import { StatusBadge } from './StatusBadge';

export interface ReviewQueueItem {
  id: number;
  application_number: string;
  scholarship_id: number;
  scholarship_title: string;
  scholarship_code: string;
  scholarship_award_amount: number;
  blind_review: boolean;
  rubric_weights: {
    academic?: number;
    financial_need?: number;
    essay?: number;
    recommendations?: number;
  };
  status: string;
  submitted_at: string;
  eligibility_score: number;
  statement_of_purpose: string;
  need_justification: string;
  student_name: string;
  student_email: string;
  student_code: string;
  major: string;
  academic_level: string;
  gpa: number;
  household_income: number;
  residency_status: string;
  caste_category: string;
  achievements: string;
  financial_need_summary: string;
  documents: ApplicationDocument[];
  my_review: {
    academic_score: number;
    financial_need_score: number;
    essay_score: number;
    recommendation_score: number;
    weighted_score: number;
    recommendation: 'recommend_award' | 'shortlist' | 'waitlist' | 'not_recommended' | 'recused';
    comments: string;
  } | null;
}

export function ReviewModal({
  item,
  onClose,
  onSubmitted,
}: {
  item: ReviewQueueItem;
  onClose: () => void;
  onSubmitted: () => void;
}) {
  const [academic, setAcademic] = useState(item.my_review?.academic_score ?? 85);
  const [financialNeed, setFinancialNeed] = useState(item.my_review?.financial_need_score ?? 80);
  const [essay, setEssay] = useState(item.my_review?.essay_score ?? 85);
  const [recScore, setRecScore] = useState(item.my_review?.recommendation_score ?? 85);
  const [recommendation, setRecommendation] = useState<string>(
    item.my_review?.recommendation && item.my_review.recommendation !== 'recused'
      ? item.my_review.recommendation
      : 'shortlist'
  );
  const [comments, setComments] = useState(item.my_review?.comments ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const w = {
    academic: item.rubric_weights.academic ?? 35,
    financial_need: item.rubric_weights.financial_need ?? 30,
    essay: item.rubric_weights.essay ?? 20,
    recommendations: item.rubric_weights.recommendations ?? 15,
  };
  const totalW = w.academic + w.financial_need + w.essay + w.recommendations || 100;
  const previewWeighted = (
    (academic * w.academic + financialNeed * w.financial_need + essay * w.essay + recScore * w.recommendations) /
    totalW
  ).toFixed(2);

  async function submitEvaluation(isRecused = false) {
    setBusy(true);
    setError('');
    try {
      await apiFetch(`/reviews/${item.id}/evaluate`, {
        method: 'POST',
        body: JSON.stringify(
          isRecused
            ? { is_recused: true, comments: comments || 'Conflict of interest declared.' }
            : {
                academic_score: academic,
                financial_need_score: financialNeed,
                essay_score: essay,
                recommendation_score: recScore,
                recommendation,
                comments,
              }
        ),
      });
      onSubmitted();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit review.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-4xl w-full shadow-2xl border border-slate-200 overflow-hidden my-8">
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs text-amber-300">
              <span>{item.application_number}</span>
              <span>&bull;</span>
              <span>{item.scholarship_title}</span>
            </div>
            <h2 className="text-lg font-bold">{item.student_name}</h2>
          </div>
          <div className="flex items-center gap-3">
            <StatusBadge value={item.status} />
            <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 grid lg:grid-cols-2 gap-6 max-h-[75vh] overflow-y-auto">
          {/* Applicant Dossier */}
          <div className="space-y-4">
            {item.blind_review && (
              <div className="flex items-center gap-2 text-xs font-medium text-indigo-800 bg-indigo-50 border border-indigo-200 rounded-lg p-3">
                <Shield className="w-4 h-4 shrink-0" />
                Double-blind review active: applicant identity is masked.
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-slate-500">Major &amp; Level</div>
                <div className="font-semibold text-slate-900 mt-0.5">
                  {item.major} ({item.academic_level})
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-slate-500">GPA / Eligibility</div>
                <div className="font-semibold text-slate-900 mt-0.5">
                  {Number(item.gpa ?? 0).toFixed(2)} GPA &bull; {item.eligibility_score}% match
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-slate-500">Household Income</div>
                <div className="font-semibold text-slate-900 mt-0.5">
                  {formatINR(item.household_income ?? 0)}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-slate-500">Residency &amp; Category</div>
                <div className="font-semibold text-slate-900 mt-0.5">
                  {item.residency_status} &bull; {item.caste_category || 'General'}
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Statement of Purpose
              </h3>
              <p className="text-sm text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-200 leading-relaxed">
                {item.statement_of_purpose || 'No statement provided.'}
              </p>
            </div>

            {(item.need_justification || item.financial_need_summary) && (
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Financial Need Context
                </h3>
                <p className="text-xs text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-200 leading-relaxed">
                  {item.need_justification || item.financial_need_summary}
                </p>
              </div>
            )}

            {item.achievements && (
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Achievements
                </h3>
                <p className="text-xs text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-200">
                  {item.achievements}
                </p>
              </div>
            )}

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Uploaded Documents
              </h3>
              {item.documents.length === 0 ? (
                <div className="text-xs text-slate-500">No documents attached.</div>
              ) : (
                <div className="space-y-1.5">
                  {item.documents.map((doc) => (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={async () => {
                        try {
                          await downloadDocument(item.id, doc.id, doc.original_name);
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Download failed.');
                        }
                      }}
                      className="w-full text-left flex items-center justify-between p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs"
                    >
                      <span>
                        <strong className="text-slate-800">{doc.doc_type}:</strong>{' '}
                        <span className="text-slate-600">{doc.original_name}</span>
                      </span>
                      <Download className="w-3.5 h-3.5 text-slate-500" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Rubric Form */}
          <div className="space-y-4 border-t lg:border-t-0 lg:border-l border-slate-200 pt-4 lg:pt-0 lg:pl-6">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Committee Rubric Scoring</h3>
              <div className="px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">
                Weighted: {previewWeighted} / 100
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>
            )}

            <div className="space-y-3">
              {[
                { label: `Academic Merit (${w.academic}%)`, val: academic, set: setAcademic },
                { label: `Financial Need (${w.financial_need}%)`, val: financialNeed, set: setFinancialNeed },
                { label: `Essay & Vision (${w.essay}%)`, val: essay, set: setEssay },
                { label: `Recommendations (${w.recommendations}%)`, val: recScore, set: setRecScore },
              ].map((criterion) => (
                <div key={criterion.label}>
                  <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
                    <span>{criterion.label}</span>
                    <span className="font-bold text-slate-900">{criterion.val} / 100</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={criterion.val}
                    onChange={(e) => criterion.set(Number(e.target.value))}
                    className="w-full accent-slate-900"
                  />
                </div>
              ))}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Committee Recommendation
              </label>
              <select
                value={recommendation}
                onChange={(e) => setRecommendation(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="recommend_award">Recommend Award</option>
                <option value="shortlist">Shortlist for Final Panel</option>
                <option value="waitlist">Waitlist</option>
                <option value="not_recommended">Not Recommended</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Evaluation Comments
              </label>
              <textarea
                rows={4}
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                placeholder="Provide objective rationale for the committee..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <button
                disabled={busy}
                onClick={() => submitEvaluation(true)}
                className="px-3 py-2 rounded-lg border border-rose-200 text-rose-700 text-xs font-medium hover:bg-rose-50"
              >
                Declare Conflict / Recuse
              </button>
              <button
                disabled={busy}
                onClick={() => submitEvaluation(false)}
                className="px-5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50"
              >
                Save Evaluation
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
