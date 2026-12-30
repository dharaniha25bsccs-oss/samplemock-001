import React, { useRef, useState } from 'react';
import {
  SafeAreaView,
  KeyboardAvoidingView,
  ScrollView,
  View,
  Text,
  Image,
  Pressable,
  Alert,
  StyleSheet,
  StatusBar,
  Keyboard,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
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
  imageUri: '',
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

  const showImagePickerOptions = () => {
    Keyboard.dismiss();
    const options = [
      { text: 'Take Photo', onPress: takePhoto },
      { text: 'Choose from Gallery', onPress: pickFromGallery },
    ];
    if (form.imageUri) {
      options.push({ text: 'Remove Photo', style: 'destructive', onPress: removeImage });
    }
    options.push({ text: 'Cancel', style: 'cancel' });
    Alert.alert(form.imageUri ? 'Update Photo' : 'Add Photo', 'Photograph your asset or choose an image from your gallery.', options);
  };

  const takePhoto = async () => {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Camera permission needed', 'Allow camera access to photograph your asset.');
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.7,
      });

      if (!result.canceled && result.assets?.length) {
        updateField('imageUri', result.assets[0].uri);
      }
    } catch (error) {
      console.error('Camera error:', error);
      Alert.alert('Camera unavailable', 'Could not open the camera on this device.');
    }
  };

  const pickFromGallery = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Photo library permission needed', 'Allow photo library access to select an image.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.7,
      });

      if (!result.canceled && result.assets?.length) {
        updateField('imageUri', result.assets[0].uri);
      }
    } catch (error) {
      console.error('Image picker error:', error);
      Alert.alert('Could not open gallery', 'Please try again.');
    }
  };

  const removeImage = () => {
    updateField('imageUri', '');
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
      imageUri: form.imageUri,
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
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Asset photo</Text>
              {form.imageUri ? (
                <View style={styles.photoPreviewWrap}>
                  <Image source={{ uri: form.imageUri }} style={styles.photoPreview} resizeMode="cover" />
                  <View style={styles.photoActions}>
                    <Pressable
                      onPress={takePhoto}
                      accessibilityRole="button"
                      accessibilityLabel="Retake photo"
                      style={({ pressed }) => [styles.photoActionButton, pressed && styles.pressed]}
                    >
                      <Text style={styles.photoActionText}>Retake</Text>
                    </Pressable>
                    <Pressable
                      onPress={pickFromGallery}
                      accessibilityRole="button"
                      accessibilityLabel="Replace photo from gallery"
                      style={({ pressed }) => [styles.photoActionButton, pressed && styles.pressed]}
                    >
                      <Text style={styles.photoActionText}>Replace</Text>
                    </Pressable>
                    <Pressable
                      onPress={removeImage}
                      accessibilityRole="button"
                      accessibilityLabel="Remove photo"
                      style={({ pressed }) => [styles.photoActionButton, styles.photoRemoveButton, pressed && styles.pressed]}
                    >
                      <Text style={[styles.photoActionText, styles.photoRemoveText]}>Remove</Text>
                    </Pressable>
                  </View>
                </View>
              ) : (
                <Pressable
                  onPress={showImagePickerOptions}
                  accessibilityRole="button"
                  accessibilityLabel="Add asset photo"
                  style={({ pressed }) => [styles.photoPlaceholder, pressed && styles.pressed]}
                >
                  <Text style={styles.photoPlaceholderIcon}>📷</Text>
                  <Text style={styles.photoPlaceholderTitle}>Add a photo</Text>
                  <Text style={styles.photoPlaceholderHint}>
                    Photograph furniture, jewellery, electronics or appliances, or choose from your gallery.
                  </Text>
                </Pressable>
              )}
            </View>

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
  photoPreviewWrap: {
    borderRadius: borderRadius.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  photoPreview: {
    width: '100%',
    height: 220,
    backgroundColor: '#EDF2EF',
  },
  photoActions: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.card,
  },
  photoActionButton: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
    borderRightWidth: 1,
    borderRightColor: colors.border,
  },
  photoRemoveButton: {
    borderRightWidth: 0,
  },
  photoActionText: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.semibold,
    color: colors.primary,
  },
  photoRemoveText: {
    color: colors.danger,
  },
  photoPlaceholder: {
    minHeight: 180,
    borderRadius: borderRadius.md,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#BFD8CC',
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  photoPlaceholderIcon: {
    fontSize: 30,
    marginBottom: spacing.xs,
  },
  photoPlaceholderTitle: {
    fontSize: fontSizes.md,
    fontWeight: fontWeights.semibold,
    color: colors.primary,
    marginBottom: spacing.xs,
  },
  photoPlaceholderHint: {
    fontSize: fontSizes.sm,
    lineHeight: 20,
    color: colors.mutedText,
    textAlign: 'center',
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
