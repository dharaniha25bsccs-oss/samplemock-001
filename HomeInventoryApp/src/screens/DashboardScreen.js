import React, { useCallback, useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  StyleSheet,
  StatusBar,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { colors, spacing, borderRadius, shadows, fontSizes, fontWeights } from '../theme/theme';
import AppButton from '../components/AppButton';
import { useAuth } from '../context/AuthContext';

const ASSETS_STORAGE_KEY = '@homeinventory/assets';
const INSURANCE_COVERAGE_RATE = 0.8; // Recommended minimum coverage: 80% of replacement value

const toAmount = (value) => {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
};

const formatCurrency = (amount) => {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const fixed = safeAmount.toFixed(2);
  const [whole, decimals] = fixed.split('.');
  const withCommas = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `$${withCommas}.${decimals}`;
};

const getTodayLabel = () =>
  new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

const loadAssets = async () => {
  try {
    const rawAssets = await AsyncStorage.getItem(ASSETS_STORAGE_KEY);
    const parsed = rawAssets ? JSON.parse(rawAssets) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export default function DashboardScreen({ navigation }) {
  const { user } = useAuth();
  const [assets, setAssets] = useState([]);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;

      const refreshAssets = async () => {
        const storedAssets = await loadAssets();
        if (isActive) setAssets(storedAssets);
      };

      refreshAssets();

      return () => {
        isActive = false;
      };
    }, []),
  );

  const totalAssets = assets.length;
  const totalPurchaseValue = assets.reduce(
    (sum, item) => sum + toAmount(item.purchasePrice ?? item.purchaseValue),
    0,
  );
  const estimatedReplacementValue = assets.reduce(
    (sum, item) =>
      sum + toAmount(item.estimatedReplacementValue ?? item.replacementValue ?? item.estimatedValue),
    0,
  );
  const requiredInsuranceCoverage = estimatedReplacementValue * INSURANCE_COVERAGE_RATE;

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.brandLabel}>HomeInventory</Text>
          <Text style={styles.title}>Welcome back, {user?.fullName || 'there'}!</Text>
          <Text style={styles.dateText}>{getTodayLabel()}</Text>
        </View>

        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Total Registered Assets</Text>
            <Text style={styles.statValue}>{totalAssets}</Text>
            <Text style={styles.statHint}>Items in your inventory</Text>
          </View>

          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Total Purchase Value</Text>
            <Text style={styles.statValue}>{formatCurrency(totalPurchaseValue)}</Text>
            <Text style={styles.statHint}>Original cost of assets</Text>
          </View>

          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Estimated Replacement Value</Text>
            <Text style={styles.statValue}>{formatCurrency(estimatedReplacementValue)}</Text>
            <Text style={styles.statHint}>Current replacement cost</Text>
          </View>

          <View style={[styles.statCard, styles.coverageCard]}>
            <Text style={[styles.statLabel, styles.coverageLabel]}>Required Insurance Coverage</Text>
            <Text style={[styles.statValue, styles.coverageValue]}>
              {formatCurrency(requiredInsuranceCoverage)}
            </Text>
            <Text style={styles.coverageHint}>80% of replacement value</Text>
          </View>
        </View>

        <View style={styles.actionsSection}>
          <Text style={styles.sectionTitle}>Manage your inventory</Text>

          <View style={styles.buttonRow}>
            <View style={styles.buttonHalf}>
              <AppButton
                title="My Assets"
                onPress={() => navigation.navigate('MyAssets')}
              />
            </View>
            <View style={styles.buttonHalf}>
              <AppButton
                title="Add Asset"
                onPress={() => navigation.navigate('AddAsset')}
              />
            </View>
          </View>

          <View style={styles.buttonRow}>
            <View style={styles.buttonHalf}>
              <AppButton
                title="Reports"
                variant="secondary"
                onPress={() => navigation.navigate('Reports')}
              />
            </View>
            <View style={styles.buttonHalf}>
              <AppButton
                title="Profile"
                variant="secondary"
                onPress={() => navigation.navigate('Profile')}
              />
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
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
    fontSize: fontSizes.xxl,
    lineHeight: 34,
    fontWeight: fontWeights.bold,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  dateText: {
    fontSize: fontSizes.sm,
    color: colors.mutedText,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: spacing.md,
    marginBottom: spacing.xl,
  },
  statCard: {
    width: '48.5%',
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  coverageCard: {
    backgroundColor: colors.primaryLight,
    borderColor: '#BFE0CF',
  },
  statLabel: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.semibold,
    color: colors.mutedText,
    lineHeight: 20,
    marginBottom: spacing.sm,
    minHeight: 40,
  },
  coverageLabel: {
    color: colors.primary,
  },
  statValue: {
    fontSize: fontSizes.xl,
    lineHeight: 28,
    fontWeight: fontWeights.bold,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  coverageValue: {
    color: colors.primary,
  },
  statHint: {
    fontSize: fontSizes.xs,
    color: colors.mutedText,
  },
  coverageHint: {
    fontSize: fontSizes.xs,
    color: colors.primary,
    opacity: 0.85,
  },
  actionsSection: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  sectionTitle: {
    fontSize: fontSizes.lg,
    fontWeight: fontWeights.semibold,
    color: colors.text,
    marginBottom: spacing.md,
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  buttonHalf: {
    width: '48%',
  },
});
