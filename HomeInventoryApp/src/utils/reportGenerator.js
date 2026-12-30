/**
 * Pure helpers for generating ready-made asset registers for insurance claims
 * and theft reports.
 *
 * These functions ONLY assemble data and text locally. They never perform any
 * network request and never submit an insurance claim or police report.
 */

import { calculateEstimatedValue, DEPRECIATION_DISCLAIMER } from './depreciation';

export const REPORT_TYPES = {
  INSURANCE: 'insurance',
  THEFT: 'theft',
};

export const REPORT_TYPE_OPTIONS = [
  {
    id: REPORT_TYPES.INSURANCE,
    label: 'Insurance Claim',
    title: 'Home Insurance Claim Asset Register',
    badge: 'INSURANCE CLAIM',
    description:
      'Schedule of belongings and values formatted to attach to a home insurance claim or email to your insurer.',
  },
  {
    id: REPORT_TYPES.THEFT,
    label: 'Theft Report',
    title: 'Theft / Stolen Property Report Register',
    badge: 'THEFT REPORT',
    description:
      'Itemised register with serial numbers, identifying details, and photographs to support a police theft report.',
  },
];

export const NO_AUTO_SUBMISSION_NOTICE =
  'Generated locally on your device for your records only. HomeInventory does not submit insurance claims or police reports — you choose if, when, and how to use this report.';

export const getReportTypeConfig = (reportType) =>
  REPORT_TYPE_OPTIONS.find((option) => option.id === reportType) || REPORT_TYPE_OPTIONS[0];

export const formatReportCurrency = (value) => {
  const numeric = Number(value);
  const safe = Number.isFinite(numeric) ? numeric : 0;
  const fixed = safe.toFixed(2);
  const [whole, decimals] = fixed.split('.');
  const withCommas = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `$${withCommas}.${decimals}`;
};

const cleanText = (value, fallback = 'Not recorded') => {
  if (value === null || value === undefined) return fallback;
  const str = String(value).trim();
  return str ? str : fallback;
};

const roundCents = (value) => Math.round((Number(value) || 0) * 100) / 100;

