import React from 'react';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { colors, spacing, borderRadius, shadows, fontSizes, fontWeights } from '../theme/theme';
import AppButton from './AppButton';

/**
 * Friendly, consistent empty state for empty inventories, no search results,
 * and empty report/export screens.
 */
export default function EmptyState({
  icon = '📦',
  title = 'Nothing here yet',
  message = '',
  actionTitle,
  onAction,
  secondaryActionTitle,
  onSecondaryAction,
  actionLoading = false,
  secondaryActionLoading = false,
  loading = false,
  loadingLabel = 'Loading…',
  compact = false,
  style,
}) {
  return (
    <View
      style={[compact ? styles.compactContainer : styles.container, style]}
      accessibilityRole="summary"
    >
      <View style={styles.iconCircle}>
        {loading ? (
          <ActivityIndicator size="large" color={colors.primary} />
        ) : (
          <Text style={styles.icon}>{icon}</Text>
        )}
      </View>
      <Text style={styles.title}>{title}</Text>
      {message ? <Text style={styles.message}>{message}</Text> : null}
      {loading ? (
        <Text style={styles.loadingText}>{loadingLabel}</Text>
      ) : (
        <>
          {actionTitle && onAction ? (
            <View style={styles.actionWrap}>
              <AppButton
                title={actionTitle}
                onPress={onAction}
                loading={actionLoading}
                loadingTitle="Please wait…"
                disabled={secondaryActionLoading}
              />
            </View>
          ) : null}
          {secondaryActionTitle && onSecondaryAction ? (
            <View style={styles.secondaryActionWrap}>
              <AppButton
                title={secondaryActionTitle}
                variant="secondary"
                onPress={onSecondaryAction}
                loading={secondaryActionLoading}
                loadingTitle="Please wait…"
                disabled={actionLoading}
              />
            </View>
          ) : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
    alignItems: 'center',
    marginBottom: spacing.lg,
    ...shadows.sm,
  },
  compactContainer: {
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
  },
  iconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  icon: {
    fontSize: 32,
  },
  title: {
    fontSize: fontSizes.lg,
    lineHeight: 24,
    fontWeight: fontWeights.bold,
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  message: {
    fontSize: fontSizes.sm,
    lineHeight: 21,
    color: colors.mutedText,
    textAlign: 'center',
    maxWidth: 320,
  },
  loadingText: {
    marginTop: spacing.md,
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.medium,
    color: colors.primary,
  },
  actionWrap: {
    marginTop: spacing.lg,
    alignSelf: 'stretch',
  },
  secondaryActionWrap: {
    marginTop: spacing.sm,
    alignSelf: 'stretch',
  },
});
