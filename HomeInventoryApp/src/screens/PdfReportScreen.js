import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  Pressable,
  Alert,
  ActivityIndicator,
  StyleSheet,
  StatusBar,
  Platform,
} from 'react-native';
import { colors, spacing, borderRadius, shadows, fontSizes, fontWeights } from '../theme/theme';
import AppButton from '../components/AppButton';
import AssetImage from '../components/AssetImage';
import EmptyState from '../components/EmptyState';
import FeedbackBanner from '../components/FeedbackBanner';
import { useAuth } from '../context/AuthContext';
import { useAsset } from '../context/AssetContext';
import { useDepreciationSettings } from '../context/DepreciationSettingsContext';
import { ASSET_CATEGORIES } from '../utils/categorySummary';
import { useMountedRef } from '../utils/useAsyncGuards';
import { navigateWithCooldown } from '../utils/navigationThrottle';
import {
  buildPdfReportData,
  buildPdfReportHtml,
  buildPdfFileName,
  formatFileSizeLabel,
  formatGenerationDate,
} from '../utils/pdfReportBuilder';
import {
  embedAssetPhotographs,
  generatePdfFileFromHtml,
  savePdfToLibrary,
  listSavedLibraryPdfs,
  deleteLibraryPdf,
  previewPdfFile,
  printPdfFile,
  sharePdfFile,
  savePdfToUserChosenLocation,
  openWebPrintablePreview,
  printWebHtml,
  downloadWebHtml,
} from '../utils/pdfExportService';

const PICKER_FILTERS = ['All', ...ASSET_CATEGORIES];
const COVERAGE_PRESETS = [0.8, 0.9, 1];

const asSafeString = (value) => {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '';
};