export const formatReportDateTime = (dateInput) => {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const pad = (num) => String(num).padStart(2, '0');

export const buildReportReference = (reportType, dateInput) => {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date;
  const prefix = reportType === REPORT_TYPES.THEFT ? 'THF' : 'INS';
  const stamp = `${safeDate.getFullYear()}${pad(safeDate.getMonth() + 1)}${pad(safeDate.getDate())}-${pad(
    safeDate.getHours(),
  )}${pad(safeDate.getMinutes())}${pad(safeDate.getSeconds())}`;
  return `${prefix}-${stamp}`;
};

/**
 * Maps an inventory asset to the exact fields required on the report.
 */
export function buildReportAssetEntry(asset, options = {}) {
  const { depreciationConfig, referenceDate } = options;
  const purchasePriceRaw = Number(asset?.purchasePrice);
  const purchasePrice =
    Number.isFinite(purchasePriceRaw) && purchasePriceRaw > 0 ? purchasePriceRaw : 0;

  const estimatedCurrentValue = calculateEstimatedValue(asset || {}, {
    config: depreciationConfig,
    referenceDate,
  });

  return {
    id: asset?.id ?? null,
    assetName: cleanText(asset?.assetName, 'Unnamed asset'),
    category: cleanText(asset?.category, 'Uncategorized'),
    brand: cleanText(asset?.brand),
    model: cleanText(asset?.model),
    serialNumber: cleanText(asset?.serialNumber),
    purchasePrice: roundCents(purchasePrice),
    formattedPurchasePrice: formatReportCurrency(purchasePrice),
    purchaseDate: cleanText(asset?.purchaseDate, 'Not recorded'),
    estimatedCurrentValue: roundCents(estimatedCurrentValue),
    formattedEstimatedCurrentValue: formatReportCurrency(estimatedCurrentValue),
    imageUri: asset?.imageUri || asset?.image || null,
    hasPhoto: Boolean(asset?.imageUri || asset?.image),
    condition: asset?.condition ? String(asset.condition) : '',
    description: asset?.description ? String(asset.description) : '',
  };
}

/**
 * Builds a complete, structured asset register report from selected asset IDs.
 * Does NOT submit or transmit anything.
 */
export function generateAssetReport({
  reportType = REPORT_TYPES.INSURANCE,
  assets = [],
  selectedIds = [],
  ownerDetails = {},
  incidentDetails = {},
  depreciationConfig,
  referenceDate,
} = {}) {
  const config = getReportTypeConfig(reportType);
  const now = referenceDate || new Date();
  const referenceNumber = buildReportReference(config.id, now);
  const generatedDateLabel = formatReportDateTime(now);

  const idSet = new Set((selectedIds || []).map((id) => String(id)));
  const chosenAssets = (Array.isArray(assets) ? assets : []).filter((asset) =>
    idSet.has(String(asset?.id)),
  );

  const items = chosenAssets.map((asset) =>
    buildReportAssetEntry(asset, { depreciationConfig, referenceDate: now }),
  );

  const totalPurchaseValue = roundCents(
    items.reduce((sum, item) => sum + item.purchasePrice, 0),
  );
  const totalEstimatedValue = roundCents(
    items.reduce((sum, item) => sum + item.estimatedCurrentValue, 0),
  );

  return {
    referenceNumber,
    reportType: config.id,
    reportTypeLabel: config.label,
    reportBadge: config.badge,
    reportTitle: config.title,
    generatedAt: now instanceof Date ? now.toISOString() : new Date(now).toISOString(),
    generatedDateLabel,
    ownerName: cleanText(ownerDetails.fullName || ownerDetails.ownerName, 'Not provided'),
    // Insurance-specific field (policy number) or theft-specific field (police report ref / station)
    secondaryLabel:
      config.id === REPORT_TYPES.THEFT ? 'Police station / reference' : 'Insurance policy number',
    secondaryValue:
      config.id === REPORT_TYPES.THEFT
        ? cleanText(incidentDetails.authorityReference, 'Not provided')
        : cleanText(incidentDetails.policyNumber, 'Not provided'),
    incidentDateLabel: config.id === REPORT_TYPES.THEFT ? 'Date of theft' : 'Incident / loss date',
    incidentDate: cleanText(incidentDetails.incidentDate, 'Not provided'),
    incidentLocation: cleanText(incidentDetails.incidentLocation, 'Not provided'),
    notes: incidentDetails.notes ? String(incidentDetails.notes).trim() : '',
    itemCount: items.length,
    totalPurchaseValue,
    formattedTotalPurchaseValue: formatReportCurrency(totalPurchaseValue),
    totalEstimatedValue,
    formattedTotalEstimatedValue: formatReportCurrency(totalEstimatedValue),
    items,
    // Explicit flags and copy making clear this report was NOT submitted anywhere.
    notSubmitted: true,
    submissionNotice: NO_AUTO_SUBMISSION_NOTICE,
    valuationDisclaimer: DEPRECIATION_DISCLAIMER,
  };
}

/**
 * Formats the structured report as a clean plain-text document suitable for
 * copying into an email, claim form, or police report attachment.
 */
export function formatReportAsText(report) {
  if (!report) return '';

  const lines = [
    report.reportTitle.toUpperCase(),
    '==============================================',
    `Reference: ${report.referenceNumber}`,
    `Generated: ${report.generatedDateLabel}`,
    `Report Type: ${report.reportTypeLabel}`,
    '',
    'REPORT DETAILS',
    '--------------',
    `Name: ${report.ownerName}`,
    `${report.secondaryLabel}: ${report.secondaryValue}`,
    `${report.incidentDateLabel}: ${report.incidentDate}`,
    `Incident location: ${report.incidentLocation}`,
  ];

  if (report.notes) {
    lines.push(`Notes: ${report.notes}`);
  }

  lines.push(
    '',
    'SUMMARY',
    '-------',
    `Assets listed: ${report.itemCount}`,
    `Total purchase price: ${report.formattedTotalPurchaseValue}`,
    `Total estimated current value: ${report.formattedTotalEstimatedValue}`,
    '',
    'ASSET REGISTER',
    '--------------',
  );

  report.items.forEach((item, index) => {
    lines.push(
      `${index + 1}. ${item.assetName}`,
      `   Category: ${item.category}`,
      `   Brand: ${item.brand}`,
      `   Model: ${item.model}`,
      `   Serial Number: ${item.serialNumber}`,
      `   Purchase Price: ${item.formattedPurchasePrice}`,
      `   Purchase Date: ${item.purchaseDate}`,
      `   Estimated Current Value: ${item.formattedEstimatedCurrentValue}`,
      `   Photograph: ${item.hasPhoto ? 'Available (view photograph in the on-screen report)' : 'No photograph on file'}`,
    );
    if (item.condition) lines.push(`   Condition: ${item.condition}`);
    if (item.description) lines.push(`   Description: ${item.description}`);
    lines.push('');
  });

  lines.push(
    'VALUATION NOTE',
    report.valuationDisclaimer,
    '',
    'IMPORTANT',
    report.submissionNotice,
  );

  return lines.join('\n');
}

export default generateAssetReport;
