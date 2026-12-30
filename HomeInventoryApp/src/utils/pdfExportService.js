/**
 * Expo-native PDF export, preview, save, and share helpers.
 *
 * Uses Expo SDK modules that ship with Expo Go:
 *  - expo-print            (HTML -> PDF rendering, print preview)
 *  - expo-file-system      (File / Directory / Paths for saving & native Quick Look / preview)
 *  - expo-sharing          (native share sheet with application/pdf MIME type)
 *  - expo-image-manipulator (downsample & base64-encode photographs for embedding in PDF)
 *
 * Nothing here ever submits a report anywhere automatically — every export,
 * preview, save, print, or share action is explicitly triggered by the user.
 */

import { Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { File, Directory, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { PDF_PAGE_WIDTH, PDF_PAGE_HEIGHT, buildPdfFileName } from './pdfReportBuilder';

const SAVED_REPORTS_FOLDER = 'reports';
const PDF_MIME_TYPE = 'application/pdf';
const PHOTO_MAX_DIMENSION = 640;

const isWeb = () => Platform.OS === 'web';

const requireNativeFileSystem = () => {
  if (isWeb()) {
    throw new Error('File system storage is only available on iOS and Android devices.');
  }
};

const isPickerCancelledError = (error) => {
  const message = String(error?.message || error || '').toLowerCase();
  return (
    message.includes('cancel') ||
    error?.code === 'ERR_PICKER_CANCELLED' ||
    error?.code === 'ERR_DOCUMENT_PICKER_CANCELED'
  );
};

const guessImageMimeFromUri = (uri) => {
  const clean = String(uri || '').split('?')[0].toLowerCase();
  if (clean.endsWith('.png')) return 'image/png';
  if (clean.endsWith('.webp')) return 'image/webp';
  if (clean.endsWith('.gif')) return 'image/gif';
  return 'image/jpeg';
};

const readUriAsDataUriFallback = async (uri) => {
  if (typeof uri !== 'string' || !uri) return null;
  if (uri.startsWith('data:image/')) return uri;

  if (!isWeb()) {
    const base64 = await new File(uri).base64();
    if (!base64) return null;
    return `data:${guessImageMimeFromUri(uri)};base64,${base64}`;
  }

  // Web fallback for blob:/data:/CORS-enabled URLs
  if (typeof fetch === 'function') {
    const response = await fetch(uri);
    const blob = await response.blob();
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Could not read image data.'));
      reader.readAsDataURL(blob);
    });
    return typeof dataUrl === 'string' && dataUrl.startsWith('data:image/') ? dataUrl : null;
  }

  return null;
};

const encodeSinglePhotoToBase64 = async (imageUri) => {
  if (typeof imageUri !== 'string' || !imageUri.trim()) return null;
  const uri = imageUri.trim();

  // 1) Preferred path: downsample with expo-image-manipulator to JPEG base64.
  let context = null;
  let imageRef = null;
  try {
    context = ImageManipulator.manipulate(uri, {
      maxWidth: PHOTO_MAX_DIMENSION,
      maxHeight: PHOTO_MAX_DIMENSION,
    });
    imageRef = await context.renderAsync();
    const saved = await imageRef.saveAsync({
      base64: true,
      compress: 0.72,
      format: SaveFormat.JPEG,
    });

    if (saved?.base64) {
      return saved.base64.startsWith('data:image/')
        ? saved.base64
        : `data:image/jpeg;base64,${saved.base64}`;
    }
  } catch (manipulateError) {
    console.warn('ImageManipulator could not encode photo, trying direct read:', manipulateError);
  } finally {
    try {
      imageRef?.release?.();
    } catch {
      // Ignore cleanup errors
    }
    try {
      context?.release?.();
    } catch {
      // Ignore cleanup errors
    }
  }

  // 2) Fallback: read file bytes as base64 directly.
  try {
    return await readUriAsDataUriFallback(uri);
  } catch (readError) {
    console.warn('Could not read photo for PDF:', uri, readError);
    return null;
  }
};

/**
 * Converts available asset photographs to compact base64 data URIs for the PDF.
 * Never rejects for a single bad photo — failed photos are simply omitted
 * and rendered with a clean placeholder in the PDF.
 */
