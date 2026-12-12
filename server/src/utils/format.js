export const CASTE_CATEGORIES = ['General', 'OBC', 'SC', 'ST', 'EWS'];
export const ACADEMIC_LEVELS = ['Undergraduate', 'Graduate', 'Doctoral', 'Diploma'];
export const RESIDENCY_STATUSES = ['Domestic', 'International', 'Permanent Resident'];
export const ENROLLMENT_STATUSES = ['Full-Time', 'Part-Time'];
export const SCHOLARSHIP_CATEGORIES = ['Merit', 'Need-Based', 'STEM', 'Research', 'Leadership', 'Diversity'];
export const FUNDING_TYPES = ['Tuition Waiver', 'Stipend', 'One-Time Grant', 'Renewable Grant'];
export const SCHOLARSHIP_STATUSES = ['draft', 'open', 'closed', 'archived'];

export function formatINR(amount) {
  const num = Number(amount ?? 0);
  if (Number.isNaN(num)) return '₹0';
  return `₹${Math.round(num).toLocaleString('en-IN')}`;
}

export function isValidCasteCategory(value) {
  return CASTE_CATEGORIES.includes(value);
}

export function isNonEmptyStringArray(value) {
  return Array.isArray(value) && value.length > 0 && value.every((item) => typeof item === 'string' && item.trim().length > 0);
}

export function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function getTodayIST() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
}
