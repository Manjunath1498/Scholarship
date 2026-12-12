import { formatINR } from '../utils/format.js';

function parseJsonArray(raw, fallback = []) {
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export function evaluateEligibility(scholarship, profile) {
  if (!profile) {
    return {
      eligible: false,
      score: 0,
      status: 'incomplete_profile',
      checks: [
        {
          criterion: 'Student Profile',
          passed: false,
          detail: 'Complete your academic and financial profile to check eligibility.',
        },
      ],
    };
  }

  const eligibleLevels = parseJsonArray(scholarship.eligible_levels, ['All']);
  const eligibleMajors = parseJsonArray(scholarship.eligible_majors, ['All']);
  const eligibleResidency = parseJsonArray(scholarship.eligible_residency, ['All']);
  const eligibleCastes = parseJsonArray(scholarship.eligible_castes, ['All']);

  const checks = [];

  // 1. GPA check
  const minGpa = Number(scholarship.min_gpa ?? 0);
  const studentGpa = Number(profile.gpa ?? 0);
  const gpaPassed = studentGpa >= minGpa;
  checks.push({
    criterion: 'Minimum GPA',
    passed: gpaPassed,
    detail: `Required >= ${minGpa.toFixed(2)} (Yours: ${studentGpa.toFixed(2)})`,
  });

  // 2. Household income cap check (if set)
  let incomePassed = true;
  if (scholarship.max_income !== null && scholarship.max_income !== undefined) {
    const maxIncome = Number(scholarship.max_income);
    const studentIncome = Number(profile.household_income ?? 0);
    incomePassed = studentIncome <= maxIncome;
    checks.push({
      criterion: 'Household Income Cap',
      passed: incomePassed,
      detail: `Max ${formatINR(maxIncome)} (Yours: ${formatINR(studentIncome)})`,
    });
  } else {
    checks.push({
      criterion: 'Household Income Cap',
      passed: true,
      detail: 'No income ceiling required',
    });
  }

  // 3. Academic level check
  const levelPassed =
    eligibleLevels.includes('All') ||
    eligibleLevels.some((l) => l.toLowerCase() === String(profile.academic_level || '').toLowerCase());
  checks.push({
    criterion: 'Academic Level',
    passed: levelPassed,
    detail: `Eligible: ${eligibleLevels.join(', ')} (Yours: ${profile.academic_level || 'Unset'})`,
  });

  // 4. Major / discipline check
  const majorPassed =
    eligibleMajors.includes('All') ||
    eligibleMajors.some((m) => m.toLowerCase() === String(profile.major || '').toLowerCase());
  checks.push({
    criterion: 'Major / Field of Study',
    passed: majorPassed,
    detail: `Eligible: ${eligibleMajors.join(', ')} (Yours: ${profile.major || 'Unset'})`,
  });

  // 5. Residency check
  const residencyPassed =
    eligibleResidency.includes('All') ||
    eligibleResidency.some((r) => r.toLowerCase() === String(profile.residency_status || '').toLowerCase());
  checks.push({
    criterion: 'Residency Status',
    passed: residencyPassed,
    detail: `Eligible: ${eligibleResidency.join(', ')} (Yours: ${profile.residency_status || 'Unset'})`,
  });

  // 6. Caste / Social Category check
  const studentCaste = profile.caste_category || 'General';
  const castePassed =
    eligibleCastes.includes('All') ||
    eligibleCastes.some((c) => c.toLowerCase() === String(studentCaste).toLowerCase());
  checks.push({
    criterion: 'Caste / Social Category',
    passed: castePassed,
    detail: eligibleCastes.includes('All')
      ? `Open to all categories (Yours: ${studentCaste})`
      : `Eligible: ${eligibleCastes.join(', ')} (Yours: ${studentCaste})`,
  });

  const passedCount = checks.filter((c) => c.passed).length;
  const allPassed = passedCount === checks.length;

  // Calculate match score (0-100): base 70 from criteria ratio + up to 30 bonus for GPA headroom & need alignment
  let score = Math.round((passedCount / checks.length) * 70);
  if (allPassed) {
    const gpaBonus = Math.min(20, Math.round(Math.max(0, studentGpa - minGpa) * 20));
    let needBonus = 10;
    if (scholarship.max_income) {
      const ratio = 1 - Math.min(1, Number(profile.household_income || 0) / Number(scholarship.max_income));
      needBonus = Math.round(ratio * 10);
    }
    score = Math.min(100, 70 + gpaBonus + needBonus);
  }

  return {
    eligible: allPassed,
    score,
    status: allPassed ? 'eligible' : 'not_eligible',
    checks,
  };
}

export function computeWeightedScore(scores, rawWeights) {
  let weights = { academic: 35, financial_need: 30, essay: 20, recommendations: 15 };
  try {
    const parsed = typeof rawWeights === 'string' ? JSON.parse(rawWeights) : rawWeights;
    if (parsed && typeof parsed === 'object') {
      weights = {
        academic: Number(parsed.academic ?? 35),
        financial_need: Number(parsed.financial_need ?? 30),
        essay: Number(parsed.essay ?? 20),
        recommendations: Number(parsed.recommendations ?? 15),
      };
    }
  } catch {
    // keep defaults
  }

  const totalWeight =
    weights.academic + weights.financial_need + weights.essay + weights.recommendations || 100;

  const weighted =
    (Number(scores.academic_score) * weights.academic +
      Number(scores.financial_need_score) * weights.financial_need +
      Number(scores.essay_score) * weights.essay +
      Number(scores.recommendation_score) * weights.recommendations) /
    totalWeight;

  return Number(weighted.toFixed(2));
}
