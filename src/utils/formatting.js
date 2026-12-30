/**
 * Shared display formatters so currency and dates look identical on every screen.
 */

const roundToCentsString = (amount) => {
  const fixed = amount.toFixed(2);
  const [whole, decimals] = fixed.split('.');
  const withCommas = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `$${withCommas}.${decimals}`;
};

/**
 * Formats a numeric currency amount with commas and 2 decimals.
 * Returns `fallback` when the value is missing or not a finite number.
 */
export function formatCurrency(value, fallback = '—') {
  if (value === null || value === undefined || value === '') return fallback;
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return fallback;
  return roundToCentsString(numeric);
}

/**
 * Formats a currency amount, defaulting missing/invalid values to $0.00
 * (useful for totals and summary cards).
 */
export function formatCurrencyTotal(value) {
  return formatCurrency(value, '$0.00');
}
