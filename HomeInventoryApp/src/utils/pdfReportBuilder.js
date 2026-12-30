/**
 * Pure data and HTML builders for the professional HomeInventory PDF report.
 *
 * This module performs NO file, network, or native calls — it only computes
 * report figures and produces a self-contained HTML document (with embedded
 * data-URI photographs where available) suitable for `expo-print`.
 *
 * Only whitelisted asset fields are read, so unrelated extra fields on asset
 * records never enter the report data or HTML.
 */

import { calculateDepreciationBreakdown, DEPRECIATION_DISCLAIMER } from './depreciation';

export const PDF_REPORT_TITLE = 'Home Asset & Insurance Report';
export const PDF_PAGE_WIDTH = 595; // A4 width in points at 72 PPI
export const PDF_PAGE_HEIGHT = 842; // A4 height in points at 72 PPI
export const DEFAULT_PDF_COVERAGE_RATE = 0.8;

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const roundCents = (value) => Math.round((Number(value) || 0) * 100) / 100;

const toNonNegativeNumber = (value) => {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric < 0) return 0;
  return numeric;
};

const cleanText = (value, fallback = 'Not recorded') => {
  if (value === null || value === undefined) return fallback;
  const str = String(value).trim();
  return str || fallback;
};

export const formatPdfCurrency = (value) => {
  const safe = Number.isFinite(Number(value)) ? Number(value) : 0;
  const fixed = safe.toFixed(2);
  const [whole, decimals] = fixed.split('.');
  const withCommas = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `$${withCommas}.${decimals}`;
};