export async function embedAssetPhotographs(assets, onProgress) {
  const list = Array.isArray(assets) ? assets : [];
  const photoMap = {};
  const uriCache = new Map();
  const totalPhotosToProcess = list.filter((item) => Boolean(item?.imageUri)).length;
  let processedPhotos = 0;
  let embeddedCount = 0;

  for (const item of list) {
    const id = item?.id;
    const uri = item?.imageUri;
    if (uri) {
      if (!uriCache.has(uri)) {
        uriCache.set(uri, await encodeSinglePhotoToBase64(uri));
      }
      const dataUri = uriCache.get(uri);
      if (dataUri) {
        photoMap[id] = dataUri;
        embeddedCount += 1;
      }
      processedPhotos += 1;
      if (typeof onProgress === 'function') {
        onProgress(processedPhotos, totalPhotosToProcess);
      }
    }
  }

  return {
    photoMap,
    embeddedCount,
    totalWithPhotos: totalPhotosToProcess,
  };
}

/**
 * Renders HTML to a real PDF file via expo-print on iOS/Android, then places a
 * cleanly named copy in the app's cache folder.
 */
export async function generatePdfFileFromHtml(html) {
  requireNativeFileSystem();

  const result = await Print.printToFileAsync({
    html,
    width: PDF_PAGE_WIDTH,
    height: PDF_PAGE_HEIGHT,
  });

  if (!result?.uri) {
    throw new Error('PDF generation did not return a file location.');
  }

  const fileName = buildPdfFileName(new Date());
  const cleanCacheFile = new File(Paths.cache, fileName);

  await new File(result.uri).copy(cleanCacheFile, { overwrite: true });

  // Clean up the random-named intermediate file from expo-print cache when distinct.
  try {
    const originalTemp = new File(result.uri);
    if (originalTemp.uri !== cleanCacheFile.uri && originalTemp.exists) {
      originalTemp.delete();
    }
  } catch {
    // Cache cleanup is best-effort
  }

  return {
    uri: cleanCacheFile.uri,
    fileName: cleanCacheFile.name || fileName,
    numberOfPages: result.numberOfPages ?? null,
    sizeBytes: cleanCacheFile.size || null,
    createdAt: Date.now(),
  };
}

// Each account's saved PDFs live in their own subdirectory so one user can never
// see, open, share, or delete another user's saved reports on a shared device.
const getUserReportsFolderName = (userId) => {
  if (!userId || typeof userId !== 'string') return null;
  return encodeURIComponent(userId).replace(/%/g, '_');
};

const getReportsDirectory = (userId, createIfMissing = true) => {
  const rootDir = new Directory(Paths.document, SAVED_REPORTS_FOLDER);
  const folderName = getUserReportsFolderName(userId);
  const dir = folderName ? new Directory(rootDir, folderName) : rootDir;
  if (createIfMissing) {
    dir.create({ intermediates: true, idempotent: true });
  }
  return dir;
};

const toSavedPdfMeta = (file) => ({
  uri: file.uri,
  fileName: file.name,
  sizeBytes: file.size || 0,
  modifiedAt: file.lastModified || 0,
  isSaved: true,
});

/**
 * Saves (or overwrites) a generated PDF into the current user's Reports library.
 */
export async function savePdfToLibrary(pdfUri, preferredFileName, userId) {
  requireNativeFileSystem();
  if (!getUserReportsFolderName(userId)) {
    throw new Error('Please log in again before saving a PDF to your library.');
  }
  const dir = getReportsDirectory(userId, true);
  const source = new File(pdfUri);
  const targetName =
    preferredFileName && preferredFileName.toLowerCase().endsWith('.pdf')
      ? preferredFileName
      : source.name;
  const target = new File(dir, targetName);
  await source.copy(target, { overwrite: true });
  return toSavedPdfMeta(target);
}

/**
 * Lists PDF reports previously saved into the current user's Reports library.
 */
export function listSavedLibraryPdfs(userId) {
  requireNativeFileSystem();
  if (!getUserReportsFolderName(userId)) return [];
  const dir = getReportsDirectory(userId, false);
  if (!dir.exists) return [];

  return dir
    .list()
    .filter((entry) => {
      const name = String(entry?.name || '').toLowerCase();
      return name.endsWith('.pdf') && !(entry instanceof Directory);
    })
    .map((entry) => toSavedPdfMeta(new File(entry.uri)))
    .sort((a, b) => {
      if (b.modifiedAt !== a.modifiedAt) return b.modifiedAt - a.modifiedAt;
      return String(b.fileName).localeCompare(String(a.fileName));
    });
}

export function deleteLibraryPdf(pdfUri, userId) {
  requireNativeFileSystem();
  // Only ever delete inside the active user's own saved-reports folder.
  const dir = getReportsDirectory(userId, false);
  if (!getUserReportsFolderName(userId) || !dir.exists) return;
  const dirUri = dir.uri.endsWith('/') ? dir.uri : `${dir.uri}/`;
  if (typeof pdfUri !== 'string' || !pdfUri.startsWith(dirUri)) return;
  const file = new File(pdfUri);
  if (file.exists) {
    file.delete();
  }
}

