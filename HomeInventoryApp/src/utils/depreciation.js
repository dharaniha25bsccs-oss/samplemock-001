/**
 * Pure depreciation helpers for HomeInventory.
 *
 * Estimated current replacement value is calculated with a straight-line model:
 *   depreciationFraction = min(annualDepreciationRate * ageInYears, maxDepreciationLimit)
 *   estimatedValue = max(0, purchasePrice * (1 - depreciationFraction))
 *
 * - Rates are decimals (0.20 = 20% per year); percentages like 20 are also accepted.
 * - Maximum depreciation limit caps how much value can be lost (e.g. 0.80 = max 80% loss).
 * - Results are clamped so estimated value never drops below 0 (or above original price).
 * - Jewellery defaults to a 0% annual depreciation rate (i.e. it does NOT assume jewellery
 *   loses value over time) and can be customized per category or per calculation.
 * - All functions are pure: pass `referenceDate` (Date | ISO string) for deterministic results.
 */

export const DEPRECIATION_DISCLAIMER =
  'Estimated value is based on purchase price, age, and category depreciation rates. It is an estimate for inventory and insurance planning only, not a professional valuation or appraisal.';

// Also exported under a generic name for convenience.
export const ESTIMATE_DISCLAIMER = DEPRECIATION_DISCLAIMER;

export const DEFAULT_DEPRECIATION_CONFIG = {
  Furniture: { annualRate: 0.1, maxDepreciation: 0.8 }, // 10%/yr, capped at 80%
  // Jewellery is configurable: 0% depreciation by default rather than assuming loss in value.
  Jewellery: { annualRate: 0, maxDepreciation: 0.5 }, // 0%/yr default; cap applies only if a rate is set
  Electronics: { annualRate: 0.2, maxDepreciation: 0.85 }, // 20%/yr, capped at 85%
  Appliances: { annualRate: 0.15, maxDepreciation: 0.8 }, // 15%/yr, capped at 80%
};

export const DEFAULT_FALLBACK_CONFIG = { annualRate: 0.1, maxDepreciation: 0.8 };

const parseLocalDate = (value) => {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : new Date(value.getTime());
  }
  const text = String(value).trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  if (match) {
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    return Number.isNaN(date.getTime()) ? null : date;
  }
  const fallback = new Date(text);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
};

const roundCurrency = (amount) => Math.round(amount * 100) / 100;

const toFiniteNumber = (value, fallback = 0) => {
  if (value === null || value === undefined || value === '') return fallback;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : fallback;
};

// Accepts decimals (0.2) or percentage numbers (20 -> 0.2) and clamps to [0, 1].
const normalizeFraction = (value, fallback) => {
  if (value === undefined || value === null || value === '') return fallback;
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return fallback;
  const fraction = numeric > 1 ? numeric / 100 : numeric;
  return Math.min(1, Math.max(0, fraction));
};

/**
 * Calculates asset age in years from purchaseDate to referenceDate.
 * Never returns a negative age (future dates yield 0). Invalid dates yield 0.
 */
export function getAssetAgeInYears(purchaseDate, referenceDate = new Date()) {
  const purchase = parseLocalDate(purchaseDate);
  const reference = parseLocalDate(referenceDate || new Date());
  if (!purchase || !reference || reference.getTime() <= purchase.getTime()) return 0;

  let fullYears = reference.getFullYear() - purchase.getFullYear();
  let lastAnniversary = new Date(
    purchase.getFullYear() + fullYears,
    purchase.getMonth(),
    purchase.getDate(),
  );

  if (lastAnniversary.getTime() > reference.getTime()) {
    fullYears -= 1;
    lastAnniversary = new Date(
      purchase.getFullYear() + fullYears,
      purchase.getMonth(),
      purchase.getDate(),
    );
  }

  if (fullYears < 0) return 0;

  const nextAnniversary = new Date(
    purchase.getFullYear() + fullYears + 1,
    purchase.getMonth(),
    purchase.getDate(),
  );
  const yearSpanMs = nextAnniversary.getTime() - lastAnniversary.getTime();
  const fraction = yearSpanMs > 0 ? (reference.getTime() - lastAnniversary.getTime()) / yearSpanMs : 0;

  return Math.max(0, fullYears + Math.min(1, Math.max(0, fraction)));
}

/**
 * Resolves { annualRate, maxDepreciation } for a category with optional overrides.
 * Options:
 *  - config / categoryRates: custom per-category table merged over defaults
 *  - annualRate / annualDepreciationRate: explicit annual rate override
 *  - maxDepreciation / maxDepreciationLimit: explicit max depreciation limit override
 */
