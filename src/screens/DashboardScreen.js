import React, { useRef, useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  Pressable,
  ActivityIndicator,
  StyleSheet,
  StatusBar,
} from 'react-native';
import { colors, spacing, borderRadius, shadows, fontSizes, fontWeights } from '../theme/theme';
import AppButton from '../components/AppButton';
import DepreciationAssumptionsCard from '../components/DepreciationAssumptionsCard';
import EmptyState from '../components/EmptyState';
import FeedbackBanner from '../components/FeedbackBanner';
import { StackedCategoryBar, ProgressIndicator } from '../components/CategoryCharts';
import { useAuth } from '../context/AuthContext';
import { useAsset } from '../context/AssetContext';
import { useDepreciationSettings } from '../context/DepreciationSettingsContext';
import { calculateDepreciationBreakdown, DEPRECIATION_DISCLAIMER } from '../utils/depreciation';
import { calculateCategorySummaries } from '../utils/categorySummary';
import { formatCurrencyTotal as formatCurrency } from '../utils/formatting';
import { useSingleFlight } from '../utils/useAsyncGuards';
import { navigateWithCooldown } from '../utils/navigationThrottle';

const toAmount = (value) => {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
};

const formatPercent = (fraction) => `${Math.round(fraction * 100)}%`;

const getTodayLabel = () =>
  new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

