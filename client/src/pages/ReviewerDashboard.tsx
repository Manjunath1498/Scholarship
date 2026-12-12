import { useEffect, useState } from 'react';
import { ClipboardCheck, Shield } from 'lucide-react';
import { apiFetch } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';
import { ReviewModal, ReviewQueueItem } from '../components/ReviewModal';

export function ReviewerDashboard() {
  const [queue, setQueue] = useState<ReviewQueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeItem, setActiveItem] = useState<ReviewQueueItem | null>(null);

  async function loadQueue() {
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch<{ queue: ReviewQueueItem[] }>('/reviews/queue');
      setQueue(data.queue);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load review queue.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadQueue();
  }, []);

  const evaluatedCount = queue.filter((q) => q.my_review && !q.my_review.recommendation.includes('recused')).length;
  const pendingCount = queue.filter((q) => !q.my_review).length;

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>
      )}
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="text-xs font-medium text-slate-500">Assigned Queue</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{queue.length}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="text-xs font-medium text-slate-500">Pending Evaluation</div>
          <div className="text-2xl font-bold text-amber-600 mt-1">{pendingCount}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="text-xs font-medium text-slate-500">Completed Reviews</div>
          <div className="text-2xl font-bold text-emerald-700 mt-1">{evaluatedCount}</div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-bold text-slate-900">Committee Review Queue</h2>
          <p className="text-xs text-slate-500">
            Score applicants against each scholarship&apos;s weighted rubric. Blind-review programs redact applicant identity.
          </p>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading assigned applications...</div>
        ) : queue.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            No applications are currently assigned to you.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="text-left px-6 py-3">Applicant / ID</th>
                  <th className="text-left px-4 py-3">Scholarship</th>
                  <th className="text-left px-4 py-3">Metrics</th>
                  <th className="text-left px-4 py-3">App Status</th>
                  <th className="text-left px-4 py-3">My Score</th>
                  <th className="text-right px-6 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {queue.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="px-6 py-4">
                      <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                        {item.student_name}
                        {item.blind_review && (
                          <span title="Double-blind review">
                            <Shield className="w-3.5 h-3.5 text-indigo-600" />
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500">
                        {item.application_number} &bull; {item.major}
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="font-medium text-slate-800">{item.scholarship_title}</div>
                      <div className="text-xs text-slate-500">{item.scholarship_code}</div>
                    </td>
                    <td className="px-4 py-4 text-xs text-slate-600">
                      <div>GPA {Number(item.gpa ?? 0).toFixed(2)}</div>
                      <div>Eligibility {item.eligibility_score}%</div>
                    </td>
                    <td className="px-4 py-4">
                      <StatusBadge value={item.status} />
                    </td>
                    <td className="px-4 py-4 text-xs">
                      {item.my_review ? (
                        <div>
                          <div className="font-bold text-slate-900">{item.my_review.weighted_score} / 100</div>
                          <StatusBadge value={item.my_review.recommendation} />
                        </div>
                      ) : (
                        <span className="text-slate-400">Not scored</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => setActiveItem(item)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                      >
                        <ClipboardCheck className="w-3.5 h-3.5" />
                        {item.my_review ? 'Update Score' : 'Evaluate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {activeItem && (
        <ReviewModal
          item={activeItem}
          onClose={() => setActiveItem(null)}
          onSubmitted={loadQueue}
        />
      )}
    </div>
  );
}
