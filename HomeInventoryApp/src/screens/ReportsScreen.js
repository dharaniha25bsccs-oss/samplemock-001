import React from 'react';
import { SafeAreaView, View, Text, Pressable, StyleSheet, StatusBar } from 'react-native';
import { colors, spacing, borderRadius, shadows, fontSizes, fontWeights } from '../theme/theme';

export default function ReportsScreen({ navigation }) {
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
        <Text style={styles.title}>Reports</Text>
        <View style={styles.card}>
          <Text style={styles.cardText}>Inventory and insurance reports will appear here.</Text>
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
  cardText: { fontSize: fontSizes.md, color: colors.mutedText, textAlign: 'center' },
});
