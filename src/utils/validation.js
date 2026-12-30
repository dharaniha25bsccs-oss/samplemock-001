const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PRICE_REGEX = /^\d+(?:\.\d{1,2})?$/;
export const MIN_PASSWORD_LENGTH = 6;
export const MAX_PASSWORD_LENGTH = 72;
export const MAX_PURCHASE_PRICE = 100000000; // $100,000,000 sanity ceiling
export const MIN_PURCHASE_YEAR = 1900;

export const FIELD_LIMITS = {
  fullName: 80,
  email: 120,
  assetName: 100,
  category: 40,
  brand: 60,
  model: 60,
  serialNumber: 60,
  description: 1000,
  policyNumber: 60,
  policeReference: 60,
  incidentLocation: 120,
  reportNotes: 500,
};

const cleanString = (value) => (value === null || value === undefined ? '' : String(value));

export function validateFullName(fullName = '') {
  const value = cleanString(fullName).trim();
  if (!value) {
    return 'Full name is required';
  }
  if (value.length > FIELD_LIMITS.fullName) {
    return `Full name must be ${FIELD_LIMITS.fullName} characters or fewer`;
  }
  return '';
}

export function validateEmail(email = '') {
  const trimmedEmail = cleanString(email).trim();
  if (!trimmedEmail) {
    return 'Email is required';
  }
  if (trimmedEmail.length > FIELD_LIMITS.email) {
    return `Email must be ${FIELD_LIMITS.email} characters or fewer`;
  }
  if (!EMAIL_REGEX.test(trimmedEmail)) {
    return 'Enter a valid email address';
  }
  return '';
}