export default function DashboardScreen({ navigation }) {
  const { user } = useAuth();
  const { assets, isLoading, error, loadErrorKind, refreshAssets, clearError } = useAsset();
  const { depreciationRates, coverageRate } = useDepreciationSettings();
  const { runExclusive, mountedRef } = useSingleFlight();
  const [isRetrying, setIsRetrying] = useState(false);
  const navTapRef = useRef(0);

  const navigateOnce = (routeName, params) =>
    navigateWithCooldown(navTapRef, navigation, routeName, params, 700);

  const handleRetryInventory = () =>
    runExclusive('retry-inventory', async () => {
      setIsRetrying(true);
      try {
        await refreshAssets();
      } finally {
        if (mountedRef.current) setIsRetrying(false);
      }
    });

  const displayAmount = (amount) => (isLoading ? '—' : formatCurrency(amount));

  const totalAssets = assets.length;
  const totalPurchaseValue = assets.reduce(
    (sum, item) => sum + Math.max(0, toAmount(item.purchasePrice ?? item.purchaseValue)),
    0,
  );

  const breakdowns = assets.map((item) =>
    calculateDepreciationBreakdown(item, { config: depreciationRates }),
  );

  // Combined estimated current value and combined estimated replacement value
  // both sum each asset's depreciated estimate from the calculator.
  const totalEstimatedCurrentValue = breakdowns.reduce(
    (sum, item) => sum + item.estimatedCurrentValue,
    0,
  );
  const totalReplacementValue = breakdowns.reduce(
    (sum, item) => sum + item.estimatedCurrentReplacementValue,
    0,
  );
  const suggestedInsuranceCoverage = totalReplacementValue * coverageRate;
  const coveragePercentLabel = formatPercent(coverageRate);

  const categorySummaryData = calculateCategorySummaries(assets, {
    config: depreciationRates,
  });
  const categorySummaries = categorySummaryData.summaries;

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.brandLabel}>HomeInventory</Text>
          <Text style={styles.title}>Welcome back, {user?.fullName || 'there'}!</Text>
          <Text style={styles.dateText}>{getTodayLabel()}</Text>
        </View>

        {error ? (
          <FeedbackBanner
            type="error"
            title={loadErrorKind ? 'Could not load your inventory' : 'Inventory sync issue'}
            message={error}
            actionLabel="Retry"
            onAction={handleRetryInventory}
            actionLoading={isRetrying}
            onDismiss={loadErrorKind ? undefined : clearError}
          />
        ) : null}

        {isLoading ? (
          <View style={styles.loadingBanner} accessibilityLiveRegion="polite">
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={styles.loadingBannerText}>Loading your inventory…</Text>
          </View>
        ) : null}

        {!isLoading && !loadErrorKind && totalAssets === 0 ? (
          <EmptyState
            icon="🏡"
            title="No assets registered yet"
            message="Start your home inventory by adding furniture, electronics, jewellery, or appliances. Add photos and purchase details to estimate their value and insurance coverage."
            actionTitle="Add Your First Asset"
            onAction={() => navigateOnce('AddAsset')}
            secondaryActionTitle="View My Assets"
            onSecondaryAction={() => navigateOnce('MyAssets')}
          />
        ) : null}

        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Total Registered Assets</Text>
            <Text style={styles.statValue}>{isLoading ? '—' : totalAssets}</Text>
            <Text style={styles.statHint}>{isLoading ? 'Loading…' : 'Items in your inventory'}</Text>
          </View>

          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Original Purchase Value</Text>
            <Text style={styles.statValue}>{displayAmount(totalPurchaseValue)}</Text>
            <Text style={styles.statHint}>Total purchase value of assets</Text>
          </View>

          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Total Replacement Value</Text>
            <Text style={styles.statValue}>{displayAmount(totalReplacementValue)}</Text>
            <Text style={styles.statHint}>Combined estimated values</Text>
          </View>

          <View style={[styles.statCard, styles.coverageCard]}>
            <Text style={[styles.statLabel, styles.coverageLabel]}>Suggested Coverage</Text>
            <Text style={[styles.statValue, styles.coverageValue]}>
              {displayAmount(suggestedInsuranceCoverage)}
            </Text>
            <Text style={styles.coverageHint}>{coveragePercentLabel} of replacement value</Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Value &amp; Coverage Summary</Text>

          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Original purchase value (all assets)</Text>
            <Text style={styles.summaryValue}>{displayAmount(totalPurchaseValue)}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Estimated current value (all assets)</Text>
            <Text style={styles.summaryValue}>
              {displayAmount(totalEstimatedCurrentValue)}
            </Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Total replacement value</Text>
            <Text style={styles.summaryValue}>{displayAmount(totalReplacementValue)}</Text>
          </View>
          <View style={[styles.summaryRow, styles.summaryTotalRow]}>
            <Text style={styles.summaryTotalLabel}>
              Suggested insurance coverage ({coveragePercentLabel})
            </Text>
            <Text style={styles.summaryTotalValue}>
              {displayAmount(suggestedInsuranceCoverage)}
            </Text>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardTitleRow}>
            <Text style={styles.sectionTitleCompact}>Category Summary</Text>
            <Pressable
              onPress={() => navigateOnce('Reports')}
              accessibilityRole="button"
              accessibilityLabel="Open category summary report"
              style={({ pressed }) => [pressed && styles.pressed]}
            >
              <Text style={styles.viewAllLink}>Full report ›</Text>
            </Pressable>
          </View>

          <StackedCategoryBar summaries={categorySummaries} metric="replacement" height={16} />

          <View style={styles.categoryPreviewList}>
            {categorySummaries
              .filter((entry) => ['Furniture', 'Jewellery', 'Electronics', 'Appliances'].includes(entry.category))
              .map((entry) => (
                <Pressable
                  key={entry.category}
                  onPress={() => navigateOnce('MyAssets', { category: entry.category })}
                  accessibilityRole="button"
                  accessibilityLabel={`View ${entry.category} assets, ${entry.count} items`}
                  style={({ pressed }) => [
                    styles.categoryPreviewRow,
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={styles.categoryPreviewInfo}>
                    <View style={[styles.categoryDot, { backgroundColor: entry.color }]} />
                    <Text style={styles.categoryPreviewName}>{entry.category}</Text>
                    <Text style={styles.categoryPreviewCount}>({entry.count})</Text>
                  </View>
                  <View style={styles.categoryPreviewRight}>
                    <Text style={styles.categoryPreviewValue}>
                      {formatCurrency(entry.totalReplacementValue)}
                    </Text>
                    <Text style={styles.categoryPreviewChevron}>›</Text>
                  </View>
                  <View style={styles.categoryProgressFull}>
                    <ProgressIndicator
                      ratio={entry.replacementShare}
                      color={entry.color}
                      trackColor={entry.backgroundColor}
                      height={6}
                    />
                  </View>
                </Pressable>
              ))}
          </View>
          <Text style={styles.categoryPreviewHint}>
            Tap a category to view its filtered assets, or open Reports for purchase vs replacement charts.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>How This Is Calculated</Text>
          <Text style={styles.explanationText}>
            1. Each asset&apos;s estimated current value starts from its original purchase price and subtracts age-based depreciation:
          </Text>
          <View style={styles.formulaBox}>
            <Text style={styles.formulaText}>
              Estimated value = Purchase price × (1 − min(Annual rate × Age in years, Max depreciation limit))
            </Text>
          </View>
          <Text style={styles.explanationText}>
            2. Depreciation stops increasing once an asset reaches its category&apos;s maximum depreciation limit, and estimated values never go below $0.00.
          </Text>
          <Text style={styles.explanationText}>
            3. Total replacement value ({formatCurrency(totalReplacementValue)}) combines the estimated replacement values of all {totalAssets} {totalAssets === 1 ? 'asset' : 'assets'}. Under this model, each asset&apos;s estimated replacement value equals its depreciated estimated current value today.
          </Text>
          <Text style={styles.explanationText}>
            4. Suggested insurance coverage uses the combined estimated replacement values:
          </Text>
          <View style={styles.formulaBox}>
            <Text style={styles.formulaText}>
              {formatCurrency(totalReplacementValue)} × {coveragePercentLabel} = {formatCurrency(suggestedInsuranceCoverage)}
            </Text>
          </View>
          <Text style={styles.disclaimerText}>{DEPRECIATION_DISCLAIMER}</Text>
        </View>

        <DepreciationAssumptionsCard />

        <View style={styles.actionsSection}>
          <Text style={styles.sectionTitle}>Manage your inventory</Text>

          <View style={styles.buttonRow}>
            <View style={styles.buttonHalf}>
              <AppButton
                title="My Assets"
                onPress={() => navigateOnce('MyAssets')}
              />
            </View>
            <View style={styles.buttonHalf}>
              <AppButton
                title="Add Asset"
                onPress={() => navigateOnce('AddAsset')}
              />
            </View>
          </View>

          <View style={styles.buttonRow}>
            <View style={styles.buttonHalf}>
              <AppButton
                title="Reports"
                variant="secondary"
                onPress={() => navigateOnce('Reports')}
              />
            </View>
            <View style={styles.buttonHalf}>
              <AppButton
                title="Profile"
                variant="secondary"
                onPress={() => navigateOnce('Profile')}
              />
            </View>
          </View>

          <AppButton
            title="Export PDF Report"
            variant="secondary"
            onPress={() => navigateOnce('PdfReport')}
            accessibilityLabel="Generate, preview, save, and share PDF report"
          />
        </View>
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
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  header: {
    marginBottom: spacing.lg,
  },
  brandLabel: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.semibold,
    color: colors.primary,
    letterSpacing: 0.6,
    marginBottom: spacing.xs,
  },
  title: {
    fontSize: fontSizes.xxl,
    lineHeight: 34,
    fontWeight: fontWeights.bold,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  dateText: {
    fontSize: fontSizes.sm,
    color: colors.mutedText,
  },
  loadingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryLight,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
  },
  loadingBannerText: {
    marginLeft: spacing.sm,
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.medium,
    color: colors.primary,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: spacing.md,
    marginBottom: spacing.md,
  },
  statCard: {
    width: '48.5%',
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  coverageCard: {
    backgroundColor: colors.primaryLight,
    borderColor: '#BFE0CF',
  },
  statLabel: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.semibold,
    color: colors.mutedText,
    lineHeight: 20,
    marginBottom: spacing.sm,
    minHeight: 40,
  },
  coverageLabel: {
    color: colors.primary,
  },
  statValue: {
    fontSize: fontSizes.xl,
    lineHeight: 28,
    fontWeight: fontWeights.bold,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  coverageValue: {
    color: colors.primary,
  },
  statHint: {
    fontSize: fontSizes.xs,
    color: colors.mutedText,
  },
  coverageHint: {
    fontSize: fontSizes.xs,
    color: colors.primary,
    opacity: 0.85,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
    ...shadows.card,
  },
  sectionTitle: {
    fontSize: fontSizes.lg,
    fontWeight: fontWeights.semibold,
    color: colors.text,
    marginBottom: spacing.md,
  },
  cardTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  sectionTitleCompact: {
    fontSize: fontSizes.lg,
    fontWeight: fontWeights.semibold,
    color: colors.text,
  },
  viewAllLink: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.semibold,
    color: colors.primary,
  },
  categoryPreviewList: {
    marginTop: spacing.md,
  },
  categoryPreviewRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  categoryPreviewInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  categoryDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: spacing.xs,
  },
  categoryPreviewName: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.medium,
    color: colors.text,
  },
  categoryPreviewCount: {
    fontSize: fontSizes.sm,
    color: colors.mutedText,
    marginLeft: 4,
  },
  categoryPreviewRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  categoryPreviewValue: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.semibold,
    color: colors.text,
  },
  categoryPreviewChevron: {
    fontSize: fontSizes.lg,
    color: colors.mutedText,
    marginLeft: spacing.xs,
  },
  categoryProgressFull: {
    width: '100%',
  },
  categoryPreviewHint: {
    fontSize: fontSizes.xs,
    lineHeight: 18,
    color: colors.mutedText,
    marginTop: spacing.sm,
  },
  pressed: {
    opacity: 0.7,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  summaryLabel: {
    flex: 1.3,
    fontSize: fontSizes.sm,
    color: colors.mutedText,
    paddingRight: spacing.sm,
  },
  summaryValue: {
    flex: 1,
    fontSize: fontSizes.md,
    fontWeight: fontWeights.semibold,
    color: colors.text,
    textAlign: 'right',
  },
  summaryTotalRow: {
    borderBottomWidth: 0,
    backgroundColor: colors.primaryLight,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.sm,
    marginTop: spacing.sm,
  },
  summaryTotalLabel: {
    flex: 1.3,
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.semibold,
    color: colors.primary,
    paddingRight: spacing.sm,
  },
  summaryTotalValue: {
    flex: 1,
    fontSize: fontSizes.lg,
    fontWeight: fontWeights.bold,
    color: colors.primary,
    textAlign: 'right',
  },
  explanationText: {
    fontSize: fontSizes.sm,
    lineHeight: 21,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  formulaBox: {
    backgroundColor: colors.background,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  formulaText: {
    fontSize: fontSizes.sm,
    lineHeight: 21,
    fontWeight: fontWeights.medium,
    color: colors.primary,
  },
  disclaimerText: {
    fontSize: fontSizes.xs,
    lineHeight: 18,
    color: colors.mutedText,
    marginTop: spacing.xs,
  },
  actionsSection: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  buttonHalf: {
    width: '48%',
  },
});