export const formatGenerationDate = (dateInput = new Date()) => {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '';
  const hours24 = date.getHours();
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 || 12;
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${MONTHS[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}, ${hours12}:${minutes} ${period}`;
};

export const normalizeCoverageRate = (value) => {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) return DEFAULT_PDF_COVERAGE_RATE;
  const fraction = numeric > 1 ? numeric / 100 : numeric;
  return Math.min(1, Math.max(0.01, Math.round(fraction * 10000) / 10000));
};

export const buildPdfFileName = (referenceDate = new Date()) => {
  const date = referenceDate instanceof Date ? referenceDate : new Date(referenceDate);
  const safe = Number.isNaN(date.getTime()) ? new Date() : date;
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = `${safe.getFullYear()}-${pad(safe.getMonth() + 1)}-${pad(safe.getDate())}_${pad(
    safe.getHours(),
  )}-${pad(safe.getMinutes())}-${pad(safe.getSeconds())}`;
  return `HomeInventory-Report-${stamp}.pdf`;
};

export function formatFileSizeLabel(bytes) {
  const size = Number(bytes);
  if (!Number.isFinite(size) || size <= 0) return null;
  if (size < 1024) return `${Math.round(size)} B`;
  if (size < 1024 * 1024) return `${Math.round((size / 1024) * 10) / 10} KB`;
  return `${Math.round((size / (1024 * 1024)) * 10) / 10} MB`;
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Builds the structured data model for the PDF report.
 *
 * @param {Object} params
 * @param {Array} params.assets - Assets to include (already filtered to selected ones)
 * @param {Object} params.user - Authenticated user object ({ fullName, email })
 * @param {Object} params.depreciationConfig - Per-category depreciation config table
 * @param {number} params.coverageRate - Suggested coverage rate as fraction (0.8) or percent (80)
 * @param {Date|string} params.referenceDate - Deterministic generation/reference date
 * @param {Object} params.photoMap - Optional map of assetId -> data:image/...;base64,... URI
 */
export function buildPdfReportData({
  assets = [],
  user = {},
  depreciationConfig,
  coverageRate = DEFAULT_PDF_COVERAGE_RATE,
  referenceDate,
  photoMap = {},
} = {}) {
  const now =
    referenceDate instanceof Date
      ? referenceDate
      : referenceDate
        ? new Date(referenceDate)
        : new Date();
  const safeNow = Number.isNaN(now.getTime()) ? new Date() : now;
  const safeCoverageRate = normalizeCoverageRate(coverageRate);
  const coveragePercent = Math.round(safeCoverageRate * 1000) / 10;

  const list = Array.isArray(assets) ? assets : [];

  const items = list.map((asset, index) => {
    const breakdown = calculateDepreciationBreakdown(asset || {}, {
      config: depreciationConfig,
      referenceDate: safeNow,
    });

    const originalPurchasePrice = roundCents(toNonNegativeNumber(breakdown.originalPurchasePrice));
    // Per-asset estimated replacement value and estimated current asset value
    // (both computed by the shared depreciation model used on the Dashboard).
    const estimatedReplacementValue = roundCents(
      breakdown.estimatedCurrentReplacementValue ?? breakdown.estimatedValue ?? 0,
    );
    const estimatedAssetValue = roundCents(
      breakdown.estimatedCurrentValue ?? breakdown.estimatedValue ?? 0,
    );

    const id = asset?.id ?? `row-${index + 1}`;
    const photoDataUri =
      photoMap && Object.prototype.hasOwnProperty.call(photoMap, id)
        ? photoMap[id]
        : asset?.pdfPhotoDataUri || null;

    return {
      id,
      assetName: cleanText(asset?.assetName, 'Unnamed asset'),
      category: cleanText(asset?.category, 'Uncategorized'),
      brand: asset?.brand ? String(asset.brand).trim() : '',
      model: asset?.model ? String(asset.model).trim() : '',
      serialNumber: cleanText(asset?.serialNumber),
      purchaseDate: cleanText(asset?.purchaseDate, 'Not recorded'),
      originalPurchasePrice,
      formattedOriginalPurchasePrice: formatPdfCurrency(originalPurchasePrice),
      estimatedReplacementValue,
      formattedEstimatedReplacementValue: formatPdfCurrency(estimatedReplacementValue),
      estimatedAssetValue,
      formattedEstimatedAssetValue: formatPdfCurrency(estimatedAssetValue),
      // Original local URI is for the on-screen React Native preview ONLY;
      // the HTML/PDF uses `photoDataUri` (base64) so iOS WKWebView renders it reliably.
      imageUri: asset?.imageUri || null,
      photoDataUri:
        typeof photoDataUri === 'string' && photoDataUri.startsWith('data:image/')
          ? photoDataUri
          : null,
      hasPhoto: Boolean(
        typeof photoDataUri === 'string' && photoDataUri.startsWith('data:image/'),
      ),
    };
  });

  const totalOriginalPurchaseValue = roundCents(
    items.reduce((sum, item) => sum + item.originalPurchasePrice, 0),
  );
  const totalEstimatedReplacementValue = roundCents(
    items.reduce((sum, item) => sum + item.estimatedReplacementValue, 0),
  );
  const totalEstimatedAssetValue = roundCents(
    items.reduce((sum, item) => sum + item.estimatedAssetValue, 0),
  );
  const suggestedInsuranceCoverage = roundCents(totalEstimatedReplacementValue * safeCoverageRate);
  const photosIncludedCount = items.filter((item) => item.hasPhoto).length;

  return {
    title: PDF_REPORT_TITLE,
    userName: cleanText(user?.fullName || user?.name, 'Not provided'),
    generatedAtIso: safeNow.toISOString(),
    generatedDateLabel: formatGenerationDate(safeNow),
    assetCount: items.length,
    items,
    photosIncludedCount,
    photoCoverageLabel: `${photosIncludedCount} of ${items.length} asset${items.length === 1 ? '' : 's'} with photograph${items.length === 1 ? '' : 's'} attached`,
    totalOriginalPurchaseValue,
    formattedTotalOriginalPurchaseValue: formatPdfCurrency(totalOriginalPurchaseValue),
    totalEstimatedReplacementValue,
    formattedTotalEstimatedReplacementValue: formatPdfCurrency(totalEstimatedReplacementValue),
    totalEstimatedAssetValue,
    formattedTotalEstimatedAssetValue: formatPdfCurrency(totalEstimatedAssetValue),
    coverageRate: safeCoverageRate,
    coveragePercentLabel: `${coveragePercent}%`,
    suggestedInsuranceCoverage,
    formattedSuggestedInsuranceCoverage: formatPdfCurrency(suggestedInsuranceCoverage),
    valuationDisclaimer: DEPRECIATION_DISCLAIMER,
    coverageExplanation: `Suggested insurance coverage is ${coveragePercent}% of the total estimated replacement value. It is a planning guide only — confirm actual coverage limits, deductibles, and policy terms with your insurer.`,
    localGenerationNote:
      'Generated locally on your device by HomeInventory for your records and insurance planning. This document is not automatically submitted to any insurer or authority.',
  };
}

/**
 * Builds a self-contained, print-ready A4 HTML document for expo-print.
 * Photographs are embedded as base64 data URIs so iOS and Android WebViews
 * render them reliably inside PDF output.
 */
export function buildPdfReportHtml(reportData, { includeScreenToolbar = true } = {}) {
  if (!reportData) return '';

  const rowsHtml = reportData.items
    .map((item, index) => {
      const brandModel = [item.brand, item.model].filter(Boolean).join(' · ');
      const photoHtml = item.hasPhoto
        ? `<img class="asset-photo" src="${escapeHtml(item.photoDataUri)}" alt="${escapeHtml(item.assetName)}" />`
        : `<div class="photo-placeholder">No photo</div>`;

      return `
        <tr>
          <td class="col-photo">${photoHtml}</td>
          <td class="col-asset">
            <div class="asset-name">${index + 1}. ${escapeHtml(item.assetName)}</div>
            <div class="asset-sub">${escapeHtml(item.category)}</div>
            ${brandModel ? `<div class="asset-sub">${escapeHtml(brandModel)}</div>` : ''}
            <div class="asset-date">Purchased: ${escapeHtml(item.purchaseDate)}</div>
          </td>
          <td class="col-serial">${escapeHtml(item.serialNumber)}</td>
          <td class="col-price">${escapeHtml(item.formattedOriginalPurchasePrice)}</td>
          <td class="col-value">${escapeHtml(item.formattedEstimatedReplacementValue)}</td>
        </tr>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(reportData.title)}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 0;
    }
    * {
      box-sizing: border-box;
    }
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      background-color: #FFFFFF;
      color: #1F2933;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      font-size: 11px;
      line-height: 1.45;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .page {
      width: 100%;
      max-width: 100%;
      padding: 28px 32px 32px 32px;
      margin: 0;
    }
    .brand-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 2.5px solid #2F855A;
      padding-bottom: 8px;
      margin-bottom: 12px;
    }
    .brand-name {
      font-size: 13px;
      font-weight: 700;
      letter-spacing: 1.5px;
      color: #2F855A;
    }
    .brand-tag {
      font-size: 9.5px;
      font-weight: 700;
      letter-spacing: 1px;
      color: #FFFFFF;
      background-color: #2F855A;
      padding: 4px 10px;
      border-radius: 12px;
    }
    h1.report-title {
      font-size: 23px;
      line-height: 1.2;
      font-weight: 700;
      color: #1F2933;
      margin: 0 0 4px 0;
    }
    .report-subtitle {
      font-size: 11px;
      color: #6B7C8F;
      margin: 0 0 14px 0;
    }
    table.meta-table {
      width: 100%;
      border-collapse: collapse;
      background-color: #F4F8F6;
      border: 1px solid #DCEBE3;
      border-radius: 6px;
      margin-bottom: 16px;
      overflow: hidden;
    }
    table.meta-table td {
      padding: 8px 12px;
      font-size: 11px;
      vertical-align: top;
    }
    .meta-label {
      color: #6B7C8F;
      font-weight: 600;
      width: 32%;
    }
    .meta-value {
      color: #1F2933;
      font-weight: 600;
      width: 68%;
    }
    .section-heading {
      font-size: 13px;
      font-weight: 700;
      color: #1F2933;
      margin: 14px 0 8px 0;
    }
    table.summary-table {
      width: 100%;
      border-collapse: collapse;
      border: 1px solid #E3E8E6;
      border-radius: 6px;
      overflow: hidden;
      margin-bottom: 6px;
    }
    table.summary-table td {
      padding: 8px 12px;
      font-size: 11px;
      border-bottom: 1px solid #E3E8E6;
    }
    table.summary-table tr:last-child td {
      border-bottom: none;
    }
    .sum-label {
      color: #4B5B6B;
      text-align: left;
    }
    .sum-value {
      color: #1F2933;
      font-weight: 700;
      text-align: right;
      width: 34%;
    }
    tr.sum-highlight td {
      background-color: #F6F8F7;
      font-weight: 700;
      color: #1F2933;
    }
    tr.coverage-row td {
      background-color: #E6F4EE;
      color: #2F855A;
      font-size: 12.5px;
      font-weight: 700;
      padding-top: 10px;
      padding-bottom: 10px;
    }
    table.asset-table {
      width: 100%;
      border-collapse: collapse;
      border: 1px solid #E3E8E6;
      margin-bottom: 14px;
    }
    table.asset-table thead {
      display: table-header-group;
    }
    table.asset-table tr {
      page-break-inside: avoid;
      break-inside: avoid;
    }
    table.asset-table th {
      background-color: #2F855A;
      color: #FFFFFF;
      font-size: 9.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      text-align: left;
      padding: 8px 6px;
      border-bottom: 1px solid #276E4B;
    }
    table.asset-table th.col-value,
    table.asset-table th.col-price {
      text-align: right;
    }
    table.asset-table td {
      padding: 9px 6px;
      vertical-align: middle;
      border-bottom: 1px solid #E3E8E6;
      font-size: 10.5px;
    }
    table.asset-table tbody tr:nth-child(even) td {
      background-color: #FAFBFB;
    }
    td.col-photo {
      width: 74px;
      text-align: center;
    }
    .asset-photo {
      width: 62px;
      height: 62px;
      object-fit: cover;
      border-radius: 5px;
      border: 1px solid #DCE3DF;
      display: block;
      margin: 0 auto;
    }
    .photo-placeholder {
      width: 62px;
      height: 62px;
      line-height: 62px;
      text-align: center;
      border-radius: 5px;
      background-color: #F1F4F3;
      border: 1px dashed #CFDAD4;
      color: #6B7C8F;
      font-size: 9px;
      margin: 0 auto;
    }
    td.col-asset {
      width: 186px;
    }
    .asset-name {
      font-size: 11.5px;
      font-weight: 700;
      color: #1F2933;
      margin-bottom: 2px;
      word-break: break-word;
    }
    .asset-sub {
      font-size: 10px;
      color: #4B5B6B;
      margin-bottom: 1px;
      word-break: break-word;
    }
    .asset-date {
      font-size: 9.5px;
      color: #6B7C8F;
      margin-top: 2px;
    }
    td.col-serial {
      width: 98px;
      font-family: "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace;
      font-size: 10px;
      color: #1F2933;
      word-break: break-all;
    }
    td.col-price {
      width: 88px;
      text-align: right;
      font-weight: 600;
      color: #1F2933;
      white-space: nowrap;
    }
    td.col-value {
      width: 85px;
      text-align: right;
      font-weight: 700;
      color: #2F855A;
      white-space: nowrap;
    }
    .totals-card {
      page-break-inside: avoid;
      break-inside: avoid;
      border: 1px solid #DCEBE3;
      border-radius: 6px;
      background-color: #F8FBF9;
      padding: 10px 14px;
      margin-bottom: 14px;
    }
    .totals-title {
      font-size: 12px;
      font-weight: 700;
      color: #1F2933;
      margin-bottom: 6px;
    }
    .totals-row {
      display: flex;
      justify-content: space-between;
      padding: 4px 0;
      font-size: 11px;
      color: #4B5B6B;
    }
    .totals-row strong {
      color: #1F2933;
    }
    .totals-row.coverage-total {
      border-top: 1px solid #CBE5D8;
      margin-top: 4px;
      padding-top: 8px;
      font-size: 12.5px;
      font-weight: 700;
      color: #2F855A;
    }
    .totals-row.coverage-total span:last-child {
      color: #2F855A;
    }
    .notes-box {
      page-break-inside: avoid;
      break-inside: avoid;
      border-top: 1px solid #E3E8E6;
      padding-top: 10px;
      color: #6B7C8F;
      font-size: 9.5px;
      line-height: 1.5;
    }
    .notes-box p {
      margin: 0 0 5px 0;
    }
    .empty-state {
      padding: 18px;
      text-align: center;
      color: #6B7C8F;
      border: 1px dashed #CFDAD4;
      border-radius: 6px;
      margin-bottom: 14px;
    }
    .screen-toolbar {
      background-color: #1F2933;
      color: #FFFFFF;
      padding: 12px 16px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 13px;
      position: sticky;
      top: 0;
      z-index: 10;
    }
    .screen-toolbar button {
      background-color: #2F855A;
      color: #FFFFFF;
      border: none;
      padding: 10px 18px;
      border-radius: 8px;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
    }
    @media screen {
      .page {
        max-width: 794px;
        margin: 16px auto 32px auto;
        box-shadow: 0 2px 12px rgba(31, 41, 51, 0.12);
        border: 1px solid #E3E8E6;
      }
    }
    @media print {
      .screen-toolbar {
        display: none !important;
      }
      .page {
        width: 100% !important;
        max-width: 100% !important;
        margin: 0 !important;
        box-shadow: none !important;
        border: none !important;
      }
    }
  </style>
