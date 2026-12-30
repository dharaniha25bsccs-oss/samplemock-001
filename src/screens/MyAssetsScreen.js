import React, { useMemo, useState } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  TextInput,
  FlatList,
  Pressable,
  StyleSheet,
  StatusBar,
} from 'react-native';
import { colors, spacing, borderRadius, shadows, fontSizes, fontWeights } from '../theme/theme';
import AssetCard from '../components/AssetCard';
import { useAsset } from '../context/AssetContext';
import { useDepreciationSettings } from '../context/DepreciationSettingsContext';

const CATEGORIES = ['All', 'Furniture', 'Jewellery', 'Electronics', 'Appliances'];

export default function MyAssetsScreen({ navigation, route }) {
  const paramCategory = route?.params?.category;
  const initialCategory = CATEGORIES.includes(paramCategory) ? paramCategory : 'All';

  return (
    <MyAssetsContent
      key={initialCategory}
      navigation={navigation}
      initialCategory={initialCategory}
    />
  );
}

function MyAssetsContent({ navigation, initialCategory = 'All' }) {
  const { assets, isLoading, error, refreshAssets, clearError } = useAsset();
  const { depreciationRates } = useDepreciationSettings();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);

  const filteredAssets = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return assets.filter((asset) => {
      const matchesCategory = selectedCategory === 'All' || asset.category === selectedCategory;

      if (!matchesCategory) return false;
      if (!normalizedQuery) return true;

      const name = (asset.assetName || '').toLowerCase();
      const brand = (asset.brand || '').toLowerCase();
      const serialNumber = (asset.serialNumber || '').toLowerCase();

      return (
        name.includes(normalizedQuery) ||
        brand.includes(normalizedQuery) ||
        serialNumber.includes(normalizedQuery)
      );
    });
  }, [assets, searchQuery, selectedCategory]);

  const handleViewDetails = (asset) => {
    if (!asset?.id) return;
    navigation.navigate('AssetDetails', { assetId: asset.id });
  };

  const renderItem = ({ item }) => (
    <AssetCard
      asset={item}
      onViewDetails={() => handleViewDetails(item)}
      depreciationConfig={depreciationRates}
      style={styles.assetCard}
    />
  );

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

        {error ? (
          <View style={styles.errorBanner} accessibilityRole="alert">
            <Text style={styles.errorBannerText}>{error}</Text>
            <View style={styles.errorBannerActions}>
              <Pressable
                onPress={() => refreshAssets()}
                accessibilityRole="button"
                style={({ pressed }) => [styles.errorBannerButton, pressed && styles.pressed]}
              >
                <Text style={styles.errorBannerButtonText}>Retry</Text>
              </Pressable>
              <Pressable
                onPress={clearError}
                accessibilityRole="button"
                style={({ pressed }) => [styles.errorBannerButton, pressed && styles.pressed]}
              >
                <Text style={styles.errorBannerButtonText}>Dismiss</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        <View style={styles.searchContainer}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search by name, brand, or serial..."
            placeholderTextColor={colors.mutedText}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            clearButtonMode="while-editing"
            accessibilityLabel="Search assets"
          />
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
          {filteredAssets.length} {filteredAssets.length === 1 ? 'item' : 'items'}
        </Text>

        <FlatList
          data={filteredAssets}
          keyExtractor={(item, index) => String(item.id ?? index)}
          renderItem={renderItem}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>
                {isLoading ? 'Loading assets...' : 'No assets found'}
              </Text>
              {!isLoading ? (
                <Text style={styles.emptyText}>
                  {searchQuery.trim() || selectedCategory !== 'All'
                    ? 'Try a different search or category filter.'
                    : 'Tap the + button to add your first asset.'}
                </Text>
              ) : null}
            </View>
          }
        />
      </View>

      <Pressable
        style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
        onPress={() => navigation.navigate('AddAsset')}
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
  errorBanner: {
    backgroundColor: '#FDECEC',
    borderWidth: 1,
    borderColor: '#F5B5B5',
    borderRadius: borderRadius.md,
    padding: spacing.sm,
    marginBottom: spacing.md,
  },
  errorBannerText: {
    fontSize: fontSizes.sm,
    lineHeight: 20,
    color: colors.danger,
  },
  errorBannerActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: spacing.xs,
  },
  errorBannerButton: {
    paddingVertical: 4,
    paddingHorizontal: spacing.sm,
    marginLeft: spacing.xs,
  },
  errorBannerButtonText: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.semibold,
    color: colors.danger,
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
  },
  assetCard: {
    marginBottom: spacing.md,
  },
  emptyState: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    marginTop: spacing.lg,
    ...shadows.sm,
  },
  emptyTitle: {
    fontSize: fontSizes.lg,
    fontWeight: fontWeights.semibold,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  emptyText: {
    fontSize: fontSizes.sm,
    lineHeight: 20,
    color: colors.mutedText,
    textAlign: 'center',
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
