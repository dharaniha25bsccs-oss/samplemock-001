import React from 'react';
import { View, Text, Image, Pressable, StyleSheet } from 'react-native';
import { colors, spacing, borderRadius, shadows, fontSizes, fontWeights } from '../theme/theme';
import { calculateEstimatedValue } from '../utils/depreciation';

const CATEGORY_COLORS = {
  Furniture: { backgroundColor: '#F3EBDD', textColor: '#8A5A2B' },
  Electronics: { backgroundColor: '#E7EFF9', textColor: '#3F6FA3' },
  Jewellery: { backgroundColor: '#FBF0D8', textColor: '#A06A12' },
  Appliances: { backgroundColor: '#E6F4EE', textColor: '#2F7A57' },
};

const DEFAULT_CATEGORY_COLOR = { backgroundColor: '#EEF2F1', textColor: colors.mutedText };

const toAmount = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
};

const formatCurrency = (value) => {
  const amount = toAmount(value);
  if (amount === null) return '—';
  const fixed = amount.toFixed(2);
  const [whole, decimals] = fixed.split('.');
  const withCommas = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `$${withCommas}.${decimals}`;
};

const getCategoryColor = (category) => CATEGORY_COLORS[category] || DEFAULT_CATEGORY_COLOR;

const getEstimatedCurrentValue = (asset, depreciationConfig) => {
  if (!asset) return null;
  const candidates = [
    asset.estimatedCurrentValue,
    asset.currentValue,
    asset.estimatedReplacementValue,
    asset.replacementValue,
    asset.estimatedValue,
  ];
  for (const candidate of candidates) {
    const amount = toAmount(candidate);
    if (amount !== null) return amount;
  }
  if (toAmount(asset.purchasePrice) === null) return null;
  return calculateEstimatedValue(
    asset,
    depreciationConfig ? { config: depreciationConfig } : {},
  );
};

export default function AssetCard({ asset, onViewDetails, style, depreciationConfig }) {
  if (!asset) return null;

  const category = asset.category || 'Uncategorized';
  const categoryColor = getCategoryColor(category);
  const imageUri = asset.imageUri || asset.image;
  const estimatedCurrentValue = getEstimatedCurrentValue(asset, depreciationConfig);

  return (
    <View style={[styles.card, style]}>
      <View style={styles.imageWrap}>
        {imageUri ? (
          <Image
            source={{ uri: imageUri }}
            style={styles.image}
            resizeMode="cover"
            accessibilityLabel={`${asset.assetName || 'Asset'} image`}
          />
        ) : (
          <View style={styles.imagePlaceholder}>
            <Text style={styles.placeholderIcon}>🏠</Text>
            <Text style={styles.placeholderText}>No image</Text>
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

      <View style={styles.content}>
        <Text style={styles.name} numberOfLines={2}>
          {asset.assetName || 'Untitled asset'}
        </Text>

        <Text style={styles.brand} numberOfLines={1}>
          {asset.brand ? `Brand: ${asset.brand}` : 'Brand: —'}
        </Text>

        <View style={styles.divider} />

        <View style={styles.valuesRow}>
          <View style={styles.valueBlock}>
            <Text style={styles.valueLabel}>Purchase price</Text>
            <Text style={styles.valueText}>{formatCurrency(asset.purchasePrice)}</Text>
          </View>

          <View style={[styles.valueBlock, styles.valueBlockRight]}>
            <Text style={styles.valueLabel}>Est. current value</Text>
            <Text style={[styles.valueText, styles.currentValueText]}>
              {formatCurrency(estimatedCurrentValue)}
            </Text>
          </View>
        </View>

        {onViewDetails ? (
          <Pressable
            onPress={onViewDetails}
            accessibilityRole="button"
            accessibilityLabel={`View details for ${asset.assetName || 'asset'}`}
            style={({ pressed }) => [styles.detailsButton, pressed && styles.detailsButtonPressed]}
            hitSlop={6}
          >
            <Text style={styles.detailsButtonText}>View Details</Text>
            <Text style={styles.detailsArrow}>›</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    ...shadows.card,
  },
  imageWrap: {
    position: 'relative',
    backgroundColor: colors.primaryLight,
  },
  image: {
    width: '100%',
    height: 180,
    backgroundColor: '#EDF2EF',
  },
  imagePlaceholder: {
    width: '100%',
    height: 180,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryLight,
  },
  placeholderIcon: {
    fontSize: 28,
    marginBottom: spacing.xs,
  },
  placeholderText: {
    fontSize: fontSizes.sm,
    color: colors.mutedText,
    fontWeight: fontWeights.medium,
  },
  categoryBadge: {
    position: 'absolute',
    top: spacing.sm,
    left: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: borderRadius.pill,
    maxWidth: '70%',
  },
  categoryBadgeText: {
    fontSize: fontSizes.xs,
    fontWeight: fontWeights.semibold,
    letterSpacing: 0.2,
  },
  content: {
    padding: spacing.md,
  },
  name: {
    fontSize: fontSizes.lg,
    lineHeight: 24,
    fontWeight: fontWeights.bold,
    color: colors.text,
    marginBottom: 4,
  },
  brand: {
    fontSize: fontSizes.sm,
    color: colors.mutedText,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.md,
  },
  valuesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  valueBlock: {
    flex: 1,
    paddingRight: spacing.sm,
  },
  valueBlockRight: {
    paddingRight: 0,
    paddingLeft: spacing.sm,
    borderLeftWidth: 1,
    borderLeftColor: colors.border,
  },
  valueLabel: {
    fontSize: fontSizes.xs,
    fontWeight: fontWeights.medium,
    color: colors.mutedText,
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  valueText: {
    fontSize: fontSizes.md,
    fontWeight: fontWeights.semibold,
    color: colors.text,
  },
  currentValueText: {
    color: colors.primary,
  },
  detailsButton: {
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
  },
  detailsButtonPressed: {
    opacity: 0.7,
  },
  detailsButtonText: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.semibold,
    color: colors.primary,
  },
  detailsArrow: {
    fontSize: fontSizes.lg,
    lineHeight: 20,
    color: colors.primary,
    fontWeight: fontWeights.semibold,
  },
});
