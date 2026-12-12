import { useEffect, useState } from 'react';
import { apiFetch } from '../api/client';
import { AuditLog } from '../types';

export function AdminAuditPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch<{ logs: AuditLog[] }>('/admin/audit-logs?limit=100')
      .then((data) => setLogs(data.logs))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load audit logs.'));
  }, []);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-200">
        <h2 className="text-base font-bold text-slate-900">Institutional Audit Trail</h2>
        <p className="text-xs text-slate-500">
          Immutable chronological log of authentication, application submissions, committee scoring, awards, and disbursements.
        </p>
      </div>
      {error && (
        <div className="m-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-slate-50 uppercase text-slate-500 border-b border-slate-200">
            <tr>
              <th className="text-left px-6 py-3">Timestamp</th>
              <th className="text-left px-4 py-3">Actor</th>
              <th className="text-left px-4 py-3">Action</th>
              <th className="text-left px-4 py-3">Entity</th>
              <th className="text-left px-6 py-3">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {logs.map((log) => (
              <tr key={log.id} className="hover:bg-slate-50">
                <td className="px-6 py-3 text-slate-500 whitespace-nowrap">{log.created_at}</td>
                <td className="px-4 py-3 font-medium text-slate-800">
                  {log.actor_name} <span className="text-slate-400">({log.actor_role})</span>
                </td>
                <td className="px-4 py-3 font-mono font-semibold text-indigo-700">{log.action}</td>
                <td className="px-4 py-3 text-slate-600">
                  {log.entity_type} #{log.entity_id}
                </td>
                <td className="px-6 py-3 font-mono text-[11px] text-slate-500 max-w-md truncate">
                  {JSON.stringify(log.details)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