export function getCategoryDepreciationConfig(category, options = {}) {
  const customTable = options.config || options.categoryRates || {};
  const defaults =
    (category && DEFAULT_DEPRECIATION_CONFIG[category]) || DEFAULT_FALLBACK_CONFIG;
  const categoryOverride = (category && customTable[category]) || {};
  const base = { ...defaults, ...categoryOverride };

  const explicitRate =
    options.annualDepreciationRate !== undefined
      ? options.annualDepreciationRate
      : options.annualRate;
  const explicitMax =
    options.maxDepreciationLimit !== undefined
      ? options.maxDepreciationLimit
      : options.maxDepreciation;

  return {
    annualRate: normalizeFraction(explicitRate, normalizeFraction(base.annualRate, 0)),
    maxDepreciation: normalizeFraction(
      explicitMax,
      normalizeFraction(base.maxDepreciation, 0.8),
    ),
  };
}

const normalizeArgs = (assetOrPrice, purchaseDate, category, options) => {
  if (
    assetOrPrice &&
    typeof assetOrPrice === 'object' &&
    !(assetOrPrice instanceof Date)
  ) {
    const asset = assetOrPrice;
    return {
      purchasePrice:
        asset.purchasePrice ?? asset.purchaseValue ?? asset.originalPurchasePrice ?? 0,
      purchaseDate: asset.purchaseDate || null,
      category: asset.category || '',
      options: purchaseDate && typeof purchaseDate === 'object' ? purchaseDate : {},
    };
  }

  return {
    purchasePrice: assetOrPrice ?? 0,
    purchaseDate: purchaseDate || null,
    category: category || '',
    options: options || {},
  };
};

/**
 * Computes full depreciation details for an asset.
 *
 * Usage:
 *   calculateDepreciationBreakdown(asset, { referenceDate })
 *   calculateDepreciationBreakdown(price, purchaseDate, category, { annualRate, maxDepreciation })
 */
export function calculateDepreciationBreakdown(
  assetOrPrice,
  purchaseDate,
  category,
  options,
) {
  const normalized = normalizeArgs(assetOrPrice, purchaseDate, category, options);
  const { options: opts } = normalized;

  const originalPurchasePrice = Math.max(0, toFiniteNumber(normalized.purchasePrice, 0));
  const referenceDate = opts.referenceDate ?? opts.asOfDate ?? new Date();
  const ageInYears = getAssetAgeInYears(normalized.purchaseDate, referenceDate);
  const { annualRate, maxDepreciation } = getCategoryDepreciationConfig(
    normalized.category,
    opts,
  );

  const uncappedDepreciationFraction = annualRate * ageInYears;
  const appliedDepreciationRate = Math.min(
    Math.max(0, uncappedDepreciationFraction),
    maxDepreciation,
  );

  const rawEstimatedValue = originalPurchasePrice * (1 - appliedDepreciationRate);
  const estimatedValue = roundCurrency(Math.max(0, Math.min(originalPurchasePrice, rawEstimatedValue)));
  const depreciationAmount = roundCurrency(Math.max(0, originalPurchasePrice - estimatedValue));

  return {
    category: normalized.category,
    originalPurchasePrice,
    purchasePrice: originalPurchasePrice,
    purchaseDate: normalized.purchaseDate,
    ageInYears,
    annualRate,
    annualDepreciationRate: annualRate,
    maxDepreciation,
    maxDepreciationLimit: maxDepreciation,
    appliedDepreciationRate,
    depreciationAmount,
    estimatedValue,
    estimatedCurrentValue: estimatedValue,
    estimatedCurrentReplacementValue: estimatedValue,
    isEstimate: true,
    disclaimer: DEPRECIATION_DISCLAIMER,
  };
}

/**
 * Pure function returning just the estimated current replacement value (number, >= 0).
 *
 * Usage:
 *   calculateEstimatedValue(asset, { referenceDate })
 *   calculateEstimatedValue(price, purchaseDate, category, { annualRate, maxDepreciation })
 */
export function calculateEstimatedValue(
  assetOrPrice,
  purchaseDate,
  category,
  options,
) {
  return calculateDepreciationBreakdown(assetOrPrice, purchaseDate, category, options)
    .estimatedValue;
}

// Semantic aliases matching domain wording.
export const calculateEstimatedCurrentValue = calculateEstimatedValue;
export const calculateReplacementValue = calculateEstimatedValue;

export default calculateEstimatedValue;
