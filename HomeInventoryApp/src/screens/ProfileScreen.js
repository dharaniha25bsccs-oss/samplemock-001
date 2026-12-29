import React from 'react';
import { SafeAreaView, View, Text, Pressable, StyleSheet, StatusBar } from 'react-native';
import { colors, spacing, borderRadius, shadows, fontSizes, fontWeights } from '../theme/theme';
import AppButton from '../components/AppButton';
import { useAuth } from '../context/AuthContext';

export default function ProfileScreen({ navigation }) {
  const { user, logout } = useAuth();

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
      <View style={styles.container}>
        <Pressable
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
          onPress={() => navigation.goBack()}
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

          <AppButton
            title="Logout"
            variant="secondary"
            onPress={logout}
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
  logoutButton: { marginTop: spacing.lg },
});
