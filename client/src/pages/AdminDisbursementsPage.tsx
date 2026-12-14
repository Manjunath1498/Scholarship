import React, { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { apiFetch } from '../api/client';
import { Application, Disbursement } from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { formatINR } from '../utils/format';

export function AdminDisbursementsPage() {
  const [disbursements, setDisbursements] = useState<Disbursement[]>([]);
  const [acceptedApps, setAcceptedApps] = useState<Application[]>([]);
  const [appId, setAppId] = useState('');
  const [trancheLabel, setTrancheLabel] = useState('Spring 2027 Tranche');
  const [amount, setAmount] = useState('25000');
  const [scheduledDate, setScheduledDate] = useState('2027-01-20');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function loadAll() {
    setError('');
    try {
      const [dRes, aRes] = await Promise.all([
        apiFetch<{ disbursements: Disbursement[] }>('/disbursements'),
        apiFetch<{ applications: Application[] }>('/applications?status=accepted'),
      ]);
      setDisbursements(dRes.disbursements);
      setAcceptedApps(aRes.applications);
      // Always reset to first accepted app so dropdown never shows a stale/invalid selection
      if (aRes.applications.length > 0) {
        setAppId(String(aRes.applications[0].id));
      } else {
        setAppId('');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load disbursements.');
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function scheduleTranche(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await apiFetch('/disbursements', {
        method: 'POST',
        body: JSON.stringify({
          application_id: Number(appId),
          tranche_label: trancheLabel,
          amount: Number(amount),
          scheduled_date: scheduledDate,
        }),
      });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to schedule tranche.');
    } finally {
      setBusy(false);
    }
  }

  async function updateStatus(id: number, status: string) {
    setError('');
    try {
      await apiFetch(`/disbursements/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update disbursement status.');
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={scheduleTranche} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <h2 className="text-base font-bold text-slate-900">Schedule Disbursement Tranche</h2>
        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>
        )}
        <div className="grid sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Accepted Award</label>
            <select
              value={appId}
              onChange={(e) => setAppId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white"
            >
              {acceptedApps.length === 0 && <option value="">No accepted awards</option>}
              {acceptedApps.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.application_number} — {a.student_name} ({formatINR(a.award_amount_offered ?? 0)})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Tranche Label</label>
            <input
              required
              value={trancheLabel}
              onChange={(e) => setTrancheLabel(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Amount (INR / ₹)</label>
            <input
              type="number"
              required
              min={1}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Scheduled Date</label>
            <div className="flex gap-2">
              <input
                type="date"
                required
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={busy || !appId}
                className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>
          </div>
        </div>
      </form>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-base font-bold text-slate-900">Disbursement Ledger</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="text-left px-6 py-3">Student</th>
                <th className="text-left px-4 py-3">Program &amp; Tranche</th>
                <th className="text-left px-4 py-3">Amount</th>
                <th className="text-left px-4 py-3">Dates &amp; Ref</th>
                <th className="text-left px-4 py-3">Status</th>
                <th className="text-right px-6 py-3">Update</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {disbursements.map((d) => (
                <tr key={d.id} className="hover:bg-slate-50">
                  <td className="px-6 py-3.5">
                    <div className="font-semibold text-slate-900">{d.student_name}</div>
                    <div className="text-xs text-slate-500">{d.student_code}</div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="font-medium text-slate-800">{d.tranche_label}</div>
                    <div className="text-xs text-slate-500">{d.scholarship_title}</div>
                  </td>
                  <td className="px-4 py-3.5 font-bold text-slate-900">{formatINR(d.amount)}</td>
                  <td className="px-4 py-3.5 text-xs text-slate-600">
                    <div>Sched: {d.scheduled_date}</div>
                    <div>{d.reference_code}</div>
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge value={d.status} />
                  </td>
                  <td className="px-6 py-3.5 text-right">
                    <select
                      value={d.status}
                      onChange={(e) => updateStatus(d.id, e.target.value)}
                      className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs bg-white"
                    >
                      <option value="scheduled">Scheduled</option>
                      <option value="processing">Processing</option>
                      <option value="disbursed">Disbursed</option>
                      <option value="on_hold">On Hold</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
