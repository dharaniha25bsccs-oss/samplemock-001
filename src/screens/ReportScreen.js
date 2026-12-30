import React, { useMemo, useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  TextInput,
  Image,
  Pressable,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Share,
  StyleSheet,
  StatusBar,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { colors, spacing, borderRadius, shadows, fontSizes, fontWeights } from '../theme/theme';
import AppButton from '../components/AppButton';
import { useAuth } from '../context/AuthContext';
import { useAsset } from '../context/AssetContext';
import { useDepreciationSettings } from '../context/DepreciationSettingsContext';
import { ASSET_CATEGORIES, getCategoryStyle } from '../utils/categorySummary';
import { calculateEstimatedValue } from '../utils/depreciation';
import {
  REPORT_TYPES,
  REPORT_TYPE_OPTIONS,
  NO_AUTO_SUBMISSION_NOTICE,
  generateAssetReport,
  formatReportAsText,
  formatReportCurrency,
} from '../utils/reportGenerator';

const PICKER_FILTERS = ['All', ...ASSET_CATEGORIES];

export default function ReportScreen({ navigation }) {
  const { user } = useAuth();
  const { assets, isLoading } = useAsset();
  const { depreciationRates } = useDepreciationSettings();

  const [reportType, setReportType] = useState(REPORT_TYPES.INSURANCE);
  // Track deselected IDs so "all selected" is the default and newly added assets are included.
  const [deselectedIds, setDeselectedIds] = useState([]);
  const [pickerFilter, setPickerFilter] = useState('All');

  const [ownerName, setOwnerName] = useState(() => user?.fullName || '');
  const [policyNumber, setPolicyNumber] = useState('');
  const [authorityReference, setAuthorityReference] = useState('');
  const [incidentDate, setIncidentDate] = useState('');
  const [incidentLocation, setIncidentLocation] = useState('');
  const [notes, setNotes] = useState('');

  const [generatedReport, setGeneratedReport] = useState(null);
  const [actionMessage, setActionMessage] = useState('');

  const deselectedSet = useMemo(() => new Set(deselectedIds), [deselectedIds]);

  const selectedAssets = useMemo(
    () => assets.filter((asset) => !deselectedSet.has(String(asset.id))),
    [assets, deselectedSet],
  );

  const selectedSet = useMemo(
    () => new Set(selectedAssets.map((asset) => String(asset.id))),
    [selectedAssets],
  );

  const visiblePickerAssets = useMemo(() => {
    if (pickerFilter === 'All') return assets;
    return assets.filter((asset) => (asset?.category || 'Uncategorized') === pickerFilter);
  }, [assets, pickerFilter]);

  const toggleAssetSelection = (assetId) => {
    const key = String(assetId);
    setDeselectedIds((prev) =>
      prev.includes(key) ? prev.filter((id) => id !== key) : [...prev, key],
    );
  };

  const selectAllVisible = () => {
    const visibleIds = new Set(visiblePickerAssets.map((asset) => String(asset.id)));
    setDeselectedIds((prev) => prev.filter((id) => !visibleIds.has(id)));
  };

  const clearAllVisible = () => {
    const visibleIds = visiblePickerAssets.map((asset) => String(asset.id));
    setDeselectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
  };

  const handleGenerate = () => {
    if (selectedAssets.length === 0) {
      Alert.alert(
        'No assets selected',
        'Select at least one asset to include in your report.',
      );
      return;
    }

    const report = generateAssetReport({
      reportType,
      assets,
      selectedIds: selectedAssets.map((asset) => String(asset.id)),
      ownerDetails: { fullName: ownerName },
      incidentDetails: { policyNumber, authorityReference, incidentDate, incidentLocation, notes },
      depreciationConfig: depreciationRates,
    });

    setActionMessage('');
    setGeneratedReport(report);
  };

  const handleCopyReport = async () => {
    if (!generatedReport) return;
    try {
      await Clipboard.setStringAsync(formatReportAsText(generatedReport));
      setActionMessage(
        'Report copied to clipboard. You can paste it into an email, document, or claim/police report form yourself.',
      );
    } catch (error) {
      console.error('Failed to copy report:', error);
      Alert.alert('Copy failed', 'Could not copy the report to your clipboard. Please try again.');
    }
  };

  const handleShareReport = async () => {
    if (!generatedReport) return;

    // Web does not expose React Native's native Share sheet — copy instead so nothing silently fails.
    if (Platform.OS === 'web' || typeof Share?.share !== 'function') {
      await handleCopyReport();
      return;
    }

    try {
      await Share.share({
        title: generatedReport.reportTitle,
        subject: generatedReport.reportTitle,
        message: formatReportAsText(generatedReport),
      });
      setActionMessage(
        'Share sheet closed. Review any message before sending — HomeInventory never submits reports for you.',
      );
    } catch (error) {
      console.error('Failed to share report:', error);
      Alert.alert('Could not open sharing', 'Please try Copy to Clipboard instead.');
    }
  };

  const handleBack = () => {
    if (generatedReport) {
      setGeneratedReport(null);
      return;
    }
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('Reports');
    }
  };

  const renderHeader = (title, subtitle) => (
    <View style={styles.headerBlock}>
      <Pressable
        style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
        onPress={handleBack}
        accessibilityRole="button"
        accessibilityLabel={generatedReport ? 'Back to report options' : 'Go back'}
      >
        <Text style={styles.backText}>{generatedReport ? '‹ Edit report' : '‹ Back'}</Text>
      </Pressable>
      <Text style={styles.title}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );

  const renderNoSubmissionBanner = () => (
    <View style={styles.noticeBanner} accessibilityRole="text">
      <Text style={styles.noticeIcon}>🛡️</Text>
      <View style={styles.noticeTextWrap}>
        <Text style={styles.noticeTitle}>You stay in control</Text>
        <Text style={styles.noticeText}>{NO_AUTO_SUBMISSION_NOTICE}</Text>
      </View>
    </View>
  );

  if (generatedReport) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {renderHeader(
            'Report Ready',
            'Review your asset register below, then copy or share it yourself if you wish.',
          )}

          {renderNoSubmissionBanner()}

          {/* Document-style asset register */}
          <View style={styles.documentCard}>
            <View style={styles.docBrandRow}>
              <Text style={styles.docBrand}>HOMEINVENTORY ASSET REGISTER</Text>
              <View style={styles.docTypeBadge}>
                <Text style={styles.docTypeBadgeText}>{generatedReport.reportBadge}</Text>
              </View>
            </View>
            <Text style={styles.docTitle}>{generatedReport.reportTitle}</Text>
            <Text style={styles.docMeta}>Reference: {generatedReport.referenceNumber}</Text>
            <Text style={styles.docMeta}>Generated: {generatedReport.generatedDateLabel}</Text>

            <View style={styles.docSection}>
              <Text style={styles.docSectionTitle}>Report Details</Text>
              <ReportField label="Name" value={generatedReport.ownerName} />
              <ReportField label={generatedReport.secondaryLabel} value={generatedReport.secondaryValue} />
              <ReportField label={generatedReport.incidentDateLabel} value={generatedReport.incidentDate} />
              <ReportField label="Incident location" value={generatedReport.incidentLocation} isLast={!generatedReport.notes} />
              {generatedReport.notes ? (
                <ReportField label="Notes" value={generatedReport.notes} isLast />
              ) : null}
            </View>

            <View style={styles.docSummaryBox}>
              <Text style={styles.docSectionTitle}>Summary</Text>
              <ReportField label="Number of assets" value={String(generatedReport.itemCount)} />
              <ReportField
                label="Total purchase price"
                value={generatedReport.formattedTotalPurchaseValue}
              />
              <ReportField
                label="Total estimated current value"
                value={generatedReport.formattedTotalEstimatedValue}
                highlight
                isLast
              />
            </View>

            <Text style={styles.docSectionTitle}>Included Assets ({generatedReport.itemCount})</Text>

            {generatedReport.items.map((item, index) => (
              <View key={String(item.id ?? index)} style={styles.registerItemCard}>
                {item.imageUri ? (
                  <Image
                    source={{ uri: item.imageUri }}
                    style={styles.registerPhoto}
                    resizeMode="cover"
                    accessibilityLabel={`Photograph of ${item.assetName}`}
                  />
                ) : (
                  <View style={[styles.registerPhoto, styles.photoPlaceholder]}>
                    <Text style={styles.photoPlaceholderIcon}>📷</Text>
                    <Text style={styles.photoPlaceholderText}>No photograph on file</Text>
                  </View>
                )}

                <View style={styles.registerItemHeader}>
                  <Text style={styles.registerItemIndex}>#{index + 1}</Text>
                  <Text style={styles.registerItemName}>{item.assetName}</Text>
                </View>

                <ReportField label="Category" value={item.category} />
                <ReportField label="Brand" value={item.brand} />
                <ReportField label="Model" value={item.model} />
                <ReportField label="Serial number" value={item.serialNumber} />
                <ReportField label="Purchase price" value={item.formattedPurchasePrice} />
                <ReportField label="Purchase date" value={item.purchaseDate} />
                <ReportField
                  label="Estimated current value"
                  value={item.formattedEstimatedCurrentValue}
                  highlight
                />
                {item.condition ? <ReportField label="Condition" value={item.condition} /> : null}
                {item.description ? (
                  <ReportField label="Description" value={item.description} isLast />
                ) : null}
              </View>
            ))}

            <View style={styles.docFooter}>
              <Text style={styles.docFooterText}>{generatedReport.valuationDisclaimer}</Text>
              <Text style={styles.docFooterStrong}>{generatedReport.submissionNotice}</Text>
            </View>
          </View>

          {actionMessage ? (
            <View style={styles.feedbackBox} accessibilityRole="text">
              <Text style={styles.feedbackText}>{actionMessage}</Text>
            </View>
          ) : null}

          <View style={styles.previewActions}>
            <AppButton
              title="Share Report"
              onPress={handleShareReport}
              accessibilityLabel="Share generated report using device share options"
            />
            <View style={styles.secondaryActionSpacing}>
              <AppButton
                title="Copy to Clipboard"
                variant="secondary"
                onPress={handleCopyReport}
                accessibilityLabel="Copy full report text to clipboard"
              />
            </View>
            <View style={styles.secondaryActionSpacing}>
              <AppButton
                title="Export PDF Report"
                variant="secondary"
                onPress={() => navigation.navigate('PdfReport')}
                accessibilityLabel="Open PDF report export screen"
              />
            </View>
            <Pressable
              onPress={() => setGeneratedReport(null)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.editReportLink, pressed && styles.pressed]}
            >
              <Text style={styles.editReportLinkText}>Change report type, details, or selected assets</Text>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior="padding"
        keyboardVerticalOffset={0}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {renderHeader(
            'Report Generator',
            'Create a ready-made asset register for an insurance claim or theft report.',
          )}

          {renderNoSubmissionBanner()}

          {/* Report type selection */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>1. Select Report Type</Text>
            {REPORT_TYPE_OPTIONS.map((option) => {
              const isSelected = reportType === option.id;
              return (
                <Pressable
                  key={option.id}
                  onPress={() => setReportType(option.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={`Report type: ${option.label}`}
                  style={({ pressed }) => [
                    styles.typeCard,
                    isSelected && styles.typeCardSelected,
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={styles.typeCardHeader}>
                    <View
                      style={[
                        styles.radioOuter,
                        isSelected && styles.radioOuterSelected,
                      ]}
                    >
                      {isSelected ? <View style={styles.radioInner} /> : null}
                    </View>
                    <Text
                      style={[
                        styles.typeCardTitle,
                        isSelected && styles.typeCardTitleSelected,
                      ]}
                    >
                      {option.label}
                    </Text>
                  </View>
                  <Text style={styles.typeCardDescription}>{option.description}</Text>
                </Pressable>
              );
            })}
          </View>

          {/* Incident / reference details */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>2. Report Details (Optional)</Text>
            <Text style={styles.helperText}>
              Adding these details helps make the register ready to attach to a claim or statement.
            </Text>

            <Text style={styles.inputLabel}>Your full name</Text>
            <TextInput
              style={styles.input}
              value={ownerName}
              onChangeText={setOwnerName}
              placeholder="Full name"
              placeholderTextColor={colors.mutedText}
              autoCapitalize="words"
              accessibilityLabel="Your full name"
            />

            {reportType === REPORT_TYPES.INSURANCE ? (
              <>
                <Text style={styles.inputLabel}>Policy number</Text>
                <TextInput
                  style={styles.input}
                  value={policyNumber}
                  onChangeText={setPolicyNumber}
                  placeholder="e.g. POL-123456"
                  placeholderTextColor={colors.mutedText}
                  autoCapitalize="characters"
                  accessibilityLabel="Insurance policy number"
                />
              </>
            ) : (
              <>
                <Text style={styles.inputLabel}>Police station / report reference</Text>
                <TextInput
                  style={styles.input}
                  value={authorityReference}
                  onChangeText={setAuthorityReference}
                  placeholder="e.g. Central Police Station"
                  placeholderTextColor={colors.mutedText}
                  accessibilityLabel="Police station or report reference"
                />
              </>
            )}

            <Text style={styles.inputLabel}>
              {reportType === REPORT_TYPES.INSURANCE ? 'Incident / loss date' : 'Date of theft'}
            </Text>
            <TextInput
              style={styles.input}
              value={incidentDate}
              onChangeText={setIncidentDate}
              placeholder="YYYY-MM-DD (or describe timeframe)"
              placeholderTextColor={colors.mutedText}
              accessibilityLabel="Incident date"
            />

            <Text style={styles.inputLabel}>Incident location</Text>
            <TextInput
              style={styles.input}
              value={incidentLocation}
              onChangeText={setIncidentLocation}
              placeholder="Where the loss or theft occurred"
              placeholderTextColor={colors.mutedText}
              accessibilityLabel="Incident location"
            />

            <Text style={styles.inputLabel}>Additional notes</Text>
            <TextInput
              style={[styles.input, styles.multilineInput]}
              value={notes}
              onChangeText={setNotes}
              placeholder={
                reportType === REPORT_TYPES.INSURANCE
                  ? 'Brief description of the damage, loss, or claim circumstances...'
                  : 'Circumstances of the theft, identifying marks, or other relevant details...'
              }
              placeholderTextColor={colors.mutedText}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
              accessibilityLabel="Additional report notes"
            />
          </View>

          {/* Asset selection */}
          <View style={styles.card}>
            <View style={styles.selectHeaderRow}>
              <Text style={styles.sectionTitleNoMargin}>3. Select Specific Assets</Text>
              <Text style={styles.selectedCounter}>
                {selectedAssets.length} of {assets.length} selected
              </Text>
            </View>

            {assets.length === 0 ? (
              <View style={styles.emptyWrap}>
                <Text style={styles.emptyTitle}>
                  {isLoading ? 'Loading assets...' : 'No assets in your inventory'}
                </Text>
                {!isLoading ? (
                  <>
                    <Text style={styles.emptyText}>
                      Add assets to your inventory before generating an insurance or theft report.
                    </Text>
                    <AppButton
                      title="Add Asset"
                      onPress={() => navigation.navigate('AddAsset')}
                      style={styles.emptyButton}
                    />
                  </>
                ) : null}
              </View>
            ) : (
              <>
                <Text style={styles.helperText}>
                  Tap items below to include or exclude them, or narrow the list by category.
                </Text>

                <View style={styles.pickerFilterRow}>
                  {PICKER_FILTERS.map((cat) => {
                    const active = pickerFilter === cat;
                    return (
                      <Pressable
                        key={cat}
                        onPress={() => setPickerFilter(cat)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        style={({ pressed }) => [
                          styles.pickerFilterChip,
                          active && styles.pickerFilterChipActive,
                          pressed && styles.pressed,
                        ]}
                      >
                        <Text
                          style={[
                            styles.pickerFilterText,
                            active && styles.pickerFilterTextActive,
                          ]}
                        >
                          {cat}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <View style={styles.quickActionsRow}>
                  <Pressable
                    onPress={selectAllVisible}
                    accessibilityRole="button"
                    accessibilityLabel={
                      pickerFilter === 'All'
                        ? 'Select all assets'
                        : `Select all shown ${pickerFilter} assets`
                    }
                    style={({ pressed }) => [styles.quickActionButton, pressed && styles.pressed]}
                  >
                    <Text style={styles.quickActionText}>
                      {pickerFilter === 'All' ? 'Select all' : `Select shown (${pickerFilter})`}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={clearAllVisible}
                    accessibilityRole="button"
                    accessibilityLabel={
                      pickerFilter === 'All'
                        ? 'Clear all selected assets'
                        : `Clear selection for shown ${pickerFilter} assets`
                    }
                    style={({ pressed }) => [styles.quickActionButton, pressed && styles.pressed]}
                  >
                    <Text style={styles.quickActionTextSecondary}>
                      {pickerFilter === 'All' ? 'Clear all' : 'Clear shown'}
                    </Text>
                  </Pressable>
                </View>

                {visiblePickerAssets.map((asset) => {
                  const isChecked = selectedSet.has(String(asset.id));
                  const catStyle = getCategoryStyle(asset.category);
                  const estimated = calculateEstimatedValue(asset, {
                    config: depreciationRates,
                  });

                  return (
                    <Pressable
                      key={String(asset.id)}
                      onPress={() => toggleAssetSelection(asset.id)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: isChecked }}
                      accessibilityLabel={`Include ${asset.assetName} in report`}
                      style={({ pressed }) => [
                        styles.assetSelectRow,
                        isChecked && styles.assetSelectRowChecked,
                        pressed && styles.pressed,
                      ]}
                    >
                      <View
                        style={[
                          styles.checkbox,
                          isChecked && styles.checkboxChecked,
                        ]}
                      >
                        {isChecked ? <Text style={styles.checkboxTick}>✓</Text> : null}
                      </View>

                      {asset.imageUri ? (
                        <Image
                          source={{ uri: asset.imageUri }}
                          style={styles.assetThumb}
                          resizeMode="cover"
                        />
                      ) : (
                        <View
                          style={[
                            styles.assetThumb,
                            styles.thumbPlaceholder,
                            { backgroundColor: catStyle.backgroundColor },
                          ]}
                        >
                          <Text style={styles.thumbEmoji}>{catStyle.icon}</Text>
                        </View>
                      )}

                      <View style={styles.assetSelectInfo}>
                        <Text style={styles.assetSelectName} numberOfLines={1}>
                          {asset.assetName}
                        </Text>
                        <Text style={styles.assetSelectMeta} numberOfLines={1}>
                          {asset.category}
                          {asset.brand ? ` • ${asset.brand}` : ''}
                        </Text>
                        <Text style={styles.assetSelectSerial} numberOfLines={1}>
                          S/N: {asset.serialNumber || 'Not recorded'}
                        </Text>
                        <Text style={styles.assetSelectValue}>
                          Est. value: {formatReportCurrency(estimated)}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </>
            )}

            {selectedAssets.length === 0 && assets.length > 0 ? (
              <Text style={styles.selectionHint}>
                Select at least one asset to generate a report.
              </Text>
            ) : null}

            <View style={styles.generateButtonWrap}>
              <AppButton
                title="Generate Report"
                onPress={handleGenerate}
                disabled={selectedAssets.length === 0}
                accessibilityLabel="Generate asset register report"
              />
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function ReportField({ label, value, highlight = false, isLast = false }) {
  return (
    <View style={[styles.reportField, isLast && styles.reportFieldLast]}>
      <Text style={styles.reportFieldLabel}>{label}</Text>
      <Text
        style={[styles.reportFieldValue, highlight && styles.reportFieldValueHighlight]}
        selectable
      >
        {value || 'Not recorded'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
  },
  headerBlock: {
    marginBottom: spacing.md,
  },
  backButton: {
    alignSelf: 'flex-start',
    paddingVertical: spacing.xs,
    paddingRight: spacing.md,
    minHeight: 40,
    justifyContent: 'center',
  },
  backText: {
    fontSize: fontSizes.md,
    fontWeight: fontWeights.medium,
    color: colors.primary,
  },
  title: {
    fontSize: fontSizes.xxl,
    lineHeight: 34,
    fontWeight: fontWeights.bold,
    color: colors.text,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: fontSizes.sm,
    lineHeight: 20,
    color: colors.mutedText,
  },
  noticeBanner: {
    flexDirection: 'row',
    backgroundColor: colors.primaryLight,
    borderWidth: 1,
    borderColor: '#BFE0CF',
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  noticeIcon: {
    fontSize: 22,
    marginRight: spacing.sm,
  },
  noticeTextWrap: {
    flex: 1,
  },
  noticeTitle: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.bold,
    color: colors.primary,
    marginBottom: 4,
  },
  noticeText: {
    fontSize: fontSizes.xs,
    lineHeight: 19,
    color: colors.text,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
    ...shadows.sm,
  },
  sectionTitle: {
    fontSize: fontSizes.lg,
    fontWeight: fontWeights.semibold,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  sectionTitleNoMargin: {
    fontSize: fontSizes.lg,
    fontWeight: fontWeights.semibold,
    color: colors.text,
    flexShrink: 1,
    paddingRight: spacing.xs,
  },
  helperText: {
    fontSize: fontSizes.xs,
    lineHeight: 18,
    color: colors.mutedText,
    marginBottom: spacing.sm,
  },
  typeCard: {
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginTop: spacing.sm,
    backgroundColor: colors.background,
  },
  typeCardSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  typeCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.mutedText,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
    backgroundColor: colors.white,
  },
  radioOuterSelected: {
    borderColor: colors.primary,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
  },
  typeCardTitle: {
    fontSize: fontSizes.md,
    fontWeight: fontWeights.semibold,
    color: colors.text,
  },
  typeCardTitleSelected: {
    color: colors.primary,
  },
  typeCardDescription: {
    fontSize: fontSizes.xs,
    lineHeight: 19,
    color: colors.mutedText,
    marginLeft: 28,
  },
  inputLabel: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.medium,
    color: colors.text,
    marginTop: spacing.sm,
    marginBottom: 6,
  },
  input: {
    backgroundColor: colors.background,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: fontSizes.md,
    color: colors.text,
    minHeight: 48,
  },
  multilineInput: {
    minHeight: 88,
  },
  selectHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginBottom: spacing.xs,
  },
  selectedCounter: {
    fontSize: fontSizes.xs,
    fontWeight: fontWeights.semibold,
    color: colors.primary,
    backgroundColor: colors.primaryLight,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: borderRadius.pill,
    overflow: 'hidden',
  },
  pickerFilterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: spacing.xs,
  },
  pickerFilterChip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: borderRadius.pill,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: 6,
    marginBottom: 6,
  },
  pickerFilterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  pickerFilterText: {
    fontSize: fontSizes.xs,
    fontWeight: fontWeights.medium,
    color: colors.mutedText,
  },
  pickerFilterTextActive: {
    color: colors.white,
    fontWeight: fontWeights.semibold,
  },
  quickActionsRow: {
    flexDirection: 'row',
    marginBottom: spacing.sm,
  },
  quickActionButton: {
    marginRight: spacing.lg,
    paddingVertical: 4,
  },
  quickActionText: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.semibold,
    color: colors.primary,
  },
  quickActionTextSecondary: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.semibold,
    color: colors.mutedText,
  },
  assetSelectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    padding: spacing.sm,
    marginBottom: spacing.sm,
    backgroundColor: colors.background,
  },
  assetSelectRowChecked: {
    borderColor: colors.primary,
    backgroundColor: '#F4FBF7',
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.mutedText,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
    backgroundColor: colors.white,
  },
  checkboxChecked: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  checkboxTick: {
    color: colors.white,
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.bold,
    lineHeight: 18,
  },
  assetThumb: {
    width: 62,
    height: 62,
    borderRadius: borderRadius.sm,
    marginRight: spacing.sm,
  },
  thumbPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbEmoji: {
    fontSize: 26,
  },
  assetSelectInfo: {
    flex: 1,
  },
  assetSelectName: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.semibold,
    color: colors.text,
  },
  assetSelectMeta: {
    fontSize: fontSizes.xs,
    color: colors.mutedText,
    marginTop: 2,
  },
  assetSelectSerial: {
    fontSize: fontSizes.xs,
    color: colors.mutedText,
    marginTop: 1,
  },
  assetSelectValue: {
    fontSize: fontSizes.xs,
    fontWeight: fontWeights.semibold,
    color: colors.primary,
    marginTop: 3,
  },
  selectionHint: {
    fontSize: fontSizes.xs,
    color: colors.danger,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  generateButtonWrap: {
    marginTop: spacing.md,
  },
  emptyWrap: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  emptyTitle: {
    fontSize: fontSizes.md,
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
  emptyButton: {
    alignSelf: 'stretch',
    marginTop: spacing.md,
  },
  documentCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
    ...shadows.card,
  },
  docBrandRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginBottom: spacing.xs,
  },
  docBrand: {
    fontSize: fontSizes.xs,
    fontWeight: fontWeights.bold,
    letterSpacing: 1,
    color: colors.primary,
  },
  docTypeBadge: {
    backgroundColor: colors.primaryLight,
    borderRadius: borderRadius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  docTypeBadgeText: {
    fontSize: 10,
    fontWeight: fontWeights.bold,
    color: colors.primary,
    letterSpacing: 0.5,
  },
  docTitle: {
    fontSize: fontSizes.xl,
    lineHeight: 28,
    fontWeight: fontWeights.bold,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  docMeta: {
    fontSize: fontSizes.xs,
    color: colors.mutedText,
    marginBottom: 2,
  },
  docSection: {
    marginTop: spacing.md,
    marginBottom: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
  },
  docSectionTitle: {
    fontSize: fontSizes.md,
    fontWeight: fontWeights.bold,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  docSummaryBox: {
    backgroundColor: colors.background,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  reportField: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  reportFieldLast: {
    borderBottomWidth: 0,
  },
  reportFieldLabel: {
    fontSize: fontSizes.xs,
    color: colors.mutedText,
    flex: 1,
    paddingRight: spacing.sm,
  },
  reportFieldValue: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.medium,
    color: colors.text,
    flex: 1.4,
    textAlign: 'right',
  },
  reportFieldValueHighlight: {
    color: colors.primary,
    fontWeight: fontWeights.bold,
  },
  registerItemCard: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    backgroundColor: colors.background,
  },
  registerPhoto: {
    width: '100%',
    height: 180,
    borderRadius: borderRadius.sm,
    marginBottom: spacing.sm,
    backgroundColor: colors.primaryLight,
  },
  photoPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoPlaceholderIcon: {
    fontSize: 30,
    marginBottom: 4,
  },
  photoPlaceholderText: {
    fontSize: fontSizes.xs,
    color: colors.mutedText,
  },
  registerItemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  registerItemIndex: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.bold,
    color: colors.primary,
    marginRight: spacing.xs,
  },
  registerItemName: {
    fontSize: fontSizes.md,
    fontWeight: fontWeights.bold,
    color: colors.text,
    flexShrink: 1,
  },
  docFooter: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
    marginTop: spacing.xs,
  },
  docFooterText: {
    fontSize: fontSizes.xs,
    lineHeight: 18,
    color: colors.mutedText,
    marginBottom: spacing.sm,
  },
  docFooterStrong: {
    fontSize: fontSizes.xs,
    lineHeight: 19,
    fontWeight: fontWeights.semibold,
    color: colors.text,
  },
  feedbackBox: {
    backgroundColor: colors.primaryLight,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  feedbackText: {
    fontSize: fontSizes.sm,
    lineHeight: 20,
    color: colors.primary,
  },
  previewActions: {
    marginBottom: spacing.xl,
  },
  secondaryActionSpacing: {
    marginTop: spacing.sm,
  },
  editReportLink: {
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  editReportLinkText: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.semibold,
    color: colors.primary,
  },
  pressed: {
    opacity: 0.75,
  },
});
