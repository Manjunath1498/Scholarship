const STATUS_STYLES: Record<string, string> = {
  draft: 'bg-slate-100 text-slate-700 border-slate-200',
  submitted: 'bg-blue-50 text-blue-700 border-blue-200',
  under_review: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  shortlisted: 'bg-amber-50 text-amber-800 border-amber-200',
  awarded: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  accepted: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  declined: 'bg-rose-50 text-rose-700 border-rose-200',
  waitlisted: 'bg-orange-50 text-orange-700 border-orange-200',
  rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  withdrawn: 'bg-slate-100 text-slate-500 border-slate-200',
  open: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  closed: 'bg-slate-100 text-slate-700 border-slate-200',
  archived: 'bg-slate-100 text-slate-500 border-slate-200',
  scheduled: 'bg-sky-50 text-sky-700 border-sky-200',
  processing: 'bg-amber-50 text-amber-800 border-amber-200',
  disbursed: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  on_hold: 'bg-rose-50 text-rose-700 border-rose-200',
  cancelled: 'bg-slate-100 text-slate-500 border-slate-200',
  recommend_award: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  not_recommended: 'bg-rose-50 text-rose-700 border-rose-200',
  waitlist: 'bg-orange-50 text-orange-700 border-orange-200',
  shortlist: 'bg-amber-50 text-amber-800 border-amber-200',
  recused: 'bg-slate-100 text-slate-600 border-slate-200',
};

const LABELS: Record<string, string> = {
  under_review: 'Under Review',
  on_hold: 'On Hold',
  recommend_award: 'Recommend Award',
  not_recommended: 'Not Recommended',
};

export function StatusBadge({ value }: { value: string }) {
  const style = STATUS_STYLES[value] || 'bg-slate-100 text-slate-700 border-slate-200';
  const label = LABELS[value] || value.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${style}`}>
      {label}
    </span>
  );
}
