import React, { useRef, useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  Pressable,
  Alert,
  StyleSheet,
  StatusBar,
} from 'react-native';
import { colors, spacing, borderRadius, shadows, fontSizes, fontWeights } from '../theme/theme';
import AppButton from '../components/AppButton';
import AssetImage from '../components/AssetImage';
import DepreciationAssumptionsCard from '../components/DepreciationAssumptionsCard';
import EmptyState from '../components/EmptyState';
import FeedbackBanner from '../components/FeedbackBanner';
import { useAsset } from '../context/AssetContext';
import { useDepreciationSettings } from '../context/DepreciationSettingsContext';
import { calculateDepreciationBreakdown, DEPRECIATION_DISCLAIMER } from '../utils/depreciation';
import { formatCurrency } from '../utils/formatting';
import { useMountedRef } from '../utils/useAsyncGuards';
import { navigateWithCooldown } from '../utils/navigationThrottle';

const CATEGORY_COLORS = {
  Furniture: { backgroundColor: '#F3EBDD', textColor: '#8A5A2B' },
  Electronics: { backgroundColor: '#E7EFF9', textColor: '#3F6FA3' },
  Jewellery: { backgroundColor: '#FBF0D8', textColor: '#A06A12' },
  Appliances: { backgroundColor: '#E6F4EE', textColor: '#2F7A57' },
};

const DEFAULT_CATEGORY_COLOR = { backgroundColor: '#EEF2F1', textColor: colors.mutedText };

const formatDate = (value) => {
  if (!value) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value).trim());
  if (!match) return String(value);
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
};

const displayValue = (value) => {
  if (value === null || value === undefined || String(value).trim() === '') return '—';
  return String(value);
};

function DetailRow({ label, value, isLast = false }) {
  return (
    <View style={[styles.detailRow, isLast && styles.detailRowLast]}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue} selectable>
        {displayValue(value)}
      </Text>
    </View>
  );
}

