import { useEffect, useState } from 'react';
import { FileText, Printer } from 'lucide-react';
import { apiFetch } from '../api/client';
import { Application } from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { ApplicationModal } from '../components/ApplicationModal';
import { AwardLetterModal } from '../components/AwardLetterModal';
import { formatINR } from '../utils/format';

export function ApplicationsPage() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeApp, setActiveApp] = useState<Application | null>(null);
  const [letterApp, setLetterApp] = useState<Application | null>(null);

  async function loadApps() {
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch<{ applications: Application[] }>('/applications');
      setApplications(data.applications);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load applications.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadApps();
  }, []);

  if (loading) {
    return <div className="h-48 rounded-2xl bg-white border border-slate-200 animate-pulse" />;
  }

  return (
    <div className="space-y-4">
      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>
      )}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">My Scholarship Applications</h2>
            <p className="text-xs text-slate-500">
              Track committee progress, upload required documents, and accept award offers.
            </p>
          </div>
          <span className="text-xs font-semibold text-slate-600">{applications.length} total</span>
        </div>

        {applications.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            You have not created any applications yet. Visit the Scholarships tab to apply.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="text-left px-6 py-3">Application</th>
                  <th className="text-left px-4 py-3">Category</th>
                  <th className="text-left px-4 py-3">Award</th>
                  <th className="text-left px-4 py-3">Docs</th>
                  <th className="text-left px-4 py-3">Status</th>
                  <th className="text-right px-6 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {applications.map((app) => (
                  <tr key={app.id} className="hover:bg-slate-50">
                    <td className="px-6 py-4">
                      <div className="font-semibold text-slate-900">{app.scholarship_title}</div>
                      <div className="text-xs text-slate-500">
                        {app.application_number} &bull; Deadline {app.scholarship_deadline}
                      </div>
                    </td>
                    <td className="px-4 py-4 text-xs text-slate-600">{app.scholarship_category}</td>
                    <td className="px-4 py-4 font-semibold text-slate-900">
                      {formatINR(app.award_amount_offered ?? app.scholarship_award_amount)}
                    </td>
                    <td className="px-4 py-4 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <FileText className="w-3.5 h-3.5" />
                        {app.documents.length}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <StatusBadge value={app.status} />
                    </td>
                    <td className="px-6 py-4 text-right space-x-2">
                      {['awarded', 'accepted'].includes(app.status) && (
                        <button
                          onClick={() => setLetterApp(app)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-800 text-xs font-semibold hover:bg-emerald-100"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Award Letter
                        </button>
                      )}
                      <button
                        onClick={() => setActiveApp(app)}
                        className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                      >
                        {app.status === 'draft' ? 'Edit & Submit' : app.status === 'awarded' ? 'Respond' : 'View'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {activeApp && (
        <ApplicationModal
          mode="edit"
          application={activeApp}
          onClose={() => setActiveApp(null)}
          onSaved={loadApps}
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
