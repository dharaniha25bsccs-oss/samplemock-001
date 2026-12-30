import React, { useRef } from 'react';
import { Pressable, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { colors, spacing, borderRadius, shadows, fontSizes, fontWeights } from '../theme/theme';

const DEFAULT_TAP_COOLDOWN_MS = 700;

export default function AppButton({
  title,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  loadingTitle,
  debounceMs = DEFAULT_TAP_COOLDOWN_MS,
  style,
  textStyle,
  accessibilityLabel,
}) {
  const isSecondary = variant === 'secondary';
  const isDisabled = disabled || loading;
  const lastPressTimeRef = useRef(0);

  const handlePress = () => {
    if (isDisabled) return;
    if (debounceMs > 0) {
      const now = Date.now();
      if (now - lastPressTimeRef.current < debounceMs) return;
      lastPressTimeRef.current = now;
    }
    if (onPress) onPress();
  };

  const indicatorColor = isSecondary ? colors.primary : colors.white;

  return (
    <Pressable
      style={({ pressed }) => [
        styles.button,
        isSecondary ? styles.secondaryButton : styles.primaryButton,
        pressed && !isDisabled && styles.pressed,
        isDisabled && styles.disabled,
        style,
      ]}
      onPress={handlePress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      accessibilityLabel={accessibilityLabel || title}
    >
      {loading ? <ActivityIndicator size="small" color={indicatorColor} style={styles.spinner} /> : null}
      <Text
        style={[
          styles.text,
          isSecondary ? styles.secondaryText : styles.primaryText,
          textStyle,
        ]}
      >
        {loading && loadingTitle ? loadingTitle : title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 52,
    borderRadius: borderRadius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  spinner: {
    marginRight: spacing.sm,
  },
  primaryButton: {
    backgroundColor: colors.primary,
    ...shadows.sm,
  },
  secondaryButton: {
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
  disabled: {
    opacity: 0.55,
  },
  text: {
    fontSize: fontSizes.md,
    fontWeight: fontWeights.semibold,
    letterSpacing: 0.2,
    textAlign: 'center',
    flexShrink: 1,
  },
  primaryText: {
    color: colors.white,
  },
  secondaryText: {
    color: colors.primary,
  },
});
