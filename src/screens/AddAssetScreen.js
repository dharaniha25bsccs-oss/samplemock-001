import React, { useRef, useState } from 'react';
import {
  SafeAreaView,
  KeyboardAvoidingView,
  ScrollView,
  View,
  Text,
  Pressable,
  Alert,
  Linking,
  StyleSheet,
  StatusBar,
  Keyboard,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { colors, spacing, borderRadius, shadows, fontSizes, fontWeights } from '../theme/theme';
import AppTextInput from '../components/AppTextInput';
import AppButton from '../components/AppButton';
import AssetImage from '../components/AssetImage';
import EmptyState from '../components/EmptyState';
import FeedbackBanner from '../components/FeedbackBanner';
import { useAsset } from '../context/AssetContext';
import { validateAssetForm, FIELD_LIMITS } from '../utils/validation';
import { useMountedRef } from '../utils/useAsyncGuards';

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

const asText = (value) => (value === null || value === undefined ? '' : String(value));

const toFormValues = (asset) => ({
  assetName: asText(asset?.assetName),
  category: asText(asset?.category),
  brand: asText(asset?.brand),
  model: asText(asset?.model),
  serialNumber: asText(asset?.serialNumber),
  purchasePrice:
    asset?.purchasePrice !== undefined &&
    asset?.purchasePrice !== null &&
    typeof asset.purchasePrice !== 'boolean'
      ? String(asset.purchasePrice)
      : '',
  purchaseDate: asText(asset?.purchaseDate),
  condition: asText(asset?.condition),
  description: asText(asset?.description),
  imageUri: asText(asset?.imageUri || asset?.image),
});

const openDeviceSettings = () => {
  Linking.openSettings().catch(() => {
    Alert.alert(
      'Could not open Settings',
      'Please open your device Settings app and enable permissions for HomeInventory.',
    );
  });
};

export default function AddAssetScreen({ navigation, route }) {
  const { isLoading, getAssetById, loadErrorKind, error, refreshAssets } = useAsset();
  const [isRetrying, setIsRetrying] = useState(false);
  const mountedRef = useMountedRef();

  const editingAssetId = route?.params?.assetId ? String(route.params.assetId) : null;
  const isEditing = Boolean(editingAssetId);
  const existingAsset = isEditing ? getAssetById(editingAssetId) : null;

  const handleGoToMyAssets = () => {
    navigation.navigate('MyAssets');
  };

  const handleRetry = async () => {
    if (isRetrying) return;
    setIsRetrying(true);
    try {
      await refreshAssets();
    } finally {
      if (mountedRef.current) setIsRetrying(false);
    }
  };

  // In edit mode, never mount the form before inventory has loaded: otherwise it would
  // initialize once with an empty form or a "not found" error on a cached fast load.
  if (isEditing && isLoading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
        <View style={styles.stateContainer}>
          <EmptyState
            loading
            loadingLabel="Loading asset details…"
            title="Loading asset"
            message="Please wait while we load this item's saved details."
          />
          <AppButton
            title="Cancel"
            variant="secondary"
            onPress={() => navigation.goBack()}
          />
        </View>
      </SafeAreaView>
    );
  }

  if (isEditing && !existingAsset) {
    const unavailable = Boolean(loadErrorKind);
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
        <View style={styles.stateContainer}>
          <EmptyState
            icon={unavailable ? '⚠️' : '📦'}
            title={unavailable ? 'Inventory unavailable' : 'Asset not found'}
            message={
              unavailable
                ? error ||
                  'We could not load your saved inventory from storage. Tap Retry to try loading this asset again.'
                : 'This asset may have been deleted or no longer exists in your inventory. Nothing was changed.'
            }
            actionTitle={unavailable ? 'Retry' : 'Go to My Assets'}
            onAction={unavailable ? handleRetry : handleGoToMyAssets}
            actionLoading={isRetrying}
            secondaryActionTitle={unavailable ? 'Go to My Assets' : undefined}
            onSecondaryAction={unavailable ? handleGoToMyAssets : undefined}
            secondaryActionLoading={isRetrying}
          />
          <AppButton
            title="Go Back"
            variant="secondary"
            onPress={() => navigation.goBack()}
            style={styles.cancelButton}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <AddAssetForm
      key={editingAssetId || 'new'}
      navigation={navigation}
      isEditing={isEditing}
      editingAssetId={editingAssetId}
      initialAsset={existingAsset}
    />
  );
}

