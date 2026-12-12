export const CASTE_CATEGORIES = ['General', 'OBC', 'SC', 'ST', 'EWS'] as const;

export type CasteCategory = (typeof CASTE_CATEGORIES)[number];

export function formatINR(amount: number | string | null | undefined): string {
  const num = Number(amount ?? 0);
  if (Number.isNaN(num)) return '₹0';
  return `₹${Math.round(num).toLocaleString('en-IN')}`;
}

export function getTodayIST(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
}
