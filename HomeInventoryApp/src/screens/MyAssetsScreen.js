import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  TextInput,
  FlatList,
  Pressable,
  Alert,
  StyleSheet,
  StatusBar,
} from 'react-native';
import { colors, spacing, borderRadius, shadows, fontSizes, fontWeights } from '../theme/theme';
import AssetCard from '../components/AssetCard';
import EmptyState from '../components/EmptyState';
import FeedbackBanner from '../components/FeedbackBanner';
import { useAsset } from '../context/AssetContext';
import { useDepreciationSettings } from '../context/DepreciationSettingsContext';
import { useSingleFlight } from '../utils/useAsyncGuards';
import { navigateWithCooldown } from '../utils/navigationThrottle';

const CATEGORIES = ['All', 'Furniture', 'Jewellery', 'Electronics', 'Appliances'];
const MAX_SEARCH_LENGTH = 100;

export default function MyAssetsScreen({ navigation, route }) {
  const paramCategory = route?.params?.category;
  const initialCategory = CATEGORIES.includes(paramCategory) ? paramCategory : 'All';
  const routeSuccessMessage =
    typeof route?.params?.successMessage === 'string' ? route.params.successMessage : '';

  return (
    <MyAssetsContent
      key={initialCategory}
      navigation={navigation}
      initialCategory={initialCategory}
      routeSuccessMessage={routeSuccessMessage}
      routeParams={route?.params}
    />
  );
}

