import React, { useRef, useState } from 'react';
import {
  SafeAreaView,
  KeyboardAvoidingView,
  ScrollView,
  View,
  Text,
  Pressable,
  StyleSheet,
  StatusBar,
  Keyboard,
} from 'react-native';
import { colors, spacing, borderRadius, shadows, fontSizes, fontWeights } from '../theme/theme';
import AppTextInput from '../components/AppTextInput';
import AppButton from '../components/AppButton';

export default function RegisterScreen({ onBack, onLogin, onRegister }) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const confirmPasswordRef = useRef(null);

  const handleRegister = () => {
    Keyboard.dismiss();
    const details = {
      fullName: fullName.trim(),
      email: email.trim(),
      password,
      confirmPassword,
    };
    console.log('Register entered values:', details);

    if (onRegister) {
      onRegister(details);
    }
  };

  const passwordToggle = (
    <Pressable
      onPress={() => setShowPassword((prev) => !prev)}
      accessibilityRole="button"
      accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
      hitSlop={8}
    >
      <Text style={styles.toggleText}>{showPassword ? 'Hide' : 'Show'}</Text>
    </Pressable>
  );

  const confirmPasswordToggle = (
    <Pressable
      onPress={() => setShowConfirmPassword((prev) => !prev)}
      accessibilityRole="button"
      accessibilityLabel={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
      hitSlop={8}
    >
      <Text style={styles.toggleText}>{showConfirmPassword ? 'Hide' : 'Show'}</Text>
    </Pressable>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
      <KeyboardAvoidingView style={styles.keyboardView} behavior="padding">
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {onBack && (
            <Pressable
              style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
              onPress={onBack}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <Text style={styles.backButtonText}>‹ Back</Text>
            </Pressable>
          )}

          <View style={styles.header}>
            <Text style={styles.brandLabel}>HomeInventory</Text>
            <Text style={styles.title}>Create account</Text>
            <Text style={styles.subtitle}>Start protecting and managing everything you own.</Text>
          </View>

          <View style={styles.card}>
            <AppTextInput
              label="Full Name"
              value={fullName}
              onChangeText={setFullName}
              placeholder="Jane Doe"
              autoCapitalize="words"
              autoComplete="name"
              textContentType="name"
              returnKeyType="next"
              onSubmitEditing={() => emailRef.current?.focus()}
              accessibilityLabel="Full name input"
            />

            <AppTextInput
              ref={emailRef}
              label="Email"
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
              accessibilityLabel="Email input"
            />

            <AppTextInput
              ref={passwordRef}
              label="Password"
              value={password}
              onChangeText={setPassword}
              placeholder="Create a password"
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="new-password"
              textContentType="newPassword"
              returnKeyType="next"
              onSubmitEditing={() => confirmPasswordRef.current?.focus()}
              accessibilityLabel="Password input"
              rightAccessory={passwordToggle}
            />

            <AppTextInput
              ref={confirmPasswordRef}
              label="Confirm Password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder="Re-enter your password"
              secureTextEntry={!showConfirmPassword}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="new-password"
              textContentType="newPassword"
              returnKeyType="done"
              onSubmitEditing={handleRegister}
              accessibilityLabel="Confirm password input"
              rightAccessory={confirmPasswordToggle}
              containerStyle={styles.lastInput}
            />

            <AppButton title="Register" onPress={handleRegister} />

            <View style={styles.loginRow}>
              <Text style={styles.loginPrompt}>Already have an account? </Text>
              <Pressable
                onPress={onLogin}
                accessibilityRole="link"
                accessibilityLabel="Go to Login"
                style={({ pressed }) => pressed && styles.pressed}
              >
                <Text style={styles.loginLink}>Login</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
  },
  backButton: {
    alignSelf: 'flex-start',
    paddingVertical: spacing.xs,
    paddingRight: spacing.md,
    marginBottom: spacing.md,
  },
  backButtonText: {
    fontSize: fontSizes.md,
    fontWeight: fontWeights.medium,
    color: colors.primary,
  },
  header: {
    marginBottom: spacing.lg,
  },
  brandLabel: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.semibold,
    color: colors.primary,
    letterSpacing: 0.6,
    marginBottom: spacing.xs,
  },
  title: {
    fontSize: fontSizes.display,
    lineHeight: 40,
    fontWeight: fontWeights.bold,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  subtitle: {
    fontSize: fontSizes.md,
    lineHeight: 24,
    color: colors.mutedText,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  lastInput: {
    marginBottom: spacing.md,
  },
  toggleText: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.semibold,
    color: colors.primary,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  pressed: {
    opacity: 0.7,
  },
  loginRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: spacing.lg,
  },
  loginPrompt: {
    fontSize: fontSizes.sm,
    color: colors.mutedText,
  },
  loginLink: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.semibold,
    color: colors.primary,
    paddingVertical: spacing.xs,
  },
});
