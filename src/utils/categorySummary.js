/**
 * Pure category summary helpers for HomeInventory.
 *
 * Groups assets into Furniture, Jewellery, Electronics, and Appliances and computes:
 * - number of assets (count)
 * - total purchase value
 * - total estimated current value and estimated replacement value
 * - share percentages for charts and progress indicators
 *
 * Uses the pure depreciation calculator with optional configurable rates (`options.config`).
 */

import { calculateDepreciationBreakdown } from './depreciation';

export const ASSET_CATEGORIES = ['Furniture', 'Jewellery', 'Electronics', 'Appliances'];

export const CATEGORY_STYLES = {
  Furniture: {
    color: '#8A5A2B',
    backgroundColor: '#F3EBDD',
    icon: '🛋️',
  },
  Jewellery: {
    color: '#A06A12',
    backgroundColor: '#FBF0D8',
    icon: '💍',
  },
  Electronics: {
    color: '#3F6FA3',
    backgroundColor: '#E7EFF9',
    icon: '📺',
  },
  Appliances: {
    color: '#2F7A57',
    backgroundColor: '#E6F4EE',
    icon: '🧺',
  },
};

export const DEFAULT_CATEGORY_STYLE = {
  color: '#6B7C8F',
  backgroundColor: '#EEF2F1',
  icon: '📦',
};

export const getCategoryStyle = (category) =>
  CATEGORY_STYLES[category] || DEFAULT_CATEGORY_STYLE;

const roundCents = (value) => Math.round((Number(value) || 0) * 100) / 100;

const toNonNegativeAmount = (value) => {
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric > 0 ? numeric : 0;
};

export const filterAssetsByCategory = (assets, category) => {
  const list = Array.isArray(assets) ? assets : [];
  if (!category || category === 'All') return list;
  return list.filter((asset) => (asset?.category || 'Uncategorized') === category);
};

/**
 * Calculates category-wise summaries.
 *
 * @param {Array} assets - inventory assets
 * @param {Object} options
 * @param {Object} options.config - optional category depreciation rate overrides
 * @param {Date|string} options.referenceDate - optional reference date for depreciation
 * @param {string} options.category - optional category filter ('All' or category name);
 *   when filtered, category breakdown entries are returned for the selected category
 *   (all 4 standard categories are always present when unfiltered).
 */
export function calculateCategorySummaries(assets, options = {}) {
  const list = Array.isArray(assets) ? assets : [];
  const { config, referenceDate } = options;

  // Preserve canonical ordering first, then append any non-standard categories found.
  const categoryNames = [...ASSET_CATEGORIES];

  const buckets = new Map();
  categoryNames.forEach((name) => buckets.set(name, []));

  list.forEach((asset) => {
    const category =
      asset && typeof asset.category === 'string' && asset.category.trim()
        ? asset.category.trim()
        : 'Uncategorized';
    if (!buckets.has(category)) {
      buckets.set(category, []);
      categoryNames.push(category);
    }
    buckets.get(category).push(asset);
  });

  const summaries = categoryNames
    .map((category) => {
      const items = buckets.get(category) || [];
      let totalPurchaseValue = 0;
      let totalEstimatedValue = 0;
      let totalReplacementValue = 0;

      items.forEach((item) => {
        totalPurchaseValue += toNonNegativeAmount(item?.purchasePrice ?? item?.purchaseValue);
        const breakdown = calculateDepreciationBreakdown(item, {
          config,
          referenceDate,
        });
        totalEstimatedValue += breakdown.estimatedCurrentValue;
        totalReplacementValue += breakdown.estimatedCurrentReplacementValue;
      });

      const roundedPurchase = roundCents(totalPurchaseValue);
      const roundedEstimated = roundCents(totalEstimatedValue);
      const roundedReplacement = roundCents(totalReplacementValue);
      const style = getCategoryStyle(category);

      return {
        category,
        count: items.length,
        totalPurchaseValue: roundedPurchase,
        totalEstimatedValue: roundedEstimated,
        totalReplacementValue: roundedReplacement,
        totalDepreciation: roundCents(Math.max(0, roundedPurchase - roundedEstimated)),
        retainedRatio:
          roundedPurchase > 0
            ? Math.min(1, Math.max(0, roundedEstimated / roundedPurchase))
            : 0,
        purchaseShare: 0,
        replacementShare: 0,
        countShare: 0,
        assets: items,
        color: style.color,
        backgroundColor: style.backgroundColor,
        icon: style.icon,
      };
    })
    // Drop empty non-standard categories; keep all four standard categories visible.
    .filter((entry) => ASSET_CATEGORIES.includes(entry.category) || entry.count > 0);

  const overallPurchase = summaries.reduce((sum, s) => sum + s.totalPurchaseValue, 0);
  const overallReplacement = summaries.reduce((sum, s) => sum + s.totalReplacementValue, 0);
  const overallCount = summaries.reduce((sum, s) => sum + s.count, 0);

  const withShares = summaries.map((entry) => ({
    ...entry,
    purchaseShare: overallPurchase > 0 ? entry.totalPurchaseValue / overallPurchase : 0,
    replacementShare:
      overallReplacement > 0 ? entry.totalReplacementValue / overallReplacement : 0,
    countShare: overallCount > 0 ? entry.count / overallCount : 0,
  }));

  const activeCategory = options.category && options.category !== 'All' ? options.category : 'All';
  const filteredSummaries =
    activeCategory === 'All'
      ? withShares
      : withShares.filter((entry) => entry.category === activeCategory);

  return {
    summaries: withShares,
    filteredSummaries,
    selectedCategory: activeCategory,
    filteredAssets: filterAssetsByCategory(list, activeCategory),
    totals: {
      count: overallCount,
      totalPurchaseValue: roundCents(overallPurchase),
      totalEstimatedValue: roundCents(
        summaries.reduce((sum, s) => sum + s.totalEstimatedValue, 0),
      ),
      totalReplacementValue: roundCents(overallReplacement),
    },
  };
}

export default calculateCategorySummaries;
