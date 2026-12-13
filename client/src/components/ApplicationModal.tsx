import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Download, FileUp, Trash2, X } from 'lucide-react';
import { apiFetch, downloadDocument } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Application, Scholarship } from '../types';
import { CASTE_CATEGORIES, formatINR } from '../utils/format';
import { StatusBadge } from './StatusBadge';

interface ApplicationModalProps {
  mode: 'create' | 'edit';
  scholarship?: Scholarship;
  application?: Application;
  onClose: () => void;
  onSaved: () => void;
  onOpenAwardLetter?: (app: Application) => void;
}

export function ApplicationModal({
  mode,
  scholarship,
  application,
  onClose,
  onSaved,
  onOpenAwardLetter,
}: ApplicationModalProps) {
  const { profile } = useAuth();
  const [sop, setSop] = useState(application?.statement_of_purpose || '');
  const [needText, setNeedText] = useState(application?.need_justification || '');
  const [casteCategory, setCasteCategory] = useState<string>(
    application?.caste_at_submission || application?.caste_category || profile?.caste_category || 'General'
  );
  const [docType, setDocType] = useState(
    scholarship?.required_documents?.[0] || application?.required_documents?.[0] || 'Academic Transcript'
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [localApp, setLocalApp] = useState<Application | undefined>(application);

  const title = scholarship?.title || localApp?.scholarship_title || 'Scholarship Application';
  const requiredDocs = scholarship?.required_documents || localApp?.required_documents || [];
  const eligibleCastes = scholarship?.eligible_castes || localApp?.eligible_castes || ['All'];
  const casteMatches =
    eligibleCastes.includes('All') ||
    eligibleCastes.some((c) => c.toLowerCase() === casteCategory.toLowerCase());
  const isEditable = mode === 'create' || localApp?.status === 'draft';

  async function saveOrSubmit(submit: boolean) {
    setError('');
    setBusy(true);
    try {
      if (mode === 'create' && !localApp) {
        const res = await apiFetch<{ application: Application }>('/applications', {
          method: 'POST',
          body: JSON.stringify({
            scholarship_id: scholarship!.id,
            statement_of_purpose: sop,
            need_justification: needText,
            caste_category: casteCategory,
            submit,
          }),
        });
        setLocalApp(res.application);
        onSaved();
        if (submit) onClose();
      } else if (localApp) {
        await apiFetch(`/applications/${localApp.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            statement_of_purpose: sop,
            need_justification: needText,
            caste_category: casteCategory,
            submit,
          }),
        });
        onSaved();
        if (submit) onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save application.');
    } finally {
      setBusy(false);
    }
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !localApp) return;
    setError('');
    setBusy(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('doc_type', docType);
      const res = await apiFetch<{ document: Application['documents'][0] }>(
        `/applications/${localApp.id}/documents`,
        {
          method: 'POST',
          body: formData,
        }
      );
      setLocalApp((prev) =>
        prev ? { ...prev, documents: [...(prev.documents || []), res.document] } : prev
      );
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  }

  async function handleDeleteDoc(docId: number) {
    if (!localApp) return;
    setBusy(true);
    try {
      await apiFetch(`/applications/${localApp.id}/documents/${docId}`, { method: 'DELETE' });
      setLocalApp((prev) =>
        prev ? { ...prev, documents: prev.documents.filter((d) => d.id !== docId) } : prev
      );
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRespond(decision: 'accept' | 'decline') {
    if (!localApp) return;
    setBusy(true);
    setError('');
    try {
      await apiFetch(`/applications/${localApp.id}/respond`, {
        method: 'POST',
        body: JSON.stringify({ decision }),
      });
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleWithdraw() {
    if (!localApp) return;
    setBusy(true);
    setError('');
    try {
      await apiFetch(`/applications/${localApp.id}/withdraw`, { method: 'POST' });
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Withdrawal failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden my-8">
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div>
            <div className="text-xs text-amber-300 font-medium">
              {localApp ? localApp.application_number : scholarship?.code}
            </div>
            <h2 className="text-lg font-bold">{title}</h2>
          </div>
          <div className="flex items-center gap-3">
            {localApp && <StatusBadge value={localApp.status} />}
            <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
              {error}
            </div>
          )}

          {localApp?.status === 'awarded' && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-3">
              <div className="font-semibold text-emerald-900">
                Congratulations! You have been offered{' '}
                {formatINR(localApp.award_amount_offered ?? localApp.scholarship_award_amount)}.
              </div>
              {localApp.decision_notes && (
                <p className="text-xs text-emerald-800">{localApp.decision_notes}</p>
              )}
              <div className="flex flex-wrap gap-2">
                <button
                  disabled={busy}
                  onClick={() => handleRespond('accept')}
                  className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                >
                  Accept Award Offer
                </button>
                <button
                  disabled={busy}
                  onClick={() => handleRespond('decline')}
                  className="px-4 py-2 rounded-lg bg-white border border-rose-300 text-rose-700 text-xs font-semibold hover:bg-rose-50"
                >
                  Decline Offer
                </button>
              </div>
            </div>
          )}

          {localApp?.status === 'accepted' && onOpenAwardLetter && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-emerald-900">
                  Award Accepted ({formatINR(localApp.award_amount_offered ?? localApp.scholarship_award_amount)})
                </div>
                <div className="text-xs text-emerald-700">
                  Your official award letter and disbursement schedule are ready.
                </div>
              </div>
              <button
                onClick={() => onOpenAwardLetter(localApp)}
                className="px-3.5 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
              >
                View Award Letter
              </button>
            </div>
          )}

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <label className="block text-sm font-semibold text-slate-800">
                Caste / Social Category <span className="text-rose-500">*</span>
              </label>
              <span className="text-xs text-slate-500">
                Eligible: {eligibleCastes.includes('All') ? 'All Categories' : eligibleCastes.join(', ')}
              </span>
            </div>
            <select
              disabled={!isEditable}
              value={casteCategory}
              onChange={(e) => setCasteCategory(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white focus:ring-2 focus:ring-slate-900 focus:outline-none disabled:bg-slate-50"
            >
              {CASTE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            {!casteMatches && (
              <div className="mt-1.5 flex items-center gap-1.5 text-xs text-amber-700">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>
                  This scholarship is reserved for {eligibleCastes.join(', ')} applicants; your eligibility score will reflect this.
                </span>
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1.5">
              Statement of Purpose &amp; Academic Goals <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={4}
              disabled={!isEditable}
              value={sop}
              onChange={(e) => setSop(e.target.value)}
              placeholder="Explain your academic focus, leadership initiatives, and how this scholarship aligns with your goals (min 30 characters to submit)..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-slate-900 focus:outline-none disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1.5">
              Financial Need &amp; Personal Context
            </label>
            <textarea
              rows={3}
              disabled={!isEditable}
              value={needText}
              onChange={(e) => setNeedText(e.target.value)}
              placeholder="Optional details about financial circumstances, tuition gap, or family dependents..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-slate-900 focus:outline-none disabled:bg-slate-50"
            />
          </div>

          {/* Document Section */}
          <div className="border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Supporting Documents</h3>
              {requiredDocs.length > 0 && (
                <span className="text-xs text-slate-500">Required: {requiredDocs.join(', ')}</span>
              )}
            </div>

            {!localApp ? (
              <p className="text-xs text-slate-500 bg-slate-50 p-3 rounded-lg">
                Save your application as a draft first to attach PDF, image, or DOCX supporting documents.
              </p>
            ) : (
              <>
                {['draft', 'submitted', 'under_review'].includes(localApp.status) && (
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={docType}
                      onChange={(e) => setDocType(e.target.value)}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs bg-white"
                    >
                      {Array.from(
                        new Set([
                          ...requiredDocs,
                          'Academic Transcript',
                          'Income Certificate',
                          'Caste Certificate',
                          'Recommendation Letter',
                          'Other',
                        ])
                      ).map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium cursor-pointer hover:bg-slate-800">
                      <FileUp className="w-3.5 h-3.5" />
                      Upload File (Max 5MB)
                      <input type="file" className="hidden" onChange={handleFileUpload} disabled={busy} />
                    </label>
                  </div>
                )}

                <div className="divide-y divide-slate-100">
                  {(!localApp.documents || localApp.documents.length === 0) && (
                    <div className="text-xs text-slate-500 py-2">No documents uploaded yet.</div>
                  )}
                  {localApp.documents?.map((doc) => (
                    <div key={doc.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-medium text-slate-800 truncate">{doc.original_name}</div>
                        <div className="text-slate-500 flex items-center gap-2">
                          <span>{doc.doc_type}</span>
                          <span>&bull;</span>
                          <span>{Math.max(1, Math.round(doc.size_bytes / 1024))} KB</span>
                          {doc.verified ? (
                            <span className="inline-flex items-center gap-0.5 text-emerald-700 font-medium">
                              <CheckCircle2 className="w-3 h-3" /> Verified
                            </span>
                          ) : null}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await downloadDocument(localApp.id, doc.id, doc.original_name);
                            } catch (err) {
                              setError(err instanceof Error ? err.message : 'Download failed.');
                            }
                          }}
                          className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                          title="Download"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        {['draft', 'submitted'].includes(localApp.status) && (
                          <button
                            onClick={() => handleDeleteDoc(doc.id)}
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                            title="Remove"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          {localApp?.disbursements && localApp.disbursements.length > 0 && (
            <div className="border border-slate-200 rounded-xl p-4">
              <h3 className="text-sm font-semibold text-slate-900 mb-2">Disbursements</h3>
              <div className="space-y-2">
                {localApp.disbursements.map((d) => (
                  <div key={d.id} className="flex items-center justify-between text-xs p-2.5 rounded-lg bg-slate-50">
                    <div>
                      <div className="font-medium text-slate-800">{d.tranche_label}</div>
                      <div className="text-slate-500">
                        Scheduled: {d.scheduled_date} {d.reference_code ? `• Ref: ${d.reference_code}` : ''}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-slate-900">{formatINR(d.amount)}</div>
                      <StatusBadge value={d.status} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            {localApp && ['draft', 'submitted', 'under_review', 'shortlisted'].includes(localApp.status) && (
              <button
                disabled={busy}
                onClick={handleWithdraw}
                className="px-3.5 py-2 rounded-lg text-xs font-medium text-rose-700 hover:bg-rose-50 border border-rose-200"
              >
                Withdraw Application
              </button>
            )}
          </div>
          <div className="flex items-center gap-2 ml-auto">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-medium hover:bg-slate-100"
            >
              Close
            </button>
            {isEditable && (
              <>
                <button
                  disabled={busy}
                  onClick={() => saveOrSubmit(false)}
                  className="px-4 py-2 rounded-lg border border-slate-900 text-slate-900 text-xs font-semibold hover:bg-slate-100 disabled:opacity-50"
                >
                  Save Draft
                </button>
                <button
                  disabled={busy}
                  onClick={() => saveOrSubmit(true)}
                  className="px-5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50"
                >
                  Submit Application
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