function MyAssetsContent({
  navigation,
  initialCategory = 'All',
  routeSuccessMessage = '',
  routeParams,
}) {
  const {
    assets,
    isLoading,
    error,
    loadErrorKind,
    refreshAssets,
    clearError,
    resetUserAssets,
  } = useAsset();
  const { depreciationRates } = useDepreciationSettings();
  const { runExclusive, mountedRef } = useSingleFlight();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [isRetrying, setIsRetrying] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [dismissedParams, setDismissedParams] = useState(null);
  const [resetError, setResetError] = useState('');

  const addNavLockRef = useRef(0);
  const detailsNavLockRef = useRef(0);

  const successMessage =
    routeSuccessMessage && routeParams !== dismissedParams ? routeSuccessMessage : '';

  // Auto-hide success confirmations after a few seconds and clear the route param.
  useEffect(() => {
    if (!successMessage) return undefined;
    const timer = setTimeout(() => {
      setDismissedParams(routeParams);
      navigation.setParams?.({ successMessage: undefined });
    }, 5000);
    return () => clearTimeout(timer);
  }, [successMessage, routeParams, navigation]);

  const dismissSuccessMessage = () => {
    navigation.setParams?.({ successMessage: undefined });
  };

  const filteredAssets = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return assets.filter((asset) => {
      const matchesCategory = selectedCategory === 'All' || asset?.category === selectedCategory;

      if (!matchesCategory) return false;
      if (!normalizedQuery) return true;

      const name = String(asset?.assetName ?? '').toLowerCase();
      const brand = String(asset?.brand ?? '').toLowerCase();
      const serialNumber = String(asset?.serialNumber ?? '').toLowerCase();

      return (
        name.includes(normalizedQuery) ||
        brand.includes(normalizedQuery) ||
        serialNumber.includes(normalizedQuery)
      );
    });
  }, [assets, searchQuery, selectedCategory]);

  const hasActiveFilter = Boolean(searchQuery.trim()) || selectedCategory !== 'All';

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All');
  };

  const handleAddAsset = () => {
    navigateWithCooldown(addNavLockRef, navigation, 'AddAsset', undefined, 800);
  };

  const handleViewDetails = (asset) => {
    if (!asset?.id) return;
    navigateWithCooldown(
      detailsNavLockRef,
      navigation,
      'AssetDetails',
      { assetId: asset.id },
      800,
    );
  };

  const handleRetry = () =>
    runExclusive('retry-assets', async () => {
      setIsRetrying(true);
      setResetError('');
      try {
        await refreshAssets();
      } finally {
        if (mountedRef.current) setIsRetrying(false);
      }
    });

  const confirmResetInventory = () => {
    if (isResetting || isRetrying) return;
    Alert.alert(
      'Reset inventory to empty?',
      'We could not read your saved inventory file. Resetting replaces the unreadable data with an empty inventory for your account so you can add items again. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset Inventory',
          style: 'destructive',
          onPress: () => {
            runExclusive('reset-assets', async () => {
              setIsResetting(true);
              try {
                const result = await resetUserAssets();
                if (!mountedRef.current) return;
                if (result?.success) {
                  setResetError('');
                  Alert.alert('Inventory reset', 'You can now add your assets again.');
                } else {
                  setResetError(
                    result?.error || 'Could not reset inventory storage. Please try again.',
                  );
                }
              } finally {
                if (mountedRef.current) setIsResetting(false);
              }
            });
          },
        },
      ],
    );
  };

  const renderItem = ({ item }) => (
    <AssetCard
      asset={item}
      onViewDetails={() => handleViewDetails(item)}
      depreciationConfig={depreciationRates}
      style={styles.assetCard}
    />
  );

  const renderEmptyState = () => {
    if (isLoading) {
      return (
        <EmptyState
          loading
          loadingLabel="Loading your assets…"
          title="Loading inventory"
          message="Fetching your saved items from device storage."
        />
      );
    }

    if (loadErrorKind) {
      return (
        <EmptyState
          icon="⚠️"
          title="Inventory unavailable"
          message="We could not read your saved inventory, so your items are not shown right now. Tap Retry above to try loading them again — nothing has been overwritten."
          actionTitle="Retry Loading"
          onAction={handleRetry}
          actionLoading={isRetrying}
          secondaryActionTitle={loadErrorKind === 'corrupt' ? 'Reset Inventory' : undefined}
          onSecondaryAction={loadErrorKind === 'corrupt' ? confirmResetInventory : undefined}
          secondaryActionLoading={isResetting}
        />
      );
    }

    if (assets.length === 0) {
      return (
        <EmptyState
          icon="🏡"
          title="No assets registered yet"
          message="Your inventory is empty. Register your first belonging to start tracking its details, photos, and estimated value."
          actionTitle="Add Your First Asset"
          onAction={handleAddAsset}
        />
      );
    }

    return (
      <EmptyState
        icon="🔍"
        title="No matching assets"
        message={
          hasActiveFilter
            ? 'None of your items match the current search or category filter.'
            : 'No items to show.'
        }
        actionTitle="Clear search & filters"
        onAction={clearFilters}
      />
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
      <View style={styles.container}>
        <View style={styles.headerRow}>
          <Pressable
            style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Text style={styles.backText}>‹ Back</Text>
          </Pressable>
        </View>

        <Text style={styles.title}>My Assets</Text>
        <Text style={styles.subtitle}>Manage and track your registered household belongings.</Text>

        {successMessage ? (
          <FeedbackBanner
            type="success"
            title="Saved"
            message={successMessage}
            onDismiss={dismissSuccessMessage}
          />
        ) : null}

        {error ? (
          <FeedbackBanner
            type="error"
            title={loadErrorKind ? "Couldn't load your inventory" : "Couldn't save changes"}
            message={error}
            actionLabel="Retry"
            onAction={handleRetry}
            actionLoading={isRetrying || isResetting}
            secondaryActionLabel={loadErrorKind === 'corrupt' ? 'Reset Inventory' : undefined}
            onSecondaryAction={loadErrorKind === 'corrupt' ? confirmResetInventory : undefined}
            onDismiss={loadErrorKind ? undefined : clearError}
          />
        ) : null}

        {resetError ? (
          <FeedbackBanner
            type="error"
            message={resetError}
            onDismiss={() => setResetError('')}
          />
        ) : null}

        <View style={styles.searchContainer}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={(text) => setSearchQuery(text.slice(0, MAX_SEARCH_LENGTH))}
            placeholder="Search by name, brand, or serial..."
            placeholderTextColor={colors.mutedText}
            maxLength={MAX_SEARCH_LENGTH}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            clearButtonMode="while-editing"
            accessibilityLabel="Search assets"
          />
          {searchQuery ? (
            <Pressable
              onPress={() => setSearchQuery('')}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
            >
              <Text style={styles.clearSearchText}>✕</Text>
            </Pressable>
          ) : null}
        </View>

        <View style={styles.filterRow}>
          {CATEGORIES.map((category) => {
            const isActive = selectedCategory === category;
            return (
              <Pressable
                key={category}
                onPress={() => setSelectedCategory(category)}
                accessibilityRole="button"
                accessibilityState={{ selected: isActive }}
                accessibilityLabel={`Filter by ${category}`}
                style={({ pressed }) => [
                  styles.filterChip,
                  isActive && styles.filterChipActive,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={[styles.filterChipText, isActive && styles.filterChipTextActive]}>
                  {category}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.resultCount}>
          {isLoading
            ? 'Loading items…'
            : `${filteredAssets.length} ${filteredAssets.length === 1 ? 'item' : 'items'}${
                hasActiveFilter ? ` (filtered from ${assets.length})` : ''
              }`}
        </Text>

        <FlatList
          data={isLoading ? [] : filteredAssets}
          keyExtractor={(item, index) => String(item?.id ?? index)}
          renderItem={renderItem}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={renderEmptyState}
        />
      </View>

      <Pressable
        style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
        onPress={handleAddAsset}
        accessibilityRole="button"
        accessibilityLabel="Add a new asset"
      >
        <Text style={styles.fabIcon}>+</Text>
      </Pressable>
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
    paddingTop: spacing.sm,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  backButton: {
    alignSelf: 'flex-start',
    paddingVertical: spacing.xs,
    paddingRight: spacing.md,
  },
  backText: {
    fontSize: fontSizes.md,
    fontWeight: fontWeights.medium,
    color: colors.primary,
  },
  pressed: {
    opacity: 0.7,
  },
  title: {
    fontSize: fontSizes.xxl,
    fontWeight: fontWeights.bold,
    color: colors.text,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: fontSizes.sm,
    lineHeight: 20,
    color: colors.mutedText,
    marginBottom: spacing.md,
  },
  clearSearchText: {
    fontSize: fontSizes.sm,
    color: colors.mutedText,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xs,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    minHeight: 48,
    marginBottom: spacing.md,
  },
  searchIcon: {
    fontSize: 16,
    marginRight: spacing.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: fontSizes.md,
    color: colors.text,
    paddingVertical: spacing.sm,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: spacing.sm,
  },
  filterChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: borderRadius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: spacing.xs,
    marginBottom: spacing.xs,
  },
  filterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterChipText: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.medium,
    color: colors.mutedText,
  },
  filterChipTextActive: {
    color: colors.white,
    fontWeight: fontWeights.semibold,
  },
  resultCount: {
    fontSize: fontSizes.xs,
    color: colors.mutedText,
    marginBottom: spacing.sm,
  },
  listContent: {
    paddingBottom: 100,
    flexGrow: 1,
  },
  assetCard: {
    marginBottom: spacing.md,
  },
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.xl,
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.lg,
  },
  fabPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.96 }],
  },
  fabIcon: {
    fontSize: 32,
    lineHeight: 36,
    color: colors.white,
    fontWeight: fontWeights.medium,
    marginTop: -2,
  },
});