export default function AssetDetailsScreen({ navigation, route }) {
  const {
    getAssetById,
    isLoading,
    deleteAsset,
    error,
    loadErrorKind,
    clearError,
    refreshAssets,
  } = useAsset();
  const { depreciationRates } = useDepreciationSettings();
  const assetId = route?.params?.assetId || route?.params?.asset?.id;
  const asset = assetId ? getAssetById(assetId) : null;

  const routeParams = route?.params;
  const routeSuccessMessage =
    typeof routeParams?.successMessage === 'string' ? routeParams.successMessage : '';
  const [dismissedParams, setDismissedParams] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);

  const deleteLockRef = useRef(false);
  const navLockRef = useRef(0);
  const mountedRef = useMountedRef();

  const successMessage =
    routeSuccessMessage && routeParams !== dismissedParams ? routeSuccessMessage : '';

  const dismissSuccessMessage = () => {
    setDismissedParams(routeParams);
    navigation.setParams?.({ successMessage: undefined });
  };

  const navigateOnce = (routeName, params) =>
    navigateWithCooldown(navLockRef, navigation, routeName, params, 700);

  const handleBack = () => {
    if (isDeleting) return;
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('MyAssets');
    }
  };

  const goToMyAssets = (message) => {
    if (typeof navigation.popTo === 'function') {
      navigation.popTo('MyAssets', message ? { successMessage: message } : undefined);
    } else if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('MyAssets', message ? { successMessage: message } : undefined);
    }
  };

  const handleEdit = () => {
    if (!asset || isDeleting) return;
    navigateOnce('AddAsset', { assetId: asset.id });
  };

  const handleRetryLoad = async () => {
    if (isRetrying) return;
    setIsRetrying(true);
    try {
      await refreshAssets();
    } finally {
      if (mountedRef.current) setIsRetrying(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!asset || deleteLockRef.current) return;
    deleteLockRef.current = true;
    setIsDeleting(true);

    try {
      const result = await deleteAsset(asset.id);
      if (!mountedRef.current) return;
      if (result?.success) {
        goToMyAssets('Asset deleted from your inventory.');
      }
      // On failure `error` from useAsset() (or local banner) shows the reason inline.
    } catch (deleteError) {
      console.error('Unexpected delete error:', deleteError);
    } finally {
      deleteLockRef.current = false;
      if (mountedRef.current) setIsDeleting(false);
    }
  };

  const handleDelete = () => {
    if (!asset || isDeleting || deleteLockRef.current) return;
    Alert.alert(
      'Delete Asset',
      `Are you sure you want to delete "${String(asset.assetName || 'this asset')}"? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: handleConfirmDelete,
        },
      ],
    );
  };

  const renderHeader = () => (
    <View style={styles.headerRow}>
      <Pressable
        style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
        onPress={handleBack}
        disabled={isDeleting}
        accessibilityRole="button"
        accessibilityLabel="Go back"
      >
        <Text style={styles.backText}>‹ Back</Text>
      </Pressable>
    </View>
  );

  if (isLoading || !asset) {
    const showUnavailable = !isLoading && Boolean(loadErrorKind);
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
        <View style={styles.container}>
          {renderHeader()}
          {error && !showUnavailable ? (
            <FeedbackBanner
              type="error"
              message={error}
              onDismiss={() => clearError()}
            />
          ) : null}
          {showUnavailable ? (
            <EmptyState
              icon="⚠️"
              title="Inventory unavailable"
              message={
                error ||
                'We could not load your inventory from storage, so this asset could not be found. Tap Retry to try again.'
              }
              actionTitle="Retry"
              onAction={handleRetryLoad}
              actionLoading={isRetrying}
              secondaryActionTitle="Go to My Assets"
              onSecondaryAction={() => navigateOnce('MyAssets')}
              secondaryActionLoading={isRetrying}
            />
          ) : (
            <EmptyState
              icon="📦"
              loading={isLoading}
              loadingLabel="Loading asset details…"
              title={isLoading ? 'Loading asset…' : 'Asset not found'}
              message={
                isLoading
                  ? 'Please wait while we load the asset details.'
                  : 'This asset may have been deleted or is no longer in your inventory.'
              }
              actionTitle={isLoading ? undefined : 'Go to My Assets'}
              onAction={isLoading ? undefined : () => goToMyAssets()}
            />
          )}
        </View>
      </SafeAreaView>
    );
  }

  const category = asset.category || 'Uncategorized';
  const categoryColor = CATEGORY_COLORS[category] || DEFAULT_CATEGORY_COLOR;
  const valuation = calculateDepreciationBreakdown(asset, { config: depreciationRates });
  const ageInYears = Number.isFinite(Number(valuation.ageInYears)) ? Number(valuation.ageInYears) : 0;
  const formatPercentValue = (fraction) => `${Math.round(fraction * 1000) / 10}%`;
  const descriptionText = String(asset.description ?? '').trim();
  const assetNameText = String(asset.assetName || 'Unnamed asset');

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {renderHeader()}

        {successMessage ? (
          <FeedbackBanner
            type="success"
            title="Saved"
            message={successMessage}
            onDismiss={dismissSuccessMessage}
          />
        ) : null}

        {error ? (
          <FeedbackBanner
            type="error"
            title={loadErrorKind ? 'Storage error' : 'Could not update asset'}
            message={error}
            actionLabel={loadErrorKind ? 'Retry' : undefined}
            onAction={loadErrorKind ? handleRetryLoad : undefined}
            actionLoading={isRetrying}
            onDismiss={loadErrorKind ? undefined : () => clearError()}
          />
        ) : null}

        <View style={styles.photoCard}>
          <AssetImage
            uri={asset.imageUri || asset.image || ''}
            style={styles.photo}
            placeholderText="No photo added"
            accessibilityLabel={`${assetNameText} photo`}
          />

          <View
            style={[styles.categoryBadge, { backgroundColor: categoryColor.backgroundColor }]}
            pointerEvents="none"
          >
            <Text style={[styles.categoryBadgeText, { color: categoryColor.textColor }]}>
              {String(category)}
            </Text>
          </View>
        </View>

        <View style={styles.titleBlock}>
          <Text style={styles.title}>{assetNameText}</Text>
          <View style={styles.metaRow}>
            {asset.condition ? (
              <View style={styles.conditionPill}>
                <Text style={styles.conditionPillText}>{String(asset.condition)}</Text>
              </View>
            ) : null}
            {asset.brand ? <Text style={styles.metaText}>{String(asset.brand)}</Text> : null}
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Asset Information</Text>
          <DetailRow label="Category" value={asset.category} />
          <DetailRow label="Brand" value={asset.brand} />
          <DetailRow label="Model" value={asset.model} />
          <DetailRow label="Serial number" value={asset.serialNumber} />
          <DetailRow label="Purchase price" value={formatCurrency(asset.purchasePrice)} />
          <DetailRow label="Purchase date" value={formatDate(asset.purchaseDate)} />
          <DetailRow label="Condition" value={asset.condition} isLast />
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Valuation &amp; Depreciation</Text>
          <DetailRow
            label="Original purchase value"
            value={formatCurrency(valuation.originalPurchasePrice)}
          />
          <DetailRow
            label="Estimated current value"
            value={formatCurrency(valuation.estimatedCurrentValue)}
          />
          <DetailRow
            label="Estimated replacement value"
            value={formatCurrency(valuation.estimatedCurrentReplacementValue)}
          />
          <DetailRow label="Asset age" value={`${ageInYears.toFixed(1)} years`} />
          <DetailRow
            label="Annual depreciation rate"
            value={formatPercentValue(valuation.annualDepreciationRate)}
          />
          <DetailRow
            label="Maximum depreciation limit"
            value={formatPercentValue(valuation.maxDepreciationLimit)}
          />
          <DetailRow
            label="Value depreciated so far"
            value={`−${formatCurrency(valuation.depreciationAmount)}`}
            isLast
          />

          <View style={styles.formulaBox}>
            <Text style={styles.formulaTitle}>How this estimate is calculated</Text>
            <Text style={styles.formulaText}>
              Purchase price × (1 − min(Annual rate × Age in years, Max depreciation limit))
            </Text>
            <Text style={styles.formulaSubstitution}>
              {formatCurrency(valuation.originalPurchasePrice)} × (1 − min(
              {formatPercentValue(valuation.annualDepreciationRate)} ×{' '}
              {ageInYears.toFixed(1)} yrs,{' '}
              {formatPercentValue(valuation.maxDepreciationLimit)})) ={' '}
              {formatCurrency(valuation.estimatedValue)}
            </Text>
            <Text style={styles.formulaNote}>
              Depreciation grows with age until it reaches the maximum depreciation limit, and estimated value never drops below $0.00. This estimated replacement value contributes to the total replacement value and suggested insurance coverage on the Dashboard.
            </Text>
          </View>

          <Text style={styles.disclaimerText}>{DEPRECIATION_DISCLAIMER}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Description</Text>
          <Text style={styles.descriptionText}>
            {descriptionText ? descriptionText : 'No description added.'}
          </Text>
        </View>

        <View style={styles.actionsRow}>
          <View style={styles.actionButtonWrap}>
            <AppButton
              title="Edit"
              onPress={handleEdit}
              disabled={isDeleting}
              accessibilityLabel={`Edit ${assetNameText}`}
            />
          </View>
          <View style={styles.actionButtonWrap}>
            <AppButton
              title="Delete"
              variant="secondary"
              onPress={handleDelete}
              loading={isDeleting}
              loadingTitle="Deleting…"
              disabled={isDeleting}
              style={styles.deleteButton}
              textStyle={styles.deleteButtonText}
              accessibilityLabel={`Delete ${assetNameText}`}
            />
          </View>
        </View>

        <DepreciationAssumptionsCard showCoverageControl={false} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
    paddingHorizontal: spacing.lg,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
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
  pressed: {
    opacity: 0.7,
  },
  photoCard: {
    position: 'relative',
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.primaryLight,
    ...shadows.card,
  },
  photo: {
    width: '100%',
    height: 240,
  },
  categoryBadge: {
    position: 'absolute',
    top: spacing.md,
    left: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: borderRadius.pill,
  },
  categoryBadgeText: {
    fontSize: fontSizes.xs,
    fontWeight: fontWeights.semibold,
    letterSpacing: 0.3,
  },
  titleBlock: {
    marginTop: spacing.lg,
    marginBottom: spacing.md,
  },
  title: {
    fontSize: fontSizes.xxl,
    lineHeight: 34,
    fontWeight: fontWeights.bold,
    color: colors.text,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  conditionPill: {
    backgroundColor: colors.primaryLight,
    borderRadius: borderRadius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    marginRight: spacing.sm,
  },
  conditionPillText: {
    fontSize: fontSizes.xs,
    fontWeight: fontWeights.semibold,
    color: colors.primary,
  },
  metaText: {
    fontSize: fontSizes.sm,
    color: colors.mutedText,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
    ...shadows.sm,
  },
  sectionTitle: {
    fontSize: fontSizes.lg,
    fontWeight: fontWeights.semibold,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  detailRowLast: {
    borderBottomWidth: 0,
    paddingBottom: 0,
  },
  detailLabel: {
    fontSize: fontSizes.sm,
    color: colors.mutedText,
    flex: 1,
    paddingRight: spacing.sm,
  },
  detailValue: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.semibold,
    color: colors.text,
    flex: 1.4,
    textAlign: 'right',
  },
  formulaBox: {
    backgroundColor: colors.background,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginTop: spacing.md,
  },
  formulaTitle: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.semibold,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  formulaText: {
    fontSize: fontSizes.sm,
    lineHeight: 20,
    color: colors.primary,
    fontWeight: fontWeights.medium,
    marginBottom: spacing.xs,
  },
  formulaSubstitution: {
    fontSize: fontSizes.xs,
    lineHeight: 19,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  formulaNote: {
    fontSize: fontSizes.xs,
    lineHeight: 18,
    color: colors.mutedText,
  },
  disclaimerText: {
    fontSize: fontSizes.xs,
    lineHeight: 18,
    color: colors.mutedText,
    marginTop: spacing.md,
  },
  descriptionText: {
    fontSize: fontSizes.md,
    lineHeight: 22,
    color: colors.text,
  },
  actionsRow: {
    flexDirection: 'row',
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
  },
  actionButtonWrap: {
    flex: 1,
    marginHorizontal: 4,
  },
  deleteButton: {
    borderColor: colors.danger,
    backgroundColor: '#FFF7F7',
  },
  deleteButtonText: {
    color: colors.danger,
  },
});
