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
import FeedbackBanner from '../components/FeedbackBanner';
import {
  validateLoginForm,
  FIELD_LIMITS,
  MAX_PASSWORD_LENGTH,
} from '../utils/validation';
import { useAuth } from '../context/AuthContext';
import { useMountedRef } from '../utils/useAsyncGuards';

export default function LoginScreen({ navigation }) {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState({ email: false, password: false });
  const [authError, setAuthError] = useState(null);
  const [successMessage, setSuccessMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const passwordRef = useRef(null);
  const submitLockRef = useRef(false);
  const mountedRef = useMountedRef();

  const { errors, isValid } = validateLoginForm({ email, password });

  const markTouched = (field) => {
    setTouched((prev) => (prev[field] ? prev : { ...prev, [field]: true }));
  };

  const handleLogin = async () => {
    // Synchronous ref lock blocks double taps and onSubmitEditing + button press races.
    if (submitLockRef.current) return;
    if (!isValid) {
      setTouched({ email: true, password: true });
      return;
    }
    submitLockRef.current = true;
    Keyboard.dismiss();
    setAuthError(null);
    setSuccessMessage('');
    setIsSubmitting(true);

    try {
      const result = await login({ email, password });
      if (!mountedRef.current) return;
      if (result?.success) {
        // Never log user objects or credentials to the console.
        setSuccessMessage(`Welcome back, ${result.user?.fullName || 'there'}!`);
        if (result.warning) {
          setAuthError({ field: null, message: result.warning, isWarning: true });
        }
      } else {
        setAuthError({
          field: result?.field || null,
          message: result?.error || 'Could not log in. Please check your details and try again.',
        });
      }
    } catch (error) {
      console.error('Unexpected login error:', error);
      if (mountedRef.current) {
        setAuthError({ field: null, message: 'Something went wrong. Please try again.' });
      }
    } finally {
      submitLockRef.current = false;
      if (mountedRef.current) setIsSubmitting(false);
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

  const emailError =
    (authError?.field === 'email' ? authError.message : '') ||
    (touched.email ? errors.email : '');
  const passwordError =
    (authError?.field === 'password' ? authError.message : '') ||
    (touched.password ? errors.password : '');

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
      <KeyboardAvoidingView style={styles.keyboardView} behavior="padding">
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Pressable
            style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
            onPress={() => navigation.goBack()}
            disabled={isSubmitting}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Text style={styles.backButtonText}>‹ Back</Text>
          </Pressable>

          <View style={styles.header}>
            <Text style={styles.brandLabel}>HomeInventory</Text>
            <Text style={styles.title}>Welcome back</Text>
            <Text style={styles.subtitle}>Log in to manage and protect your home items.</Text>
          </View>

          <View style={styles.card}>
            <AppTextInput
              label="Email"
              value={email}
              onChangeText={(text) => {
                setEmail(text.slice(0, FIELD_LIMITS.email));
                setAuthError(null);
                setSuccessMessage('');
              }}
              onBlur={() => markTouched('email')}
              error={emailError}
              placeholder="you@example.com"
              maxLength={FIELD_LIMITS.email}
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
              onChangeText={(text) => {
                setPassword(text.slice(0, MAX_PASSWORD_LENGTH));
                setAuthError(null);
                setSuccessMessage('');
              }}
              onBlur={() => markTouched('password')}
              error={passwordError}
              placeholder="Enter your password"
              maxLength={MAX_PASSWORD_LENGTH}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="password"
              textContentType="password"
              returnKeyType="done"
              onSubmitEditing={handleLogin}
              accessibilityLabel="Password input"
              rightAccessory={passwordToggle}
            />

            {authError && !authError.field ? (
              <FeedbackBanner
                type={authError.isWarning ? 'warning' : 'error'}
                message={authError.message}
                onDismiss={() => setAuthError(null)}
              />
            ) : null}

            {successMessage ? (
              <FeedbackBanner type="success" message={successMessage} />
            ) : null}

            <AppButton
              title="Login"
              onPress={handleLogin}
              loading={isSubmitting}
              loadingTitle="Logging in…"
              disabled={!isValid || isSubmitting}
            />

            <Text style={styles.localStorageNote}>
              Accounts and inventory are stored only on this device. Use a password you do not use elsewhere.
            </Text>

            <View style={styles.registerRow}>
              <Text style={styles.registerPrompt}>Don&apos;t have an account? </Text>
              <Pressable
                onPress={() => navigation.navigate('Register')}
                disabled={isSubmitting}
                accessibilityRole="link"
                accessibilityLabel="Go to Register"
                style={({ pressed }) => pressed && styles.pressed}
              >
                <Text style={styles.registerLink}>Register</Text>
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
  toggleText: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.semibold,
    color: colors.primary,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  localStorageNote: {
    marginTop: spacing.md,
    fontSize: fontSizes.xs,
    lineHeight: 18,
    color: colors.mutedText,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
  registerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: spacing.lg,
  },
  registerPrompt: {
    fontSize: fontSizes.sm,
    color: colors.mutedText,
  },
  registerLink: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.semibold,
    color: colors.primary,
    paddingVertical: spacing.xs,
  },
});
