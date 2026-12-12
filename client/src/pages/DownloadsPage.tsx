import { Download, FileText, CheckCircle2, BookOpen, Shield, Users, Award, IndianRupee } from 'lucide-react';

const DOCUMENT_URL = '/downloads/ScholarFlow-Project-Document.pdf';
const DOCUMENT_NAME = 'ScholarFlow-Project-Document.pdf';

const includes = [
  { icon: <BookOpen className="w-4 h-4" />, title: 'Executive Summary & Objectives', desc: 'Project purpose, goals, and the problem ScholarFlow solves for institutions.' },
  { icon: <Users className="w-4 h-4" />, title: 'User Roles & Access', desc: 'Student, Committee Reviewer, and Administrator responsibilities and permissions.' },
  { icon: <CheckCircle2 className="w-4 h-4" />, title: 'End-to-End Workflow', desc: 'The complete lifecycle from profile setup and matching to award and disbursement.' },
  { icon: <Award className="w-4 h-4" />, title: 'Feature Modules', desc: 'Detailed coverage of student portal, reviewer queue, and admin management tools.' },
  { icon: <Shield className="w-4 h-4" />, title: 'Architecture & Security', desc: 'Tech stack, data model, RBAC, blind review, budget guardrails, and audit controls.' },
  { icon: <IndianRupee className="w-4 h-4" />, title: 'API, Setup & Demo Accounts', desc: 'REST API overview, run instructions, and ready-to-use demo credentials.' },
];

export function DownloadsPage() {
  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="rounded-2xl bg-gradient-to-r from-slate-900 via-slate-900 to-indigo-950 text-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-300 text-[11px] font-semibold uppercase tracking-wider">
            <FileText className="w-3.5 h-3.5" />
            Official Project Document
          </div>
          <h2 className="mt-4 text-2xl sm:text-3xl font-bold tracking-tight text-white">
            ScholarFlow — Complete Website &amp; Project Documentation
          </h2>
          <p className="mt-3 text-sm sm:text-base text-slate-300 leading-relaxed">
            Download the full professional document for the Student Scholarship Management System.
            It covers the product overview, user roles, end-to-end workflow, features, technical
            architecture, security controls, data model, API reference, setup instructions, and demo accounts.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3 text-xs text-slate-300">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 border border-white/10">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              PDF Format
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 border border-white/10">Version 1.0.0</span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 border border-white/10">December 10, 2026</span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 border border-white/10">Complete Project Package</span>
          </div>
        </div>

        <div className="shrink-0">
          <a
            href={DOCUMENT_URL}
            download={DOCUMENT_NAME}
            className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-amber-500 text-slate-950 text-sm font-bold hover:bg-amber-400 transition-colors shadow-lg shadow-amber-500/20"
          >
            <Download className="w-5 h-5" />
            Download Full PDF
          </a>
          <p className="mt-2 text-[11px] text-slate-400 text-center lg:text-left">Free download &bull; No sign-in required</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Document card */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">What's included in this document</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                A single, presentation-ready PDF that explains the full ScholarFlow website and system.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 text-[11px] font-semibold border border-emerald-200 dark:border-emerald-800">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Ready to share
            </span>
          </div>

          <div className="mt-5 grid sm:grid-cols-2 gap-4">
            {includes.map((item) => (
              <div key={item.title} className="flex gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <div className="w-9 h-9 rounded-lg bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
                  {item.icon}
                </div>
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">{item.title}</div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Side card */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 flex flex-col">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Document details</h3>
          <dl className="mt-4 space-y-3 text-sm flex-1">
            {[
              ['Document', 'ScholarFlow Project Document'],
              ['System', 'Student Scholarship Management System'],
              ['Format', 'PDF (.pdf)'],
              ['Scope', 'Full website / full project'],
              ['Audience', 'Stakeholders, reviewers, handover'],
              ['Version', '1.0.0'],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 py-2 border-b border-slate-100 dark:border-slate-800 last:border-0">
                <dt className="text-slate-500 dark:text-slate-400 text-xs font-medium">{label}</dt>
                <dd className="text-slate-900 dark:text-slate-100 text-xs font-semibold text-right">{value}</dd>
              </div>
            ))}
          </dl>

          <a
            href={DOCUMENT_URL}
            download={DOCUMENT_NAME}
            className="mt-5 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 text-sm font-semibold hover:bg-slate-800 dark:hover:bg-amber-400 transition-colors"
          >
            <Download className="w-4 h-4" />
            Download PDF
          </a>
          <a
            href={DOCUMENT_URL}
            target="_blank"
            rel="noreferrer"
            className="mt-2 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <FileText className="w-4 h-4" />
            View in Browser
          </a>
        </div>
      </div>

      {/* Bottom note */}
      <div className="bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-800/40 rounded-2xl p-5 flex gap-3">
        <div className="w-9 h-9 rounded-lg bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
          <Shield className="w-4 h-4" />
        </div>
        <div>
          <div className="text-sm font-semibold text-amber-950 dark:text-amber-200">Professional, share-ready documentation</div>
          <p className="text-xs text-amber-900/80 dark:text-amber-300/80 mt-0.5 leading-relaxed">
            This PDF is intended for project presentation, stakeholder review, and handover. It reflects the live ScholarFlow system
            including role-based portals, eligibility matching, rubric review, budget-guarded awards, disbursement tracking, and audit logging.
          </p>
        </div>
      </div>
    </div>
  );
}