export default function PdfReportScreen({ navigation }) {
  const { user } = useAuth();
  const { assets, isLoading, error, loadErrorKind, refreshAssets, clearError } = useAsset();
  const { depreciationRates, coverageRate, setCoverageRate } = useDepreciationSettings();

  const isWebPlatform = Platform.OS === 'web';
  const userId = typeof user?.id === 'string' && user.id ? user.id : null;

  const [scopeMode, setScopeMode] = useState('all'); // 'all' | 'custom'
  const [deselectedIds, setDeselectedIds] = useState([]);
  const [pickerFilter, setPickerFilter] = useState('All');
  const [includePhotos, setIncludePhotos] = useState(true);

  const [isGenerating, setIsGenerating] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [busyAction, setBusyAction] = useState('');
  const [generated, setGenerated] = useState(null);
  const [showContentPreview, setShowContentPreview] = useState(true);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const [savedPdfs, setSavedPdfs] = useState([]);
  const [savedPdfsVersion, setSavedPdfsVersion] = useState(0);
  const [savedListError, setSavedListError] = useState('');
  const [loadedLibraryKey, setLoadedLibraryKey] = useState('');
  const [isRetryingAssets, setIsRetryingAssets] = useState(false);

  const generateLockRef = useRef(false);
  const busyLockRef = useRef(false);
  const navTapRef = useRef(0);
  const mountedRef = useMountedRef();

  const libraryKey = `${userId || 'guest'}::${savedPdfsVersion}`;
  const isLibraryLoading =
    !isWebPlatform && Boolean(userId) && loadedLibraryKey !== libraryKey;

  // Load this account's saved library PDFs asynchronously on mount and after library changes.
  useEffect(() => {
    let cancelled = false;

    const loadLibrary = async () => {
      if (isWebPlatform) return;
      try {
        const items = userId
          ? await Promise.resolve().then(() => listSavedLibraryPdfs(userId))
          : [];
        if (!cancelled) {
          setSavedPdfs(items);
          setSavedListError('');
          setLoadedLibraryKey(libraryKey);
        }
      } catch (listError) {
        console.error('Failed to list saved PDFs:', listError);
        if (!cancelled) {
          setSavedPdfs([]);
          setSavedListError('Could not load saved PDFs from storage. Tap Retry to try again.');
          setLoadedLibraryKey(libraryKey);
        }
      }
    };

    loadLibrary();
    return () => {
      cancelled = true;
    };
  }, [isWebPlatform, savedPdfsVersion, userId, libraryKey]);

  const deselectedSet = useMemo(() => new Set(deselectedIds), [deselectedIds]);

  const validAssets = useMemo(
    () => assets.filter((item) => item && typeof item === 'object'),
    [assets],
  );

  const selectedAssets = useMemo(
    () =>
      scopeMode === 'all'
        ? validAssets
        : validAssets.filter((item) => !deselectedSet.has(String(item.id))),
    [validAssets, scopeMode, deselectedSet],
  );

  const selectedIdSet = useMemo(
    () => new Set(selectedAssets.map((item) => String(item.id))),
    [selectedAssets],
  );

  const visiblePickerAssets = useMemo(() => {
    if (pickerFilter === 'All') return validAssets;
    return validAssets.filter((item) => (item.category || 'Uncategorized') === pickerFilter);
  }, [validAssets, pickerFilter]);

  const toggleAsset = (assetId) => {
    const key = String(assetId);
    setDeselectedIds((prev) =>
      prev.includes(key) ? prev.filter((id) => id !== key) : [...prev, key],
    );
  };

  const selectAllVisible = () => {
    const visibleIds = new Set(visiblePickerAssets.map((item) => String(item.id)));
    setDeselectedIds((prev) => prev.filter((id) => !visibleIds.has(id)));
  };

  const clearVisible = () => {
    const visibleIds = visiblePickerAssets.map((item) => String(item.id));
    setDeselectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
  };

  const handleBack = () => {
    if (generateLockRef.current || busyLockRef.current) return;
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('Reports');
    }
  };

  const openAddAsset = () =>
    navigateWithCooldown(navTapRef, navigation, 'AddAsset', undefined, 700);

  const handleRetryAssets = async () => {
    if (isRetryingAssets) return;
    setIsRetryingAssets(true);
    try {
      await refreshAssets();
    } finally {
      if (mountedRef.current) setIsRetryingAssets(false);
    }
  };

  const handleGenerate = async () => {
    if (generateLockRef.current || busyLockRef.current) return;
    if (isLoading || loadErrorKind) {
      Alert.alert(
        'Inventory not ready',
        'Please wait until your saved inventory has loaded successfully before generating a PDF.',
      );
      return;
    }
    if (selectedAssets.length === 0) {
      Alert.alert('No assets selected', 'Select at least one asset to include in your PDF report.');
      return;
    }
    if (!userId) {
      Alert.alert('Please log in again', 'Your session has expired. Log in to create a PDF report.');
      return;
    }

    generateLockRef.current = true;
    setIsGenerating(true);
    setStatusMessage('');
    setErrorMessage('');
    setProgressText('Preparing report…');

    try {
      let photoMap = {};
      if (includePhotos) {
        const photoResult = await embedAssetPhotographs(selectedAssets, (done, total) => {
          if (mountedRef.current) {
            setProgressText(`Preparing photographs (${done} of ${total})…`);
          }
        });
        photoMap = photoResult?.photoMap || {};
      }

      if (!mountedRef.current) return;

      setProgressText('Building professional report layout…');
      const fullName = asSafeString(user?.fullName || user?.name || '');
      const reportData = buildPdfReportData({
        assets: selectedAssets,
        user: { fullName },
        depreciationConfig: depreciationRates,
        coverageRate,
        photoMap,
      });
      const html = buildPdfReportHtml(reportData, { includeScreenToolbar: isWebPlatform });

      if (isWebPlatform) {
        if (!mountedRef.current) return;
        setGenerated({
          isWeb: true,
          uri: null,
          fileName: buildPdfFileName(new Date()),
          numberOfPages: null,
          sizeBytes: null,
          createdAt: Date.now(),
          reportData,
          html,
          includePhotos,
          isSavedToLibrary: false,
        });
        setShowContentPreview(false);
        setStatusMessage(
          'Report ready! Use Open Printable Preview or Print / Save as PDF below. In the browser dialog, choose "Save as PDF" to save the PDF file.',
        );
      } else {
        setProgressText('Rendering PDF pages…');
        const pdfFile = await generatePdfFileFromHtml(html);
        if (!mountedRef.current) return;
        setGenerated({
          isWeb: false,
          uri: pdfFile.uri,
          fileName: pdfFile.fileName,
          numberOfPages: pdfFile.numberOfPages,
          sizeBytes: pdfFile.sizeBytes,
          createdAt: pdfFile.createdAt || Date.now(),
          reportData,
          html,
          includePhotos,
          isSavedToLibrary: false,
        });
        setStatusMessage('PDF generated. Preview, save, or share it below.');
      }
    } catch (genError) {
      console.error('PDF generation failed:', genError);
      if (mountedRef.current) {
        setErrorMessage(
          genError?.message || 'Something went wrong while creating the PDF. Please try again.',
        );
      }
    } finally {
      generateLockRef.current = false;
      if (mountedRef.current) {
        setIsGenerating(false);
        setProgressText('');
      }
    }
  };

  const runAction = async (key, task) => {
    if (busyLockRef.current || generateLockRef.current) return;
    busyLockRef.current = true;
    setBusyAction(key);
    setStatusMessage('');
    setErrorMessage('');
    try {
      await task();
    } catch (actionError) {
      console.error(`PDF action failed (${key}):`, actionError);
      if (mountedRef.current) {
        setErrorMessage(
          actionError?.message || 'Please try again, or use another export option.',
        );
      }
    } finally {
      busyLockRef.current = false;
      if (mountedRef.current) setBusyAction('');
    }
  };

  const handlePreviewGenerated = () =>
    runAction('preview', async () => {
      if (!generated) return;
      if (generated.isWeb) {
        const opened = openWebPrintablePreview(generated.html);
        if (!opened) {
          await printWebHtml(generated.html);
          setStatusMessage(
            'Browser blocked a new tab, so the print dialog was opened instead. Choose "Save as PDF" to save.',
          );
        }
        return;
      }

      const mode = await previewPdfFile(generated.uri);
      if (!mountedRef.current) return;
      setStatusMessage(
        mode === 'print-preview'
          ? 'Opened the system PDF preview. (Tip: in the print preview you can pinch to zoom pages or save the PDF.)'
          : 'PDF preview opened. Close the viewer to return to HomeInventory.',
      );
    });

  const handleSaveToLibrary = () =>
    runAction('save-library', async () => {
      if (!generated || generated.isWeb) return;
      if (!userId) {
        throw new Error('Please log in again before saving a PDF to your library.');
      }
      const savedUri = generated.uri;
      await savePdfToLibrary(savedUri, generated.fileName, userId);
      if (!mountedRef.current) return;
      setGenerated((prev) =>
        prev && prev.uri === savedUri ? { ...prev, isSavedToLibrary: true } : prev,
      );
      setSavedPdfsVersion((version) => version + 1);
      setStatusMessage('Saved to your Saved PDF Reports library on this device.');
    });

  const handleSaveExternal = (uri) =>
    runAction(`save-external-${uri}`, async () => {
      const result = await savePdfToUserChosenLocation(uri);
      if (!mountedRef.current) return;
      if (result.cancelled) return;
      if (result.mode === 'folder') {
        setStatusMessage('PDF saved to your chosen folder.');
      } else if (result.mode === 'share-sheet') {
        setStatusMessage(
          'In the share menu, choose "Save to Files" to save a copy to Files, iCloud Drive, or On My iPhone.',
        );
      } else if (result.mode === 'unavailable') {
        Alert.alert(
          'Sharing unavailable',
          'Sharing is not available on this device. Use "Save PDF" to keep a copy in your Saved PDF Reports library.',
        );
      }
    });

  const handleShare = (uri) =>
    runAction(`share-${uri}`, async () => {
      const result = await sharePdfFile(uri);
      if (!mountedRef.current) return;
      if (!result.shared) {
        Alert.alert(
          'Sharing not available',
          'File sharing is not available on this device. Try Preview PDF or Save to Folder instead.',
        );
      } else {
        setStatusMessage('Share sheet closed.');
      }
    });

  const handlePrint = (uri) =>
    runAction(`print-${uri}`, async () => {
      await printPdfFile(uri);
      if (mountedRef.current) setStatusMessage('Print dialog closed.');
    });

  const handleDeleteSaved = (item) => {
    if (busyLockRef.current || generateLockRef.current) return;
    if (!userId) return;
    Alert.alert('Delete saved PDF?', `"${item.fileName}" will be removed from this device.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          if (busyLockRef.current) return;
          busyLockRef.current = true;
          try {
            deleteLibraryPdf(item.uri, userId);
            if (!mountedRef.current) return;
            setSavedPdfsVersion((version) => version + 1);
            setStatusMessage('Saved PDF removed.');
            setErrorMessage('');
          } catch (deleteError) {
            if (mountedRef.current) {
              setErrorMessage(deleteError?.message || 'Could not delete PDF. Please try again.');
            }
          } finally {
            busyLockRef.current = false;
          }
        },
      },
    ]);
  };

  const handleWebPrint = () =>
    runAction('web-print', async () => {
      if (!generated?.html) return;
      await printWebHtml(generated.html);
      if (!mountedRef.current) return;
      setStatusMessage('Print dialog opened. Choose "Save as PDF" as the destination to save your PDF.');
    });

  const handleWebDownloadHtml = () => {
    if (!generated?.html || busyLockRef.current) return;
    try {
      downloadWebHtml(generated.html, generated.fileName);
      setStatusMessage('Downloaded an HTML copy (open it in any browser to print or save as PDF).');
    } catch (downloadError) {
      setErrorMessage(downloadError?.message || 'Could not download the HTML copy. Please try again.');
    }
  };

  const renderDocumentPreview = (reportData) => (
    <View style={styles.documentCard}>
      <View style={styles.docBrandRow}>
        <Text style={styles.docBrand}>HOMEINVENTORY</Text>
        <View style={styles.docBadge}>
          <Text style={styles.docBadgeText}>ASSET &amp; INSURANCE REPORT</Text>
        </View>
      </View>
      <Text style={styles.docTitle}>{reportData.title}</Text>

      <View style={styles.docMetaBox}>
        <SummaryLine label="User name" value={reportData.userName} />
        <SummaryLine label="Report generation date" value={reportData.generatedDateLabel} />
        <SummaryLine
          label="Assets listed"
          value={String(reportData.assetCount)}
          isLast
        />
      </View>

      <Text style={styles.docSectionTitle}>Valuation &amp; Insurance Summary</Text>
      <View style={styles.docSummaryBox}>
        <SummaryLine
          label="Total Original Purchase Value"
          value={reportData.formattedTotalOriginalPurchaseValue}
        />
        <SummaryLine
          label="Total Estimated Asset Value"
          value={reportData.formattedTotalEstimatedAssetValue}
        />
        <SummaryLine
          label="Total Estimated Replacement Value"
          value={reportData.formattedTotalEstimatedReplacementValue}
          bold
        />
        <View style={[styles.coverageRow, styles.coverageRowLast]}>
          <Text style={styles.coverageLabel}>
            Suggested Insurance Coverage ({reportData.coveragePercentLabel})
          </Text>
          <Text style={styles.coverageValue}>
            {reportData.formattedSuggestedInsuranceCoverage}
          </Text>
        </View>
      </View>

      <Text style={styles.docSectionTitle}>Asset List ({reportData.assetCount})</Text>
      {reportData.items.map((item, index) => (
        <View key={String(item.id ?? index)} style={styles.docItemCard}>
          <View style={styles.docItemTopRow}>
            <AssetImage
              uri={
                generated?.includePhotos && typeof item.imageUri === 'string'
                  ? item.imageUri
                  : ''
              }
              style={styles.docThumb}
              compact
              placeholderIcon="📷"
              placeholderText="No photo"
              brokenText="Photo unavailable"
              accessibilityLabel={`Photograph of ${item.assetName}`}
            />
            <View style={styles.docItemHeaderText}>
              <Text style={styles.docItemName}>
                {index + 1}. {String(item.assetName || 'Unnamed asset')}
              </Text>
              <Text style={styles.docItemCategory}>{String(item.category || 'Uncategorized')}</Text>
              {item.brand || item.model ? (
                <Text style={styles.docItemBrandModel}>
                  {[item.brand, item.model].filter(Boolean).join(' · ')}
                </Text>
              ) : null}
            </View>
          </View>
          <SummaryLine label="Serial number" value={item.serialNumber} />
          <SummaryLine label="Purchase date" value={item.purchaseDate} />
          <SummaryLine
            label="Original purchase price"
            value={item.formattedOriginalPurchasePrice}
          />
          <SummaryLine
            label="Estimated asset value"
            value={item.formattedEstimatedAssetValue}
          />
          <SummaryLine
            label="Estimated replacement value"
            value={item.formattedEstimatedReplacementValue}
            highlight
            isLast
          />
        </View>
      ))}

      <View style={styles.docFooterNotes}>
        <Text style={styles.docFooterText}>
          <Text style={styles.docFooterBold}>Valuation note: </Text>
          {reportData.valuationDisclaimer}
        </Text>
        <Text style={styles.docFooterText}>
          <Text style={styles.docFooterBold}>Coverage note: </Text>
          {reportData.coverageExplanation}
        </Text>
        <Text style={styles.docFooterText}>{reportData.localGenerationNote}</Text>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Pressable
          onPress={handleBack}
          disabled={isGenerating || Boolean(busyAction)}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          accessibilityState={{ disabled: isGenerating || Boolean(busyAction) }}
          style={({ pressed }) => [
            styles.backButton,
            pressed && styles.pressed,
            (isGenerating || Boolean(busyAction)) && styles.disabledOpacity,
          ]}
        >
          <Text style={styles.backText}>‹ Back</Text>
        </Pressable>
        <Text style={styles.title}>Export PDF Report</Text>
        <Text style={styles.subtitle}>
          Generate a professionally formatted PDF asset register with photos, serial numbers, values, and suggested insurance coverage.
        </Text>

        {error ? (
          <FeedbackBanner
            type="error"
            title={loadErrorKind ? "Couldn't load your inventory" : 'Inventory storage error'}
            message={error}
            actionLabel="Retry"
            onAction={handleRetryAssets}
            actionLoading={isRetryingAssets}
            onDismiss={loadErrorKind ? undefined : clearError}
          />
        ) : null}

        {/* 1. Scope & options */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>1. Choose Assets for PDF</Text>

          {isLoading ? (
            <EmptyState
              compact
              loading
              loadingLabel="Loading your inventory…"
              title="Loading assets"
              message="Fetching your saved items so we can include them in your report."
            />
          ) : loadErrorKind ? (
            <EmptyState
              compact
              icon="⚠️"
              title="Inventory unavailable"
              message={
                error ||
                'We could not read your saved inventory from storage. Tap Retry to load it again before generating a report.'
              }
              actionTitle="Retry Loading"
              onAction={handleRetryAssets}
              actionLoading={isRetryingAssets}
            />
          ) : validAssets.length === 0 ? (
            <EmptyState
              compact
              icon="🏡"
              title="No assets registered yet"
              message="Add at least one household item to your inventory before exporting a PDF report."
              actionTitle="Add Your First Asset"
              onAction={openAddAsset}
            />
          ) : (
          <>
          <View style={styles.scopeRow}>
            <Pressable
              onPress={() => setScopeMode('all')}
              accessibilityRole="radio"
              accessibilityState={{ selected: scopeMode === 'all' }}
              style={({ pressed }) => [
                styles.scopeOption,
                scopeMode === 'all' && styles.scopeOptionActive,
                pressed && styles.pressed,
              ]}
            >
              <Text style={[styles.scopeText, scopeMode === 'all' && styles.scopeTextActive]}>
                All assets ({assets.length})
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setScopeMode('custom')}
              accessibilityRole="radio"
              accessibilityState={{ selected: scopeMode === 'custom' }}
              style={({ pressed }) => [
                styles.scopeOption,
                scopeMode === 'custom' && styles.scopeOptionActive,
                pressed && styles.pressed,
              ]}
            >
              <Text style={[styles.scopeText, scopeMode === 'custom' && styles.scopeTextActive]}>
                Choose specific
              </Text>
            </Pressable>
          </View>

          {scopeMode === 'custom' ? (
            <View style={styles.customPickerWrap}>
              <View style={styles.customHeaderRow}>
                <Text style={styles.helperTextNoMargin}>
                  {selectedAssets.length} of {assets.length} selected
                </Text>
                <View style={styles.quickLinksRow}>
                  <Pressable onPress={selectAllVisible} style={styles.quickLinkBtn}>
                    <Text style={styles.quickLinkText}>Select all</Text>
                  </Pressable>
                  <Pressable onPress={clearVisible} style={styles.quickLinkBtn}>
                    <Text style={styles.quickLinkMuted}>Clear</Text>
                  </Pressable>
                </View>
              </View>

              <View style={styles.filterRow}>
                {PICKER_FILTERS.map((cat) => {
                  const active = pickerFilter === cat;
                  return (
                    <Pressable
                      key={cat}
                      onPress={() => setPickerFilter(cat)}
                      style={({ pressed }) => [
                        styles.filterChip,
                        active && styles.filterChipActive,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={[styles.filterText, active && styles.filterTextActive]}>
                        {cat}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {visiblePickerAssets.length === 0 ? (
                <Text style={styles.emptyHint}>No assets in this category.</Text>
              ) : (
                visiblePickerAssets.map((item) => {
                  const checked = selectedIdSet.has(String(item.id));
                  const itemName = String(item.assetName || 'Unnamed asset');
                  const itemCategory = String(item.category || 'Uncategorized');
                  const itemSerial = item.serialNumber ? String(item.serialNumber) : 'N/A';
                  return (
                    <Pressable
                      key={String(item.id)}
                      onPress={() => toggleAsset(item.id)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked }}
                      accessibilityLabel={`Include ${itemName} in PDF`}
                      style={({ pressed }) => [
                        styles.pickerRow,
                        checked && styles.pickerRowChecked,
                        pressed && styles.pressed,
                      ]}
                    >
                      <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
                        {checked ? <Text style={styles.checkboxTick}>✓</Text> : null}
                      </View>
                      <View style={styles.pickerInfo}>
                        <Text style={styles.pickerName} numberOfLines={1}>
                          {itemName}
                        </Text>
                        <Text style={styles.pickerMeta} numberOfLines={1}>
                          {itemCategory} • S/N: {itemSerial}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })
              )}
            </View>
          ) : (
            <Text style={styles.helperText}>
              {`All ${validAssets.length} assets from your inventory will be included.`}
            </Text>
          )}
          </>
          )}

          {/* Include photos switch-row */}
          <Pressable
            onPress={() => !isGenerating && setIncludePhotos((prev) => !prev)}
            disabled={isGenerating}
            accessibilityRole="switch"
            accessibilityState={{ checked: includePhotos, disabled: isGenerating }}
            style={({ pressed }) => [
              styles.optionToggleRow,
              pressed && styles.pressed,
              isGenerating && styles.disabledOpacity,
            ]}
          >
            <View style={styles.optionToggleText}>
              <Text style={styles.optionToggleTitle}>Include asset photographs</Text>
              <Text style={styles.optionToggleSub}>
                Embed available photos directly inside the PDF
              </Text>
            </View>
            <View style={[styles.toggleTrack, includePhotos && styles.toggleTrackOn]}>
              <View style={[styles.toggleThumb, includePhotos && styles.toggleThumbOn]} />
            </View>
          </Pressable>

          {/* Coverage basis */}
          <View style={styles.coverageControlWrap}>
            <Text style={styles.coverageControlTitle}>
              Suggested insurance coverage basis: {Math.round(coverageRate * 100)}% of replacement value
            </Text>
            <View style={styles.coverageChipsRow}>
              {COVERAGE_PRESETS.map((preset) => {
                const active = Math.abs(coverageRate - preset) < 0.001;
                return (
                  <Pressable
                    key={preset}
                    onPress={() => {
                      if (!isGenerating) setCoverageRate(preset);
                    }}
                    disabled={isGenerating}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active, disabled: isGenerating }}
                    style={({ pressed }) => [
                      styles.coverageChip,
                      active && styles.coverageChipActive,
                      pressed && styles.pressed,
                      isGenerating && styles.disabledOpacity,
                    ]}
                  >
                    <Text
                      style={[
                        styles.coverageChipText,
                        active && styles.coverageChipTextActive,
                      ]}
                    >
                      {Math.round(preset * 100)}%
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {isGenerating ? (
            <View style={styles.progressBox}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={styles.progressText}>{progressText || 'Generating PDF…'}</Text>
            </View>
          ) : null}

          <AppButton
            title={generated ? 'Regenerate PDF' : 'Generate PDF Report'}
            onPress={handleGenerate}
            loading={isGenerating}
            loadingTitle="Generating PDF…"
            disabled={
              isGenerating ||
              Boolean(busyAction) ||
              selectedAssets.length === 0 ||
              isLoading ||
              Boolean(loadErrorKind)
            }
            accessibilityLabel="Generate PDF report"
          />
        </View>

        {errorMessage ? (
          <FeedbackBanner
            type="error"
            title="Action could not be completed"
            message={errorMessage}
            onDismiss={() => setErrorMessage('')}
          />
        ) : null}

        {statusMessage ? (
          <FeedbackBanner
            type="success"
            title="Success"
            message={statusMessage}
            onDismiss={() => setStatusMessage('')}
          />
        ) : null}

        {/* 2. Generated PDF actions */}
        {generated ? (
          <View style={styles.card}>
            <View style={styles.pdfReadyHeader}>
              <View style={styles.pdfIconCircle}>
                <Text style={styles.pdfIconText}>PDF</Text>
              </View>
              <View style={styles.pdfReadyInfo}>
                <Text style={styles.pdfReadyTitle}>
                  {generated.isWeb ? 'Printable PDF Report Ready' : 'PDF Report Ready'}
                </Text>
                <Text style={styles.pdfFileName}>{generated.fileName}</Text>
                <Text style={styles.pdfMetaText}>
                  {[
                    generated.numberOfPages
                      ? `${generated.numberOfPages} page${generated.numberOfPages === 1 ? '' : 's'}`
                      : null,
                    formatFileSizeLabel(generated.sizeBytes),
                    generated.reportData.generatedDateLabel,
                  ]
                    .filter(Boolean)
                    .join(' • ')}
                </Text>
              </View>
            </View>

            {generated.isWeb ? (
              <>
                <Text style={styles.helperText}>
                  Your browser creates the PDF via its print dialog. Click below and choose &quot;Save as PDF&quot; as the destination.
                </Text>
                <AppButton
                  title="Open Printable Preview"
                  onPress={handlePreviewGenerated}
                  loading={busyAction === 'preview'}
                  loadingTitle="Opening preview…"
                  disabled={Boolean(busyAction) || isGenerating}
                />
                <View style={styles.buttonSpacing}>
                  <AppButton
                    title="Print / Save as PDF"
                    variant="secondary"
                    onPress={handleWebPrint}
                    loading={busyAction === 'web-print'}
                    loadingTitle="Opening print dialog…"
                    disabled={Boolean(busyAction) || isGenerating}
                  />
                </View>
                <Pressable
                  onPress={handleWebDownloadHtml}
                  disabled={Boolean(busyAction) || isGenerating}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.textActionButton,
                    pressed && styles.pressed,
                    (Boolean(busyAction) || isGenerating) && styles.disabledOpacity,
                  ]}
                >
                  <Text style={styles.textActionLink}>Download HTML copy of report</Text>
                </Pressable>
              </>
            ) : (
              <>
                <AppButton
                  title="Preview PDF"
                  onPress={handlePreviewGenerated}
                  loading={busyAction === 'preview'}
                  loadingTitle="Opening preview…"
                  disabled={Boolean(busyAction) || isGenerating}
                  accessibilityLabel="Preview generated PDF file"
                />
                <View style={styles.buttonSpacing}>
                  <AppButton
                    title={
                      generated.isSavedToLibrary
                        ? 'Saved to Library ✓ (Save again)'
                        : 'Save PDF to My Library'
                    }
                    variant="secondary"
                    onPress={handleSaveToLibrary}
                    loading={busyAction === 'save-library'}
                    loadingTitle="Saving…"
                    disabled={Boolean(busyAction) || isGenerating}
                    accessibilityLabel="Save PDF to device library"
                  />
                </View>
                <View style={styles.buttonSpacing}>
                  <AppButton
                    title="Share PDF"
                    variant="secondary"
                    onPress={() => handleShare(generated.uri)}
                    loading={busyAction === `share-${generated.uri}`}
                    loadingTitle="Opening share menu…"
                    disabled={Boolean(busyAction) || isGenerating}
                    accessibilityLabel="Share generated PDF file"
                  />
                </View>

                <View style={styles.secondaryLinksRow}>
                  <Pressable
                    onPress={() => handleSaveExternal(generated.uri)}
                    disabled={Boolean(busyAction) || isGenerating}
                    style={({ pressed }) => [
                      styles.secondaryLinkBtn,
                      pressed && styles.pressed,
                      (Boolean(busyAction) || isGenerating) && styles.disabledOpacity,
                    ]}
                  >
                    <Text style={styles.secondaryLinkText}>
                      {Platform.OS === 'android' ? 'Save to folder…' : 'Save to Files…'}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => handlePrint(generated.uri)}
                    disabled={Boolean(busyAction) || isGenerating}
                    style={({ pressed }) => [
                      styles.secondaryLinkBtn,
                      pressed && styles.pressed,
                      (Boolean(busyAction) || isGenerating) && styles.disabledOpacity,
                    ]}
                  >
                    <Text style={styles.secondaryLinkText}>Print PDF</Text>
                  </Pressable>
                </View>

                <Text style={styles.privacyNote}>
                  PDFs are created locally on your device. Share or print only when you choose — HomeInventory never submits reports to insurers or authorities automatically.
                </Text>
              </>
            )}
          </View>
        ) : null}

        {/* 3. In-app report content preview */}
        {generated ? (
          <View style={styles.card}>
            <View style={styles.previewHeaderRow}>
              <Text style={styles.sectionTitleNoMargin}>Report Content Preview</Text>
              <Pressable
                onPress={() => setShowContentPreview((prev) => !prev)}
                accessibilityRole="button"
                style={({ pressed }) => [styles.togglePreviewBtn, pressed && styles.pressed]}
              >
                <Text style={styles.togglePreviewText}>
                  {showContentPreview ? 'Hide' : 'Show'}
                </Text>
              </Pressable>
            </View>
            <Text style={styles.helperText}>
              {generated.isWeb
                ? 'Preview of the exact content and figures in your PDF report.'
                : 'On-screen preview of your PDF contents. Tap Preview PDF above to open the actual PDF file in a native viewer.'}
            </Text>
            {showContentPreview ? renderDocumentPreview(generated.reportData) : null}
          </View>
        ) : null}

        {/* 4. Saved PDF library (native devices) */}
        {!isWebPlatform ? (
          <View style={styles.card}>
            <View style={styles.savedHeaderRow}>
              <Text style={styles.sectionTitleNoMargin}>Saved PDF Reports</Text>
              <View style={styles.countPill}>
                <Text style={styles.countPillText}>{savedPdfs.length}</Text>
              </View>
            </View>
            <Text style={styles.helperText}>
              Copies saved on this device stay here so you can preview or share them again later.
            </Text>

            {isLibraryLoading ? (
              <View style={styles.libraryLoadingRow}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={styles.libraryLoadingText}>Loading your saved PDFs…</Text>
              </View>
            ) : savedListError ? (
              <FeedbackBanner
                type="error"
                message={savedListError}
                actionLabel="Retry"
                onAction={() => setSavedPdfsVersion((version) => version + 1)}
                onDismiss={() => setSavedListError('')}
              />
            ) : savedPdfs.length === 0 ? (
              <EmptyState
                compact
                icon="📄"
                title="No saved PDFs yet"
                message='Generate a PDF above and tap "Save PDF to My Library" to keep a copy here on your device.'
              />
            ) : (
              savedPdfs.map((item) => (
                <View key={item.uri} style={styles.savedItemCard}>
                  <View style={styles.savedItemTop}>
                    <Text style={styles.savedFileIcon}>📄</Text>
                    <View style={styles.savedFileInfo}>
                      <Text style={styles.savedFileName} numberOfLines={2}>
                        {String(item.fileName || 'PDF report')}
                      </Text>
                      <Text style={styles.savedFileMeta}>
                        {[
                          formatFileSizeLabel(item.sizeBytes),
                          item.modifiedAt ? formatGenerationDate(new Date(item.modifiedAt)) : null,
                        ]
                          .filter(Boolean)
                          .join(' • ')}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.savedActionsRow}>
                    <Pressable
                      onPress={() =>
                        runAction(`preview-${item.uri}`, async () => {
                          try {
                            await previewPdfFile(item.uri);
                            if (mountedRef.current) {
                              setStatusMessage('PDF preview opened.');
                            }
                          } catch {
                            if (mountedRef.current) {
                              setErrorMessage(
                                'No PDF viewer app was found on this device. Open it with another app via Share.',
                              );
                            }
                          }
                        })
                      }
                      disabled={Boolean(busyAction) || isGenerating}
                      style={({ pressed }) => [
                        styles.savedActionBtn,
                        pressed && styles.pressed,
                        (Boolean(busyAction) || isGenerating) && styles.disabledOpacity,
                      ]}
                    >
                      <Text style={styles.savedActionText}>Preview</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => handleShare(item.uri)}
                      disabled={Boolean(busyAction) || isGenerating}
                      style={({ pressed }) => [
                        styles.savedActionBtn,
                        pressed && styles.pressed,
                        (Boolean(busyAction) || isGenerating) && styles.disabledOpacity,
                      ]}
                    >
                      <Text style={styles.savedActionText}>Share</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => handleSaveExternal(item.uri)}
                      disabled={Boolean(busyAction) || isGenerating}
                      style={({ pressed }) => [
                        styles.savedActionBtn,
                        pressed && styles.pressed,
                        (Boolean(busyAction) || isGenerating) && styles.disabledOpacity,
                      ]}
                    >
                      <Text style={styles.savedActionText}>
                        {Platform.OS === 'android' ? 'To folder' : 'To Files'}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => handleDeleteSaved(item)}
                      disabled={Boolean(busyAction) || isGenerating}
                      style={({ pressed }) => [
                        styles.savedActionBtn,
                        pressed && styles.pressed,
                        (Boolean(busyAction) || isGenerating) && styles.disabledOpacity,
                      ]}
                    >
                      <Text style={styles.savedDeleteText}>Delete</Text>
                    </Pressable>
                  </View>
                </View>
              ))
            )}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function SummaryLine({ label, value, bold = false, highlight = false, isLast = false }) {
  return (
    <View style={[styles.summaryLine, isLast && styles.summaryLineLast]}>
      <Text style={styles.summaryLineLabel}>{asSafeString(label)}</Text>
      <Text
        style={[
          styles.summaryLineValue,
          bold && styles.summaryLineValueBold,
          highlight && styles.summaryLineValueHighlight,
        ]}
      >
        {asSafeString(value).trim() || 'Not recorded'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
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
    marginBottom: 6,
  },
  subtitle: {
    fontSize: fontSizes.sm,
    lineHeight: 20,
    color: colors.mutedText,
    marginBottom: spacing.lg,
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
    marginBottom: spacing.sm,
  },
  sectionTitleNoMargin: {
    fontSize: fontSizes.lg,
    fontWeight: fontWeights.semibold,
    color: colors.text,
    flexShrink: 1,
    paddingRight: spacing.sm,
  },
  helperText: {
    fontSize: fontSizes.xs,
    lineHeight: 18,
    color: colors.mutedText,
    marginBottom: spacing.sm,
  },
  helperTextNoMargin: {
    fontSize: fontSizes.xs,
    color: colors.mutedText,
  },
  scopeRow: {
    flexDirection: 'row',
    backgroundColor: colors.background,
    borderRadius: borderRadius.md,
    padding: 4,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.sm,
  },
  scopeOption: {
    flex: 1,
    paddingVertical: spacing.xs,
    alignItems: 'center',
    borderRadius: borderRadius.sm,
  },
  scopeOptionActive: {
    backgroundColor: colors.card,
    ...shadows.sm,
  },
  scopeText: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.medium,
    color: colors.mutedText,
  },
  scopeTextActive: {
    color: colors.primary,
    fontWeight: fontWeights.semibold,
  },
  customPickerWrap: {
    marginTop: spacing.xs,
  },
  customHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  quickLinksRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  quickLinkBtn: {
    marginLeft: spacing.md,
    paddingVertical: 4,
  },
  quickLinkText: {
    fontSize: fontSizes.xs,
    fontWeight: fontWeights.semibold,
    color: colors.primary,
  },
  quickLinkMuted: {
    fontSize: fontSizes.xs,
    fontWeight: fontWeights.medium,
    color: colors.mutedText,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: spacing.xs,
  },
  filterChip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: borderRadius.pill,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: 6,
    marginBottom: 6,
  },
  filterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterText: {
    fontSize: fontSizes.xs,
    color: colors.mutedText,
    fontWeight: fontWeights.medium,
  },
  filterTextActive: {
    color: colors.white,
    fontWeight: fontWeights.semibold,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    padding: spacing.sm,
    marginBottom: spacing.xs,
    backgroundColor: colors.background,
  },
  pickerRowChecked: {
    borderColor: colors.primary,
    backgroundColor: '#F2FAF6',
  },
  checkbox: {
    width: 22,
    height: 22,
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
    fontSize: fontSizes.xs,
    fontWeight: fontWeights.bold,
  },
  pickerInfo: {
    flex: 1,
  },
  pickerName: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.semibold,
    color: colors.text,
  },
  pickerMeta: {
    fontSize: fontSizes.xs,
    color: colors.mutedText,
    marginTop: 2,
  },
  addAssetBtn: {
    marginTop: spacing.xs,
    marginBottom: spacing.sm,
  },
  optionToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
    marginTop: spacing.xs,
    marginBottom: spacing.md,
  },
  optionToggleText: {
    flex: 1,
    paddingRight: spacing.sm,
  },
  optionToggleTitle: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.semibold,
    color: colors.text,
  },
  optionToggleSub: {
    fontSize: fontSizes.xs,
    color: colors.mutedText,
    marginTop: 2,
  },
  toggleTrack: {
    width: 46,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#CBD5E1',
    padding: 3,
    justifyContent: 'center',
  },
  toggleTrackOn: {
    backgroundColor: colors.primary,
  },
  toggleThumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.white,
  },
  toggleThumbOn: {
    alignSelf: 'flex-end',
  },
  coverageControlWrap: {
    backgroundColor: colors.background,
    borderRadius: borderRadius.md,
    padding: spacing.sm,
    marginBottom: spacing.md,
  },
  coverageControlTitle: {
    fontSize: fontSizes.xs,
    fontWeight: fontWeights.semibold,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  coverageChipsRow: {
    flexDirection: 'row',
  },
  coverageChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: borderRadius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    marginRight: spacing.sm,
  },
  coverageChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  coverageChipText: {
    fontSize: fontSizes.xs,
    fontWeight: fontWeights.semibold,
    color: colors.mutedText,
  },
  coverageChipTextActive: {
    color: colors.white,
  },
  progressBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
    paddingVertical: spacing.xs,
  },
  progressText: {
    marginLeft: spacing.sm,
    fontSize: fontSizes.xs,
    color: colors.primary,
    fontWeight: fontWeights.medium,
  },
  statusBanner: {
    backgroundColor: colors.primaryLight,
    borderWidth: 1,
    borderColor: '#BFE0CF',
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  statusText: {
    fontSize: fontSizes.sm,
    lineHeight: 20,
    color: colors.primary,
  },
  pdfReadyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  pdfIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 12,
    backgroundColor: '#FDECEC',
    borderWidth: 1,
    borderColor: '#F8C8C8',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  pdfIconText: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.bold,
    color: colors.danger,
    letterSpacing: 0.5,
  },
  pdfReadyInfo: {
    flex: 1,
  },
  pdfReadyTitle: {
    fontSize: fontSizes.md,
    fontWeight: fontWeights.bold,
    color: colors.text,
  },
  pdfFileName: {
    fontSize: fontSizes.xs,
    color: colors.mutedText,
    marginTop: 2,
  },
  pdfMetaText: {
    fontSize: fontSizes.xs,
    color: colors.primary,
    marginTop: 3,
    fontWeight: fontWeights.medium,
  },
  buttonSpacing: {
    marginTop: spacing.sm,
  },
  secondaryLinksRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: spacing.sm,
  },
  secondaryLinkBtn: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  secondaryLinkText: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.semibold,
    color: colors.secondary,
  },
  textActionButton: {
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  textActionLink: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.semibold,
    color: colors.primary,
  },
  privacyNote: {
    fontSize: fontSizes.xs,
    lineHeight: 18,
    color: colors.mutedText,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
  previewHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  togglePreviewBtn: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: borderRadius.pill,
    backgroundColor: colors.primaryLight,
  },
  togglePreviewText: {
    fontSize: fontSizes.xs,
    fontWeight: fontWeights.semibold,
    color: colors.primary,
  },
  documentCard: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    backgroundColor: colors.white,
  },
  docBrandRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    borderBottomWidth: 2,
    borderBottomColor: colors.primary,
    paddingBottom: spacing.xs,
    marginBottom: spacing.sm,
  },
  docBrand: {
    fontSize: fontSizes.xs,
    fontWeight: fontWeights.bold,
    letterSpacing: 1,
    color: colors.primary,
  },
  docBadge: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  docBadgeText: {
    fontSize: 9,
    fontWeight: fontWeights.bold,
    color: colors.white,
    letterSpacing: 0.4,
  },
  docTitle: {
    fontSize: fontSizes.lg,
    fontWeight: fontWeights.bold,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  docMetaBox: {
    backgroundColor: '#F4F8F6',
    borderRadius: borderRadius.sm,
    padding: spacing.sm,
    marginBottom: spacing.sm,
  },
  docSectionTitle: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.bold,
    color: colors.text,
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  docSummaryBox: {
    backgroundColor: colors.background,
    borderRadius: borderRadius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    marginBottom: spacing.xs,
  },
  summaryLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  summaryLineLast: {
    borderBottomWidth: 0,
  },
  summaryLineLabel: {
    fontSize: fontSizes.xs,
    color: colors.mutedText,
    flex: 1.1,
    paddingRight: spacing.sm,
  },
  summaryLineValue: {
    fontSize: fontSizes.xs,
    fontWeight: fontWeights.medium,
    color: colors.text,
    flex: 1.2,
    textAlign: 'right',
  },
  summaryLineValueBold: {
    fontWeight: fontWeights.bold,
  },
  summaryLineValueHighlight: {
    color: colors.primary,
    fontWeight: fontWeights.bold,
  },
  coverageRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    borderRadius: borderRadius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    marginTop: spacing.xs,
  },
  coverageRowLast: {
    borderBottomWidth: 0,
  },
  coverageLabel: {
    fontSize: fontSizes.xs,
    fontWeight: fontWeights.bold,
    color: colors.primary,
    flex: 1.4,
    paddingRight: spacing.xs,
  },
  coverageValue: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.bold,
    color: colors.primary,
  },
  docItemCard: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.sm,
    padding: spacing.sm,
    marginBottom: spacing.sm,
    backgroundColor: '#FCFDFD',
  },
  docItemTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  docThumb: {
    width: 60,
    height: 60,
    borderRadius: borderRadius.xs,
    marginRight: spacing.sm,
    backgroundColor: colors.primaryLight,
  },
  docThumbPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
  },
  docThumbEmoji: {
    fontSize: 16,
  },
  docThumbNoPhoto: {
    fontSize: 9,
    color: colors.mutedText,
    marginTop: 2,
  },
  docItemHeaderText: {
    flex: 1,
  },
  docItemName: {
    fontSize: fontSizes.sm,
    fontWeight: fontWeights.bold,
    color: colors.text,
  },
  docItemCategory: {
    fontSize: fontSizes.xs,
    color: colors.mutedText,
    marginTop: 1,
  },
  docItemBrandModel: {
    fontSize: fontSizes.xs,
    color: colors.mutedText,
  },
  docFooterNotes: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
  },
  docFooterText: {
    fontSize: fontSizes.xs,
    lineHeight: 18,
    color: colors.mutedText,
    marginBottom: 6,
  },
  docFooterBold: {
    fontWeight: fontWeights.semibold,
  },
  savedHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  countPill: {
    backgroundColor: colors.primaryLight,
    borderRadius: borderRadius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    minWidth: 26,
    alignItems: 'center',
  },
  countPillText: {
    fontSize: fontSizes.xs,
    fontWeight: fontWeights.bold,
    color: colors.primary,
  },
  savedItemCard: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    padding: spacing.sm,
    marginBottom: spacing.sm,
    backgroundColor: colors.background,
  },
  savedItemTop: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  savedFileIcon: {
    fontSize: 24,
    marginRight: spacing.sm,
  },
  savedFileInfo: {
    flex: 1,
  },
  savedFileName: {
    fontSize: fontSizes.xs,
    fontWeight: fontWeights.semibold,
    color: colors.text,
  },
  savedFileMeta: {
    fontSize: 11,
    color: colors.mutedText,
    marginTop: 2,
  },
  savedActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  savedActionBtn: {
    paddingVertical: 6,
    paddingHorizontal: spacing.xs,
  },
  savedActionText: {
    fontSize: fontSizes.xs,
    fontWeight: fontWeights.semibold,
    color: colors.primary,
  },
  savedDeleteText: {
    fontSize: fontSizes.xs,
    fontWeight: fontWeights.semibold,
    color: colors.danger,
  },
  emptyHint: {
    fontSize: fontSizes.xs,
    lineHeight: 18,
    color: colors.mutedText,
    paddingVertical: spacing.sm,
    textAlign: 'center',
  },
  errorText: {
    fontSize: fontSizes.xs,
    color: colors.danger,
    marginBottom: spacing.sm,
  },
  disabledOpacity: {
    opacity: 0.5,
  },
  libraryLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.lg,
  },
  libraryLoadingText: {
    fontSize: fontSizes.xs,
    color: colors.mutedText,
    marginLeft: spacing.sm,
  },
  pressed: {
    opacity: 0.75,
  },
});
