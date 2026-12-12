import { useEffect, useState } from 'react';
import { Bookmark, Calendar, CheckCircle2, Filter, Search, Shield } from 'lucide-react';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Scholarship } from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { ScholarshipModal } from '../components/ScholarshipModal';
import { ApplicationModal } from '../components/ApplicationModal';
import { formatINR } from '../utils/format';

export function ScholarshipsPage() {
  const { user } = useAuth();
  const isStudent = user?.role === 'student';

  const [scholarships, setScholarships] = useState<Scholarship[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [eligibleOnly, setEligibleOnly] = useState(false);
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<Scholarship | null>(null);
  const [applyingFor, setApplyingFor] = useState<Scholarship | null>(null);

  async function loadScholarships() {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (category) params.set('category', category);
      if (eligibleOnly) params.set('eligible_only', 'true');
      if (bookmarkedOnly) params.set('bookmarked_only', 'true');
      const data = await apiFetch<{ scholarships: Scholarship[] }>(`/scholarships?${params.toString()}`);
      setScholarships(data.scholarships);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load scholarships.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadScholarships();
  }, [category, eligibleOnly, bookmarkedOnly]);

  async function toggleBookmark(id: number) {
    setError('');
    try {
      await apiFetch(`/scholarships/${id}/bookmark`, { method: 'POST' });
      await loadScholarships();
      if (selected && selected.id === id) {
        const updated = await apiFetch<{ scholarship: Scholarship }>(`/scholarships/${id}`);
        setSelected(updated.scholarship);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update bookmark.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadScholarships()}
            placeholder="Search by title, sponsor, or code..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-white"
        >
          <option value="">All Categories</option>
          <option value="Merit">Merit</option>
          <option value="Need-Based">Need-Based</option>
          <option value="STEM">STEM</option>
          <option value="Research">Research</option>
          <option value="Leadership">Leadership</option>
          <option value="Diversity">Diversity</option>
        </select>

        {isStudent && (
          <>
            <button
              onClick={() => setEligibleOnly((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium border transition-colors ${
                eligibleOnly
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Filter className="w-4 h-4" />
              Eligible for Me
            </button>
            <button
              onClick={() => setBookmarkedOnly((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium border transition-colors ${
                bookmarkedOnly
                  ? 'bg-amber-50 border-amber-300 text-amber-800'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Bookmark className="w-4 h-4" />
              Saved
            </button>
          </>
        )}

        <button
          onClick={loadScholarships}
          className="px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
        >
          Search
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>
      )}

      {loading ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-64 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : scholarships.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500 text-sm">
          No scholarships match your current filters.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {scholarships.map((s) => (
            <div
              key={s.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between hover:shadow-md transition-shadow"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                    {s.category} &bull; {s.funding_type}
                  </span>
                  {isStudent && (
                    <button
                      onClick={() => toggleBookmark(s.id)}
                      className={`p-1.5 rounded-lg transition-colors ${
                        s.is_bookmarked ? 'text-amber-600 bg-amber-50' : 'text-slate-400 hover:bg-slate-100'
                      }`}
                      title="Save scholarship"
                    >
                      <Bookmark className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <h3 className="mt-3 text-base font-bold text-slate-900 leading-snug">{s.title}</h3>
                <p className="text-xs text-slate-500 mt-0.5">{s.sponsor}</p>
                <p className="mt-2.5 text-xs text-slate-600 line-clamp-3 leading-relaxed">{s.description}</p>

                <div className="mt-4 flex flex-wrap gap-2 text-xs">
                  <span className="px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 font-semibold text-slate-900">
                    {formatINR(s.award_amount)}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-slate-600 inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    {s.deadline}
                  </span>
                  {s.eligible_castes && !s.eligible_castes.includes('All') && (
                    <span className="px-2 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 font-medium">
                      {s.eligible_castes.join('/')}
                    </span>
                  )}
                  {s.blind_review && (
                    <span className="px-2 py-1 rounded-lg bg-indigo-50 text-indigo-700 inline-flex items-center gap-1">
                      <Shield className="w-3 h-3" /> Blind
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                {s.eligibility ? (
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-semibold ${
                      s.eligibility.eligible ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {s.eligibility.eligible ? `Eligible (${s.eligibility.score}%)` : `Match ${s.eligibility.score}%`}
                  </span>
                ) : (
                  <StatusBadge value={s.status} />
                )}

                <div className="flex items-center gap-2">
                  {s.my_application ? (
                    <StatusBadge value={s.my_application.status} />
                  ) : null}
                  <button
                    onClick={() => setSelected(s)}
                    className="px-3.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                  >
                    Details
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {selected && (
        <ScholarshipModal
          scholarship={selected}
          isStudent={isStudent}
          onClose={() => setSelected(null)}
          onToggleBookmark={toggleBookmark}
          onStartApply={(sch) => {
            setSelected(null);
            setApplyingFor(sch);
          }}
        />
      )}

      {applyingFor && (
        <ApplicationModal
          mode="create"
          scholarship={applyingFor}
          onClose={() => setApplyingFor(null)}
          onSaved={loadScholarships}
        />
      )}
    </div>
  );
}
