/**
 * seed.js  –  ScholarFlow SSMS demo data
 *
 * Users       : All Indian names; passwords default to Password123!
 * Scholarships: 20 real / representative Indian government & institutional
 *               scholarships (Central + State + Private sector).
 * Applications: Realistic sample applications across students.
 */

import { createDatabase } from './database.js';
import { hashPassword } from '../middleware/auth.js';
import { evaluateEligibility, computeWeightedScore } from '../services/eligibility.js';
import { recordAudit, createNotification } from '../services/audit.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function seedIfEmpty(db) {
  const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get()?.count ?? 0;
  if (userCount > 0) return false;

  const defaultPass = hashPassword('Password123!');

  db.exec('BEGIN');
  try {
    // ══════════════════════════════════════════════════════════════════════════
    // USERS
    // ══════════════════════════════════════════════════════════════════════════
    const insertUser = db.prepare(
      `INSERT INTO users (email, password_hash, role, full_name, department, phone)
       VALUES (?, ?, ?, ?, ?, ?)`
    );

    // Admin
    const adminId = Number(
      insertUser.run(
        'admin@university.edu', defaultPass, 'admin',
        'Dr. Sujata Krishnamurthy', 'Financial Aid & Scholarships Office', '+91-80-2360-1101'
      ).lastInsertRowid
    );

    // Reviewers
    const rev1Id = Number(
      insertUser.run(
        'reviewer@university.edu', defaultPass, 'reviewer',
        'Prof. Raghavendra Iyengar', 'Computer Science & Engineering', '+91-80-2360-1102'
      ).lastInsertRowid
    );
    const rev2Id = Number(
      insertUser.run(
        'reviewer2@university.edu', defaultPass, 'reviewer',
        'Dr. Meenakshi Sundaram', 'Electrical & Electronics Engineering', '+91-80-2360-1103'
      ).lastInsertRowid
    );
    const rev3Id = Number(
      insertUser.run(
        'reviewer3@university.edu', defaultPass, 'reviewer',
        'Prof. Anand Venkataraman', 'Life Sciences & Biotechnology', '+91-80-2360-1104'
      ).lastInsertRowid
    );

    // Students
    const stu1Id = Number(
      insertUser.run(
        'student@university.edu', defaultPass, 'student',
        'Priya Nambiar', 'Computer Science', '+91-98400-11201'
      ).lastInsertRowid
    );
    const stu2Id = Number(
      insertUser.run(
        'student2@university.edu', defaultPass, 'student',
        'Arjun Deshmukh', 'Electrical Engineering', '+91-98400-11202'
      ).lastInsertRowid
    );
    const stu3Id = Number(
      insertUser.run(
        'student3@university.edu', defaultPass, 'student',
        'Kavitha Subramaniam', 'Biomedical Sciences', '+91-98400-11203'
      ).lastInsertRowid
    );
    const stu4Id = Number(
      insertUser.run(
        'student4@university.edu', defaultPass, 'student',
        'Mohit Sharma', 'Mathematics', '+91-98400-11204'
      ).lastInsertRowid
    );
    const stu5Id = Number(
      insertUser.run(
        'student5@university.edu', defaultPass, 'student',
        'Fatima Shaikh', 'Public Health', '+91-98400-11205'
      ).lastInsertRowid
    );

    // ══════════════════════════════════════════════════════════════════════════
    // STUDENT PROFILES
    // ══════════════════════════════════════════════════════════════════════════
    const insertProfile = db.prepare(
      `INSERT INTO student_profiles (
        user_id, student_code, major, academic_level, year_of_study, gpa,
        household_income, residency_status, caste_category, enrollment_status,
        financial_need_summary, achievements, bank_account_last4
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    // Priya – CS Undergraduate, OBC, good GPA
    insertProfile.run(
      stu1Id, 'STU-2026-1001', 'Computer Science', 'Undergraduate', 3,
      3.86, 380000, 'Domestic', 'OBC', 'Full-Time',
      'Single-parent household; covers partial tuition through part-time campus tutoring assistance.',
      'University Gold Medal Nominee, ACM-ICPC Regionalist, AI Research Intern at IISc.',
      '4821'
    );

    // Arjun – EE Graduate, General, international student
    insertProfile.run(
      stu2Id, 'STU-2026-1002', 'Electrical Engineering', 'Graduate', 1,
      3.65, 520000, 'Domestic', 'General', 'Full-Time',
      'Self-funded graduate candidate covering tuition through academic assistantship stipend shortfall.',
      'IEEE Best Paper Award (IISC Symposium), Renewable Energy Microgrid Project Lead.',
      '9104'
    );

    // Kavitha – Biomedical Undergraduate, SC, first-generation
    insertProfile.run(
      stu3Id, 'STU-2026-1003', 'Biomedical Sciences', 'Undergraduate', 2,
      3.92, 290000, 'Domestic', 'SC', 'Full-Time',
      'First-generation college student from a Tier-3 district; eligible for Post-Matric state scholarship.',
      'Published co-author in IJBMS, 200-hour free clinic volunteer, NSS Best Volunteer Award.',
      '3370'
    );

    // Mohit – Mathematics Doctoral, OBC
    insertProfile.run(
      stu4Id, 'STU-2026-1004', 'Mathematics', 'Doctoral', 2,
      3.78, 350000, 'Domestic', 'OBC', 'Full-Time',
      'UGC-NET qualified; seeking research fellowship to cover laboratory and conference expenses.',
      'UGC-NET JRF Rank 12, NBHM Research Scholarship Awardee, 3 publications in Springer journals.',
      '7756'
    );

    // Fatima – Public Health Graduate, EWS
    insertProfile.run(
      stu5Id, 'STU-2026-1005', 'Public Health', 'Graduate', 1,
      3.55, 310000, 'Domestic', 'EWS', 'Full-Time',
      'EWS certificate holder; first in family to pursue graduate education in health sciences.',
      'State NHM Internship Excellence Award, WHO India Youth Delegate 2025.',
      '2290'
    );

    // ══════════════════════════════════════════════════════════════════════════
    // SCHOLARSHIPS  (20 real / representative Indian scholarships)
    // ══════════════════════════════════════════════════════════════════════════
    const insertScholarship = db.prepare(
      `INSERT INTO scholarships (
        code, title, sponsor, category, funding_type, award_amount, total_fund_pool,
        max_recipients, min_gpa, max_income, eligible_levels, eligible_majors,
        eligible_residency, eligible_castes, required_documents, rubric_weights, blind_review,
        renewable_terms, description, deadline, status, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    const W_MERIT    = JSON.stringify({ academic: 45, financial_need: 10, essay: 25, recommendations: 20 });
    const W_NEED     = JSON.stringify({ academic: 20, financial_need: 50, essay: 20, recommendations: 10 });
    const W_STEM     = JSON.stringify({ academic: 35, financial_need: 25, essay: 25, recommendations: 15 });
    const W_RESEARCH = JSON.stringify({ academic: 35, financial_need: 15, essay: 30, recommendations: 20 });
    const W_DIVERSE  = JSON.stringify({ academic: 35, financial_need: 35, essay: 20, recommendations: 10 });
    const W_LEADER   = JSON.stringify({ academic: 20, financial_need: 25, essay: 35, recommendations: 20 });

    // 1 ─ PM Scholarship Scheme (PMSS)
    const sch1 = Number(insertScholarship.run(
      'PMSS-CSW-2027',
      'Prime Minister\'s Scholarship Scheme (PMSS) – Central Sector',
      'Ministry of Education, Government of India',
      'Merit', 'Stipend',
      25000, 1250000, 50, 3.6, 800000,
      JSON.stringify(['Undergraduate']),
      JSON.stringify(['All']),
      JSON.stringify(['Domestic']),
      JSON.stringify(['All']),
      JSON.stringify(['Academic Transcript', 'Income Certificate', 'Bonafide Letter', 'Aadhaar Card Copy']),
      W_MERIT, 0,
      'Renewable for each academic year subject to maintaining >= 3.60 GPA and full-time enrollment.',
      'Central sector scholarship for wards of ex-servicemen and ex-coast guard personnel pursuing professional degrees. Administered through the National Scholarship Portal (NSP).',
      '2027-10-31', 'open', adminId
    ).lastInsertRowid);

    // 2 ─ Central Sector Scheme of Scholarships (CSSS)
    const sch2 = Number(insertScholarship.run(
      'CSSS-UG-2027',
      'Central Sector Scheme of Scholarships (CSSS) for College & University Students',
      'Ministry of Education, Department of Higher Education',
      'Merit', 'Stipend',
      12000, 2400000, 200, 3.7, 450000,
      JSON.stringify(['Undergraduate', 'Graduate']),
      JSON.stringify(['All']),
      JSON.stringify(['Domestic']),
      JSON.stringify(['All']),
      JSON.stringify(['Class XII Marksheet', 'Income Certificate', 'Bank Account Details', 'Aadhaar Card Copy', 'Bonafide Letter']),
      W_MERIT, 0,
      'Renewable each year on submission of verified progress report and income certificate.',
      'One of India\'s largest merit-cum-means scholarship schemes for top-performing students (top 20 percentile in Class XII board exams). ₹10,000/year for undergraduates and ₹20,000/year for P.G. students. Administered through NSP.',
      '2027-10-15', 'open', adminId
    ).lastInsertRowid);

    // 3 ─ Post-Matric Scholarship (SC Students)
    const sch3 = Number(insertScholarship.run(
      'PMS-SC-2027',
      'Post-Matric Scholarship Scheme for Scheduled Caste Students',
      'Ministry of Social Justice & Empowerment, Government of India',
      'Need-Based', 'Stipend',
      40000, 4800000, 120, 0.0, 250000,
      JSON.stringify(['Undergraduate', 'Graduate', 'Doctoral', 'Diploma']),
      JSON.stringify(['All']),
      JSON.stringify(['Domestic']),
      JSON.stringify(['SC']),
      JSON.stringify(['Caste Certificate', 'Income Certificate', 'Academic Transcript', 'Bonafide Letter', 'Bank Account Details']),
      W_NEED, 0,
      'Renewable yearly upon re-verification of caste and income documents.',
      'Flagship scholarship for SC students pursuing post-matriculation studies. Covers maintenance allowance, study tour, thesis, and other charges. No upper academic level ceiling. Administered through NSP.',
      '2027-11-30', 'open', adminId
    ).lastInsertRowid);

    // 4 ─ Post-Matric Scholarship (ST Students)
    const sch4 = Number(insertScholarship.run(
      'PMS-ST-2027',
      'Post-Matric Scholarship Scheme for Scheduled Tribe Students',
      'Ministry of Tribal Affairs, Government of India',
      'Need-Based', 'Stipend',
      40000, 3200000, 80, 0.0, 250000,
      JSON.stringify(['Undergraduate', 'Graduate', 'Doctoral', 'Diploma']),
      JSON.stringify(['All']),
      JSON.stringify(['Domestic']),
      JSON.stringify(['ST']),
      JSON.stringify(['Tribe Certificate', 'Income Certificate', 'Academic Transcript', 'Bonafide Letter', 'Bank Account Details']),
      W_NEED, 0,
      'Annual renewal with income and tribe certificate re-verification.',
      'Covers tuition, maintenance, and other mandatory fees for ST students at all post-matriculation levels including professional courses. Central government funds channelled directly to state governments.',
      '2027-11-30', 'open', adminId
    ).lastInsertRowid);

    // 5 ─ National Means-cum-Merit Scholarship (NMMS) – College continuation
    const sch5 = Number(insertScholarship.run(
      'NMMSS-COL-2027',
      'National Means-cum-Merit Scholarship (NMMSS) – Higher Education Continuation',
      'Ministry of Education, Department of School Education',
      'Need-Based', 'Stipend',
      12000, 1200000, 100, 3.5, 150000,
      JSON.stringify(['Undergraduate']),
      JSON.stringify(['All']),
      JSON.stringify(['Domestic']),
      JSON.stringify(['General', 'OBC', 'SC', 'ST', 'EWS']),
      JSON.stringify(['NMMS Award Letter', 'Income Certificate', 'Bonafide Letter', 'Academic Transcript']),
      W_NEED, 0,
      'Renewable for all years of UG if 55% aggregate maintained (50% for SC/ST).',
      'State-exam selected NMMS scholars receive continuation stipend of ₹12,000/year during undergraduate education at accredited institutions, ensuring no dropout due to financial hardship.',
      '2027-09-30', 'open', adminId
    ).lastInsertRowid);

    // 6 ─ Maulana Azad National Fellowship (MANF)
    const sch6 = Number(insertScholarship.run(
      'MANF-2027',
      'Maulana Azad National Fellowship (MANF)',
      'Ministry of Minority Affairs, Government of India',
      'Research', 'Stipend',
      37000, 2220000, 60, 3.0, 600000,
      JSON.stringify(['Doctoral']),
      JSON.stringify(['All']),
      JSON.stringify(['Domestic']),
      JSON.stringify(['General', 'OBC', 'EWS']),
      JSON.stringify(['NET/GATE Score Card', 'Academic Transcript', 'Research Proposal', 'Income Certificate', 'Minority Community Certificate']),
      W_RESEARCH, 1,
      'JRF: ₹31,000/month (2 yrs); SRF: ₹35,000/month (3 yrs). Renewable upon annual progress evaluation.',
      'Five-year integrated fellowship for minority community students pursuing M.Phil./Ph.D., covering maintenance, HRA, medical, and contingency allowances. UGC-NET/GATE qualifying candidates preferred.',
      '2027-03-31', 'open', adminId
    ).lastInsertRowid);

    // 7 ─ INSPIRE Scholarship for Higher Education (SHE)
    const sch7 = Number(insertScholarship.run(
      'INSPIRE-SHE-2027',
      'INSPIRE Scholarship for Higher Education (SHE) – DST',
      'Department of Science & Technology (DST), Government of India',
      'STEM', 'Stipend',
      80000, 4000000, 50, 3.6, null,
      JSON.stringify(['Undergraduate', 'Graduate']),
      JSON.stringify(['Physics', 'Chemistry', 'Mathematics', 'Biology', 'Computer Science', 'Statistics', 'Data Science']),
      JSON.stringify(['Domestic']),
      JSON.stringify(['All']),
      JSON.stringify(['Class XII / Class X Marksheet', 'Bonafide Letter', 'Academic Transcript', 'Statement of Purpose']),
      W_STEM, 0,
      'Up to 5 years covering B.Sc. + M.Sc. Subject to maintaining top-1% board rank or competitive exam rank.',
      'DST INSPIRE SHE targets top-ranked school leavers (top-1% in boards or top-10,000 in JEE/NEET) to pursue natural and basic sciences at undergraduate and postgraduate level. ₹80,000/year with ₹20,000 summer research mentorship.',
      '2027-10-31', 'open', adminId
    ).lastInsertRowid);

    // 8 ─ CSIR-UGC NET JRF
    const sch8 = Number(insertScholarship.run(
      'CSIR-JRF-2027',
      'CSIR-UGC National Eligibility Test – Junior Research Fellowship (JRF)',
      'Council of Scientific & Industrial Research (CSIR)',
      'Research', 'Stipend',
      37000, 4440000, 120, 3.3, null,
      JSON.stringify(['Doctoral']),
      JSON.stringify(['Life Sciences', 'Chemical Sciences', 'Physical Sciences', 'Mathematical Sciences', 'Earth Sciences', 'Engineering Sciences']),
      JSON.stringify(['Domestic']),
      JSON.stringify(['All']),
      JSON.stringify(['CSIR-NET Scorecard', 'Academic Transcript', 'Research Proposal', 'Lab Supervisor Letter', 'Bonafide Letter']),
      W_RESEARCH, 1,
      'JRF: ₹31,000/month (2 yrs); SRF: ₹35,000/month (3 yrs). Contingency ₹70,000/year.',
      'India\'s premier research fellowship for science and engineering doctoral candidates, administered jointly by CSIR and UGC. Selection based on CSIR-NET score. Provides full maintenance allowance, HRA, and contingency funds.',
      '2027-02-28', 'open', adminId
    ).lastInsertRowid);

    // 9 ─ GATE SCHOLARSHIP (M.E. / M.Tech)
    const sch9 = Number(insertScholarship.run(
      'GATE-MTECH-2027',
      'GATE Scholarship for M.E./M.Tech/M.Arch – AICTE',
      'All India Council for Technical Education (AICTE)',
      'STEM', 'Stipend',
      62400, 7488000, 120, 0.0, null,
      JSON.stringify(['Graduate']),
      JSON.stringify(['Electrical Engineering', 'Computer Science', 'Mechanical Engineering', 'Civil Engineering', 'Electronics', 'Chemical Engineering', 'Aerospace Engineering', 'Instrumentation']),
      JSON.stringify(['Domestic']),
      JSON.stringify(['All']),
      JSON.stringify(['GATE Scorecard', 'Bonafide Letter', 'Academic Transcript', 'Fee Receipt']),
      W_STEM, 0,
      '₹12,400/month for 24 months. Requires GATE-qualified admission to full-time PG programme.',
      'Monthly stipend for GATE-qualified students enrolled in full-time M.E./M.Tech/M.Arch programmes at AICTE-approved institutions. ₹12,400/month for 24 months replaces the earlier ₹8,000 rate.',
      '2027-09-30', 'open', adminId
    ).lastInsertRowid);

    // 10 ─ ISHAN UDAY – Special Scholarship for North-East Region
    const sch10 = Number(insertScholarship.run(
      'ISHAN-NE-2027',
      'Ishan Uday – Special Scholarship Scheme for North-East Region',
      'University Grants Commission (UGC)',
      'Diversity', 'Stipend',
      54000, 2160000, 40, 3.0, 450000,
      JSON.stringify(['Undergraduate']),
      JSON.stringify(['All']),
      JSON.stringify(['Domestic']),
      JSON.stringify(['General', 'OBC', 'SC', 'ST', 'EWS']),
      JSON.stringify(['Domicile / Residence Certificate (North-East state)', 'Income Certificate', 'Academic Transcript', 'Bonafide Letter', 'Bank Account Details']),
      W_DIVERSE, 0,
      'Renewable each year for the full duration of UG programme on submission of progress report.',
      'UGC scheme for students from the eight North-East states (Assam, Meghalaya, Manipur, Mizoram, Nagaland, Tripura, Arunachal Pradesh, Sikkim) pursuing undergraduate programmes at central/state universities. ₹54,000/year for general students; ₹63,000/year for technical/professional courses.',
      '2027-10-15', 'open', adminId
    ).lastInsertRowid);

    // 11 ─ Swami Vivekananda Merit-cum-Means Scholarship (West Bengal)
    const sch11 = Number(insertScholarship.run(
      'SVMCM-WB-2027',
      'Swami Vivekananda Merit-cum-Means Scholarship (West Bengal)',
      'West Bengal Government – Higher Education Dept.',
      'Need-Based', 'Stipend',
      60000, 1800000, 30, 3.5, 250000,
      JSON.stringify(['Undergraduate', 'Graduate']),
      JSON.stringify(['All']),
      JSON.stringify(['Domestic']),
      JSON.stringify(['General', 'OBC', 'SC', 'ST', 'EWS']),
      JSON.stringify(['WB Domicile Certificate', 'Income Certificate', 'Academic Transcript', 'Bonafide Letter', 'Bank Passbook Copy']),
      W_NEED, 0,
      'Renewable yearly up to 3 years for UG, 2 years for PG. Must maintain 50% aggregate.',
      'State government scholarship for West Bengal domicile students based on merit-cum-need. Administered through Aikyashree portal. Award range: ₹1,000–₹5,000/month depending on course level.',
      '2027-11-15', 'open', adminId
    ).lastInsertRowid);

    // 12 ─ HDFC Bank Parivartan's ECS Scholarship
    const sch12 = Number(insertScholarship.run(
      'HDFC-ECS-2027',
      'HDFC Bank Parivartan\'s Educational Crisis Scholarship (ECS)',
      'HDFC Bank – CSR Initiative',
      'Need-Based', 'One-Time Grant',
      75000, 2250000, 30, 3.0, 300000,
      JSON.stringify(['Undergraduate', 'Graduate']),
      JSON.stringify(['All']),
      JSON.stringify(['Domestic']),
      JSON.stringify(['General', 'OBC', 'SC', 'ST', 'EWS']),
      JSON.stringify(['Income Certificate', 'Academic Transcript', 'Crisis Explanation Letter', 'Bonafide Letter', 'Bank Account Details']),
      W_NEED, 0,
      'One-time grant; reapplication possible in subsequent year with fresh need documentation.',
      'Supports students facing sudden financial crisis (job loss of guardian, medical emergency, natural disaster) that threatens continuation of higher education. Covers up to ₹75,000 of annual tuition and living expenses.',
      '2027-08-31', 'open', adminId
    ).lastInsertRowid);

    // 13 ─ Tata Scholarship (Cornell / Study Abroad Equivalent – domestic variant)
    const sch13 = Number(insertScholarship.run(
      'TATA-EDUC-2027',
      'Tata Education & Development Trust Scholarship',
      'Tata Trusts',
      'Merit', 'Tuition Waiver',
      150000, 3000000, 20, 3.7, 500000,
      JSON.stringify(['Undergraduate', 'Graduate', 'Doctoral']),
      JSON.stringify(['All']),
      JSON.stringify(['Domestic']),
      JSON.stringify(['General', 'OBC', 'SC', 'ST', 'EWS']),
      JSON.stringify(['Academic Transcript', 'Statement of Purpose', 'Two Recommendation Letters', 'Income Certificate', 'Bonafide Letter']),
      W_MERIT, 1,
      'Renewable for full programme duration subject to satisfactory progress report.',
      'Tata Trusts scholarship for high-achieving Indian students at premium higher educational institutions, covering tuition, living, and research expenses. Strong preference for first-generation college students and those from under-resourced backgrounds.',
      '2027-01-31', 'open', adminId
    ).lastInsertRowid);

    // 14 ─ National Fellowship for OBC Students (NFOBS)
    const sch14 = Number(insertScholarship.run(
      'NFOBS-2027',
      'National Fellowship for Other Backward Classes (NFOBS) – UGC',
      'Ministry of Social Justice & Empowerment / UGC',
      'Research', 'Stipend',
      37000, 2220000, 60, 2.8, 800000,
      JSON.stringify(['Doctoral']),
      JSON.stringify(['All']),
      JSON.stringify(['Domestic']),
      JSON.stringify(['OBC']),
      JSON.stringify(['OBC Certificate', 'Academic Transcript', 'Research Proposal', 'NET/GATE Scorecard', 'Income Certificate']),
      W_RESEARCH, 1,
      'JRF: ₹31,000/month for 2 years; SRF: ₹35,000/month for 3 years. Annual progress review mandatory.',
      'UGC fellowship exclusively for OBC students pursuing M.Phil./Ph.D. in universities and research institutions. Covers maintenance allowance, HRA, medical, and contingency. 300 new slots per year (non-NET scholars also eligible).',
      '2027-03-31', 'open', adminId
    ).lastInsertRowid);

    // 15 ─ Pragati Scholarship (AICTE – Girls in Technical Education)
    const sch15 = Number(insertScholarship.run(
      'PRAGATI-AICTE-2027',
      'Pragati Scholarship for Girl Students (Technical Education) – AICTE',
      'All India Council for Technical Education (AICTE)',
      'Diversity', 'Stipend',
      50000, 2500000, 50, 0.0, 800000,
      JSON.stringify(['Undergraduate', 'Graduate']),
      JSON.stringify(['Electrical Engineering', 'Computer Science', 'Mechanical Engineering', 'Civil Engineering', 'Electronics', 'Chemical Engineering', 'Information Technology', 'Architecture']),
      JSON.stringify(['Domestic']),
      JSON.stringify(['General', 'OBC', 'SC', 'ST', 'EWS']),
      JSON.stringify(['Fee Receipt', 'Income Certificate', 'Aadhaar Card Copy', 'Bonafide Letter', 'Academic Transcript']),
      W_DIVERSE, 0,
      'Renewable each year for maximum two girls per family. ₹30,000/year tuition + ₹20,000 incidentals.',
      'AICTE Pragati scholarship promotes women\'s participation in technical education. ₹50,000/year (₹30,000 academic + ₹20,000 incidentals) for girl students admitted to AICTE-approved technical institutions. Max 2 per family.',
      '2027-10-31', 'open', adminId
    ).lastInsertRowid);

    // 16 ─ Saksham Scholarship (AICTE – Differently Abled)
    const sch16 = Number(insertScholarship.run(
      'SAKSHAM-AICTE-2027',
      'Saksham Scholarship for Specially-Abled Students (Technical Education) – AICTE',
      'All India Council for Technical Education (AICTE)',
      'Diversity', 'Stipend',
      50000, 1500000, 30, 0.0, 800000,
      JSON.stringify(['Undergraduate', 'Graduate']),
      JSON.stringify(['Electrical Engineering', 'Computer Science', 'Mechanical Engineering', 'Civil Engineering', 'Electronics', 'Information Technology', 'Architecture']),
      JSON.stringify(['Domestic']),
      JSON.stringify(['General', 'OBC', 'SC', 'ST', 'EWS']),
      JSON.stringify(['Disability Certificate (40%+ disability)', 'Fee Receipt', 'Income Certificate', 'Aadhaar Card Copy', 'Bonafide Letter']),
      W_DIVERSE, 0,
      'Renewable each year. ₹30,000/year tuition reimbursement + ₹20,000 incidentals.',
      'AICTE Saksham scheme supports differently-abled students (minimum 40% disability) pursuing technical degrees. Same structure as Pragati: ₹30,000 academic + ₹20,000 incidentals per year.',
      '2027-10-31', 'open', adminId
    ).lastInsertRowid);

    // 17 ─ Kishore Vaigyanik Protsahan Yojana (KVPY)
    const sch17 = Number(insertScholarship.run(
      'KVPY-IISc-2027',
      'Kishore Vaigyanik Protsahan Yojana (KVPY) – Basic Sciences Fellowship',
      'Indian Institute of Science (IISc) / Department of Science & Technology',
      'STEM', 'Stipend',
      96000, 2880000, 30, 3.5, null,
      JSON.stringify(['Undergraduate', 'Graduate']),
      JSON.stringify(['Physics', 'Chemistry', 'Mathematics', 'Biology', 'Statistics', 'Data Science']),
      JSON.stringify(['Domestic']),
      JSON.stringify(['All']),
      JSON.stringify(['KVPY Selection Letter', 'Academic Transcript', 'Bonafide Letter', 'Statement of Purpose']),
      W_STEM, 0,
      'SX/SA stream: ₹5,000/month for UG; SP stream: ₹7,000/month for PG (1st–3rd year PhD).',
      'Fellowship for students passionate about basic sciences (physics, chemistry, mathematics, biology). Provides monthly stipend plus summer research allowance. Awardees get access to National Science Academies libraries. KVPY exam-based selection.',
      '2027-11-30', 'open', adminId
    ).lastInsertRowid);

    // 18 ─ National Scholarship for PwD (DEPwD)
    const sch18 = Number(insertScholarship.run(
      'NSP-PWD-2027',
      'National Scholarship for Persons with Disabilities (DEPwD)',
      'Dept. of Empowerment of Persons with Disabilities (DEPwD), Govt. of India',
      'Need-Based', 'Stipend',
      35000, 1050000, 30, 0.0, 250000,
      JSON.stringify(['Undergraduate', 'Graduate', 'Doctoral', 'Diploma']),
      JSON.stringify(['All']),
      JSON.stringify(['Domestic']),
      JSON.stringify(['General', 'OBC', 'SC', 'ST', 'EWS']),
      JSON.stringify(['Disability Certificate (40%+)', 'Income Certificate', 'Academic Transcript', 'Bonafide Letter', 'Bank Account Details']),
      W_NEED, 0,
      'Renewable yearly upon disability and income re-verification. Covers tuition and maintenance.',
      'Central scholarship for PwD students pursuing post-secondary and higher education. Three streams: top awards for college students (₹35,000/year), plus scholarships for self-employment training and Open Distance Learning mode.',
      '2027-11-30', 'open', adminId
    ).lastInsertRowid);

    // 19 ─ Dr. Ambedkar Post-Matric Scholarship (EBC & DNT)
    const sch19 = Number(insertScholarship.run(
      'AMBEDKAR-EBC-2027',
      'Dr. Ambedkar Post-Matric Scholarship for EBC & DNT Students',
      'Ministry of Social Justice & Empowerment, Government of India',
      'Need-Based', 'Stipend',
      38000, 1900000, 50, 0.0, 300000,
      JSON.stringify(['Undergraduate', 'Graduate', 'Doctoral', 'Diploma']),
      JSON.stringify(['All']),
      JSON.stringify(['Domestic']),
      JSON.stringify(['General', 'EWS']),
      JSON.stringify(['EBC/DNT Community Certificate', 'Income Certificate', 'Academic Transcript', 'Bonafide Letter', 'Bank Account Details']),
      W_NEED, 0,
      'Annual renewal. Covers maintenance allowance, study tour charges, and thesis/project charges.',
      'Post-matric scholarship for Economically Backward Classes (EBC) and De-notified, Nomadic & Semi-Nomadic Tribes (DNT) students. Covers tuition, maintenance, and study material costs across all post-secondary and higher education levels.',
      '2027-11-15', 'open', adminId
    ).lastInsertRowid);

    // 20 ─ Infosys Foundation Scholarships (Private)
    const sch20 = Number(insertScholarship.run(
      'INFOSYS-FDN-2027',
      'Infosys Foundation Scholarship for Excellence in Technology',
      'Infosys Foundation',
      'STEM', 'Renewable Grant',
      100000, 3000000, 30, 3.75, 600000,
      JSON.stringify(['Undergraduate', 'Graduate']),
      JSON.stringify(['Computer Science', 'Information Technology', 'Electronics', 'Electrical Engineering', 'Data Science', 'Artificial Intelligence', 'Mathematics']),
      JSON.stringify(['Domestic']),
      JSON.stringify(['General', 'OBC', 'SC', 'ST', 'EWS']),
      JSON.stringify(['Academic Transcript', 'Statement of Purpose', 'Two Recommendation Letters', 'Income Certificate', 'Portfolio or Project Report']),
      W_STEM, 1,
      'Renewable for 2 years (UG) or 1 year (PG). Requires summer internship participation.',
      'Infosys Foundation merit-cum-means scholarship for technology students at top-tier engineering institutions. Recipients get ₹1,00,000/year plus mentorship from Infosys engineers, free access to Infosys learning platforms, and internship priority.',
      '2027-01-15', 'open', adminId
    ).lastInsertRowid);

    // ══════════════════════════════════════════════════════════════════════════
    // SCHOLARSHIPS – NEET / MEDICAL COLLEGE FEES
    // ══════════════════════════════════════════════════════════════════════════

    // 21 ─ Central Scheme of Interest Subsidy on Education Loans – Medical (CSIS)
    const sch21 = Number(insertScholarship.run(
      'CSIS-MEDICAL-2027',
      'Central Scheme of Interest Subsidy (CSIS) on Education Loans – Medical/Dental',
      'Ministry of Education, Government of India',
      'Need-Based', 'One-Time Grant',
      60000, 3600000, 60, 0.0, 450000,
      JSON.stringify(['Undergraduate']),
      JSON.stringify(['Biomedical Sciences', 'Public Health', 'Biology', 'Chemistry']),
      JSON.stringify(['Domestic']),
      JSON.stringify(['General', 'OBC', 'SC', 'ST', 'EWS']),
      JSON.stringify([
        'NEET Scorecard', 'Allotment Letter (MCC / State Counselling)',
        'College Fee Receipt', 'Income Certificate', 'Bank Loan Sanction Letter',
        'Aadhaar Card Copy', 'Bonafide Letter'
      ]),
      W_NEED, 0,
      'Interest subsidy applied during moratorium period (course + 1 year). No principal waiver.',
      'Government of India scheme that waives interest on education loans taken by economically weaker students (annual family income ≤ ₹4.5 lakh) admitted to MBBS/BDS/BAMS/BHMS through NEET and MCC/state counselling. The subsidy covers the full interest accrual during the moratorium period so that the loan does not compound during the study period.',
      '2027-10-31', 'open', adminId
    ).lastInsertRowid);

    // 22 ─ NHM (National Health Mission) NEET Merit-cum-Means Scholarship
    const sch22 = Number(insertScholarship.run(
      'NHM-NEET-MCM-2027',
      'NHM Merit-cum-Means Scholarship for NEET-Qualified Medical Students',
      'National Health Mission (NHM), Ministry of Health & Family Welfare',
      'Need-Based', 'Stipend',
      75000, 3750000, 50, 0.0, 600000,
      JSON.stringify(['Undergraduate']),
      JSON.stringify(['Biomedical Sciences', 'Public Health', 'Biology', 'Chemistry']),
      JSON.stringify(['Domestic']),
      JSON.stringify(['General', 'OBC', 'SC', 'ST', 'EWS']),
      JSON.stringify([
        'NEET Scorecard', 'MCC / State Counselling Allotment Letter',
        'Income Certificate', 'College Fee Receipt', 'Bonafide Letter',
        'Aadhaar Card Copy', 'Bank Account Details'
      ]),
      W_NEED, 0,
      'Renewable each academic year on submission of updated fee receipt and income certificate.',
      'NHM scholarship for NEET-qualified MBBS/BDS students admitted to government and private medical colleges through central/state counselling. Covers annual tuition fees up to ₹75,000. Priority to students from rural backgrounds or government schools committed to rural service bond.',
      '2027-09-30', 'open', adminId
    ).lastInsertRowid);

    // 23 ─ Pradhan Mantri Scholarship Scheme for MBBS Rural Bond (PM-RSSB)
    const sch23 = Number(insertScholarship.run(
      'PM-RSSB-2027',
      'Pradhan Mantri Rural Service Scholarship for MBBS (Rural Bond)',
      'Ministry of Health & Family Welfare / NHM',
      'Merit', 'Tuition Waiver',
      100000, 5000000, 50, 0.0, null,
      JSON.stringify(['Undergraduate']),
      JSON.stringify(['Biomedical Sciences', 'Public Health', 'Biology']),
      JSON.stringify(['Domestic']),
      JSON.stringify(['General', 'OBC', 'SC', 'ST', 'EWS']),
      JSON.stringify([
        'NEET Scorecard', 'Allotment Letter', 'Rural Domicile Certificate',
        'Income Certificate', 'Bonafide Letter', 'Rural Bond Agreement (pre-sign)'
      ]),
      W_DIVERSE, 0,
      'Full fee waiver for 5.5-year MBBS duration. Recipient must serve in a rural/PHC facility for 2 years post-internship. Bond violation triggers fee recovery.',
      'Full annual college fee waiver for NEET-qualified MBBS students who sign a 2-year rural/government hospital service bond. Targeted at increasing rural healthcare coverage. Covers both government and designated private medical college seats via central counselling.',
      '2027-08-31', 'open', adminId
    ).lastInsertRowid);

    // ══════════════════════════════════════════════════════════════════════════
    // SCHOLARSHIPS – ENGINEERING COLLEGE SEAT / FEES
    // ══════════════════════════════════════════════════════════════════════════

    // 24 ─ AICTE Tuition Fee Waiver – Economically Weaker Sections (TFW Scheme)
    const sch24 = Number(insertScholarship.run(
      'AICTE-TFW-2027',
      'AICTE Tuition Fee Waiver (TFW) Scheme for Economically Weaker Sections',
      'All India Council for Technical Education (AICTE)',
      'Need-Based', 'Tuition Waiver',
      150000, 15000000, 100, 0.0, 800000,
      JSON.stringify(['Undergraduate']),
      JSON.stringify([
        'Computer Science', 'Electrical Engineering', 'Mechanical Engineering',
        'Civil Engineering', 'Electronics', 'Chemical Engineering',
        'Information Technology', 'Aerospace Engineering', 'Architecture'
      ]),
      JSON.stringify(['Domestic']),
      JSON.stringify(['General', 'OBC', 'SC', 'ST', 'EWS']),
      JSON.stringify([
        'JEE Main / State CET Scorecard', 'Allotment Letter (JoSAA / CSAB / State Counselling)',
        'Income Certificate (< ₹8 lakh / year)', 'Aadhaar Card Copy',
        'College Fee Receipt', 'Bonafide Letter'
      ]),
      W_NEED, 0,
      'Full tuition waiver for the entire B.E./B.Tech. programme (4 years). Requires income < ₹8 lakh/year. 5% seats reserved per AICTE-approved institution.',
      'AICTE mandates every approved engineering/technology institution to earmark 5% of sanctioned intake for TFW. Selected students (JEE Main / State CET qualified, family income < ₹8 lakh) pay zero tuition. The institution absorbs the fee. Hostel and other charges not covered.',
      '2027-10-31', 'open', adminId
    ).lastInsertRowid);

    // 25 ─ State Fee Reimbursement – Engineering (Andhra Pradesh Model)
    const sch25 = Number(insertScholarship.run(
      'AP-FEE-REIMB-2027',
      'State Govt. Full Fee Reimbursement for Engineering Students (AP / Telangana Model)',
      'State Government (Andhra Pradesh / Telangana)',
      'Need-Based', 'Tuition Waiver',
      120000, 6000000, 50, 0.0, 200000,
      JSON.stringify(['Undergraduate']),
      JSON.stringify([
        'Computer Science', 'Electrical Engineering', 'Mechanical Engineering',
        'Civil Engineering', 'Electronics', 'Information Technology', 'Chemical Engineering'
      ]),
      JSON.stringify(['Domestic']),
      JSON.stringify(['SC', 'ST', 'OBC', 'EWS']),
      JSON.stringify([
        'State CET (EAMCET / JEE) Scorecard', 'Allotment Letter',
        'State Domicile / Residence Certificate', 'Caste Certificate',
        'Income Certificate', 'College Fee Receipt', 'Bonafide Letter', 'Bank Account Details'
      ]),
      W_NEED, 0,
      'Covers full tuition each year of B.E./B.Tech. programme. Renewed annually with fresh fee receipt and income certificate.',
      'Most South Indian states (AP, Telangana, Tamil Nadu, Karnataka) operate full fee reimbursement schemes for SC/ST/OBC/EWS students in engineering colleges. This entry represents the AP/Telangana model: 100% tuition reimbursement for all years of EAMCET/JEE-admitted engineering students from reserved and EWS categories with family income ≤ ₹2 lakh/year.',
      '2027-10-15', 'open', adminId
    ).lastInsertRowid);

    // 26 ─ JEE Advanced Scholarship – Top Rank IIT Fee Waiver
    const sch26 = Number(insertScholarship.run(
      'IIT-FW-2027',
      'IIT Merit Scholarship & Fee Waiver for JEE Advanced Qualified Students',
      'Indian Institutes of Technology (IITs) – Joint Admission Board',
      'Merit', 'Tuition Waiver',
      200000, 8000000, 40, 3.5, 500000,
      JSON.stringify(['Undergraduate']),
      JSON.stringify([
        'Computer Science', 'Electrical Engineering', 'Mechanical Engineering',
        'Chemical Engineering', 'Civil Engineering', 'Mathematics', 'Physics',
        'Aerospace Engineering', 'Data Science'
      ]),
      JSON.stringify(['Domestic']),
      JSON.stringify(['General', 'OBC', 'SC', 'ST', 'EWS']),
      JSON.stringify([
        'JEE Advanced Scorecard', 'JoSAA Allotment Letter',
        'Income Certificate', 'Aadhaar Card Copy', 'Bonafide Letter', 'Academic Transcript'
      ]),
      W_MERIT, 0,
      'Fee waiver renewable each semester upon maintaining CGPA ≥ 7.0 (SC/ST ≥ 6.0). Income limit ₹5 lakh/year.',
      'IITs offer need-based full or partial fee waivers to JEE Advanced-qualified B.Tech. students from families with annual income < ₹5 lakh. Up to 25% of total fees for income < ₹5 lakh and full waiver for income < ₹1 lakh. Merit top-up scholarships available for rank holders.',
      '2027-10-31', 'open', adminId
    ).lastInsertRowid);

    // 27 ─ AICTE-Pragati Scholarship (Engineering Colleges – already exists as sch15,
    //       this is the companion NIC/NSP-routed version for state engineering colleges)
    const sch27 = Number(insertScholarship.run(
      'NSP-ENGG-GIRLS-2027',
      'NSP State Technical Scholarship for Girl Students in Engineering (State Counselling Admitted)',
      'State Scholarship Portal (NSP) – State Governments',
      'Diversity', 'Stipend',
      30000, 2400000, 80, 0.0, 600000,
      JSON.stringify(['Undergraduate']),
      JSON.stringify([
        'Computer Science', 'Electrical Engineering', 'Mechanical Engineering',
        'Civil Engineering', 'Electronics', 'Information Technology',
        'Chemical Engineering', 'Architecture'
      ]),
      JSON.stringify(['Domestic']),
      JSON.stringify(['General', 'OBC', 'SC', 'ST', 'EWS']),
      JSON.stringify([
        'State CET Scorecard', 'Allotment Letter (State Counselling)',
        'College Fee Receipt', 'Income Certificate', 'Aadhaar Card Copy',
        'Bonafide Letter', 'Bank Account Details'
      ]),
      W_DIVERSE, 0,
      'Renewable each year. Disbursed directly to student account via NSP/PFMS. Only girl students eligible.',
      'State-government scheme routed through the National Scholarship Portal (NSP) for girl students who have secured engineering seats through state-level centralized counselling (KCET, TANCET, MHTCET, UPCET, etc.). Annual stipend of ₹30,000 to cover hostel, books, and incidental expenses beyond tuition.',
      '2027-10-15', 'open', adminId
    ).lastInsertRowid);

    // ══════════════════════════════════════════════════════════════════════════
    // SCHOLARSHIPS – STATE SCHOLARSHIP PORTAL (SSP)
    // ══════════════════════════════════════════════════════════════════════════

    // 28 ─ Karnataka SSP – Post-Matric Scholarship (SC/ST/OBC)
    const sch28 = Number(insertScholarship.run(
      'SSP-KA-PMSCS-2027',
      'Karnataka State Scholarship Portal (SSP) – Post-Matric Scholarship (SC/ST/OBC)',
      'Karnataka Department of Social Welfare / Backward Classes Welfare',
      'Need-Based', 'Stipend',
      35000, 2800000, 80, 0.0, 250000,
      JSON.stringify(['Undergraduate', 'Graduate', 'Doctoral', 'Diploma']),
      JSON.stringify(['All']),
      JSON.stringify(['Domestic']),
      JSON.stringify(['SC', 'ST', 'OBC']),
      JSON.stringify([
        'Caste Certificate', 'Income Certificate', 'Aadhaar Card Copy',
        'Academic Transcript', 'Bonafide Letter', 'Bank Account Details',
        'SSP Karnataka Registration Acknowledgement'
      ]),
      W_NEED, 0,
      'Annual renewal via SSP Karnataka portal (ssp.karnataka.gov.in). Income and caste documents must be re-uploaded each year.',
      'Karnataka State Scholarship Portal (SSP) is the unified digital platform for all state-funded post-matric scholarships. This scheme covers maintenance allowance, tuition, and study material charges for SC/ST/OBC students at all post-10th levels. Applications routed through ssp.karnataka.gov.in and directly DBT-credited to Aadhaar-linked bank accounts.',
      '2027-11-30', 'open', adminId
    ).lastInsertRowid);

    // 29 ─ Maharashtra SSP (MahaDBT) – Annasaheb Patil Scholarship
    const sch29 = Number(insertScholarship.run(
      'MAHADBT-OPEN-2027',
      'MahaDBT / Maharashtra SSP – Annasaheb Patil Arthik Vikas Mahamandal Scholarship (Open Category)',
      'Maharashtra Government – Mahamandal / Social Justice Dept.',
      'Need-Based', 'Stipend',
      50000, 3000000, 60, 0.0, 800000,
      JSON.stringify(['Undergraduate', 'Graduate', 'Diploma']),
      JSON.stringify(['All']),
      JSON.stringify(['Domestic']),
      JSON.stringify(['General', 'EWS']),
      JSON.stringify([
        'Maharashtra Domicile Certificate', 'Income Certificate', 'Aadhaar Card Copy',
        'Academic Transcript', 'Bonafide Letter', 'College Fee Receipt',
        'MahaDBT Registration ID', 'Bank Account Details (Aadhaar-linked)'
      ]),
      W_NEED, 0,
      'Annual renewal on MahaDBT portal (mahadbt.maharashtra.gov.in). DBT direct bank credit after district verification.',
      'Maharashtra government\'s MahaDBT portal consolidates 40+ scholarship and fellowship schemes. The Annasaheb Patil scheme specifically covers open (general) and EWS students who do not qualify for caste-based schemes. Covers annual tuition and maintenance. All applications, tracking, and disbursement through mahadbt.maharashtra.gov.in.',
      '2027-10-31', 'open', adminId
    ).lastInsertRowid);

    // 30 ─ Uttar Pradesh SSP (UP Scholarship Portal) – Post-Matric
    const sch30 = Number(insertScholarship.run(
      'UP-SSP-POSTMATRIC-2027',
      'UP State Scholarship & Certification Portal – Post-Matric (Class 11 to PG / Technical)',
      'Uttar Pradesh Samaj Kalyan Vibhag (Social Welfare Dept.)',
      'Need-Based', 'Stipend',
      40000, 8000000, 200, 0.0, 200000,
      JSON.stringify(['Undergraduate', 'Graduate', 'Diploma']),
      JSON.stringify(['All']),
      JSON.stringify(['Domestic']),
      JSON.stringify(['SC', 'ST', 'OBC', 'General', 'EWS']),
      JSON.stringify([
        'UP Domicile Certificate', 'Caste Certificate (SC/ST/OBC) or EWS Certificate',
        'Income Certificate', 'Academic Transcript', 'Bonafide Letter',
        'College / University Registration Number', 'Aadhaar Card Copy', 'Bank Account Details'
      ]),
      W_NEED, 0,
      'Annual fresh application on scholarship.up.gov.in. All documents uploaded digitally; DBT credit after district officer verification.',
      'Uttar Pradesh operates one of India\'s largest state scholarship portals (scholarship.up.gov.in) handling 2.5+ crore applications per year. The post-matric scheme covers SC, ST, OBC, General, and minority students at Degree colleges, polytechnics, B.Tech., MBBS, BBA, and other courses. Maintenance allowance range: ₹500–₹1,500/month depending on level and category. Applications must be completed before the deadline; institutions verify online.',
      '2027-10-15', 'open', adminId
    ).lastInsertRowid);

    // ══════════════════════════════════════════════════════════════════════════
    // SCHOLARSHIPS – GIRLS ONLY
    // ══════════════════════════════════════════════════════════════════════════

    // 31 ─ Begum Hazrat Mahal National Scholarship (Minority Girls)
    const sch31 = Number(insertScholarship.run(
      'BHM-GIRLS-2027',
      'Begum Hazrat Mahal National Scholarship for Meritorious Girls from Minority Communities',
      'Maulana Azad Education Foundation (MAEF), Ministry of Minority Affairs',
      'Diversity', 'Stipend',
      11000, 1100000, 100, 3.3, 200000,
      JSON.stringify(['Undergraduate']),
      JSON.stringify(['All']),
      JSON.stringify(['Domestic']),
      JSON.stringify(['General', 'OBC', 'EWS']),
      JSON.stringify([
        'Class X / XII Marksheet', 'Minority Community Certificate',
        'Income Certificate', 'Bonafide Letter', 'Bank Account Details', 'Aadhaar Card Copy'
      ]),
      W_DIVERSE, 0,
      'Single-year award. Reapplication allowed next year with fresh documents.',
      'Awarded to girl students from Muslim, Christian, Sikh, Buddhist, Jain, and Zoroastrian (Parsi) minority communities who scored ≥ 50% in Class X (class 11–12) or ≥ 50% in Class XII (UG). Family income ≤ ₹2 lakh/year. ₹5,000 for class 11–12; ₹6,000 for UG. Only girl students are eligible.',
      '2027-09-30', 'open', adminId
    ).lastInsertRowid);

    // 32 ─ CBSE Udaan Scheme (Girls in Engineering)
    const sch32 = Number(insertScholarship.run(
      'CBSE-UDAAN-2027',
      'CBSE Udaan Scheme – Free Online Coaching & Scholarship for Girls (JEE / Engineering)',
      'Central Board of Secondary Education (CBSE) / Ministry of Education',
      'STEM', 'One-Time Grant',
      25000, 1500000, 60, 3.5, 600000,
      JSON.stringify(['Undergraduate']),
      JSON.stringify([
        'Computer Science', 'Electrical Engineering', 'Mechanical Engineering',
        'Civil Engineering', 'Electronics', 'Chemical Engineering',
        'Information Technology', 'Mathematics', 'Physics'
      ]),
      JSON.stringify(['Domestic']),
      JSON.stringify(['General', 'OBC', 'SC', 'ST', 'EWS']),
      JSON.stringify([
        'Class XII CBSE Marksheet', 'JEE Main Scorecard',
        'Income Certificate', 'Bonafide Letter', 'Aadhaar Card Copy', 'Bank Account Details'
      ]),
      W_STEM, 0,
      'One-time bridging grant. Access to CBSE Udaan digital resource library for 2 years.',
      'CBSE Udaan scheme is designed exclusively for girl students in class 11–12 / first-year engineering to bridge the gender gap in STEM. Provides free weekend virtual classes (by IIT faculty) for JEE preparation plus a one-time stipend of ₹25,000 for selected girls admitted to engineering colleges via JEE. Only girl students are eligible.',
      '2027-10-31', 'open', adminId
    ).lastInsertRowid);

    // 33 ─ Vigyan Jyoti Scholarship (DST – Girls in Science)
    const sch33 = Number(insertScholarship.run(
      'DST-VIGYANJYOTI-2027',
      'Vigyan Jyoti Scholarship for Girls in Basic Sciences – DST',
      'Department of Science & Technology (DST), Government of India',
      'STEM', 'Stipend',
      40000, 2000000, 50, 3.5, null,
      JSON.stringify(['Undergraduate']),
      JSON.stringify([
        'Physics', 'Chemistry', 'Mathematics', 'Biology', 'Statistics',
        'Computer Science', 'Data Science', 'Earth Sciences'
      ]),
      JSON.stringify(['Domestic']),
      JSON.stringify(['General', 'OBC', 'SC', 'ST', 'EWS']),
      JSON.stringify([
        'Class XII Marksheet', 'Statement of Purpose', 'Bonafide Letter',
        'Aadhaar Card Copy', 'Bank Account Details'
      ]),
      W_STEM, 0,
      'Up to 2 years for B.Sc. programme. Includes mentorship by women scientists and R&D lab visits.',
      'DST Vigyan Jyoti is designed to encourage girl students to take up careers in basic sciences. Provides ₹40,000/year stipend to girl students enrolled in B.Sc. (pure sciences). Includes residential camps at national research institutes, mentorship from senior women scientists, and bridge courses. Only girl students are eligible.',
      '2027-11-15', 'open', adminId
    ).lastInsertRowid);

    // 34 ─ L'Oréal India For Young Women in Science Scholarship
    const sch34 = Number(insertScholarship.run(
      'LOREAL-WIS-2027',
      'L\'Oréal India For Young Women in Science Scholarship',
      'L\'Oréal India / Indian National Commission for UNESCO',
      'Research', 'One-Time Grant',
      250000, 1500000, 6, 3.6, null,
      JSON.stringify(['Undergraduate', 'Graduate']),
      JSON.stringify([
        'Physics', 'Chemistry', 'Biology', 'Mathematics', 'Biomedical Sciences',
        'Public Health', 'Computer Science', 'Data Science', 'Earth Sciences'
      ]),
      JSON.stringify(['Domestic']),
      JSON.stringify(['All']),
      JSON.stringify([
        'Academic Transcript', 'Research Abstract / Project Proposal',
        'Two Recommendation Letters', 'Statement of Purpose', 'CV / Resume'
      ]),
      W_RESEARCH, 1,
      'One-time ₹2.5 lakh grant plus mentorship. Renewable second year for exceptional performers.',
      'Awarded annually to 6 outstanding girl students in science disciplines. ₹2,50,000 one-time grant to support research, conference travel, and advanced study. Includes 1-year mentorship by a senior L\'Oréal India R&D scientist or UNESCO-affiliated academic. National-level competition; blind review process. Only girl students are eligible.',
      '2027-02-28', 'open', adminId
    ).lastInsertRowid);

    // 35 ─ Indira Gandhi PG Scholarship for Single Girl Child
    const sch35 = Number(insertScholarship.run(
      'IGPG-SGC-2027',
      'Indira Gandhi PG Scholarship for Single Girl Child – UGC',
      'University Grants Commission (UGC)',
      'Diversity', 'Stipend',
      36200, 2172000, 60, 3.0, null,
      JSON.stringify(['Graduate']),
      JSON.stringify(['All']),
      JSON.stringify(['Domestic']),
      JSON.stringify(['General', 'OBC', 'SC', 'ST', 'EWS']),
      JSON.stringify([
        'Single Girl Child Affidavit (notarised)', 'Academic Transcript',
        'Bonafide Letter', 'Aadhaar Card Copy', 'Bank Account Details', 'Income Certificate'
      ]),
      W_DIVERSE, 0,
      'Stipend of ₹3,100/month for 2 years (PG). Renewable second year on submission of first-year result.',
      'UGC scheme providing ₹36,200/year (₹3,100/month × 11.68 months) to girl students who are the only child of their parents and are pursuing post-graduation at a recognised university. No income limit. The girl must be the sole child — she can have only siblings who are sisters and are themselves enrolled in education. Only girl students are eligible.',
      '2027-10-31', 'open', adminId
    ).lastInsertRowid);

    // ══════════════════════════════════════════════════════════════════════════
    // HELPERS
    // ══════════════════════════════════════════════════════════════════════════
    const getSch  = (id) => db.prepare('SELECT * FROM scholarships WHERE id = ?').get(id);
    const getProf = (uid) => db.prepare('SELECT * FROM student_profiles WHERE user_id = ?').get(uid);

    const insertApp = db.prepare(
      `INSERT INTO applications (
        application_number, scholarship_id, student_id, status,
        statement_of_purpose, need_justification, gpa_at_submission, income_at_submission,
        caste_at_submission, eligibility_score, eligibility_snapshot, assigned_reviewer_id,
        award_amount_offered, decision_notes, submitted_at, decided_at, accepted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    // ══════════════════════════════════════════════════════════════════════════
    // APPLICATIONS
    // ══════════════════════════════════════════════════════════════════════════

    // App 1: Priya → CSSS (ACCEPTED + disbursement)
    const e1 = evaluateEligibility(getSch(sch2), getProf(stu1Id));
    const app1 = Number(insertApp.run(
      'APP-2026-0001', sch2, stu1Id, 'accepted',
      'Having scored in the top 2 percentile of my state board examinations, I pursued Computer Science with a focus on explainable AI and rural healthcare diagnostics. This scholarship would allow me to focus entirely on research without part-time employment obligations.',
      'As the eldest child in a single-parent family with a monthly household income of ₹31,667, I rely on tutoring income to supplement my education costs. The CSSS award will directly cover my annual tuition deficit.',
      3.86, 380000, 'OBC', e1.score, JSON.stringify(e1),
      rev1Id, 12000, 'Top academic rank; meets all CSSS criteria. Income verified.',
      '2026-09-10T10:30:00Z', '2026-10-05T14:00:00Z', '2026-10-07T09:15:00Z'
    ).lastInsertRowid);

    // App 2: Priya → INSPIRE SHE (UNDER REVIEW)
    const e2 = evaluateEligibility(getSch(sch7), getProf(stu1Id));
    const app2 = Number(insertApp.run(
      'APP-2026-0002', sch7, stu1Id, 'under_review',
      'My proposed M.Sc. research on adaptive machine learning models for low-resource vernacular language processing aligns directly with the INSPIRE SHE goal of nurturing basic science talent. I ranked 3rd in the university in second-year CS.',
      'DST INSPIRE SHE will enable me to pursue advanced coursework and an IISc summer research project without financial burden on my family.',
      3.86, 380000, 'OBC', e2.score, JSON.stringify(e2),
      rev1Id, null, '',
      '2026-10-20T16:20:00Z', null, null
    ).lastInsertRowid);

    // App 3: Priya → Post-Matric SC (rejected – wrong caste category, demo)
    const e3 = evaluateEligibility(getSch(sch3), getProf(stu1Id));
    const app3 = Number(insertApp.run(
      'APP-2026-0003', sch3, stu1Id, 'rejected',
      'Application submitted as part of broad eligibility exploration.',
      'Household income below ₹5 lakh.',
      3.86, 380000, 'OBC', e3.score, JSON.stringify(e3),
      null, null, 'Applicant caste category (OBC) does not qualify for SC-specific scheme.',
      '2026-10-01T11:00:00Z', '2026-10-10T14:00:00Z', null
    ).lastInsertRowid);

    // App 4: Arjun → GATE Scholarship AICTE (AWARDED, awaiting acceptance)
    const e4 = evaluateEligibility(getSch(sch9), getProf(stu2Id));
    const app4 = Number(insertApp.run(
      'APP-2026-0004', sch9, stu2Id, 'awarded',
      'As a GATE 2026 All India Rank-280 EE candidate enrolled in full-time M.Tech at this institution, I meet all AICTE stipend criteria. My thesis on fault-tolerant inverters for distributed renewable energy grids addresses India\'s energy transition needs.',
      'Graduate stipend covers only 60% of my cost of attendance; GATE scholarship bridges the remaining gap.',
      3.65, 520000, 'General', e4.score, JSON.stringify(e4),
      rev2Id, 62400, 'GATE AIR 280 verified. AICTE-approved institution. Full-time enrollment confirmed.',
      '2026-09-15T09:00:00Z', '2026-10-28T11:30:00Z', null
    ).lastInsertRowid);

    // App 5: Arjun → Infosys Foundation (UNDER REVIEW, blind)
    const e5 = evaluateEligibility(getSch(sch20), getProf(stu2Id));
    const app5 = Number(insertApp.run(
      'APP-2026-0005', sch20, stu2Id, 'under_review',
      'My graduate research on hardware-in-the-loop simulation of power electronics directly applies embedded AI for grid stability — a priority area of Infosys Foundation. My GATE rank, IEEE publication, and two software patents demonstrate technology depth.',
      'Infosys grant will fund PCB fabrication and national conference travel essential to validate my thesis prototypes.',
      3.65, 520000, 'General', e5.score, JSON.stringify(e5),
      rev1Id, null, '',
      '2026-11-05T13:45:00Z', null, null
    ).lastInsertRowid);

    // App 6: Kavitha → Post-Matric SC (SHORTLISTED)
    const e6 = evaluateEligibility(getSch(sch3), getProf(stu3Id));
    const app6 = Number(insertApp.run(
      'APP-2026-0006', sch3, stu3Id, 'shortlisted',
      'As a first-generation SC student from Ramanathapuram district with a 3.92 CGPA in Biomedical Sciences, I meet both the academic and financial eligibility criteria. My CRISPR diagnostic research will directly benefit underserved rural communities.',
      'Household income: ₹24,167/month. Education loan covers 40% of annual costs; Post-Matric SC scholarship will eliminate residual gap and free me from seasonal part-time work during exams.',
      3.92, 290000, 'SC', e6.score, JSON.stringify(e6),
      rev3Id, null, 'Top academic rank in SC applicant pool; income and caste certificates verified.',
      '2026-10-10T11:10:00Z', null, null
    ).lastInsertRowid);

    // App 7: Kavitha → CSIR JRF (DRAFT)
    const e7 = evaluateEligibility(getSch(sch8), getProf(stu3Id));
    insertApp.run(
      'APP-2026-0007', sch8, stu3Id, 'draft',
      'Planning to pursue Ph.D. in Biomedical Engineering with a focus on point-of-care diagnostics.',
      '',
      null, null, 'SC', e7.score, JSON.stringify(e7),
      null, null, '', null, null, null
    );

    // App 8: Mohit → CSIR JRF (ACCEPTED + disbursement)
    const e8 = evaluateEligibility(getSch(sch8), getProf(stu4Id));
    const app8 = Number(insertApp.run(
      'APP-2026-0008', sch8, stu4Id, 'accepted',
      'I am a UGC-NET JRF qualified doctoral candidate in Mathematics (Rank 12, Dec 2025 exam) working on algebraic topology applications in topological data analysis. CSIR fellowship will fund my research without distracting teaching obligations.',
      'My UGC-NET JRF score qualifies me for ₹37,000/month SRF. Family income ₹2.9L/year from agriculture. Fellowship is my primary income source.',
      3.78, 350000, 'OBC', e8.score, JSON.stringify(e8),
      rev3Id, 37000, 'NET JRF Rank 12 verified. Research guide letter confirmed.',
      '2026-09-20T09:00:00Z', '2026-10-15T10:00:00Z', '2026-10-17T08:30:00Z'
    ).lastInsertRowid);

    // App 9: Fatima → MANF (SUBMITTED)
    const e9 = evaluateEligibility(getSch(sch6), getProf(stu5Id));
    const app9 = Number(insertApp.run(
      'APP-2026-0009', sch6, stu5Id, 'submitted',
      'As an EWS doctoral candidate in Public Health researching maternal mortality reduction strategies in BIMARU states, I bring both fieldwork experience (NHM internship) and quantitative research methodology. MANF will enable uninterrupted research.',
      'First-generation graduate student from an EWS family (income ₹25,833/month). MANF JRF stipend will replace informal tutoring income that currently breaks my research continuity.',
      3.55, 310000, 'EWS', e9.score, JSON.stringify(e9),
      null, null, '',
      '2026-12-01T08:00:00Z', null, null
    ).lastInsertRowid);

    // App 10: Fatima → Pragati AICTE (SUBMITTED)
    const e10 = evaluateEligibility(getSch(sch15), getProf(stu5Id));
    const app10 = Number(insertApp.run(
      'APP-2026-0010', sch15, stu5Id, 'submitted',
      'Enrolled in M.P.H. (Master of Public Health), which is an AICTE-approved technical programme. I am among the first women from my district to pursue graduate education in health systems. Pragati scholarship would halve my annual fee burden.',
      'Annual family income ₹3.1 lakh. No other scholarship currently held. Pragati covers tuition and incidentals essential to avoid dropout.',
      3.55, 310000, 'EWS', e10.score, JSON.stringify(e10),
      null, null, '',
      '2026-12-03T10:30:00Z', null, null
    ).lastInsertRowid);

    // ─── New-scholarship applications ─────────────────────────────────────────

    // App 11: Kavitha → NHM NEET Merit-cum-Means (SUBMITTED)
    // Kavitha is Biomedical Sciences UG – closest proxy for NEET/medical track
    const e11 = evaluateEligibility(getSch(sch22), getProf(stu3Id));
    const app11 = Number(insertApp.run(
      'APP-2026-0011', sch22, stu3Id, 'submitted',
      'I qualified NEET 2024 (score 648/720) and secured an MBBS seat through state counselling. My research at the university biomedical lab runs parallel to my clinical coursework. NHM scholarship will cover my annual college fee of ₹70,000 without burdening my family.',
      'Single-parent household; father is a daily-wage labourer. NEET counselling allotment confirmed. Annual household income ₹2.9 lakh — well within the ₹6 lakh ceiling.',
      3.92, 290000, 'SC', e11.score, JSON.stringify(e11),
      null, null, '',
      '2026-12-04T09:00:00Z', null, null
    ).lastInsertRowid);

    // App 12: Priya → AICTE TFW (AWARDED – engineering seat fee waiver)
    const e12 = evaluateEligibility(getSch(sch24), getProf(stu1Id));
    const app12 = Number(insertApp.run(
      'APP-2026-0012', sch24, stu1Id, 'awarded',
      'I secured my B.Tech. (CS) seat through JoSAA counselling with a JEE Main percentile of 97.4. Under the AICTE TFW scheme, 5% seats at this AICTE-approved institution are reserved for income-eligible students. My family income is ₹3.8 lakh/year — below the ₹8 lakh threshold.',
      'Fee waiver will eliminate the ₹1.5 lakh/year tuition burden entirely, allowing me to avoid taking an education loan and focus on academics and research.',
      3.86, 380000, 'OBC', e12.score, JSON.stringify(e12),
      rev1Id, 150000, 'JEE score, income, and AICTE-allotment all verified. TFW seat allocation confirmed.',
      '2026-09-01T08:30:00Z', '2026-09-25T12:00:00Z', null
    ).lastInsertRowid);

    // App 13: Fatima → Indira Gandhi PG Scholarship for Single Girl Child (SUBMITTED)
    const e13 = evaluateEligibility(getSch(sch35), getProf(stu5Id));
    const app13 = Number(insertApp.run(
      'APP-2026-0013', sch35, stu5Id, 'submitted',
      'I am the single child of my parents and the first in my family to pursue post-graduation. My M.P.H. research focuses on maternal mortality reduction strategies in BIMARU states. The UGC Indira Gandhi PG Single Girl Child stipend will make my second year financially sustainable.',
      'Notarised single-girl-child affidavit enclosed. No siblings. EWS certificate issued by district collector. Monthly stipend of ₹3,100 will replace part-time tutoring income.',
      3.55, 310000, 'EWS', e13.score, JSON.stringify(e13),
      null, null, '',
      '2026-12-05T11:00:00Z', null, null
    ).lastInsertRowid);

    // App 14: Kavitha → Vigyan Jyoti DST – Girls in Science (SHORTLISTED)
    const e14 = evaluateEligibility(getSch(sch33), getProf(stu3Id));
    const app14 = Number(insertApp.run(
      'APP-2026-0014', sch33, stu3Id, 'shortlisted',
      'As a girl pursuing Biomedical Sciences with a 3.92 CGPA, I am passionate about basic science research. My current project on CRISPR-based diagnostics represents precisely the science-driven career path Vigyan Jyoti aims to encourage. DST stipend will fund advanced lab training and a summer fellowship at a national research institute.',
      'No other DST scholarship currently held. Annual family income ₹2.9 lakh. First-generation girl student from a Tier-3 district in Tamil Nadu.',
      3.92, 290000, 'SC', e14.score, JSON.stringify(e14),
      rev3Id, null, 'Strong candidate; CGPA and research output top-ranked in SC/girl shortlist.',
      '2026-11-15T10:00:00Z', null, null
    ).lastInsertRowid);

    // App 15: Priya → Karnataka SSP Post-Matric (ACCEPTED + disbursement)
    const e15 = evaluateEligibility(getSch(sch28), getProf(stu1Id));
    const app15 = Number(insertApp.run(
      'APP-2026-0015', sch28, stu1Id, 'accepted',
      'Registered on SSP Karnataka portal (ssp.karnataka.gov.in). I am an OBC domicile student from Karnataka enrolled in B.Tech. Computer Science. All caste and income documents uploaded. SSP stipend will cover hostel and study material costs.',
      'OBC certificate issued by Karnataka Revenue Authority. Annual household income ₹3.8 lakh — below ₹2.5 lakh ceiling after applicable deductions. Karnataka domicile for 10+ years.',
      3.86, 380000, 'OBC', e15.score, JSON.stringify(e15),
      rev1Id, 35000, 'SSP Karnataka registration verified. Documents match state records. Disbursement approved.',
      '2026-09-05T08:00:00Z', '2026-10-01T10:00:00Z', '2026-10-02T09:00:00Z'
    ).lastInsertRowid);

    // ══════════════════════════════════════════════════════════════════════════
    // DOCUMENTS
    // ══════════════════════════════════════════════════════════════════════════
    const insertDoc = db.prepare(
      `INSERT INTO application_documents (application_id, doc_type, original_name, stored_name, mime_type, size_bytes, verified)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );

    insertDoc.run(app1, 'Class XII Marksheet',   'Priya_Nambiar_Board_Marks.pdf',     'seed-marks-priya.pdf',    'application/pdf', 210000, 1);
    insertDoc.run(app1, 'Income Certificate',     'Priya_Income_Cert_2026.pdf',         'seed-income-priya.pdf',   'application/pdf', 145000, 1);
    insertDoc.run(app1, 'Bonafide Letter',         'SSMS_Bonafide_Priya.pdf',            'seed-bonafide-priya.pdf', 'application/pdf',  98000, 1);

    insertDoc.run(app2, 'Academic Transcript',    'Priya_Nambiar_Transcript_Y2.pdf',    'seed-trans-priya2.pdf',   'application/pdf', 251040, 1);
    insertDoc.run(app2, 'Statement of Purpose',   'Priya_SOP_INSPIRE.pdf',              'seed-sop-priya2.pdf',     'application/pdf', 180000, 0);

    insertDoc.run(app4, 'GATE Scorecard',         'Arjun_GATE2026_EE.pdf',              'seed-gate-arjun.pdf',     'application/pdf', 212000, 1);
    insertDoc.run(app4, 'Bonafide Letter',         'SSMS_Bonafide_Arjun.pdf',            'seed-bonafide-arjun.pdf', 'application/pdf',  98000, 1);
    insertDoc.run(app4, 'Fee Receipt',             'Arjun_FeeReceipt_2026-27.pdf',       'seed-fee-arjun.pdf',      'application/pdf', 115000, 1);

    insertDoc.run(app5, 'Academic Transcript',    'Arjun_Deshmukh_MTech_Y1.pdf',        'seed-trans-arjun2.pdf',   'application/pdf', 198000, 1);
    insertDoc.run(app5, 'Portfolio or Project Report', 'Arjun_PowerInverter_Report.pdf','seed-proj-arjun.pdf',     'application/pdf', 450000, 0);

    insertDoc.run(app6, 'Caste Certificate',      'Kavitha_SC_Certificate.pdf',         'seed-caste-kavitha.pdf',  'application/pdf', 160000, 1);
    insertDoc.run(app6, 'Academic Transcript',    'Kavitha_Subramaniam_Transcript.pdf', 'seed-trans-kavitha.pdf',  'application/pdf', 236000, 1);
    insertDoc.run(app6, 'Income Certificate',     'Kavitha_Income_Cert_2026.pdf',       'seed-income-kavitha.pdf', 'application/pdf', 143000, 0);

    insertDoc.run(app8, 'CSIR-NET Scorecard',     'Mohit_NET_JRF_Dec2025.pdf',          'seed-net-mohit.pdf',      'application/pdf', 190000, 1);
    insertDoc.run(app8, 'Academic Transcript',    'Mohit_Sharma_PhD_Y2.pdf',            'seed-trans-mohit.pdf',    'application/pdf', 220000, 1);
    insertDoc.run(app8, 'Lab Supervisor Letter',  'Prof_Guide_Mohit_Letter.pdf',        'seed-guide-mohit.pdf',    'application/pdf', 115000, 1);
    insertDoc.run(app8, 'Research Proposal',      'Mohit_Algebraic_Topology_TDA.pdf',   'seed-prop-mohit.pdf',     'application/pdf', 390000, 1);

    insertDoc.run(app9, 'NET/GATE Score Card',    'Fatima_UGC_NET_PHSci.pdf',           'seed-net-fatima.pdf',     'application/pdf', 185000, 1);
    insertDoc.run(app9, 'Research Proposal',      'Fatima_MaternalHealth_Proposal.pdf', 'seed-prop-fatima.pdf',    'application/pdf', 320000, 0);
    insertDoc.run(app9, 'Minority Community Certificate', 'Fatima_EWS_Certificate.pdf', 'seed-ews-fatima.pdf',     'application/pdf', 140000, 1);

    // Documents for new applications (11–15)
    insertDoc.run(app11, 'NEET Scorecard',                   'Kavitha_NEET2024_Score.pdf',          'seed-neet-kavitha.pdf',     'application/pdf', 185000, 1);
    insertDoc.run(app11, 'MCC / State Counselling Allotment Letter', 'Kavitha_NEET_Allotment.pdf',  'seed-allot-kavitha.pdf',    'application/pdf', 165000, 1);
    insertDoc.run(app11, 'College Fee Receipt',              'Kavitha_FeeReceipt_2026-27.pdf',      'seed-fee-kavitha.pdf',      'application/pdf', 120000, 0);

    insertDoc.run(app12, 'JEE Main / State CET Scorecard',  'Priya_JEEMain2024.pdf',               'seed-jee-priya.pdf',        'application/pdf', 195000, 1);
    insertDoc.run(app12, 'Allotment Letter (JoSAA / CSAB / State Counselling)', 'Priya_JoSAA_Allotment.pdf', 'seed-josaa-priya.pdf', 'application/pdf', 158000, 1);
    insertDoc.run(app12, 'Income Certificate (< ₹8 lakh / year)', 'Priya_Income_TFW_2026.pdf',    'seed-income-tfw-priya.pdf', 'application/pdf', 148000, 1);
    insertDoc.run(app12, 'College Fee Receipt',              'Priya_FeeReceipt_BTECH.pdf',          'seed-fee-btech-priya.pdf',  'application/pdf', 112000, 1);

    insertDoc.run(app13, 'Single Girl Child Affidavit (notarised)', 'Fatima_SingleGirlAffidavit.pdf', 'seed-sgc-fatima.pdf',    'application/pdf', 175000, 1);
    insertDoc.run(app13, 'Academic Transcript',              'Fatima_MPH_Y1_Transcript.pdf',        'seed-trans-fatima2.pdf',    'application/pdf', 220000, 1);
    insertDoc.run(app13, 'Income Certificate',               'Fatima_Income_Cert2026.pdf',           'seed-income2-fatima.pdf',   'application/pdf', 142000, 1);

    insertDoc.run(app14, 'Class XII Marksheet',              'Kavitha_Class12_Marks.pdf',            'seed-class12-kavitha.pdf',  'application/pdf', 198000, 1);
    insertDoc.run(app14, 'Statement of Purpose',             'Kavitha_SOP_VigyanJyoti.pdf',          'seed-sop-kavitha.pdf',      'application/pdf', 165000, 0);

    insertDoc.run(app15, 'Caste Certificate',                'Priya_OBC_Certificate_KA.pdf',         'seed-obc-priya.pdf',        'application/pdf', 162000, 1);
    insertDoc.run(app15, 'SSP Karnataka Registration Acknowledgement', 'Priya_SSP_KA_Reg.pdf',       'seed-ssp-priya.pdf',        'application/pdf', 110000, 1);
    insertDoc.run(app15, 'Income Certificate',               'Priya_Income_SSP_2026.pdf',            'seed-income-ssp-priya.pdf', 'application/pdf', 143000, 1);
    insertDoc.run(app15, 'Academic Transcript',              'Priya_SSP_Transcript_Y3.pdf',          'seed-trans-ssp-priya.pdf',  'application/pdf', 230000, 1);

    // ══════════════════════════════════════════════════════════════════════════
    // REVIEWS
    // ══════════════════════════════════════════════════════════════════════════
    const insertReview = db.prepare(
      `INSERT INTO reviews (
        application_id, reviewer_id, academic_score, financial_need_score,
        essay_score, recommendation_score, weighted_score, recommendation, comments
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    // App 1 (Priya → CSSS): rev1 recommends award
    const w1 = computeWeightedScore(
      { academic_score: 93, financial_need_score: 85, essay_score: 90, recommendation_score: 92 },
      getSch(sch2).rubric_weights
    );
    insertReview.run(app1, rev1Id, 93, 85, 90, 92, w1, 'recommend_award',
      'Priya meets top-20-percentile board rank criterion. Financial need verified. Clear academic merit.');

    // App 4 (Arjun → GATE): rev2 recommends award
    const w4 = computeWeightedScore(
      { academic_score: 91, financial_need_score: 78, essay_score: 84, recommendation_score: 88 },
      getSch(sch9).rubric_weights
    );
    insertReview.run(app4, rev2Id, 91, 78, 84, 88, w4, 'recommend_award',
      'GATE AIR 280 is strong. Full-time enrollment in AICTE-approved M.Tech confirmed. Award justified.');

    // App 6 (Kavitha → PMS-SC): rev3 shortlists
    const w6 = computeWeightedScore(
      { academic_score: 97, financial_need_score: 95, essay_score: 92, recommendation_score: 90 },
      getSch(sch3).rubric_weights
    );
    insertReview.run(app6, rev3Id, 97, 95, 92, 90, w6, 'shortlist',
      'Top applicant in SC pool. 3.92 CGPA, verified SC certificate, below-income household. Recommend shortlist pending final income document.');

    // App 8 (Mohit → CSIR JRF): rev3 recommends award
    const w8 = computeWeightedScore(
      { academic_score: 96, financial_need_score: 90, essay_score: 88, recommendation_score: 93 },
      getSch(sch8).rubric_weights
    );
    insertReview.run(app8, rev3Id, 96, 90, 88, 93, w8, 'recommend_award',
      'NET JRF Rank 12 is exceptional. Research proposal on TDA is well-structured. Full documentation verified. Clear recommendation for award.');

    // Reviews for new applications
    // App 12 (Priya → AICTE TFW): rev1
    const w12 = computeWeightedScore(
      { academic_score: 92, financial_need_score: 88, essay_score: 86, recommendation_score: 90 },
      getSch(sch24).rubric_weights
    );
    insertReview.run(app12, rev1Id, 92, 88, 86, 90, w12, 'recommend_award',
      'JEE percentile 97.4 confirmed. Income certificate verified below ₹8L threshold. AICTE TFW seat allocation checked against institution register. Award recommended.');

    // App 14 (Kavitha → Vigyan Jyoti): rev3 shortlists
    const w14 = computeWeightedScore(
      { academic_score: 96, financial_need_score: 85, essay_score: 90, recommendation_score: 88 },
      getSch(sch33).rubric_weights
    );
    insertReview.run(app14, rev3Id, 96, 85, 90, 88, w14, 'shortlist',
      'Kavitha is the strongest girl-science candidate in the pool. CGPA 3.92, published co-author, active research output. Income verified. Shortlisted pending final document clearance.');

    // App 15 (Priya → SSP Karnataka): rev1 recommends award
    const w15 = computeWeightedScore(
      { academic_score: 88, financial_need_score: 86, essay_score: 82, recommendation_score: 85 },
      getSch(sch28).rubric_weights
    );
    insertReview.run(app15, rev1Id, 88, 86, 82, 85, w15, 'recommend_award',
      'Karnataka SSP OBC eligibility confirmed. Income within ceiling. SSP portal registration cross-verified. Recommend award.');

    // ══════════════════════════════════════════════════════════════════════════
    // DISBURSEMENTS
    // ══════════════════════════════════════════════════════════════════════════
    const insertDisb = db.prepare(
      `INSERT INTO disbursements (
        application_id, scholarship_id, student_id, tranche_label, amount,
        status, scheduled_date, disbursed_date, reference_code, notes, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    // Priya → CSSS ₹12,000 (single annual disbursement, already disbursed)
    insertDisb.run(
      app1, sch2, stu1Id,
      'AY 2026–27 Annual Stipend',
      12000, 'disbursed',
      '2026-10-10', '2026-10-11',
      'TXN-2026-CSSS-001',
      'Transferred to student bank account via PFMS-NSP linkage.',
      adminId
    );

    // Arjun → GATE ₹62,400 split over two semesters
    insertDisb.run(
      app4, sch9, stu2Id,
      'Odd Semester Stipend (Jul–Dec 2026)',
      31200, 'disbursed',
      '2026-11-01', '2026-11-02',
      'TXN-2026-GATE-001',
      'First-semester AICTE GATE stipend disbursed via PFMS.',
      adminId
    );
    insertDisb.run(
      app4, sch9, stu2Id,
      'Even Semester Stipend (Jan–Jun 2027)',
      31200, 'scheduled',
      '2027-01-20', null,
      'TXN-2027-GATE-002',
      'Pending January re-enrollment verification.',
      adminId
    );

    // Mohit → CSIR JRF ₹37,000/month × 3 months (Q1 lump sum)
    insertDisb.run(
      app8, sch8, stu4Id,
      'JRF Stipend Q4 2026 (Oct–Dec)',
      111000, 'disbursed',
      '2026-10-20', '2026-10-22',
      'TXN-2026-CSIR-001',
      'Three-month lump sum JRF stipend per CSIR guidelines.',
      adminId
    );
    insertDisb.run(
      app8, sch8, stu4Id,
      'JRF Stipend Q1 2027 (Jan–Mar)',
      111000, 'scheduled',
      '2027-01-20', null,
      'TXN-2027-CSIR-002',
      'Next quarterly disbursement pending progress certificate from guide.',
      adminId
    );

    // Disbursements for new accepted applications

    // App 12: Priya → AICTE TFW (awarded, full tuition waiver – recorded as single grant)
    insertDisb.run(
      app12, sch24, stu1Id,
      'AY 2026–27 Tuition Fee Waiver (Full Year)',
      150000, 'disbursed',
      '2026-10-01', '2026-10-03',
      'TXN-2026-TFW-001',
      'AICTE TFW full-year tuition fee waiver credited to institution fee ledger.',
      adminId
    );

    // App 15: Priya → SSP Karnataka (accepted, annual stipend)
    insertDisb.run(
      app15, sch28, stu1Id,
      'AY 2026–27 SSP Karnataka OBC Stipend',
      35000, 'disbursed',
      '2026-10-15', '2026-10-16',
      'TXN-2026-SSP-KA-001',
      'Karnataka SSP stipend disbursed via DBT to Aadhaar-linked account.',
      adminId
    );

    // ══════════════════════════════════════════════════════════════════════════
    // BOOKMARKS
    // ══════════════════════════════════════════════════════════════════════════
    db.prepare('INSERT INTO bookmarks (user_id, scholarship_id) VALUES (?, ?)').run(stu1Id, sch7);
    db.prepare('INSERT INTO bookmarks (user_id, scholarship_id) VALUES (?, ?)').run(stu1Id, sch13);
    db.prepare('INSERT INTO bookmarks (user_id, scholarship_id) VALUES (?, ?)').run(stu3Id, sch4);
    db.prepare('INSERT INTO bookmarks (user_id, scholarship_id) VALUES (?, ?)').run(stu3Id, sch8);
    db.prepare('INSERT INTO bookmarks (user_id, scholarship_id) VALUES (?, ?)').run(stu5Id, sch6);
    db.prepare('INSERT INTO bookmarks (user_id, scholarship_id) VALUES (?, ?)').run(stu5Id, sch18);
    // New scholarships bookmarks
    db.prepare('INSERT INTO bookmarks (user_id, scholarship_id) VALUES (?, ?)').run(stu1Id, sch32); // Priya bookmarks CBSE Udaan
    db.prepare('INSERT INTO bookmarks (user_id, scholarship_id) VALUES (?, ?)').run(stu3Id, sch21); // Kavitha bookmarks CSIS Medical
    db.prepare('INSERT INTO bookmarks (user_id, scholarship_id) VALUES (?, ?)').run(stu3Id, sch34); // Kavitha bookmarks L'Oréal WIS
    db.prepare('INSERT INTO bookmarks (user_id, scholarship_id) VALUES (?, ?)').run(stu5Id, sch35); // Fatima bookmarks IGPG SGC
    db.prepare('INSERT INTO bookmarks (user_id, scholarship_id) VALUES (?, ?)').run(stu4Id, sch30); // Mohit bookmarks UP SSP

    // ══════════════════════════════════════════════════════════════════════════
    // NOTIFICATIONS
    // ══════════════════════════════════════════════════════════════════════════
    createNotification(db, {
      userId: stu1Id, title: 'CSSS Stipend Disbursed',
      message: 'Your AY 2026–27 Central Sector Scholarship stipend of ₹12,000 has been disbursed via PFMS.',
      type: 'success',
    });    createNotification(db, {
      userId: stu2Id, title: 'Award Offer – GATE Scholarship',
      message: 'You have been awarded the AICTE GATE Scholarship (₹62,400). Please accept or decline your offer.',
      type: 'action',
    });
    createNotification(db, {
      userId: stu4Id, title: 'CSIR JRF Stipend Disbursed',
      message: 'Q4 2026 CSIR JRF stipend of ₹1,11,000 (Oct–Dec) has been credited to your bank account.',
      type: 'success',
    });
    createNotification(db, {
      userId: stu5Id, title: '2 Applications Submitted',
      message: 'Your applications for MANF and Pragati AICTE Scholarship are under committee review.',
      type: 'info',
    });
    createNotification(db, {
      userId: rev1Id, title: '2 Applications Pending Evaluation',
      message: 'Applications APP-2026-0002 (Priya/INSPIRE) and APP-2026-0005 (Arjun/Infosys) are in your review queue.',
      type: 'action',
    });
    createNotification(db, {
      userId: rev2Id, title: '1 Application Pending Evaluation',
      message: 'Application APP-2026-0005 (Arjun Deshmukh / Infosys Foundation) is pending your review.',
      type: 'action',
    });
    // New notifications
    createNotification(db, {
      userId: stu1Id, title: 'AICTE TFW Fee Waiver Disbursed',
      message: 'Your AY 2026–27 AICTE Tuition Fee Waiver (₹1,50,000) has been applied to your institution fee ledger.',
      type: 'success',
    });
    createNotification(db, {
      userId: stu1Id, title: 'SSP Karnataka Stipend Disbursed',
      message: 'Karnataka SSP OBC stipend of ₹35,000 has been credited to your Aadhaar-linked bank account.',
      type: 'success',
    });
    createNotification(db, {
      userId: stu1Id, title: 'Award Offer – AICTE TFW Scheme',
      message: 'You have been awarded the AICTE TFW Tuition Fee Waiver (₹1,50,000). Please accept or decline your offer.',
      type: 'action',
    });
    createNotification(db, {
      userId: stu3Id, title: 'Application Shortlisted – Vigyan Jyoti',
      message: 'Your application APP-2026-0014 for DST Vigyan Jyoti Scholarship for Girls has been shortlisted.',
      type: 'success',
    });
    createNotification(db, {
      userId: stu3Id, title: 'NHM NEET Scholarship Application Received',
      message: 'Your application APP-2026-0011 for NHM Merit-cum-Means NEET Scholarship is under review.',
      type: 'info',
    });
    createNotification(db, {
      userId: stu5Id, title: 'IGPG Single Girl Child Application Received',
      message: 'Your application APP-2026-0013 for Indira Gandhi PG Single Girl Child Scholarship is under review.',
      type: 'info',
    });
    createNotification(db, {
      userId: rev1Id, title: 'New Application Assigned – AICTE TFW',
      message: 'Application APP-2026-0012 (Priya Nambiar / AICTE TFW) has been assigned for review.',
      type: 'action',
    });
    createNotification(db, {
      userId: rev3Id, title: 'New Application Assigned – Vigyan Jyoti',
      message: 'Application APP-2026-0014 (Kavitha Subramaniam / Vigyan Jyoti) has been assigned for review.',
      type: 'action',
    });

    // ══════════════════════════════════════════════════════════════════════════
    // AUDIT LOG
    // ══════════════════════════════════════════════════════════════════════════
    recordAudit(db, {
      actor: { id: adminId, full_name: 'Dr. Sujata Krishnamurthy', role: 'admin' },
      action: 'SYSTEM_INITIALIZED',
      entityType: 'system',
      entityId: 'seed',
      details: {
        scholarships: 35,
        applications: 15,
        disbursements: 7,
        users: 9,
        note: 'Indian scholarships: NEET/Medical fees, Engineering seat/fees, SSP portals, Girls-only schemes.',
      },
    });

    db.exec('COMMIT');
    return true;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

// Allow running directly:  node server/src/db/seed.js
const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isDirectRun) {
  const db = createDatabase();
  const seeded = seedIfEmpty(db);
  console.log(seeded ? 'Database seeded successfully.' : 'Database already contains data – skipped.');
}
