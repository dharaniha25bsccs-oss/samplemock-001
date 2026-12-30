import React from 'react';
import { View, Text, Pressable, ActivityIndicator, StyleSheet } from 'react-native';
import { colors, spacing, borderRadius, shadows, fontSizes, fontWeights } from '../theme/theme';
import { useDepreciationSettings } from '../context/DepreciationSettingsContext';
import FeedbackBanner from './FeedbackBanner';

const CATEGORIES = ['Furniture', 'Jewellery', 'Electronics', 'Appliances'];
const ANNUAL_STEP = 0.01; // 1 percentage point
const MAX_DEPRECIATION_STEP = 0.05; // 5 percentage points

const toPercentLabel = (fraction) => `${Math.round(fraction * 100)}%`;

function Stepper({ label, valueLabel, onDecrease, onIncrease, decreaseDisabled, increaseDisabled, accessibilityPrefix }) {
  return (
    <View style={styles.stepperRow}>
      <Text style={styles.stepperLabel}>{label}</Text>
      <View style={styles.stepperControls}>
        <Pressable
          onPress={onDecrease}
          disabled={decreaseDisabled}
          accessibilityRole="button"
          accessibilityLabel={`Decrease ${accessibilityPrefix}`}
          accessibilityState={{ disabled: Boolean(decreaseDisabled) }}
          style={({ pressed }) => [
            styles.stepperButton,
            decreaseDisabled && styles.stepperButtonDisabled,
            pressed && !decreaseDisabled && styles.pressed,
          ]}
        >
          <Text style={styles.stepperButtonText}>−</Text>
        </Pressable>
        <Text style={styles.stepperValue}>{valueLabel}</Text>
        <Pressable
          onPress={onIncrease}
          disabled={increaseDisabled}
          accessibilityRole="button"
          accessibilityLabel={`Increase ${accessibilityPrefix}`}
          accessibilityState={{ disabled: Boolean(increaseDisabled) }}
          style={({ pressed }) => [
            styles.stepperButton,
            increaseDisabled && styles.stepperButtonDisabled,
            pressed && !increaseDisabled && styles.pressed,
          ]}
        >
          <Text style={styles.stepperButtonText}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

export default function DepreciationAssumptionsCard({ showCoverageControl = true }) {
  const {
    depreciationRates,
    coverageRate,
    isLoading,
    hydrated,
    error,
    saveFailed,
    setAnnualRate,
    setMaxDepreciation,
    setCoverageRate,
    resetSettings,
    reloadSettings,
    retrySaveSettings,
  } = useDepreciationSettings();

  // Steppers and coverage presets are locked until saved settings are loaded so a tap
  // can never persist default rates over another account's saved assumptions.
  const controlsDisabled = isLoading || !hydrated;

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Depreciation Assumptions</Text>
      <Text style={styles.subtitle}>
        Adjust annual depreciation rates and maximum depreciation limits to see how estimated values and insurance coverage change.
      </Text>

      {isLoading ? (
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={styles.loadingText}>Loading your saved assumptions…</Text>
        </View>
      ) : null}

      {error ? (
        <FeedbackBanner
          type="error"
          title="Depreciation settings"
          message={error}
          actionLabel={saveFailed ? 'Retry Save' : 'Retry'}
          onAction={saveFailed ? retrySaveSettings : reloadSettings}
          actionLoading={isLoading}
        />
      ) : null}

      {CATEGORIES.map((category) => {
        const config = depreciationRates[category];
        if (!config) return null;

        return (
          <View key={category} style={styles.categoryBlock}>
            <Text style={styles.categoryTitle}>{category}</Text>
            {category === 'Jewellery' ? (
              <Text style={styles.jewelleryHint}>
                Jewellery defaults to 0% annual depreciation because pieces can hold their value. Change this rate if your valuation assumptions differ.
              </Text>
            ) : null}

            <Stepper
              label="Annual rate"
              valueLabel={toPercentLabel(config.annualRate)}
              accessibilityPrefix={`${category} annual depreciation rate`}
              decreaseDisabled={controlsDisabled || config.annualRate <= 0}
              increaseDisabled={controlsDisabled || config.annualRate >= 1}
              onDecrease={() => setAnnualRate(category, Number((config.annualRate - ANNUAL_STEP).toFixed(4)))}
              onIncrease={() => setAnnualRate(category, Number((config.annualRate + ANNUAL_STEP).toFixed(4)))}
            />

            <Stepper
              label="Max depreciation"
              valueLabel={toPercentLabel(config.maxDepreciation)}
              accessibilityPrefix={`${category} maximum depreciation limit`}
              decreaseDisabled={controlsDisabled || config.maxDepreciation <= 0}
              increaseDisabled={controlsDisabled || config.maxDepreciation >= 1}
              onDecrease={() =>
                setMaxDepreciation(
                  category,
                  Number((config.maxDepreciation - MAX_DEPRECIATION_STEP).toFixed(4)),
                )
              }
              onIncrease={() =>
                setMaxDepreciation(
                  category,
                  Number((config.maxDepreciation + MAX_DEPRECIATION_STEP).toFixed(4)),
                )
              }
            />
          </View>
        );
      })}

      {showCoverageControl ? (
        <View style={styles.coverageBlock}>
          <Text style={styles.categoryTitle}>Insurance coverage basis</Text>
          <Text style={styles.coverageHint}>
            Choose what share of combined replacement value you want covered (80% common minimum, 100% full value).
          </Text>
          <View style={styles.coverageChipRow}>
            {[0.8, 1].map((preset) => {
              const selected = Math.abs(coverageRate - preset) < 0.0001;
              return (
                <Pressable
                  key={preset}
                  onPress={() => setCoverageRate(preset)}
                  disabled={controlsDisabled}
                  accessibilityRole="button"
                  accessibilityState={{ selected, disabled: controlsDisabled }}
                  accessibilityLabel={`Set coverage basis to ${Math.round(preset * 100)} percent`}
                  style={({ pressed }) => [
                    styles.coverageChip,
                    selected && styles.coverageChipSelected,
                    controlsDisabled && styles.stepperButtonDisabled,
                    pressed && !controlsDisabled && styles.pressed,
                  ]}
                >
                  <Text
                    style={[styles.coverageChipText, selected && styles.coverageChipTextSelected]}
                  >
                    {toPercentLabel(preset)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      <Pressable
        onPress={resetSettings}
        disabled={isLoading}
        accessibilityRole="button"
        accessibilityState={{ disabled: isLoading }}
        accessibilityLabel="Reset depreciation assumptions to defaults"
        style={({ pressed }) => [
          styles.resetButton,
          isLoading && styles.stepperButtonDisabled,
          pressed && !isLoading && styles.pressed,
        ]}
      >
        <Text style={styles.resetButtonText}>Reset to defaults</Text>
      </Pressable>

      <Text style={styles.footerNote}>
        Assumptions are saved automatically for your account and applied across Dashboard, My Assets, and Asset Details.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
    ...shadows.sm,
  },
  title: {
    fontSize: fontSizes.lg,
    fontWeight: fontWeights.semibold,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  subtitle: {
    fontSize: fontSizes.sm,
    lineHeight: 20,
    color: colors.mutedText,
    marginBottom: spacing.md,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  loadingText: {
    marginLeft: spacing.sm,
    fontSize: fontSizes.sm,
    color: colors.mutedText,
  },
  categoryBlock: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
    marginTop: spacing.xs,
    marginBottom: spacing.xs,
  },
  categoryTitle: {
    fontSize: fontSizes.md,
    fontWeight: fontWeights.semibold,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  jewelleryHint: {
    fontSize: fontSizes.xs,
    lineHeight: 18,
    color: colors.mutedText,
    marginBottom: spacing.xs,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  stepperLabel: {
    fontSize: fontSizes.sm,
    color: colors.mutedText,
  },
  stepperControls: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stepperButton: {
    width: 38,
    height: 36,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperButtonDisabled: {
    opacity: 0.4,
  },
  stepperButtonText: {
    fontSize: fontSizes.lg,
    lineHeight: 22,
    fontWeight: fontWeights.semibold,
    color: colors.primary,
  },
  stepperValue: {
    minWidth: 56,
    textAlign: 'center',
    fontSize: fontSizes.md,
    fontWeight: fontWeights.semibold,
    color: colors.text,
  },
  coverageBlock: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
    marginTop: spacing.sm,
  },
  coverageHint: {
    fontSize: fontSizes.xs,
    lineHeight: 18,
    color: colors.mutedText,
    marginBottom: spacing.sm,
  },
  coverageChipRow: {
    flexDirection: 'row',
  },
  coverageChip: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.pill,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.background,
    marginRight: spacing.sm,
  },
  coverageChipSelected: {
    backgroundColor: colors.primaryLight,
    borderColor: colors.primary,
  },
  coverageChipText: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.medium,
    color: colors.mutedText,
  },
  coverageChipTextSelected: {
    color: colors.primary,
    fontWeight: fontWeights.semibold,
  },
  resetButton: {
    alignSelf: 'flex-start',
    marginTop: spacing.sm,
    paddingVertical: spacing.xs,
    paddingRight: spacing.md,
  },
  resetButtonText: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.semibold,
    color: colors.primary,
  },
  footerNote: {
    fontSize: fontSizes.xs,
    lineHeight: 18,
    color: colors.mutedText,
    marginTop: spacing.xs,
  },
  pressed: {
    opacity: 0.7,
  },
});
