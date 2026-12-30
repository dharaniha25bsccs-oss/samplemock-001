import React from 'react';
import { View, Text, Pressable, ActivityIndicator, StyleSheet } from 'react-native';
import { colors, spacing, borderRadius, fontSizes, fontWeights } from '../theme/theme';

const TYPE_STYLES = {
  error: {
    backgroundColor: '#FDECEC',
    borderColor: '#F5B8B8',
    titleColor: '#B42318',
    textColor: '#8F1D16',
    accent: colors.danger,
  },
  warning: {
    backgroundColor: '#FEF6E7',
    borderColor: '#F6D59A',
    titleColor: '#9A5B00',
    textColor: '#7A4900',
    accent: colors.warning,
  },
  success: {
    backgroundColor: '#E6F4EE',
    borderColor: '#BFE0CF',
    titleColor: '#206B45',
    textColor: '#206B45',
    accent: colors.primary,
  },
  info: {
    backgroundColor: '#EBF2FA',
    borderColor: '#C6D8EF',
    titleColor: '#2E5685',
    textColor: '#2E5685',
    accent: colors.secondary,
  },
};

/**
 * Consistent inline feedback banner for storage errors (with Retry),
 * confirmations, and informational notices.
 */
export default function FeedbackBanner({
  type = 'info',
  title,
  message,
  actionLabel,
  onAction,
  actionLoading = false,
  secondaryActionLabel,
  onSecondaryAction,
  onDismiss,
  style,
}) {
  const palette = TYPE_STYLES[type] || TYPE_STYLES.info;
  const liveRegion = type === 'error' || type === 'warning' ? 'assertive' : 'polite';

  return (
    <View
      style={[styles.container, { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor }, style]}
      accessibilityRole="alert"
      accessibilityLiveRegion={liveRegion}
    >
      <View style={styles.contentRow}>
        <View style={styles.textWrap}>
          {title ? (
            <Text style={[styles.title, { color: palette.titleColor }]}>{title}</Text>
          ) : null}
          {message ? (
            <Text style={[styles.message, { color: palette.textColor }]}>{message}</Text>
          ) : null}
          <View style={styles.actionsRow}>
            {actionLabel && onAction ? (
              <Pressable
                onPress={onAction}
                disabled={actionLoading}
                accessibilityRole="button"
                accessibilityLabel={actionLabel}
                style={({ pressed }) => [
                  styles.actionButton,
                  { borderColor: palette.accent },
                  (pressed || actionLoading) && styles.pressed,
                ]}
              >
                {actionLoading ? (
                  <ActivityIndicator size="small" color={palette.accent} />
                ) : (
                  <Text style={[styles.actionText, { color: palette.accent }]}>{actionLabel}</Text>
                )}
              </Pressable>
            ) : null}
            {secondaryActionLabel && onSecondaryAction ? (
              <Pressable
                onPress={onSecondaryAction}
                disabled={actionLoading}
                accessibilityRole="button"
                accessibilityLabel={secondaryActionLabel}
                style={({ pressed }) => [
                  styles.actionButton,
                  styles.secondaryActionButton,
                  { borderColor: palette.accent },
                  (pressed || actionLoading) && styles.pressed,
                ]}
              >
                <Text style={[styles.actionText, { color: palette.accent }]}>
                  {secondaryActionLabel}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        {onDismiss ? (
          <Pressable
            onPress={onDismiss}
            accessibilityRole="button"
            accessibilityLabel="Dismiss message"
            hitSlop={8}
            style={({ pressed }) => [styles.dismissButton, pressed && styles.pressed]}
          >
            <Text style={[styles.dismissText, { color: palette.textColor }]}>✕</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  textWrap: {
    flex: 1,
  },
  title: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.bold,
    marginBottom: 3,
  },
  message: {
    fontSize: fontSizes.xs,
    lineHeight: 18,
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  actionButton: {
    alignSelf: 'flex-start',
    marginTop: spacing.sm,
    paddingVertical: 6,
    paddingHorizontal: spacing.sm,
    borderRadius: borderRadius.sm,
    borderWidth: 1.5,
    backgroundColor: 'rgba(255,255,255,0.75)',
    minWidth: 72,
    alignItems: 'center',
  },
  secondaryActionButton: {
    marginLeft: spacing.sm,
    backgroundColor: 'transparent',
  },
  actionText: {
    fontSize: fontSizes.xs,
    fontWeight: fontWeights.bold,
  },
  dismissButton: {
    paddingLeft: spacing.sm,
    paddingBottom: spacing.xs,
  },
  dismissText: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.bold,
  },
  pressed: {
    opacity: 0.65,
  },
});