function AddAssetForm({ navigation, isEditing, editingAssetId, initialAsset }) {
  const {
    addAsset,
    updateAsset,
    getAssetById,
    canModifyAssets,
    error: storageError,
    clearError,
  } = useAsset();

  const [form, setForm] = useState(() =>
    initialAsset ? toFormValues(initialAsset) : INITIAL_FORM,
  );
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isPickingImage, setIsPickingImage] = useState(false);

  const brandRef = useRef(null);
  const modelRef = useRef(null);
  const serialRef = useRef(null);
  const priceRef = useRef(null);
  const dateRef = useRef(null);
  const descriptionRef = useRef(null);
  const saveLockRef = useRef(false);
  const pickerLockRef = useRef(false);
  const mountedRef = useMountedRef();

  const updateField = (field, value) => {
    const limit = FIELD_LIMITS[field];
    const nextValue = typeof value === 'string' && limit ? value.slice(0, limit) : value;
    setForm((prev) => ({ ...prev, [field]: nextValue }));
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const dismissBanner = () => {
    setFormError('');
    clearError();
  };

  const showImagePickerOptions = () => {
    if (isSaving || isPickingImage || pickerLockRef.current) return;
    Keyboard.dismiss();
    const options = [
      { text: 'Take Photo', onPress: takePhoto },
      { text: 'Choose from Gallery', onPress: pickFromGallery },
    ];
    if (form.imageUri) {
      options.push({ text: 'Remove Photo', style: 'destructive', onPress: removeImage });
    }
    options.push({ text: 'Cancel', style: 'cancel' });
    Alert.alert(
      form.imageUri ? 'Update Photo' : 'Add Photo',
      'Photograph your asset or choose an image from your gallery. Photos are optional.',
      options,
    );
  };

  const takePhoto = async () => {
    if (pickerLockRef.current || saveLockRef.current) return;
    pickerLockRef.current = true;
    setIsPickingImage(true);
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!mountedRef.current) return;
      if (!permission?.granted) {
        Alert.alert(
          'Camera permission needed',
          'Camera access is turned off. Enable camera access in Settings to take a photo, or choose an image from your gallery instead.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: openDeviceSettings },
          ],
        );
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.7,
      });

      const uri = result?.assets?.[0]?.uri;
      if (!result?.canceled && typeof uri === 'string' && uri.trim()) {
        updateField('imageUri', uri.trim());
      }
    } catch (error) {
      console.error('Camera error:', error);
      if (mountedRef.current) {
        Alert.alert(
          'Camera unavailable',
          'Could not open the camera on this device. You can still save the asset without a photo or choose one from your gallery.',
        );
      }
    } finally {
      pickerLockRef.current = false;
      if (mountedRef.current) setIsPickingImage(false);
    }
  };

  const pickFromGallery = async () => {
    if (pickerLockRef.current || saveLockRef.current) return;
    pickerLockRef.current = true;
    setIsPickingImage(true);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!mountedRef.current) return;
      if (!permission?.granted) {
        Alert.alert(
          'Photo library permission needed',
          'Photo library access is turned off. Enable photo access in Settings to pick an image.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: openDeviceSettings },
          ],
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.7,
      });

      const uri = result?.assets?.[0]?.uri;
      if (!result?.canceled && typeof uri === 'string' && uri.trim()) {
        updateField('imageUri', uri.trim());
      }
    } catch (error) {
      console.error('Image picker error:', error);
      if (mountedRef.current) {
        Alert.alert('Could not open gallery', 'Please try again, or save without a photo.');
      }
    } finally {
      pickerLockRef.current = false;
      if (mountedRef.current) setIsPickingImage(false);
    }
  };

  const removeImage = () => {
    if (isSaving) return;
    updateField('imageUri', '');
  };

  const handleSave = async () => {
    if (saveLockRef.current || isSaving) return;

    if (!canModifyAssets) {
      setFormError(
        'Your inventory is still loading or could not be read from storage. Please open My Assets, tap Retry, and try again.',
      );
      return;
    }

    const { errors: nextErrors, isValid } = validateAssetForm(form);
    if (!isValid) {
      setErrors(nextErrors);
      setFormError('Please fix the highlighted fields before saving.');
      return;
    }

    if (isEditing && !getAssetById(editingAssetId)) {
      setFormError('This asset no longer exists in your inventory. Please go back to My Assets.');
      return;
    }

    saveLockRef.current = true;
    Keyboard.dismiss();
    setIsSaving(true);
    setErrors({});
    setFormError('');
    clearError();

    const assetFields = {
      assetName: asText(form.assetName).trim(),
      category: asText(form.category).trim(),
      brand: asText(form.brand).trim(),
      model: asText(form.model).trim(),
      serialNumber: asText(form.serialNumber).trim(),
      purchasePrice: Number(asText(form.purchasePrice).trim().replace(/,/g, '')),
      purchaseDate: asText(form.purchaseDate).trim(),
      condition: asText(form.condition).trim(),
      description: asText(form.description).trim(),
      imageUri: asText(form.imageUri).trim(),
    };

    try {
      const result = isEditing
        ? await updateAsset(editingAssetId, assetFields)
        : await addAsset(assetFields);

      if (!mountedRef.current) return;

      if (result?.success) {
        if (isEditing) {
          if (typeof navigation.popTo === 'function') {
            navigation.popTo('AssetDetails', {
              assetId: editingAssetId,
              successMessage: 'Changes saved successfully.',
            });
          } else {
            navigation.goBack();
          }
        } else if (typeof navigation.popTo === 'function') {
          navigation.popTo('MyAssets', {
            successMessage: 'Asset added to your inventory.',
          });
        } else {
          navigation.navigate('MyAssets', {
            successMessage: 'Asset added to your inventory.',
          });
        }
      } else {
        setFormError(
          result?.error ||
            'Could not save the asset to device storage. Please check storage space and try again.',
        );
      }
    } catch (saveError) {
      console.error('Unexpected save asset error:', saveError);
      if (mountedRef.current) {
        setFormError('Something went wrong while saving. Please try again.');
      }
    } finally {
      saveLockRef.current = false;
      if (mountedRef.current) setIsSaving(false);
    }
  };

  const handleCancel = () => {
    if (isSaving) return;
    Keyboard.dismiss();
    navigation.goBack();
  };

  const photoButtonsDisabled = isSaving || isPickingImage;
  const bannerMessage = formError || storageError || '';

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
            disabled={isSaving}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Text style={styles.backText}>‹ Back</Text>
          </Pressable>

          <View style={styles.header}>
            <Text style={styles.title}>{isEditing ? 'Edit Asset' : 'Add Asset'}</Text>
            <Text style={styles.subtitle}>
              {isEditing
                ? 'Update the details of this household belonging.'
                : 'Register a household belonging to keep track of its value and details.'}
            </Text>
          </View>

          {!canModifyAssets ? (
            <FeedbackBanner
              type="info"
              message="Preparing your inventory for saving — please wait a moment before tapping Save."
            />
          ) : null}

          <View style={styles.card}>
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Asset photo (optional)</Text>
              {form.imageUri ? (
                <View style={styles.photoPreviewWrap}>
                  <AssetImage
                    uri={form.imageUri}
                    style={styles.photoPreview}
                    placeholderText="Photo preview"
                    brokenText="Photo could not be loaded — you can retake, replace, or remove it"
                  />
                  <View style={styles.photoActions}>
                    <Pressable
                      onPress={takePhoto}
                      disabled={photoButtonsDisabled}
                      accessibilityRole="button"
                      accessibilityState={{ disabled: photoButtonsDisabled }}
                      accessibilityLabel="Retake photo"
                      style={({ pressed }) => [
                        styles.photoActionButton,
                        pressed && !photoButtonsDisabled && styles.pressed,
                        photoButtonsDisabled && styles.disabledOpacity,
                      ]}
                    >
                      <Text style={styles.photoActionText}>Retake</Text>
                    </Pressable>
                    <Pressable
                      onPress={pickFromGallery}
                      disabled={photoButtonsDisabled}
                      accessibilityRole="button"
                      accessibilityState={{ disabled: photoButtonsDisabled }}
                      accessibilityLabel="Replace photo from gallery"
                      style={({ pressed }) => [
                        styles.photoActionButton,
                        pressed && !photoButtonsDisabled && styles.pressed,
                        photoButtonsDisabled && styles.disabledOpacity,
                      ]}
                    >
                      <Text style={styles.photoActionText}>Replace</Text>
                    </Pressable>
                    <Pressable
                      onPress={removeImage}
                      disabled={photoButtonsDisabled}
                      accessibilityRole="button"
                      accessibilityState={{ disabled: photoButtonsDisabled }}
                      accessibilityLabel="Remove photo"
                      style={({ pressed }) => [
                        styles.photoActionButton,
                        styles.photoRemoveButton,
                        pressed && !photoButtonsDisabled && styles.pressed,
                        photoButtonsDisabled && styles.disabledOpacity,
                      ]}
                    >
                      <Text style={[styles.photoActionText, styles.photoRemoveText]}>Remove</Text>
                    </Pressable>
                  </View>
                </View>
              ) : (
                <Pressable
                  onPress={showImagePickerOptions}
                  disabled={photoButtonsDisabled}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: photoButtonsDisabled, busy: isPickingImage }}
                  accessibilityLabel="Add asset photo"
                  style={({ pressed }) => [
                    styles.photoPlaceholder,
                    pressed && !photoButtonsDisabled && styles.pressed,
                  ]}
                >
                  <Text style={styles.photoPlaceholderIcon}>📷</Text>
                  <Text style={styles.photoPlaceholderTitle}>
                    {isPickingImage ? 'Opening photo options…' : 'Add a photo'}
                  </Text>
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
              maxLength={FIELD_LIMITS.assetName}
              autoCapitalize="words"
              returnKeyType="next"
              onSubmitEditing={() => brandRef.current?.focus()}
              error={errors.assetName}
              editable={!isSaving}
            />

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Category *</Text>
              <View style={styles.chipRow}>
                {CATEGORIES.map((category) => {
                  const isSelected = form.category === category;
                  return (
                    <Pressable
                      key={category}
                      onPress={() => !isSaving && updateField('category', category)}
                      disabled={isSaving}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected, disabled: isSaving }}
                      accessibilityLabel={`Select ${category} category`}
                      style={({ pressed }) => [
                        styles.chip,
                        isSelected && styles.chipSelected,
                        pressed && !isSaving && styles.pressed,
                      ]}
                    >
                      <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>
                        {category}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              {errors.category ? (
                <Text style={styles.errorText} accessibilityLiveRegion="polite">
                  {errors.category}
                </Text>
              ) : null}
            </View>

            <AppTextInput
              ref={brandRef}
              label="Brand"
              value={form.brand}
              onChangeText={(value) => updateField('brand', value)}
              placeholder="e.g. Samsung"
              maxLength={FIELD_LIMITS.brand}
              autoCapitalize="words"
              returnKeyType="next"
              onSubmitEditing={() => modelRef.current?.focus()}
              error={errors.brand}
              editable={!isSaving}
            />

            <AppTextInput
              ref={modelRef}
              label="Model"
              value={form.model}
              onChangeText={(value) => updateField('model', value)}
              placeholder="e.g. RF28T5001SR"
              maxLength={FIELD_LIMITS.model}
              autoCapitalize="characters"
              returnKeyType="next"
              onSubmitEditing={() => serialRef.current?.focus()}
              error={errors.model}
              editable={!isSaving}
            />

            <AppTextInput
              ref={serialRef}
              label="Serial number"
              value={form.serialNumber}
              onChangeText={(value) => updateField('serialNumber', value)}
              placeholder="e.g. SN-123456"
              maxLength={FIELD_LIMITS.serialNumber}
              autoCapitalize="characters"
              autoCorrect={false}
              returnKeyType="next"
              onSubmitEditing={() => priceRef.current?.focus()}
              error={errors.serialNumber}
              editable={!isSaving}
            />

            <AppTextInput
              ref={priceRef}
              label="Purchase price *"
              value={form.purchasePrice}
              onChangeText={(value) => updateField('purchasePrice', value)}
              placeholder="e.g. 1299.99"
              helperText="Amount greater than 0 (up to 2 decimal places)"
              maxLength={16}
              keyboardType="decimal-pad"
              returnKeyType="next"
              onSubmitEditing={() => dateRef.current?.focus()}
              error={errors.purchasePrice}
              editable={!isSaving}
            />

            <AppTextInput
              ref={dateRef}
              label="Purchase date (optional)"
              value={form.purchaseDate}
              onChangeText={(value) => updateField('purchaseDate', value)}
              placeholder="YYYY-MM-DD"
              helperText="Leave blank if unknown — cannot be in the future"
              maxLength={10}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="next"
              onSubmitEditing={() => descriptionRef.current?.focus()}
              error={errors.purchaseDate}
              editable={!isSaving}
            />

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Condition</Text>
              <View style={styles.chipRow}>
                {CONDITIONS.map((condition) => {
                  const isSelected = form.condition === condition;
                  return (
                    <Pressable
                      key={condition}
                      onPress={() => !isSaving && updateField('condition', condition)}
                      disabled={isSaving}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected, disabled: isSaving }}
                      accessibilityLabel={`Select ${condition} condition`}
                      style={({ pressed }) => [
                        styles.chip,
                        isSelected && styles.chipSelected,
                        pressed && !isSaving && styles.pressed,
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
              maxLength={FIELD_LIMITS.description}
              helperText={`${form.description.length}/${FIELD_LIMITS.description} characters`}
              multiline
              textAlignVertical="top"
              returnKeyType="default"
              containerStyle={styles.descriptionContainer}
              style={styles.descriptionInput}
              error={errors.description}
              editable={!isSaving}
            />

            {bannerMessage ? (
              <FeedbackBanner
                type="error"
                title={isEditing ? 'Could not save changes' : 'Could not add asset'}
                message={bannerMessage}
                onDismiss={dismissBanner}
              />
            ) : null}

            <AppButton
              title={isEditing ? 'Save Changes' : 'Save Asset'}
              onPress={handleSave}
              loading={isSaving}
              loadingTitle="Saving…"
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
  stateContainer: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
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
  disabledOpacity: {
    opacity: 0.5,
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
  cancelButton: {
    marginTop: spacing.sm,
  },
});
