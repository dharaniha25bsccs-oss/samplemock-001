import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { colors, spacing, fontSizes, fontWeights } from '../theme/theme';

const clampPercent = (ratio) => {
  const numeric = Number(ratio);
  if (!Number.isFinite(numeric) || numeric <= 0) return 0;
  return Math.min(100, Math.max(0, numeric * 100));
};

/**
 * Segmented horizontal bar showing category proportions.
 * Segments can be dimmed when a category filter is active and tapped to filter.
 */
export function StackedCategoryBar({
  summaries = [],
  metric = 'replacement',
  activeCategory = 'All',
  onSelectCategory,
  height = 20,
}) {
  const metricKey =
    metric === 'purchase'
      ? 'totalPurchaseValue'
      : metric === 'count'
        ? 'count'
        : 'totalReplacementValue';

  const total = summaries.reduce((sum, item) => sum + (Number(item[metricKey]) || 0), 0);

  return (
    <View
      style={[styles.stackedTrack, { height, borderRadius: height / 2 }]}
      accessibilityRole="image"
      accessibilityLabel="Category distribution bar chart"
    >
      {total <= 0 ? (
        <View style={styles.emptyTrackFill} />
      ) : (
        summaries.map((item) => {
          const value = Number(item[metricKey]) || 0;
          if (value <= 0) return null;
          const ratio = value / total;
          const dimmed = activeCategory !== 'All' && item.category !== activeCategory;
          const barStyle = {
            flex: ratio,
            backgroundColor: item.color,
            opacity: dimmed ? 0.25 : 1,
          };
          if (onSelectCategory) {
            return (
              <Pressable
                key={item.category}
                onPress={() => onSelectCategory(item.category)}
                accessibilityRole="button"
                accessibilityLabel={`Filter by ${item.category}`}
                style={barStyle}
              />
            );
          }
          return <View key={item.category} style={barStyle} />;
        })
      )}
    </View>
  );
}

/**
 * Legend row with coloured dot, label and formatted value/share.
 */
export function ChartLegend({ summaries = [], metric = 'replacement', formatValue }) {
  const metricKey =
    metric === 'purchase'
      ? 'totalPurchaseValue'
      : metric === 'count'
        ? 'count'
        : 'totalReplacementValue';
  const shareKey =
    metric === 'purchase' ? 'purchaseShare' : metric === 'count' ? 'countShare' : 'replacementShare';

  return (
    <View style={styles.legendWrap}>
      {summaries.map((item) => (
        <View key={item.category} style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: item.color }]} />
          <Text style={styles.legendLabel}>{item.category}</Text>
          <Text style={styles.legendValue}>
            {formatValue ? formatValue(item[metricKey]) : item[metricKey]}{' '}
            <Text style={styles.legendShare}>({Math.round(item[shareKey] * 100)}%)</Text>
          </Text>
        </View>
      ))}
    </View>
  );
}

/**
 * Horizontal bar chart comparing categories by metric, with proportional bars.
 */
export function CategoryBarChart({
  summaries = [],
  metric = 'replacement',
  activeCategory = 'All',
  formatValue,
  onPressCategory,
}) {
  const metricKey =
    metric === 'purchase'
      ? 'totalPurchaseValue'
      : metric === 'count'
        ? 'count'
        : 'totalReplacementValue';

  const maxValue = summaries.reduce(
    (max, item) => Math.max(max, Number(item[metricKey]) || 0),
    0,
  );

  return (
    <View>
      {summaries.map((item) => {
        const value = Number(item[metricKey]) || 0;
        // Show a slim minimum visible bar when non-zero so tiny values remain visible.
        const ratio = maxValue > 0 ? value / maxValue : 0;
        const widthPercent = value > 0 ? Math.max(3, ratio * 100) : 0;
        const dimmed = activeCategory !== 'All' && item.category !== activeCategory;
        const label = formatValue ? formatValue(value) : String(value);

        const content = (
          <View style={[styles.barRow, dimmed && styles.dimmed]}>
            <View style={styles.barRowHeader}>
              <View style={styles.barRowTitleWrap}>
                <View style={[styles.legendDot, { backgroundColor: item.color }]} />
                <Text style={styles.barRowLabel}>{item.category}</Text>
              </View>
              <Text style={styles.barRowValue}>{label}</Text>
            </View>
            <View style={styles.barTrack}>
              <View
                style={[
                  styles.barFill,
                  { width: `${widthPercent}%`, backgroundColor: item.color },
                ]}
              />
            </View>
          </View>
        );

        if (onPressCategory) {
          return (
            <Pressable
              key={item.category}
              onPress={() => onPressCategory(item.category)}
              accessibilityRole="button"
              accessibilityLabel={`Show ${item.category} summary`}
              style={({ pressed }) => [pressed && styles.pressed]}
            >
              {content}
            </Pressable>
          );
        }
        return <View key={item.category}>{content}</View>;
      })}
    </View>
  );
}

/**
 * Reusable labelled progress indicator (0..1 ratio).
 */
export function ProgressIndicator({
  label,
  valueLabel,
  ratio,
  color = colors.primary,
  trackColor = colors.border,
  height = 8,
}) {
  const widthPercent = clampPercent(ratio);
  return (
    <View style={styles.progressWrap}>
      {label || valueLabel ? (
        <View style={styles.progressLabelRow}>
          {label ? <Text style={styles.progressLabel}>{label}</Text> : null}
          {valueLabel ? <Text style={styles.progressValue}>{valueLabel}</Text> : null}
        </View>
      ) : null}
      <View
        style={[styles.progressTrack, { height, borderRadius: height / 2, backgroundColor: trackColor }]}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: Math.round(widthPercent) }}
      >
        <View
          style={[
            styles.progressFill,
            {
              width: `${widthPercent}%`,
              backgroundColor: color,
              borderRadius: height / 2,
            },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stackedTrack: {
    width: '100%',
    flexDirection: 'row',
    overflow: 'hidden',
    backgroundColor: '#EDF1EF',
  },
  emptyTrackFill: {
    flex: 1,
    backgroundColor: '#EDF1EF',
  },
  legendWrap: {
    marginTop: spacing.md,
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: spacing.xs,
    columnGap: spacing.md,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 6,
  },
  legendLabel: {
    fontSize: fontSizes.xs,
    color: colors.text,
    fontWeight: fontWeights.medium,
    marginRight: 4,
  },
  legendValue: {
    fontSize: fontSizes.xs,
    color: colors.text,
  },
  legendShare: {
    color: colors.mutedText,
  },
  barRow: {
    marginBottom: spacing.sm,
  },
  barRowHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  barRowTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  barRowLabel: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.medium,
    color: colors.text,
  },
  barRowValue: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.semibold,
    color: colors.text,
  },
  barTrack: {
    width: '100%',
    height: 12,
    borderRadius: 6,
    backgroundColor: '#F0F3F2',
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 6,
  },
  dimmed: {
    opacity: 0.45,
  },
  progressWrap: {
    marginTop: spacing.xs,
  },
  progressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  progressLabel: {
    fontSize: fontSizes.xs,
    color: colors.mutedText,
  },
  progressValue: {
    fontSize: fontSizes.xs,
    fontWeight: fontWeights.semibold,
    color: colors.text,
  },
  progressTrack: {
    width: '100%',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
  },
  pressed: {
    opacity: 0.75,
  },
});
