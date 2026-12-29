import React from 'react';
import {
  SafeAreaView,
  View,
  Text,
  StyleSheet,
  Pressable,
  StatusBar,
} from 'react-native';
import theme from '../theme/theme';

const { colors, spacing, borderRadius, shadows, fontSizes, fontWeights } = theme;

export default function WelcomeScreen({ onLogin, onRegister }) {
  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
      <View style={styles.container}>
        <View style={styles.brandBlock}>
          <View style={styles.illustrationWrap}>
            <View style={styles.illustrationCircle}>
              <View style={styles.homeIcon}>
                <View style={styles.roof} />
                <View style={styles.houseBody}>
                  <View style={styles.windowRow}>
                    <View style={styles.window} />
                    <View style={styles.window} />
                  </View>
                  <View style={styles.door} />
                </View>
              </View>

              <View style={styles.shieldBadge}>
                <Text style={styles.shieldIcon}>✓</Text>
              </View>

              <View style={styles.dotAccent} />
              <View style={[styles.dotAccent, styles.dotAccentSecondary]} />
            </View>
          </View>

          <Text style={styles.eyebrow}>WELCOME TO</Text>
          <Text style={styles.appName}>HomeInventory</Text>
          <Text style={styles.tagline}>Protect and manage everything you own</Text>
        </View>

        <View style={styles.actions}>
          <Pressable
            style={({ pressed }) => [
              styles.button,
              styles.primaryButton,
              pressed && styles.buttonPressed,
            ]}
            onPress={onLogin}
            accessibilityRole="button"
            accessibilityLabel="Log in"
          >
            <Text style={styles.primaryButtonText}>Login</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.button,
              styles.secondaryButton,
              pressed && styles.buttonPressed,
            ]}
            onPress={onRegister}
            accessibilityRole="button"
            accessibilityLabel="Register"
          >
            <Text style={styles.secondaryButtonText}>Register</Text>
          </Pressable>

          <Text style={styles.footerNote}>
            Keep track of what matters, all in one place.
          </Text>
        </View>
      </View>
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
    paddingTop: spacing.xxl,
    paddingBottom: spacing.xl,
    justifyContent: 'space-between',
  },
  brandBlock: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  illustrationWrap: {
    marginBottom: spacing.xl,
  },
  illustrationCircle: {
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    borderWidth: 1,
    borderColor: '#D7EAE2',
  },
  homeIcon: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.sm,
  },
  roof: {
    width: 0,
    height: 0,
    backgroundColor: 'transparent',
    borderStyle: 'solid',
    borderLeftWidth: 62,
    borderRightWidth: 62,
    borderBottomWidth: 44,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: colors.primary,
    marginBottom: -2,
  },
  houseBody: {
    width: 96,
    height: 72,
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: colors.primary,
    borderTopWidth: 0,
    borderBottomLeftRadius: borderRadius.sm,
    borderBottomRightRadius: borderRadius.sm,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 0,
    ...shadows.sm,
  },
  windowRow: {
    flexDirection: 'row',
    gap: 14,
    marginBottom: 10,
  },
  window: {
    width: 16,
    height: 16,
    borderRadius: 4,
    backgroundColor: '#DCEFE7',
    borderWidth: 1.5,
    borderColor: '#9BC7B1',
  },
  door: {
    width: 26,
    height: 34,
    backgroundColor: colors.primary,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
  },
  shieldBadge: {
    position: 'absolute',
    right: 28,
    bottom: 38,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#D7EAE2',
    ...shadows.md,
  },
  shieldIcon: {
    fontSize: 22,
    lineHeight: 26,
    color: colors.success,
    fontWeight: fontWeights.bold,
  },
  dotAccent: {
    position: 'absolute',
    top: 34,
    left: 36,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#A9D4C0',
  },
  dotAccentSecondary: {
    top: 56,
    left: 170,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#C9DAEE',
  },
  eyebrow: {
    fontSize: fontSizes.xs,
    fontWeight: fontWeights.semibold,
    color: colors.primary,
    letterSpacing: 1.6,
    marginBottom: spacing.xs,
  },
  appName: {
    fontSize: 36,
    lineHeight: 44,
    fontWeight: fontWeights.bold,
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  tagline: {
    fontSize: fontSizes.md,
    lineHeight: 24,
    color: colors.mutedText,
    textAlign: 'center',
    maxWidth: 280,
  },
  actions: {
    width: '100%',
    paddingTop: spacing.lg,
  },
  button: {
    minHeight: 52,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.sm,
  },
  buttonPressed: {
    opacity: 0.92,
    transform: [{ scale: 0.99 }],
  },
  primaryButton: {
    backgroundColor: colors.primary,
    ...shadows.sm,
  },
  primaryButtonText: {
    color: colors.white,
    fontSize: fontSizes.md,
    fontWeight: fontWeights.semibold,
    letterSpacing: 0.2,
  },
  secondaryButton: {
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  secondaryButtonText: {
    color: colors.primary,
    fontSize: fontSizes.md,
    fontWeight: fontWeights.semibold,
    letterSpacing: 0.2,
  },
  footerNote: {
    marginTop: spacing.md,
    textAlign: 'center',
    fontSize: fontSizes.sm,
    lineHeight: 20,
    color: colors.mutedText,
  },
});
