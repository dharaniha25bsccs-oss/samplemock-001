import React, { useMemo, useRef, useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  Pressable,
  StyleSheet,
  StatusBar,
} from 'react-native';
import { colors, spacing, borderRadius, shadows, fontSizes, fontWeights } from '../theme/theme';
import AppButton from '../components/AppButton';
import EmptyState from '../components/EmptyState';
import FeedbackBanner from '../components/FeedbackBanner';
import {
  StackedCategoryBar,
  ChartLegend,
  CategoryBarChart,
  ProgressIndicator,
} from '../components/CategoryCharts';
import { useAsset } from '../context/AssetContext';
import { useDepreciationSettings } from '../context/DepreciationSettingsContext';
import {
  ASSET_CATEGORIES,
  calculateCategorySummaries,
  getCategoryStyle,
} from '../utils/categorySummary';
import { DEPRECIATION_DISCLAIMER } from '../utils/depreciation';
import { formatCurrencyTotal as formatCurrency } from '../utils/formatting';
import { useSingleFlight } from '../utils/useAsyncGuards';
import { navigateWithCooldown } from '../utils/navigationThrottle';

const FILTER_OPTIONS = ['All', ...ASSET_CATEGORIES];

const METRIC_OPTIONS = [
  { key: 'replacement', label: 'Replacement Value' },
  { key: 'purchase', label: 'Purchase Value' },
  { key: 'count', label: 'Asset Count' },
];

export default function ReportsScreen({ navigation, route }) {
  const routeCategory = route?.params?.category;
  const initialCategory = FILTER_OPTIONS.includes(routeCategory) ? routeCategory : 'All';

  return (
    <ReportsContent
      key={initialCategory}
      navigation={navigation}
      initialCategory={initialCategory}
    />
  );
}

