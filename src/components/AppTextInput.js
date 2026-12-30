import React, { forwardRef, useState } from 'react';
import { View, Text, TextInput, StyleSheet } from 'react-native';
import { colors, spacing, borderRadius, fontSizes, fontWeights } from '../theme/theme';

const AppTextInput = forwardRef(function AppTextInput(
  {
    label,
    rightAccessory,
    error,
    helperText,
    containerStyle,
    style,
    onFocus,
    onBlur,
    accessibilityLabel,
    ...inputProps
  },
  ref,
) {
  const [isFocused, setIsFocused] = useState(false);

  return (
    <View style={[styles.container, containerStyle]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View
        style={[
          styles.field,
          isFocused && styles.fieldFocused,
          error && styles.fieldError,
        ]}
      >
        <TextInput
          ref={ref}
          style={[styles.input, style]}
          placeholderTextColor={colors.mutedText}
          accessibilityLabel={accessibilityLabel || label}
          onFocus={(event) => {
            setIsFocused(true);
            if (onFocus) onFocus(event);
          }}
          onBlur={(event) => {
            setIsFocused(false);
            if (onBlur) onBlur(event);
          }}
          {...inputProps}
        />
        {rightAccessory ? <View style={styles.accessory}>{rightAccessory}</View> : null}
      </View>
      {error ? (
        <Text style={styles.errorText} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : helperText ? (
        <Text style={styles.helperText}>{helperText}</Text>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.lg,
  },
  label: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.semibold,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    backgroundColor: colors.background,
    paddingRight: spacing.xs,
  },
  fieldFocused: {
    borderColor: colors.primary,
  },
  fieldError: {
    borderColor: colors.danger,
  },
  input: {
    flex: 1,
    minHeight: 48,
    paddingHorizontal: spacing.md,
    fontSize: fontSizes.md,
    color: colors.text,
  },
  accessory: {
    paddingLeft: spacing.xs,
  },
  errorText: {
    marginTop: spacing.xs,
    fontSize: fontSizes.xs,
    color: colors.danger,
    lineHeight: 17,
  },
  helperText: {
    marginTop: spacing.xs,
    fontSize: fontSizes.xs,
    color: colors.mutedText,
    lineHeight: 17,
  },
});

export default AppTextInput;
