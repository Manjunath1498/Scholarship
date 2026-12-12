import type { CasteCategory } from '../utils/format';

export type Role = 'student' | 'reviewer' | 'admin';

export interface User {
  id: number;
  email: string;
  role: Role;
  full_name: string;
  department: string;
  phone: string;
  is_active: number;
  created_at: string;
}

export interface StudentProfile {
  user_id: number;
  student_code: string;
  major: string;
  academic_level: 'Undergraduate' | 'Graduate' | 'Doctoral' | 'Diploma';
  year_of_study: number;
  gpa: number;
  household_income: number;
  residency_status: 'Domestic' | 'International' | 'Permanent Resident';
  caste_category: CasteCategory;
  enrollment_status: 'Full-Time' | 'Part-Time';
  financial_need_summary: string;
  achievements: string;
  bank_account_last4: string;
  updated_at: string;
}

export interface EligibilityCheck {
  criterion: string;
  passed: boolean;
  detail: string;
}

export interface EligibilityResult {
  eligible: boolean;
  score: number;
  status: 'eligible' | 'not_eligible' | 'incomplete_profile';
  checks: EligibilityCheck[];
}

export interface Scholarship {
  id: number;
  code: string;
  title: string;
  sponsor: string;
  category: 'Merit' | 'Need-Based' | 'STEM' | 'Research' | 'Leadership' | 'Diversity';
  funding_type: 'Tuition Waiver' | 'Stipend' | 'One-Time Grant' | 'Renewable Grant';
  award_amount: number;
  total_fund_pool: number;
  max_recipients: number;
  min_gpa: number;
  max_income: number | null;
  eligible_levels: string[];
  eligible_majors: string[];
  eligible_residency: string[];
  eligible_castes: string[];
  required_documents: string[];
  rubric_weights: {
    academic: number;
    financial_need: number;
    essay: number;
    recommendations: number;
  };
  blind_review: boolean;
  renewable_terms: string;
  description: string;
  deadline: string;
  status: 'draft' | 'open' | 'closed' | 'archived';
  active_applications: number;
  awarded_count: number;
  allocated_amount: number;
  remaining_pool: number;
  eligibility?: EligibilityResult;
  is_bookmarked?: boolean;
  my_application?: { id: number; application_number: string; status: string } | null;
}

export interface ApplicationDocument {
  id: number;
  doc_type: string;
  original_name: string;
  mime_type: string;
  size_bytes: number;
  verified: number;
  uploaded_at: string;
}

export interface ReviewRecord {
  id: number;
  application_id: number;
  reviewer_id: number;
  reviewer_name?: string;
  academic_score: number;
  financial_need_score: number;
  essay_score: number;
  recommendation_score: number;
  weighted_score: number;
  recommendation: 'recommend_award' | 'shortlist' | 'waitlist' | 'not_recommended' | 'recused';
  comments: string;
  is_recused: number;
  reviewed_at: string;
}

export interface Disbursement {
  id: number;
  application_id: number;
  scholarship_id: number;
  student_id: number;
  application_number?: string;
  scholarship_title?: string;
  scholarship_code?: string;
  student_name?: string;
  student_code?: string;
  tranche_label: string;
  amount: number;
  status: 'scheduled' | 'processing' | 'disbursed' | 'on_hold' | 'cancelled';
  scheduled_date: string;
  disbursed_date: string | null;
  reference_code: string | null;
  notes: string;
  award_amount_offered?: number;
}

export interface Application {
  id: number;
  application_number: string;
  scholarship_id: number;
  student_id: number;
  status:
    | 'draft'
    | 'submitted'
    | 'under_review'
    | 'shortlisted'
    | 'awarded'
    | 'accepted'
    | 'declined'
    | 'waitlisted'
    | 'rejected'
    | 'withdrawn';
  statement_of_purpose: string;
  need_justification: string;
  gpa_at_submission: number | null;
  income_at_submission: number | null;
  caste_at_submission?: string | null;
  eligibility_score: number;
  eligibility_snapshot: EligibilityResult;
  assigned_reviewer_id: number | null;
  assigned_reviewer_name?: string | null;
  award_amount_offered: number | null;
  decision_notes: string;
  submitted_at: string | null;
  decided_at: string | null;
  accepted_at: string | null;
  scholarship_title: string;
  scholarship_code: string;
  scholarship_sponsor: string;
  scholarship_category: string;
  scholarship_award_amount: number;
  scholarship_deadline: string;
  eligible_castes?: string[];
  renewable_terms?: string;
  required_documents: string[];
  student_name: string;
  student_email: string;
  student_code: string;
  major: string;
  academic_level: string;
  gpa: number;
  household_income: number;
  residency_status: string;
  caste_category?: string;
  documents: ApplicationDocument[];
  reviews?: ReviewRecord[];
  avg_review_score: number | null;
  disbursements: Disbursement[];
}

export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'action';
  is_read: number;
  created_at: string;
}

export interface AuditLog {
  id: number;
  actor_id: number | null;
  actor_name: string;
  actor_role: string;
  action: string;
  entity_type: string;
  entity_id: string;
  details: Record<string, unknown>;
  created_at: string;
}
