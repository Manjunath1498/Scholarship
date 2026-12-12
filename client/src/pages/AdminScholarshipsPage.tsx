import React, { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { apiFetch } from '../api/client';
import { Scholarship } from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { CASTE_CATEGORIES, formatINR } from '../utils/format';

export function AdminScholarshipsPage() {
  const [scholarships, setScholarships] = useState<Scholarship[]>([]);
  const [creating, setCreating] = useState(false);
  const [pageError, setPageError] = useState('');
  const [modalError, setModalError] = useState('');
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    title: '',
    sponsor: '',
    category: 'Merit',
    funding_type: 'Tuition Waiver',
    award_amount: '50000',
    total_fund_pool: '200000',
    max_recipients: '4',
    min_gpa: '3.2',
    max_income: '',
    eligible_majors: 'All',
    eligible_castes: ['All'] as string[],
    deadline: '2027-05-01',
    blind_review: false,
    description: '',
    renewable_terms: '',
  });

  function toggleEligibleCaste(cat: string) {
    setForm((prev) => {
      if (cat === 'All') {
        return { ...prev, eligible_castes: ['All'] };
      }
      const withoutAll = prev.eligible_castes.filter((c) => c !== 'All');
      const exists = withoutAll.includes(cat);
      const next = exists ? withoutAll.filter((c) => c !== cat) : [...withoutAll, cat];
      return { ...prev, eligible_castes: next.length > 0 ? next : ['All'] };
    });
  }

  async function loadAll() {
    setPageError('');
    try {
      const data = await apiFetch<{ scholarships: Scholarship[] }>('/scholarships');
      setScholarships(data.scholarships);
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'Failed to load scholarships.');
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setModalError('');
    try {
      await apiFetch('/scholarships', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          award_amount: Number(form.award_amount),
          total_fund_pool: Number(form.total_fund_pool),
          max_recipients: Number(form.max_recipients),
          min_gpa: Number(form.min_gpa),
          max_income: form.max_income ? Number(form.max_income) : null,
          eligible_majors: form.eligible_majors
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      setCreating(false);
      await loadAll();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to create program.');
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(id: number, status: string) {
    setPageError('');
    try {
      await apiFetch(`/scholarships/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      });
      await loadAll();
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'Failed to update scholarship status.');
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-slate-900">Scholarship Programs</h2>
          <p className="text-xs text-slate-500">Configure eligibility criteria, fund pools, and review policies.</p>
        </div>
        <button
          onClick={() => {
            setModalError('');
            setCreating(true);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
        >
          <Plus className="w-4 h-4" />
          New Scholarship Program
        </button>
      </div>

      {pageError && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">{pageError}</div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="text-left px-6 py-3">Program</th>
                <th className="text-left px-4 py-3">Rules</th>
                <th className="text-left px-4 py-3">Fund Pool</th>
                <th className="text-left px-4 py-3">Apps / Awards</th>
                <th className="text-left px-4 py-3">Status</th>
                <th className="text-right px-6 py-3">Manage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {scholarships.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="px-6 py-4">
                    <div className="font-semibold text-slate-900">{s.title}</div>
                    <div className="text-xs text-slate-500">
                      {s.code} &bull; {s.sponsor}
                    </div>
                  </td>
                  <td className="px-4 py-4 text-xs text-slate-600">
                    <div>Min GPA {s.min_gpa.toFixed(2)}</div>
                    <div>{s.max_income ? `Max Income ${formatINR(s.max_income)}` : 'No Income Cap'}</div>
                    <div className="text-slate-500">
                      Categories: {s.eligible_castes?.includes('All') || !s.eligible_castes?.length ? 'All' : s.eligible_castes.join(', ')}
                    </div>
                  </td>
                  <td className="px-4 py-4 text-xs">
                    <div className="font-bold text-slate-900">
                      {formatINR(s.allocated_amount)} / {formatINR(s.total_fund_pool)}
                    </div>
                    <div className="text-slate-500">{formatINR(s.award_amount)} per award</div>
                  </td>
                  <td className="px-4 py-4 text-xs text-slate-600">
                    <div>{s.active_applications} active apps</div>
                    <div>
                      {s.awarded_count} / {s.max_recipients} awarded
                    </div>
                  </td>
                  <td className="px-4 py-4">
                    <StatusBadge value={s.status} />
                  </td>
                  <td className="px-6 py-4 text-right">
                    <select
                      value={s.status}
                      onChange={(e) => changeStatus(s.id, e.target.value)}
                      className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs bg-white"
                    >
                      <option value="open">Open</option>
                      <option value="closed">Closed</option>
                      <option value="draft">Draft</option>
                      <option value="archived">Archived</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {creating && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleCreate}
            className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden my-8"
          >
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <h3 className="font-bold text-base">Create Scholarship Program</h3>
              <button type="button" onClick={() => setCreating(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              {modalError && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">{modalError}</div>
              )}
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Program Title</label>
                  <input
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Sponsor / Endowment</label>
                  <input
                    required
                    value={form.sponsor}
                    onChange={(e) => setForm({ ...form, sponsor: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="Merit">Merit</option>
                    <option value="Need-Based">Need-Based</option>
                    <option value="STEM">STEM</option>
                    <option value="Research">Research</option>
                    <option value="Leadership">Leadership</option>
                    <option value="Diversity">Diversity</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Funding Type</label>
                  <select
                    value={form.funding_type}
                    onChange={(e) => setForm({ ...form, funding_type: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="Tuition Waiver">Tuition Waiver</option>
                    <option value="Stipend">Stipend</option>
                    <option value="One-Time Grant">One-Time Grant</option>
                    <option value="Renewable Grant">Renewable Grant</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Award Amount (₹)</label>
                  <input
                    type="number"
                    required
                    min={100}
                    value={form.award_amount}
                    onChange={(e) => setForm({ ...form, award_amount: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Total Fund Pool (₹)</label>
                  <input
                    type="number"
                    required
                    min={100}
                    value={form.total_fund_pool}
                    onChange={(e) => setForm({ ...form, total_fund_pool: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Max Recipients</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={form.max_recipients}
                    onChange={(e) => setForm({ ...form, max_recipients: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Minimum GPA</label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    max={4}
                    value={form.min_gpa}
                    onChange={(e) => setForm({ ...form, min_gpa: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Max Household Income (₹, Optional)</label>
                  <input
                    type="number"
                    placeholder="Leave blank for none"
                    value={form.max_income}
                    onChange={(e) => setForm({ ...form, max_income: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Application Deadline</label>
                  <input
                    type="date"
                    required
                    value={form.deadline}
                    onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Eligible Majors (comma separated, or All)
                  </label>
                  <input
                    value={form.eligible_majors}
                    onChange={(e) => setForm({ ...form, eligible_majors: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Eligible Caste / Social Categories
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {['All', ...CASTE_CATEGORIES].map((cat) => {
                      const active = form.eligible_castes.includes(cat);
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => toggleEligibleCaste(cat)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                            active
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          {cat === 'All' ? 'All Categories' : cat}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Program Description</label>
                <textarea
                  required
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={form.blind_review}
                  onChange={(e) => setForm({ ...form, blind_review: e.target.checked })}
                />
                Enable Double-Blind Review (redact student identity from committee reviewers)
              </label>
            </div>
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreating(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
              >
                Publish Scholarship
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