function ReportsContent({ navigation, initialCategory = 'All' }) {
  const { assets, isLoading, error, loadErrorKind, refreshAssets, clearError } = useAsset();
  const { depreciationRates } = useDepreciationSettings();

  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [selectedMetric, setSelectedMetric] = useState('replacement');
  const [isRetrying, setIsRetrying] = useState(false);
  const { runExclusive, mountedRef } = useSingleFlight();
  const navTapRef = useRef(0);

  const navigateOnce = (routeName, params) =>
    navigateWithCooldown(navTapRef, navigation, routeName, params, 700);

  const handleRetry = () =>
    runExclusive('retry-reports-assets', async () => {
      setIsRetrying(true);
      try {
        await refreshAssets();
      } finally {
        if (mountedRef.current) setIsRetrying(false);
      }
    });

  const summaryData = useMemo(
    () =>
      calculateCategorySummaries(assets, {
        config: depreciationRates,
        category: selectedCategory,
      }),
    [assets, depreciationRates, selectedCategory],
  );

  const { summaries, filteredSummaries, filteredAssets, totals } = summaryData;

  // Totals shown at the top reflect the active category filter.
  const visibleTotals = useMemo(() => {
    if (selectedCategory === 'All') return totals;
    return filteredSummaries.reduce(
      (acc, item) => ({
        count: acc.count + item.count,
        totalPurchaseValue: acc.totalPurchaseValue + item.totalPurchaseValue,
        totalEstimatedValue: acc.totalEstimatedValue + item.totalEstimatedValue,
        totalReplacementValue: acc.totalReplacementValue + item.totalReplacementValue,
      }),
      { count: 0, totalPurchaseValue: 0, totalEstimatedValue: 0, totalReplacementValue: 0 },
    );
  }, [filteredSummaries, selectedCategory, totals]);

  const visibleReplacementTotal = filteredSummaries.reduce(
    (sum, item) => sum + item.totalReplacementValue,
    0,
  );

  const handleBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('Dashboard');
    }
  };

  const handleCategoryFilter = (category) => {
    setSelectedCategory(category);
  };

  const handleOpenInMyAssets = (category) => {
    navigateOnce('MyAssets', {
      category: category === 'All' ? undefined : category,
    });
  };

  const handleOpenAsset = (assetId) => {
    if (!assetId) return;
    navigateOnce('AssetDetails', { assetId });
  };

  const formatMetricValue = (value) =>
    selectedMetric === 'count' ? `${value}` : formatCurrency(value);

  const metricChartTitle =
    selectedMetric === 'purchase'
      ? 'Total purchase value'
      : selectedMetric === 'count'
        ? 'Number of assets'
        : 'Estimated replacement value';

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerRow}>
          <Pressable
            style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
            onPress={handleBack}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Text style={styles.backText}>‹ Back</Text>
          </Pressable>
        </View>

        <Text style={styles.title}>Category Summary</Text>
        <Text style={styles.subtitle}>
          Compare furniture, jewellery, electronics, and appliances by count, purchase value, and estimated replacement value.
        </Text>

        {error ? (
          <FeedbackBanner
            type="error"
            title={loadErrorKind ? "Couldn't load your inventory" : 'Inventory storage error'}
            message={error}
            actionLabel="Retry"
            onAction={handleRetry}
            actionLoading={isRetrying}
            onDismiss={loadErrorKind ? undefined : clearError}
          />
        ) : null}

        <View style={[styles.generatorBanner, styles.pdfBanner]}>
          <Text style={styles.generatorTitle}>Export a professional PDF report</Text>
          <Text style={styles.generatorText}>
            Create a printable PDF with your name, generation date, asset photos, serial numbers, purchase prices, replacement values, totals, and suggested insurance coverage. Preview, save, or share it anytime.
          </Text>
          <AppButton
            title="Export PDF Report"
            onPress={() => navigateOnce('PdfReport')}
            accessibilityLabel="Export professional PDF report with preview, save, and share"
          />
        </View>

        <View style={styles.generatorBanner}>
          <Text style={styles.generatorTitle}>Need an insurance or theft report?</Text>
          <Text style={styles.generatorText}>
            Generate a ready-made asset register with photographs, serial numbers, and estimated values for specific items. Nothing is submitted automatically.
          </Text>
          <AppButton
            title="Create Insurance / Theft Report"
            onPress={() => navigateOnce('Report')}
            accessibilityLabel="Create an insurance claim or theft report asset register"
          />
        </View>

        {isLoading ? (
          <EmptyState
            loading
            loadingLabel="Loading your inventory…"
            title="Preparing category summary"
            message="Crunching counts, purchase totals, and replacement values for your items."
          />
        ) : loadErrorKind ? (
          <EmptyState
            icon="⚠️"
            title="Summary unavailable"
            message="We could not read your saved inventory, so category totals cannot be shown right now. Tap Retry to load them again."
            actionTitle="Retry Loading"
            onAction={handleRetry}
            actionLoading={isRetrying}
          />
        ) : assets.length === 0 ? (
          <EmptyState
            icon="🏡"
            title="No assets registered yet"
            message="Once you register your first household item, you'll see category breakdowns, value charts, and summaries here."
            actionTitle="Add Your First Asset"
            onAction={() => navigateOnce('AddAsset')}
          />
        ) : (
          <>
        {/* Category-based filtering */}
        <View style={styles.filterSection}>
          <Text style={styles.filterLabel}>Filter by category</Text>
          <View style={styles.filterRow}>
            {FILTER_OPTIONS.map((category) => {
              const isActive = selectedCategory === category;
              return (
                <Pressable
                  key={category}
                  onPress={() => handleCategoryFilter(category)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isActive }}
                  accessibilityLabel={`Filter summary by ${category}`}
                  style={({ pressed }) => [
                    styles.filterChip,
                    isActive && styles.filterChipActive,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={[styles.filterChipText, isActive && styles.filterChipTextActive]}>
                    {category}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Summary totals strip */}
        <View style={styles.totalsCard}>
          <View style={styles.totalsHeader}>
            <Text style={styles.totalsTitle}>
              {selectedCategory === 'All' ? 'All Categories' : selectedCategory}
            </Text>
            <Text style={styles.totalsCountBadge}>
              {visibleTotals.count} {visibleTotals.count === 1 ? 'asset' : 'assets'}
            </Text>
          </View>
          <View style={styles.totalsColumns}>
            <View style={styles.totalsColumn}>
              <Text style={styles.totalsLabel}>Total purchase</Text>
              <Text style={styles.totalsValue}>{formatCurrency(visibleTotals.totalPurchaseValue)}</Text>
            </View>
            <View style={styles.totalsDivider} />
            <View style={styles.totalsColumn}>
              <Text style={styles.totalsLabel}>Est. replacement</Text>
              <Text style={[styles.totalsValue, styles.totalsValuePrimary]}>
                {formatCurrency(visibleTotals.totalReplacementValue)}
              </Text>
            </View>
          </View>
        </View>

        {/* Distribution chart card */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.sectionTitle}>Category Breakdown Chart</Text>
          </View>

          <View style={styles.metricRow}>
            {METRIC_OPTIONS.map((option) => {
              const isSelected = selectedMetric === option.key;
              return (
                <Pressable
                  key={option.key}
                  onPress={() => setSelectedMetric(option.key)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  style={({ pressed }) => [
                    styles.metricChip,
                    isSelected && styles.metricChipSelected,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.metricChipText,
                      isSelected && styles.metricChipTextSelected,
                    ]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.chartCaption}>Share of {metricChartTitle}</Text>
          <StackedCategoryBar
            summaries={summaries}
            metric={selectedMetric}
            activeCategory={selectedCategory}
            onSelectCategory={(cat) =>
              handleCategoryFilter(cat === selectedCategory ? 'All' : cat)
            }
          />
          <ChartLegend summaries={summaries} metric={selectedMetric} formatValue={formatMetricValue} />

          <View style={styles.chartDivider} />
          <Text style={styles.chartCaption}>Category comparison ({metricChartTitle})</Text>
          {filteredSummaries.length > 0 ? (
            <CategoryBarChart
              summaries={filteredSummaries}
              metric={selectedMetric}
              activeCategory={selectedCategory}
              formatValue={formatMetricValue}
              onPressCategory={(cat) =>
                handleCategoryFilter(cat === selectedCategory ? 'All' : cat)
              }
            />
          ) : null}
        </View>

        {/* Category-wise summary cards */}
        <Text style={styles.sectionHeading}>
          {selectedCategory === 'All'
            ? 'All Category Summaries'
            : `${selectedCategory} Summary`}
        </Text>

        {filteredSummaries.map((item) => {
            const countLabel = `${item.count} ${item.count === 1 ? 'asset' : 'assets'}`;
            const shareRatio =
              selectedCategory === 'All'
                ? item.replacementShare
                : visibleReplacementTotal > 0
                  ? item.totalReplacementValue / visibleReplacementTotal
                  : 0;

            return (
              <View key={item.category} style={styles.categoryCard}>
                <View style={styles.categoryHeader}>
                  <View
                    style={[
                      styles.categoryIconWrap,
                      { backgroundColor: item.backgroundColor },
                    ]}
                  >
                    <Text style={styles.categoryIcon}>{item.icon}</Text>
                  </View>
                  <View style={styles.categoryHeaderText}>
                    <Text style={styles.categoryTitle}>{item.category}</Text>
                    <Text style={styles.categoryCount}>{countLabel}</Text>
                  </View>
                  <Pressable
                    onPress={() => handleOpenInMyAssets(item.category)}
                    accessibilityRole="button"
                    accessibilityLabel={`Open ${item.category} in My Assets`}
                    style={({ pressed }) => [styles.viewLinkButton, pressed && styles.pressed]}
                  >
                    <Text style={styles.viewLinkText}>My Assets ›</Text>
                  </Pressable>
                </View>

                <View style={styles.categoryValueGrid}>
                  <View style={styles.categoryValueBox}>
                    <Text style={styles.categoryValueLabel}>Total purchase value</Text>
                    <Text style={styles.categoryValueText}>
                      {formatCurrency(item.totalPurchaseValue)}
                    </Text>
                  </View>
                  <View style={styles.categoryValueBox}>
                    <Text style={styles.categoryValueLabel}>Est. replacement value</Text>
                    <Text style={[styles.categoryValueText, styles.categoryValuePrimary]}>
                      {formatCurrency(item.totalReplacementValue)}
                    </Text>
                  </View>
                </View>

                <ProgressIndicator
                  label="Share of replacement value"
                  valueLabel={`${Math.round(shareRatio * 100)}%`}
                  ratio={shareRatio}
                  color={item.color}
                  trackColor={item.backgroundColor}
                />

                <View style={styles.retainedSpacing}>
                  <ProgressIndicator
                    label="Estimated value retained (vs purchase price)"
                    valueLabel={`${Math.round(item.retainedRatio * 100)}%`}
                    ratio={item.retainedRatio}
                    color={item.color}
                    trackColor={item.backgroundColor}
                  />
                </View>
              </View>
            );
        })}

        {/* Filtered asset list */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.sectionTitle}>
              {selectedCategory === 'All' ? 'All Assets' : `${selectedCategory} Assets`} ({filteredAssets.length})
            </Text>
          </View>

          {filteredAssets.length === 0 ? (
            <EmptyState
              compact
              style={styles.inlineEmptyState}
              icon="🔍"
              title="No assets in this category"
              message={`No items are filed under ${selectedCategory} yet. Add one or switch back to All categories.`}
              actionTitle={selectedCategory === 'All' ? 'Add Asset' : `Add ${selectedCategory} Item`}
              onAction={() => navigateOnce('AddAsset')}
              secondaryActionTitle={selectedCategory === 'All' ? undefined : 'Show All Categories'}
              onSecondaryAction={
                selectedCategory === 'All' ? undefined : () => setSelectedCategory('All')
              }
            />
          ) : (
            filteredAssets.map((asset) => {
              const style = getCategoryStyle(asset?.category);
              const nameText = String(asset?.assetName || 'Unnamed asset');
              const categoryText = String(asset?.category || 'Uncategorized');
              const brandText = asset?.brand ? String(asset.brand) : '';
              return (
                <Pressable
                  key={String(asset?.id)}
                  onPress={() => handleOpenAsset(asset?.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`View details for ${nameText}`}
                  style={({ pressed }) => [styles.assetRow, pressed && styles.pressed]}
                >
                  <View style={styles.assetRowLeft}>
                    <View style={styles.assetNameLine}>
                      <View
                        style={[styles.assetColorDot, { backgroundColor: style.color }]}
                      />
                      <Text style={styles.assetRowName} numberOfLines={1}>
                        {nameText}
                      </Text>
                    </View>
                    <Text style={styles.assetRowMeta} numberOfLines={1}>
                      {categoryText}
                      {brandText ? ` • ${brandText}` : ''}
                    </Text>
                  </View>
                  <View style={styles.assetRowRight}>
                    <Text style={styles.assetRowPrice}>
                      {formatCurrency(asset?.purchasePrice)}
                    </Text>
                    <Text style={styles.assetRowChevron}>›</Text>
                  </View>
                </Pressable>
              );
            })
          )}

          <Text style={styles.disclaimerText}>{DEPRECIATION_DISCLAIMER}</Text>
        </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
  },
  headerRow: {
    marginBottom: spacing.xs,
  },
  backButton: {
    alignSelf: 'flex-start',
    paddingVertical: spacing.xs,
    paddingRight: spacing.md,
    minHeight: 40,
    justifyContent: 'center',
  },
  backText: {
    fontSize: fontSizes.md,
    fontWeight: fontWeights.medium,
    color: colors.primary,
  },
  title: {
    fontSize: fontSizes.xxl,
    lineHeight: 34,
    fontWeight: fontWeights.bold,
    color: colors.text,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: fontSizes.sm,
    lineHeight: 20,
    color: colors.mutedText,
    marginBottom: spacing.md,
  },
  generatorBanner: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    borderWidth: 1.5,
    borderColor: '#BFE0CF',
    marginBottom: spacing.lg,
    ...shadows.sm,
  },
  pdfBanner: {
    backgroundColor: '#F2FAF6',
  },
  generatorTitle: {
    fontSize: fontSizes.lg,
    fontWeight: fontWeights.semibold,
    color: colors.primary,
    marginBottom: spacing.xs,
  },
  generatorText: {
    fontSize: fontSizes.sm,
    lineHeight: 20,
    color: colors.mutedText,
    marginBottom: spacing.md,
  },
  filterSection: {
    marginBottom: spacing.md,
  },
  filterLabel: {
    fontSize: fontSizes.xs,
    fontWeight: fontWeights.semibold,
    color: colors.mutedText,
    marginBottom: spacing.xs,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  filterChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: borderRadius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: spacing.xs,
    marginBottom: spacing.xs,
  },
  filterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterChipText: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.medium,
    color: colors.mutedText,
  },
  filterChipTextActive: {
    color: colors.white,
    fontWeight: fontWeights.semibold,
  },
  totalsCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
    ...shadows.card,
  },
  totalsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  totalsTitle: {
    fontSize: fontSizes.lg,
    fontWeight: fontWeights.semibold,
    color: colors.text,
  },
  totalsCountBadge: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.semibold,
    color: colors.primary,
    backgroundColor: colors.primaryLight,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: borderRadius.pill,
    overflow: 'hidden',
  },
  totalsColumns: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  totalsColumn: {
    flex: 1,
  },
  totalsDivider: {
    width: 1,
    alignSelf: 'stretch',
    backgroundColor: colors.border,
    marginHorizontal: spacing.md,
  },
  totalsLabel: {
    fontSize: fontSizes.xs,
    color: colors.mutedText,
    marginBottom: 4,
  },
  totalsValue: {
    fontSize: fontSizes.lg,
    fontWeight: fontWeights.bold,
    color: colors.text,
  },
  totalsValuePrimary: {
    color: colors.primary,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
    ...shadows.sm,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: fontSizes.lg,
    fontWeight: fontWeights.semibold,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  metricRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: spacing.sm,
  },
  metricChip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: borderRadius.pill,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: spacing.xs,
    marginBottom: spacing.xs,
  },
  metricChipSelected: {
    backgroundColor: colors.primaryLight,
    borderColor: colors.primary,
  },
  metricChipText: {
    fontSize: fontSizes.xs,
    fontWeight: fontWeights.medium,
    color: colors.mutedText,
  },
  metricChipTextSelected: {
    color: colors.primary,
    fontWeight: fontWeights.semibold,
  },
  chartCaption: {
    fontSize: fontSizes.xs,
    fontWeight: fontWeights.semibold,
    color: colors.mutedText,
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  chartDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.md,
  },
  sectionHeading: {
    fontSize: fontSizes.lg,
    fontWeight: fontWeights.semibold,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  categoryCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
    ...shadows.sm,
  },
  categoryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  categoryIconWrap: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  categoryIcon: {
    fontSize: 22,
  },
  categoryHeaderText: {
    flex: 1,
  },
  categoryTitle: {
    fontSize: fontSizes.lg,
    fontWeight: fontWeights.semibold,
    color: colors.text,
  },
  categoryCount: {
    fontSize: fontSizes.xs,
    color: colors.mutedText,
    marginTop: 2,
  },
  viewLinkButton: {
    paddingVertical: spacing.xs,
    paddingLeft: spacing.sm,
  },
  viewLinkText: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.semibold,
    color: colors.primary,
  },
  categoryValueGrid: {
    flexDirection: 'row',
    backgroundColor: colors.background,
    borderRadius: borderRadius.md,
    padding: spacing.sm,
    marginBottom: spacing.xs,
  },
  categoryValueBox: {
    flex: 1,
  },
  categoryValueLabel: {
    fontSize: fontSizes.xs,
    color: colors.mutedText,
    marginBottom: 4,
  },
  categoryValueText: {
    fontSize: fontSizes.md,
    fontWeight: fontWeights.bold,
    color: colors.text,
  },
  categoryValuePrimary: {
    color: colors.primary,
  },
  retainedSpacing: {
    marginTop: spacing.xs,
  },
  assetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  assetRowLeft: {
    flex: 1,
    paddingRight: spacing.sm,
  },
  assetNameLine: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  assetColorDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  assetRowName: {
    fontSize: fontSizes.md,
    fontWeight: fontWeights.semibold,
    color: colors.text,
    flexShrink: 1,
  },
  assetRowMeta: {
    fontSize: fontSizes.xs,
    color: colors.mutedText,
    marginTop: 2,
  },
  assetRowRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  assetRowPrice: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.semibold,
    color: colors.text,
  },
  assetRowChevron: {
    fontSize: fontSizes.xl,
    color: colors.mutedText,
    marginLeft: spacing.sm,
  },
  emptyWrap: {
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  emptyTitle: {
    fontSize: fontSizes.md,
    fontWeight: fontWeights.semibold,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  emptyText: {
    fontSize: fontSizes.sm,
    lineHeight: 20,
    color: colors.mutedText,
    textAlign: 'center',
  },
  emptyButton: {
    alignSelf: 'stretch',
    marginTop: spacing.md,
  },
  inlineEmptyState: {
    backgroundColor: colors.background,
    borderWidth: 0,
    marginBottom: spacing.sm,
    shadowOpacity: 0,
    elevation: 0,
  },
  disclaimerText: {
    fontSize: fontSizes.xs,
    lineHeight: 18,
    color: colors.mutedText,
    marginTop: spacing.md,
  },
  pressed: {
    opacity: 0.7,
  },
});
