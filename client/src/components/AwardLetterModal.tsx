import { GraduationCap, Printer, X } from 'lucide-react';
import { Application } from '../types';
import { formatINR } from '../utils/format';

export function AwardLetterModal({
  application,
  onClose,
}: {
  application: Application;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden">
        <div className="no-print px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <span className="text-sm font-semibold text-slate-800">Official Scholarship Award Letter</span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / Save PDF
            </button>
            <button onClick={onClose} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-8 sm:p-10 space-y-6 text-slate-800">
          <div className="flex items-start justify-between border-b border-slate-200 pb-6">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-slate-900 text-amber-400 flex items-center justify-center">
                <GraduationCap className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900">Office of Financial Aid &amp; Scholarships</h2>
                <p className="text-xs text-slate-500">Official Award Determination Notice</p>
              </div>
            </div>
            <div className="text-right text-xs text-slate-500">
              <div>Ref: {application.application_number}</div>
              <div>Code: {application.scholarship_code}</div>
            </div>
          </div>

          <div className="space-y-1 text-sm">
            <p className="font-semibold text-slate-900">{application.student_name}</p>
            <p className="text-slate-600">
              Student ID: {application.student_code} &bull; {application.major} ({application.academic_level})
            </p>
            <p className="text-slate-600">{application.student_email}</p>
          </div>

          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5">
            <div className="text-xs uppercase tracking-wider font-semibold text-emerald-700">
              Award Confirmation
            </div>
            <div className="mt-1 text-xl font-bold text-slate-900">{application.scholarship_title}</div>
            <div className="mt-2 flex flex-wrap gap-6 text-sm">
              <div>
                <span className="text-slate-500">Award Amount: </span>
                <span className="font-bold text-emerald-700">
                  {formatINR(application.award_amount_offered ?? application.scholarship_award_amount)}
                </span>
              </div>
              <div>
                <span className="text-slate-500">Status: </span>
                <span className="font-semibold capitalize">{application.status}</span>
              </div>
              {application.accepted_at && (
                <div>
                  <span className="text-slate-500">Accepted On: </span>
                  <span className="font-medium">{new Date(application.accepted_at).toLocaleDateString()}</span>
                </div>
              )}
            </div>
          </div>

          <div className="text-sm leading-relaxed space-y-3 text-slate-700">
            <p>
              On behalf of the Scholarship Selection Committee and {application.scholarship_sponsor}, we are pleased
              to confirm your selection for the <strong>{application.scholarship_title}</strong>.
            </p>
            {application.renewable_terms && (
              <p>
                <strong>Renewal &amp; Stewardship Terms:</strong> {application.renewable_terms}
              </p>
            )}
            {application.decision_notes && (
              <p>
                <strong>Committee Remarks:</strong> {application.decision_notes}
              </p>
            )}
          </div>

          {application.disbursements && application.disbursements.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Disbursement Schedule
              </h3>
              <table className="w-full text-xs border border-slate-200 rounded-lg overflow-hidden">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="text-left px-3 py-2">Tranche</th>
                    <th className="text-left px-3 py-2">Scheduled Date</th>
                    <th className="text-left px-3 py-2">Amount</th>
                    <th className="text-left px-3 py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {application.disbursements.map((d) => (
                    <tr key={d.id}>
                      <td className="px-3 py-2 font-medium">{d.tranche_label}</td>
                      <td className="px-3 py-2">{d.scheduled_date}</td>
                      <td className="px-3 py-2 font-semibold">{formatINR(d.amount)}</td>
                      <td className="px-3 py-2 capitalize">{d.status.replace('_', ' ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="pt-4 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
            <div>Authorized by: Dr. Elena Vance, Director of Financial Aid</div>
            <div>ScholarFlow Institutional Record</div>
          </div>
        </div>
      </div>
    </div>
  );
}
