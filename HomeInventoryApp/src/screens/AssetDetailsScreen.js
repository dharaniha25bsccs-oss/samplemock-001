import React from 'react';
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  Image,
  Pressable,
  Alert,
  StyleSheet,
  StatusBar,
} from 'react-native';
import { colors, spacing, borderRadius, shadows, fontSizes, fontWeights } from '../theme/theme';
import AppButton from '../components/AppButton';
import DepreciationAssumptionsCard from '../components/DepreciationAssumptionsCard';
import { useAsset } from '../context/AssetContext';
import { useDepreciationSettings } from '../context/DepreciationSettingsContext';
import { calculateDepreciationBreakdown, DEPRECIATION_DISCLAIMER } from '../utils/depreciation';

const CATEGORY_COLORS = {
  Furniture: { backgroundColor: '#F3EBDD', textColor: '#8A5A2B' },
  Electronics: { backgroundColor: '#E7EFF9', textColor: '#3F6FA3' },
  Jewellery: { backgroundColor: '#FBF0D8', textColor: '#A06A12' },
  Appliances: { backgroundColor: '#E6F4EE', textColor: '#2F7A57' },
};

const DEFAULT_CATEGORY_COLOR = { backgroundColor: '#EEF2F1', textColor: colors.mutedText };

const formatCurrency = (value) => {
  if (value === null || value === undefined || value === '') return '—';
  const amount = Number(value);
  if (!Number.isFinite(amount)) return '—';
  const fixed = amount.toFixed(2);
  const [whole, decimals] = fixed.split('.');
  const withCommas = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `$${withCommas}.${decimals}`;
};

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
  const { getAssetById, isLoading, deleteAsset } = useAsset();
  const { depreciationRates } = useDepreciationSettings();
  const assetId = route?.params?.assetId || route?.params?.asset?.id;
  const asset = assetId ? getAssetById(assetId) : null;

  const handleBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('MyAssets');
    }
  };

  const handleEdit = () => {
    navigation.navigate('AddAsset', { assetId: asset.id });
  };

  const handleConfirmDelete = async () => {
    const result = await deleteAsset(asset.id);
    if (result?.success) {
      handleBack();
    } else {
      Alert.alert('Could not delete asset', result?.error || 'Please try again.');
    }
  };

  const handleDelete = () => {
    Alert.alert(
      'Delete Asset',
      `Are you sure you want to delete "${asset.assetName}"? This action cannot be undone.`,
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
        accessibilityRole="button"
        accessibilityLabel="Go back"
      >
        <Text style={styles.backText}>‹ Back</Text>
      </Pressable>
    </View>
  );

  if (isLoading || !asset) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
        <View style={styles.container}>
          {renderHeader()}
          <View style={styles.stateCard}>
            <Text style={styles.stateTitle}>
              {isLoading ? 'Loading asset...' : 'Asset not found'}
            </Text>
            <Text style={styles.stateText}>
              {isLoading
                ? 'Please wait while we load the asset details.'
                : 'This asset may have been removed from your inventory.'}
            </Text>
            {!isLoading ? (
              <AppButton
                title="Go to My Assets"
                onPress={() => navigation.navigate('MyAssets')}
                style={styles.stateButton}
              />
            ) : null}
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const category = asset.category || 'Uncategorized';
  const categoryColor = CATEGORY_COLORS[category] || DEFAULT_CATEGORY_COLOR;
  const valuation = calculateDepreciationBreakdown(asset, { config: depreciationRates });
  const formatPercentValue = (fraction) => `${Math.round(fraction * 1000) / 10}%`;

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {renderHeader()}

        <View style={styles.photoCard}>
          {asset.imageUri ? (
            <Image
              source={{ uri: asset.imageUri }}
              style={styles.photo}
              resizeMode="cover"
              accessibilityLabel={`${asset.assetName} photo`}
            />
          ) : (
            <View style={[styles.photo, styles.photoPlaceholder]}>
              <Text style={styles.placeholderIcon}>🏠</Text>
              <Text style={styles.placeholderText}>No photo added</Text>
            </View>
          )}

          <View
            style={[styles.categoryBadge, { backgroundColor: categoryColor.backgroundColor }]}
          >
            <Text style={[styles.categoryBadgeText, { color: categoryColor.textColor }]}>
              {category}
            </Text>
          </View>
        </View>

        <View style={styles.titleBlock}>
          <Text style={styles.title}>{displayValue(asset.assetName)}</Text>
          <View style={styles.metaRow}>
            {asset.condition ? (
              <View style={styles.conditionPill}>
                <Text style={styles.conditionPillText}>{asset.condition}</Text>
              </View>
            ) : null}
            {asset.brand ? <Text style={styles.metaText}>{asset.brand}</Text> : null}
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
          <DetailRow label="Asset age" value={`${valuation.ageInYears.toFixed(1)} years`} />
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
              {valuation.ageInYears.toFixed(1)} yrs,{' '}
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
            {asset.description && asset.description.trim()
              ? asset.description
              : 'No description added.'}
          </Text>
        </View>

        <View style={styles.actionsRow}>
          <View style={styles.actionButtonWrap}>
            <AppButton
              title="Edit"
              onPress={handleEdit}
              accessibilityLabel={`Edit ${asset.assetName}`}
            />
          </View>
          <View style={styles.actionButtonWrap}>
            <AppButton
              title="Delete"
              variant="secondary"
              onPress={handleDelete}
              style={styles.deleteButton}
              textStyle={styles.deleteButtonText}
              accessibilityLabel={`Delete ${asset.assetName}`}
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
    backgroundColor: '#EDF2EF',
  },
  photoPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryLight,
  },
  placeholderIcon: {
    fontSize: 36,
    marginBottom: spacing.xs,
  },
  placeholderText: {
    fontSize: fontSizes.sm,
    color: colors.mutedText,
    fontWeight: fontWeights.medium,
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
  stateCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    marginTop: spacing.xl,
    ...shadows.card,
  },
  stateTitle: {
    fontSize: fontSizes.lg,
    fontWeight: fontWeights.bold,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  stateText: {
    fontSize: fontSizes.sm,
    lineHeight: 20,
    color: colors.mutedText,
    textAlign: 'center',
  },
  stateButton: {
    marginTop: spacing.lg,
    alignSelf: 'stretch',
  },
});
