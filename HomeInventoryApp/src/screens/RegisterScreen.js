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
  validateRegisterForm,
  FIELD_LIMITS,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
} from '../utils/validation';
import { useAuth } from '../context/AuthContext';
import { useMountedRef } from '../utils/useAsyncGuards';

export default function RegisterScreen({ navigation }) {
  const { register } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [touched, setTouched] = useState({
    fullName: false,
    email: false,
    password: false,
    confirmPassword: false,
  });
  const [authError, setAuthError] = useState(null);
  const [successMessage, setSuccessMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const confirmPasswordRef = useRef(null);
  const submitLockRef = useRef(false);
  const mountedRef = useMountedRef();

  const { errors, isValid } = validateRegisterForm({
    fullName,
    email,
    password,
    confirmPassword,
  });

  const markTouched = (field) => {
    setTouched((prev) => (prev[field] ? prev : { ...prev, [field]: true }));
  };

  const handleRegister = async () => {
    if (submitLockRef.current) return;
    if (!isValid) {
      setTouched({ fullName: true, email: true, password: true, confirmPassword: true });
      return;
    }
    submitLockRef.current = true;
    Keyboard.dismiss();
    setAuthError(null);
    setSuccessMessage('');
    setIsSubmitting(true);

    try {
      const result = await register({ fullName, email, password });
      if (!mountedRef.current) return;
      if (result?.success) {
        setSuccessMessage(`Account created for ${result.user?.fullName || 'you'}! You are now logged in.`);
        if (result.warning) {
          setAuthError({ field: null, message: result.warning, isWarning: true });
        }
      } else {
        setAuthError({
          field: result?.field || null,
          message: result?.error || 'Could not create your account. Please try again.',
        });
      }
    } catch (error) {
      console.error('Unexpected registration error:', error);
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

  const emailError =
    (authError?.field === 'email' ? authError.message : '') ||
    (touched.email ? errors.email : '');
  const passwordError =
    (authError?.field === 'password' ? authError.message : '') ||
    (touched.password ? errors.password : '');
  const fullNameError =
    (authError?.field === 'fullName' ? authError.message : '') ||
    (touched.fullName ? errors.fullName : '');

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
            <Text style={styles.title}>Create account</Text>
            <Text style={styles.subtitle}>Start protecting and managing everything you own.</Text>
          </View>

          <View style={styles.card}>
            <AppTextInput
              label="Full Name"
              value={fullName}
              onChangeText={(text) => {
                setFullName(text.slice(0, FIELD_LIMITS.fullName));
                setAuthError(null);
                setSuccessMessage('');
              }}
              onBlur={() => markTouched('fullName')}
              error={fullNameError}
              placeholder="Jane Doe"
              maxLength={FIELD_LIMITS.fullName}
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
              helperText={`At least ${MIN_PASSWORD_LENGTH} characters`}
              placeholder="Create a password"
              maxLength={MAX_PASSWORD_LENGTH}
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
              onChangeText={(text) => {
                setConfirmPassword(text.slice(0, MAX_PASSWORD_LENGTH));
                setAuthError(null);
                setSuccessMessage('');
              }}
              onBlur={() => markTouched('confirmPassword')}
              error={touched.confirmPassword ? errors.confirmPassword : ''}
              placeholder="Re-enter your password"
              maxLength={MAX_PASSWORD_LENGTH}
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
              title="Register"
              onPress={handleRegister}
              loading={isSubmitting}
              loadingTitle="Creating account…"
              disabled={!isValid || isSubmitting}
            />

            <Text style={styles.localStorageNote}>
              Your account stays on this device and passwords are stored only as salted hashes.
            </Text>

            <View style={styles.loginRow}>
              <Text style={styles.loginPrompt}>Already have an account? </Text>
              <Pressable
                onPress={() => navigation.navigate('Login')}
                disabled={isSubmitting}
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