</head>
<body>
  ${
    includeScreenToolbar
      ? `<div class="screen-toolbar">
    <span>HomeInventory PDF Preview — ready to print or save as PDF</span>
    <button type="button" onclick="window.print()">Print / Save as PDF</button>
  </div>`
      : ''
  }
  <div class="page">
    <div class="brand-row">
      <span class="brand-name">HOMEINVENTORY</span>
      <span class="brand-tag">ASSET &amp; INSURANCE REPORT</span>
    </div>
    <h1 class="report-title">${escapeHtml(reportData.title)}</h1>
    <p class="report-subtitle">Professional asset register with photographs, serial numbers, and replacement values</p>

    <table class="meta-table">
      <tr>
        <td class="meta-label">User name</td>
        <td class="meta-value">${escapeHtml(reportData.userName)}</td>
      </tr>
      <tr>
        <td class="meta-label">Report generation date</td>
        <td class="meta-value">${escapeHtml(reportData.generatedDateLabel)}</td>
      </tr>
      <tr>
        <td class="meta-label">Assets listed</td>
        <td class="meta-value">${reportData.assetCount} asset${reportData.assetCount === 1 ? '' : 's'}</td>
      </tr>
      <tr>
        <td class="meta-label">Photographs</td>
        <td class="meta-value">${escapeHtml(reportData.photoCoverageLabel)}</td>
      </tr>
    </table>

    <div class="section-heading">Valuation &amp; Insurance Summary</div>
    <table class="summary-table">
      <tr>
        <td class="sum-label">Total Original Purchase Value</td>
        <td class="sum-value">${escapeHtml(reportData.formattedTotalOriginalPurchaseValue)}</td>
      </tr>
      <tr>
        <td class="sum-label">Total Estimated Asset Value</td>
        <td class="sum-value">${escapeHtml(reportData.formattedTotalEstimatedAssetValue)}</td>
      </tr>
      <tr class="sum-highlight">
        <td class="sum-label">Total Estimated Replacement Value</td>
        <td class="sum-value">${escapeHtml(reportData.formattedTotalEstimatedReplacementValue)}</td>
      </tr>
      <tr class="coverage-row">
        <td>Suggested Insurance Coverage (${escapeHtml(reportData.coveragePercentLabel)} of replacement value)</td>
        <td class="sum-value" style="color:#2F855A;">${escapeHtml(reportData.formattedSuggestedInsuranceCoverage)}</td>
      </tr>
    </table>

    <div class="section-heading">Asset List (${reportData.assetCount})</div>
    ${
      reportData.items.length > 0
        ? `<table class="asset-table">
      <thead>
        <tr>
          <th style="text-align:center;">Photo</th>
          <th>Asset Details</th>
          <th>Serial Number</th>
          <th class="col-price">Purchase Price</th>
          <th class="col-value">Est. Replacement</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}
      </tbody>
    </table>`
        : `<div class="empty-state">No assets were included in this report.</div>`
    }

    <div class="totals-card">
      <div class="totals-title">Report Totals (${reportData.assetCount} asset${reportData.assetCount === 1 ? '' : 's'})</div>
      <div class="totals-row">
        <span>Total Original Purchase Value</span>
        <strong>${escapeHtml(reportData.formattedTotalOriginalPurchaseValue)}</strong>
      </div>
      <div class="totals-row">
        <span>Total Estimated Asset Value</span>
        <strong>${escapeHtml(reportData.formattedTotalEstimatedAssetValue)}</strong>
      </div>
      <div class="totals-row">
        <span>Total Estimated Replacement Value</span>
        <strong>${escapeHtml(reportData.formattedTotalEstimatedReplacementValue)}</strong>
      </div>
      <div class="totals-row coverage-total">
        <span>Suggested Insurance Coverage (${escapeHtml(reportData.coveragePercentLabel)})</span>
        <span>${escapeHtml(reportData.formattedSuggestedInsuranceCoverage)}</span>
      </div>
    </div>

    <div class="notes-box">
      <p><strong>Valuation note:</strong> ${escapeHtml(reportData.valuationDisclaimer)}</p>
      <p><strong>Coverage note:</strong> ${escapeHtml(reportData.coverageExplanation)}</p>
      <p>${escapeHtml(reportData.localGenerationNote)}</p>
    </div>
  </div>
</body>
</html>`;
}

export default buildPdfReportHtml;
