import React, { useState } from 'react';
import { SafeAreaView, View, Text, Pressable, Alert, StyleSheet, StatusBar } from 'react-native';
import { colors, spacing, borderRadius, shadows, fontSizes, fontWeights } from '../theme/theme';
import AppButton from '../components/AppButton';
import FeedbackBanner from '../components/FeedbackBanner';
import { useAuth } from '../context/AuthContext';
import { useSingleFlight } from '../utils/useAsyncGuards';

const formatMemberSince = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime()) || date.getTime() <= 0) return '';
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
};

export default function ProfileScreen({ navigation }) {
  const { user, logout } = useAuth();
  const { runExclusive, mountedRef } = useSingleFlight();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');

  const performLogout = () => {
    if (isLoggingOut) return;
    runExclusive('logout', async () => {
      setIsLoggingOut(true);
      setLogoutError('');
      try {
        const result = await logout();
        if (!mountedRef.current) return;
        if (result && result.success === false) {
          // In-memory session is already locked, so navigation usually switches away.
          // Keep the message locally too in case this screen stays mounted.
          setLogoutError(result.error || 'Logout could not be fully confirmed.');
          setIsLoggingOut(false);
        }
      } catch (error) {
        console.error('Logout error:', error);
        if (mountedRef.current) {
          setLogoutError('Something went wrong during logout. Please try again.');
          setIsLoggingOut(false);
        }
      }
    });
  };

  const handleLogoutPress = () => {
    if (isLoggingOut) return;
    Alert.alert(
      'Log out of HomeInventory?',
      `You will need to log back in to view ${user?.fullName ? `${user.fullName}'s` : 'your'} inventory on this device. Your saved assets stay stored under your account.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Log Out', style: 'destructive', onPress: performLogout },
      ],
    );
  };

  const memberSince = formatMemberSince(user?.createdAt);

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
      <View style={styles.container}>
        <Pressable
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
          onPress={() => navigation.goBack()}
          disabled={isLoggingOut}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Text style={styles.backText}>‹ Back</Text>
        </Pressable>
        <Text style={styles.title}>Profile</Text>
        <View style={styles.card}>
          <Text style={styles.label}>Full Name</Text>
          <Text style={styles.value}>{user?.fullName || '—'}</Text>
          <Text style={[styles.label, styles.spacedLabel]}>Email</Text>
          <Text style={styles.value}>{user?.email || '—'}</Text>
          {memberSince ? (
            <>
              <Text style={[styles.label, styles.spacedLabel]}>Account created</Text>
              <Text style={styles.value}>{memberSince}</Text>
            </>
          ) : null}

          <Text style={styles.privacyNote}>
            Your assets and valuation assumptions are stored separately under your account on this device. Logging out clears your active session immediately.
          </Text>

          {logoutError ? (
            <FeedbackBanner
              type="warning"
              message={logoutError}
              onDismiss={() => setLogoutError('')}
            />
          ) : null}

          <AppButton
            title="Logout"
            variant="secondary"
            onPress={handleLogoutPress}
            loading={isLoggingOut}
            loadingTitle="Logging out…"
            disabled={isLoggingOut}
            style={styles.logoutButton}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  container: { flex: 1, padding: spacing.lg },
  backButton: { alignSelf: 'flex-start', paddingVertical: spacing.xs, paddingRight: spacing.md, marginBottom: spacing.sm },
  backText: { fontSize: fontSizes.md, fontWeight: fontWeights.medium, color: colors.primary },
  pressed: { opacity: 0.7 },
  title: { fontSize: fontSizes.xxl, fontWeight: fontWeights.bold, color: colors.text, marginBottom: spacing.lg },
  card: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  label: { fontSize: fontSizes.sm, fontWeight: fontWeights.semibold, color: colors.mutedText, marginBottom: spacing.xs },
  spacedLabel: { marginTop: spacing.md },
  value: { fontSize: fontSizes.md, fontWeight: fontWeights.medium, color: colors.text },
  privacyNote: {
    marginTop: spacing.lg,
    fontSize: fontSizes.xs,
    lineHeight: 18,
    color: colors.mutedText,
  },
  logoutButton: { marginTop: spacing.lg },
});