export function validatePassword(password = '') {
  const value = cleanString(password);
  if (!value) {
    return 'Password is required';
  }
  if (value.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters`;
  }
  if (value.length > MAX_PASSWORD_LENGTH) {
    return `Password must be ${MAX_PASSWORD_LENGTH} characters or fewer`;
  }
  return '';
}

export function validateConfirmPassword(confirmPassword = '', password = '') {
  const value = cleanString(confirmPassword);
  if (!value) {
    return 'Confirm password is required';
  }
  if (value.length > MAX_PASSWORD_LENGTH) {
    return `Confirm password must be ${MAX_PASSWORD_LENGTH} characters or fewer`;
  }
  if (value !== password) {
    return 'Passwords do not match';
  }
  return '';
}

export function validateLoginForm({ email = '', password = '' } = {}) {
  const errors = {
    email: validateEmail(email),
    password: validatePassword(password),
  };
  const isValid = Object.values(errors).every((error) => !error);
  return { errors, isValid };
}

export function validateRegisterForm({
  fullName = '',
  email = '',
  password = '',
  confirmPassword = '',
} = {}) {
  const errors = {
    fullName: validateFullName(fullName),
    email: validateEmail(email),
    password: validatePassword(password),
    confirmPassword: validateConfirmPassword(confirmPassword, password),
  };
  const isValid = Object.values(errors).every((error) => !error);
  return { errors, isValid };
}

export function validateAssetName(assetName = '') {
  const value = cleanString(assetName).trim();
  if (!value) {
    return 'Asset name is required';
  }
  if (value.length > FIELD_LIMITS.assetName) {
    return `Asset name must be ${FIELD_LIMITS.assetName} characters or fewer`;
  }
  return '';
}

export function validateAssetCategory(category = '') {
  const value = cleanString(category).trim();
  if (!value) {
    return 'Please select a category';
  }
  if (value.length > FIELD_LIMITS.category) {
    return `Category must be ${FIELD_LIMITS.category} characters or fewer`;
  }
  return '';
}

export function validatePurchasePrice(purchasePrice = '') {
  const raw = cleanString(purchasePrice).trim().replace(/,/g, '');
  if (!raw) {
    return 'Purchase price is required';
  }
  // Reject scientific notation ("1e5"), Infinity, hex ("0x10"), and letters.
  if (!PRICE_REGEX.test(raw)) {
    return 'Enter a valid amount (numbers only, up to 2 decimals)';
  }
  const price = Number(raw);
  if (!Number.isFinite(price) || price <= 0) {
    return 'Purchase price must be greater than 0';
  }
  if (price > MAX_PURCHASE_PRICE) {
    return 'Purchase price must be $100,000,000 or less';
  }
  return '';
}

const parseStrictCalendarDate = (value) => {
  const trimmed = cleanString(value).trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return { formatError: 'Use YYYY-MM-DD format' };

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(year, month - 1, day);
  const isRealDate =
    parsed.getFullYear() === year &&
    parsed.getMonth() === month - 1 &&
    parsed.getDate() === day;

  return { year, month, day, isRealDate };
};

const isBeforeDay = (year, month, day, reference) => {
  const value = year * 10000 + month * 100 + day;
  const limit =
    reference.getFullYear() * 10000 +
    (reference.getMonth() + 1) * 100 +
    reference.getDate();
  return value < limit;
};

const isAfterDay = (year, month, day, reference) => {
  const value = year * 10000 + month * 100 + day;
  const limit =
    reference.getFullYear() * 10000 +
    (reference.getMonth() + 1) * 100 +
    reference.getDate();
  return value > limit;
};

export function validatePurchaseDate(purchaseDate = '', referenceDate = new Date()) {
  const trimmed = cleanString(purchaseDate).trim();
  if (!trimmed) return ''; // Optional field

  const parsed = parseStrictCalendarDate(trimmed);
  if (parsed.formatError) return parsed.formatError;
  if (!parsed.isRealDate) return 'Enter a valid calendar date';

  const reference = referenceDate instanceof Date && !Number.isNaN(referenceDate.getTime())
    ? referenceDate
    : new Date();

  if (isAfterDay(parsed.year, parsed.month, parsed.day, reference)) {
    return 'Purchase date cannot be in the future';
  }
  if (parsed.year < MIN_PURCHASE_YEAR) {
    return `Purchase date must be on or after ${MIN_PURCHASE_YEAR}-01-01`;
  }
  return '';
}

export function validateIncidentDate(incidentDate = '', referenceDate = new Date()) {
  const trimmed = cleanString(incidentDate).trim();
  if (!trimmed) return ''; // Optional field

  const parsed = parseStrictCalendarDate(trimmed);
  if (parsed.formatError) return 'Use YYYY-MM-DD format';
  if (!parsed.isRealDate) return 'Enter a valid calendar date';

  const reference = referenceDate instanceof Date && !Number.isNaN(referenceDate.getTime())
    ? referenceDate
    : new Date();

  if (isAfterDay(parsed.year, parsed.month, parsed.day, reference)) {
    return 'Incident date cannot be in the future';
  }
  if (isBeforeDay(parsed.year, parsed.month, parsed.day, new Date(1900, 0, 1))) {
    return `Incident date must be on or after ${MIN_PURCHASE_YEAR}-01-01`;
  }
  return '';
}

export function validateTextLength(value, maxLength, label = 'This field') {
  const length = cleanString(value).trim().length;
  if (length > maxLength) {
    return `${label} must be ${maxLength} characters or fewer`;
  }
  return '';
}

export function validateAssetForm({
  assetName = '',
  category = '',
  brand = '',
  model = '',
  serialNumber = '',
  purchasePrice = '',
  purchaseDate = '',
  description = '',
} = {}) {
  const errors = {
    assetName: validateAssetName(assetName),
    category: validateAssetCategory(category),
    brand: validateTextLength(brand, FIELD_LIMITS.brand, 'Brand'),
    model: validateTextLength(model, FIELD_LIMITS.model, 'Model'),
    serialNumber: validateTextLength(
      serialNumber,
      FIELD_LIMITS.serialNumber,
      'Serial number',
    ),
    purchasePrice: validatePurchasePrice(purchasePrice),
    purchaseDate: validatePurchaseDate(purchaseDate),
    description: validateTextLength(description, FIELD_LIMITS.description, 'Description'),
  };
  const isValid = Object.values(errors).every((error) => !error);
  return { errors, isValid };
}
