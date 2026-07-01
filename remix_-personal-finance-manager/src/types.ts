export type TransactionType = 'income' | 'expense';

export function normalizeDate(dateStr: string): string {
  if (!dateStr) {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  const clean = dateStr.trim();

  // 1. Matches YYYY-MM-DD or YYYY/MM/DD (with 1 or 2 digit month/day)
  let match = clean.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
  if (match) {
    const yyyy = match[1];
    const mm = match[2].padStart(2, '0');
    const dd = match[3].padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  // 2. Matches DD-MM-YYYY or DD/MM/YYYY or MM-DD-YYYY
  match = clean.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (match) {
    const first = parseInt(match[1], 10);
    const second = parseInt(match[2], 10);
    const yyyy = match[3];
    
    let mm = '';
    let dd = '';
    if (first > 12) {
      // Must be DD-MM-YYYY
      dd = String(first).padStart(2, '0');
      mm = String(second).padStart(2, '0');
    } else if (second > 12) {
      // Must be MM-DD-YYYY
      mm = String(first).padStart(2, '0');
      dd = String(second).padStart(2, '0');
    } else {
      // Default to MM-DD-YYYY for standard receipt format
      mm = String(first).padStart(2, '0');
      dd = String(second).padStart(2, '0');
    }
    return `${yyyy}-${mm}-${dd}`;
  }

  // Try standard Javascript parsing as a fallback with safe timezone shift prevention
  try {
    const parsed = new Date(clean);
    if (!isNaN(parsed.getTime())) {
      // Check if it has a timezone offset/indicator
      const hasTimezone = /([Z+-]\d{2}:?\d{2})$/.test(clean) || clean.includes('Z');
      let yyyy: number, mm: string, dd: string;
      if (!hasTimezone) {
        // Use UTC getters to avoid timezone offset shifting for date-only inputs
        yyyy = parsed.getUTCFullYear();
        mm = String(parsed.getUTCMonth() + 1).padStart(2, '0');
        dd = String(parsed.getUTCDate()).padStart(2, '0');
      } else {
        // Use local getters if there is an explicit timezone offset specified
        yyyy = parsed.getFullYear();
        mm = String(parsed.getMonth() + 1).padStart(2, '0');
        dd = String(parsed.getDate()).padStart(2, '0');
      }

      // If the parsed year is 2001 and the input does not specify 2001 or 01,
      // it means standard JS default-filled 2001 because the year was omitted.
      // Default to the current year instead.
      if (yyyy === 2001) {
        const has2001 = /\b2001\b/.test(clean) || /\b01\b/.test(clean);
        if (!has2001) {
          yyyy = new Date().getFullYear();
        }
      }

      return `${yyyy}-${mm}-${dd}`;
    }
  } catch (e) {
    console.error("normalizeDate failed to parse using standard Date: ", clean, e);
  }

  // Final fallback to today
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const dd = String(today.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function getYearMonth(dateStr: string): string {
  if (!dateStr) return '';
  const normalized = normalizeDate(dateStr);
  const parts = normalized.split('-');
  if (parts.length >= 2) {
    return `${parts[0]}-${parts[1]}`;
  }
  return '';
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  category: string;
  date: string;
  description: string;
}

export interface Budget {
  limit: number;
  month: string; // e.g. "2026-06"
}

export interface Investment {
  id: string;
  symbol: string;
  name: string;
  quantity: number;
  buyPrice: number;
  currentPrice: number;
  date: string;
  currencyCode?: string; // e.g. "INR" or "EUR"
  exchangeRate?: number; // 1 Local Currency = X USD (or base)
}

export const EXPENSE_CATEGORIES = [
  'Food & Dining',
  'Rent & Housing',
  'Bills & Utilities',
  'Entertainment',
  'Transportation',
  'Shopping',
  'Healthcare',
  'Education',
  'Travel',
  'Others'
] as const;

export const INCOME_CATEGORIES = [
  'Salary',
  'Freelance & Side Hustles',
  'Investments',
  'Gifts',
  'Refunds',
  'Others'
] as const;

export const CATEGORY_COLORS: Record<string, string> = {
  // Expenses
  'Food & Dining': '#9e5a45', // Strong Terracotta Clay
  'Rent & Housing': '#4e413b', // Deep Espresso Bark
  'Bills & Utilities': '#52697a', // Slate Blue/Charcoal
  'Entertainment': '#d98b62', // Warm Soft Amber-Terracotta
  'Transportation': '#8c7355', // Rich Earth Bronze
  'Shopping': '#bc988c', // Soft dusty clay
  'Healthcare': '#4a6b5d', // Pine Sage Green
  'Education': '#758aa1', // Muted Denim Blue
  'Travel': '#cc9952', // Ochre Desert Sand
  // Income
  'Salary': '#335c49', // Forest Green
  'Freelance & Side Hustles': '#6c8771', // Sage Green
  'Investments': '#c28c46', // Golden Harvest
  'Gifts': '#a1b2a9', // Soft Lichen Green
  'Refunds': '#809187', // Muted Moss
  // Shared
  'Others': '#80726b' // Warm Earth Gray
};

export async function fetchWithRetry(
  url: string,
  options: RequestInit = {},
  retries = 3,
  delayMs = 1000
): Promise<Response> {
  let lastError: any = null;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const response = await fetch(url, options);
      // Retrying on server errors (5xx) or network drops
      if (!response.ok && response.status >= 500) {
        throw new Error(`Server responded with status ${response.status}`);
      }
      return response;
    } catch (err: any) {
      lastError = err;
      if (attempt < retries) {
        console.warn(`[Fetch Retry] Attempt ${attempt} to ${url} failed: ${err.message || err}. Retrying in ${delayMs}ms...`);
        await new Promise(resolve => setTimeout(resolve, delayMs));
        delayMs *= 1.5;
      }
    }
  }
  throw lastError || new Error(`Failed to fetch ${url} after ${retries} attempts`);
}

