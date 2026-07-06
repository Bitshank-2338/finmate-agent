/**
 * Shared INR currency formatting for FinMate.
 *
 * FinMate targets Indian students and young earners, so all ledger amounts,
 * tool outputs, and agent replies use Indian Rupees with Indian digit
 * grouping (lakh/crore style: ₹1,25,000). Every layer — tools, local agent,
 * server advisor, and UI — imports THIS formatter so display stays uniform.
 *
 * Note: the stock-investment module keeps its own multi-currency unifier
 * (it supports INR alongside other markets); this formatter is for the
 * ledger/agent surfaces.
 */

/**
 * Format a number as INR. Whole amounts get no decimals (₹5,000);
 * fractional amounts keep two (₹145.30). en-IN grouping gives ₹1,25,000.
 */
export function formatINR(amount: number): string {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return '₹—';
  const isWhole = Number.isInteger(Math.round(amount * 100) / 100) && Math.abs(amount % 1) < 1e-9;
  const formatted = Math.abs(amount).toLocaleString('en-IN', {
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${amount < 0 ? '-' : ''}₹${formatted}`;
}
