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
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors, spacing, borderRadius, shadows, fontSizes, fontWeights } from '../theme/theme';
import AppTextInput from '../components/AppTextInput';
import AppButton from '../components/AppButton';
import { sampleAssets } from '../utils/sampleAssets';

const ASSETS_STORAGE_KEY = '@homeinventory/assets';
const CATEGORIES = ['Furniture', 'Jewellery', 'Electronics', 'Appliances'];
const CONDITIONS = ['New', 'Excellent', 'Good', 'Fair', 'Poor'];

const INITIAL_FORM = {
  assetName: '',
  category: '',
  brand: '',
  model: '',
  serialNumber: '',
  purchasePrice: '',
  purchaseDate: '',
  condition: '',
  description: '',
};

const loadStoredAssets = async () => {
  try {
    const rawAssets = await AsyncStorage.getItem(ASSETS_STORAGE_KEY);
    if (!rawAssets) return sampleAssets;
    const parsed = JSON.parse(rawAssets);
    return Array.isArray(parsed) ? parsed : sampleAssets;
  } catch {
    return sampleAssets;
  }
};

const createAssetId = () => `asset-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export default function AddAssetScreen({ navigation }) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [isSaving, setIsSaving] = useState(false);

  const brandRef = useRef(null);
  const modelRef = useRef(null);
  const serialRef = useRef(null);
  const priceRef = useRef(null);
  const dateRef = useRef(null);
  const descriptionRef = useRef(null);

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const validate = () => {
    const nextErrors = {};

    if (!form.assetName.trim()) nextErrors.assetName = 'Asset name is required';
    if (!form.category) nextErrors.category = 'Please select a category';

    if (form.purchasePrice.trim()) {
      const price = Number(form.purchasePrice);
      if (!Number.isFinite(price) || price < 0) {
        nextErrors.purchasePrice = 'Enter a valid purchase price';
      }
    }

    if (form.purchaseDate.trim()) {
      const isValidDate = /^\d{4}-\d{2}-\d{2}$/.test(form.purchaseDate.trim());
      const parsed = new Date(form.purchaseDate.trim());
      if (!isValidDate || Number.isNaN(parsed.getTime())) {
        nextErrors.purchaseDate = 'Use YYYY-MM-DD format';
      }
    }

    return nextErrors;
  };

  const handleSave = async () => {
    const nextErrors = validate();
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    Keyboard.dismiss();
    setIsSaving(true);

    const newAsset = {
      id: createAssetId(),
      assetName: form.assetName.trim(),
      category: form.category,
      brand: form.brand.trim(),
      model: form.model.trim(),
      serialNumber: form.serialNumber.trim(),
      purchasePrice: form.purchasePrice.trim() ? Number(form.purchasePrice) : 0,
      purchaseDate: form.purchaseDate.trim(),
      condition: form.condition,
      description: form.description.trim(),
      imageUri: '',
      createdAt: new Date().toISOString(),
    };

    try {
      const existingAssets = await loadStoredAssets();
      const updatedAssets = [newAsset, ...existingAssets];
      await AsyncStorage.setItem(ASSETS_STORAGE_KEY, JSON.stringify(updatedAssets));
      console.log('Asset saved:', newAsset);
      navigation.goBack();
    } catch (error) {
      console.error('Failed to save asset:', error);
      setErrors({ form: 'Could not save the asset. Please try again.' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    Keyboard.dismiss();
    navigation.goBack();
  };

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
            onPress={handleCancel}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Text style={styles.backText}>‹ Back</Text>
          </Pressable>

          <View style={styles.header}>
            <Text style={styles.title}>Add Asset</Text>
            <Text style={styles.subtitle}>
              Register a household belonging to keep track of its value and details.
            </Text>
          </View>

          <View style={styles.card}>
            <AppTextInput
              label="Asset name *"
              value={form.assetName}
              onChangeText={(value) => updateField('assetName', value)}
              placeholder="e.g. Living Room Sofa"
              autoCapitalize="words"
              returnKeyType="next"
              onSubmitEditing={() => brandRef.current?.focus()}
              error={errors.assetName}
            />

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Category *</Text>
              <View style={styles.chipRow}>
                {CATEGORIES.map((category) => {
                  const isSelected = form.category === category;
                  return (
                    <Pressable
                      key={category}
                      onPress={() => updateField('category', category)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      accessibilityLabel={`Select ${category} category`}
                      style={({ pressed }) => [
                        styles.chip,
                        isSelected && styles.chipSelected,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>
                        {category}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              {errors.category ? <Text style={styles.errorText}>{errors.category}</Text> : null}
            </View>

            <AppTextInput
              ref={brandRef}
              label="Brand"
              value={form.brand}
              onChangeText={(value) => updateField('brand', value)}
              placeholder="e.g. Samsung"
              autoCapitalize="words"
              returnKeyType="next"
              onSubmitEditing={() => modelRef.current?.focus()}
            />

            <AppTextInput
              ref={modelRef}
              label="Model"
              value={form.model}
              onChangeText={(value) => updateField('model', value)}
              placeholder="e.g. RF28T5001SR"
              autoCapitalize="characters"
              returnKeyType="next"
              onSubmitEditing={() => serialRef.current?.focus()}
            />

            <AppTextInput
              ref={serialRef}
              label="Serial number"
              value={form.serialNumber}
              onChangeText={(value) => updateField('serialNumber', value)}
              placeholder="e.g. SN-123456"
              autoCapitalize="characters"
              autoCorrect={false}
              returnKeyType="next"
              onSubmitEditing={() => priceRef.current?.focus()}
            />

            <AppTextInput
              ref={priceRef}
              label="Purchase price"
              value={form.purchasePrice}
              onChangeText={(value) => updateField('purchasePrice', value)}
              placeholder="e.g. 1299.99"
              keyboardType="decimal-pad"
              returnKeyType="next"
              onSubmitEditing={() => dateRef.current?.focus()}
              error={errors.purchasePrice}
            />

            <AppTextInput
              ref={dateRef}
              label="Purchase date"
              value={form.purchaseDate}
              onChangeText={(value) => updateField('purchaseDate', value)}
              placeholder="YYYY-MM-DD"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="next"
              onSubmitEditing={() => descriptionRef.current?.focus()}
              error={errors.purchaseDate}
            />

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Condition</Text>
              <View style={styles.chipRow}>
                {CONDITIONS.map((condition) => {
                  const isSelected = form.condition === condition;
                  return (
                    <Pressable
                      key={condition}
                      onPress={() => updateField('condition', condition)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      accessibilityLabel={`Select ${condition} condition`}
                      style={({ pressed }) => [
                        styles.chip,
                        isSelected && styles.chipSelected,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>
                        {condition}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <AppTextInput
              ref={descriptionRef}
              label="Description"
              value={form.description}
              onChangeText={(value) => updateField('description', value)}
              placeholder="Add notes about this item (location, color, size, etc.)"
              multiline
              textAlignVertical="top"
              returnKeyType="default"
              containerStyle={styles.descriptionContainer}
              style={styles.descriptionInput}
            />

            {errors.form ? <Text style={styles.formError}>{errors.form}</Text> : null}

            <AppButton
              title={isSaving ? 'Saving...' : 'Save Asset'}
              onPress={handleSave}
              disabled={isSaving}
            />

            <AppButton
              title="Cancel"
              variant="secondary"
              onPress={handleCancel}
              style={styles.cancelButton}
              disabled={isSaving}
            />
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
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
  },
  backButton: {
    alignSelf: 'flex-start',
    paddingVertical: spacing.xs,
    paddingRight: spacing.md,
    marginBottom: spacing.sm,
  },
  backText: {
    fontSize: fontSizes.md,
    fontWeight: fontWeights.medium,
    color: colors.primary,
  },
  pressed: {
    opacity: 0.7,
  },
  header: {
    marginBottom: spacing.lg,
  },
  title: {
    fontSize: fontSizes.xxl,
    lineHeight: 34,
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
  fieldGroup: {
    marginBottom: spacing.lg,
  },
  label: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.semibold,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: borderRadius.pill,
    backgroundColor: colors.background,
    borderWidth: 1.5,
    borderColor: colors.border,
    marginRight: spacing.xs,
    marginBottom: spacing.xs,
  },
  chipSelected: {
    backgroundColor: colors.primaryLight,
    borderColor: colors.primary,
  },
  chipText: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.medium,
    color: colors.mutedText,
  },
  chipTextSelected: {
    color: colors.primary,
    fontWeight: fontWeights.semibold,
  },
  descriptionContainer: {
    marginBottom: spacing.md,
  },
  descriptionInput: {
    minHeight: 110,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  errorText: {
    marginTop: spacing.xs,
    fontSize: fontSizes.xs,
    color: colors.danger,
  },
  formError: {
    marginBottom: spacing.md,
    fontSize: fontSizes.sm,
    color: colors.danger,
    textAlign: 'center',
  },
  cancelButton: {
    marginTop: spacing.sm,
  },
});