/**
 * Previews a PDF file natively:
 *  1. File.preview() -> iOS Quick Look / Android PDF viewer intent
 *  2. Fallback: Print.printAsync({ uri }) -> native print preview of the PDF (renders every page)
 * Returns which mode was opened ('preview' | 'print-preview').
 */
export async function previewPdfFile(pdfUri) {
  requireNativeFileSystem();
  const file = new File(pdfUri);
  if (!file.exists) {
    throw new Error('This PDF file could not be found. It may have been moved or deleted.');
  }

  let canUseNativeViewer = false;
  try {
    canUseNativeViewer = await file.canPreview({ mimeType: PDF_MIME_TYPE });
  } catch {
    canUseNativeViewer = false;
  }

  if (canUseNativeViewer) {
    try {
      await file.preview({ title: file.name, mimeType: PDF_MIME_TYPE });
      return 'preview';
    } catch (previewError) {
      console.warn('Native PDF preview failed, falling back to print preview:', previewError);
    }
  }

  // Fallback to expo-print's native preview (renders the PDF pages in system preview UI)
  await Print.printAsync({ uri: pdfUri });
  return 'print-preview';
}

export async function printPdfFile(pdfUri) {
  await Print.printAsync({ uri: pdfUri });
}

/**
 * Opens the native share sheet to share the actual PDF file.
 */
export async function sharePdfFile(pdfUri) {
  const available = await Sharing.isAvailableAsync();
  if (!available) {
    return { shared: false, reason: 'unavailable' };
  }

  await Sharing.shareAsync(pdfUri, {
    mimeType: PDF_MIME_TYPE,
    dialogTitle: 'Share HomeInventory PDF Report',
    UTI: 'com.adobe.pdf',
  });
  return { shared: true };
}

/**
 * Lets the user save a copy to a folder they choose.
 * - Android: Storage Access Framework folder picker (Directory.pickDirectoryAsync)
 * - iOS: native share sheet ("Save to Files" option)
 * Returns { saved, mode: 'folder' | 'share-sheet', cancelled? }
 */
export async function savePdfToUserChosenLocation(pdfUri) {
  requireNativeFileSystem();

  if (Platform.OS === 'android') {
    try {
      const pickedDirectory = await Directory.pickDirectoryAsync();
      if (!pickedDirectory) return { saved: false, cancelled: true };
      const source = new File(pdfUri);
      // Copying into a Directory uses the source's clean filename (foo.pdf).
      await source.copy(pickedDirectory, { overwrite: true });
      return { saved: true, mode: 'folder' };
    } catch (error) {
      if (isPickerCancelledError(error)) {
        return { saved: false, cancelled: true };
      }
      throw error;
    }
  }

  // iOS: share sheet includes "Save to Files" for iCloud Drive / On My iPhone.
  const result = await sharePdfFile(pdfUri);
  if (!result.shared) {
    return { saved: false, mode: 'unavailable' };
  }
  return { saved: true, mode: 'share-sheet' };
}

// ---------------------------------------------------------------------------
// Web-only helpers (browser print-to-PDF and HTML preview/download)
// Never touch expo-file-system on web because it is unsupported there.
// ---------------------------------------------------------------------------

export function openWebPrintablePreview(html) {
  if (typeof window === 'undefined') return false;
  const win = window.open('', '_blank');
  if (!win) return false;
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  return true;
}

export function printWebHtml(html) {
  return new Promise((resolve, reject) => {
    if (typeof document === 'undefined' || typeof window === 'undefined') {
      reject(new Error('Printing is not available in this environment.'));
      return;
    }

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.style.opacity = '0';
    iframe.setAttribute('aria-hidden', 'true');

    const cleanup = () => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    };

    iframe.onload = () => {
      // Allow embedded data-URI images to finish decoding before printing
      setTimeout(() => {
        try {
          const win = iframe.contentWindow;
          if (!win) throw new Error('Print frame unavailable.');
          win.focus();
          win.print();
          resolve();
          setTimeout(cleanup, 60000);
        } catch (error) {
          cleanup();
          reject(error);
        }
      }, 500);
    };

    try {
      document.body.appendChild(iframe);
      iframe.srcdoc = html;
    } catch (error) {
      cleanup();
      reject(error);
    }
  });
}

export function downloadWebHtml(html, fileName) {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return false;
  const baseName = String(fileName || 'HomeInventory-Report').replace(/\.pdf$/i, '');
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${baseName}.html`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return true;
}
