const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MIN_PASSWORD_LENGTH = 6;

export function validateFullName(fullName = '') {
  if (!fullName || !fullName.trim()) {
    return 'Full name is required';
  }
  return '';
}

export function validateEmail(email = '') {
  const trimmedEmail = email.trim();
  if (!trimmedEmail) {
    return 'Email is required';
  }
  if (!EMAIL_REGEX.test(trimmedEmail)) {
    return 'Enter a valid email address';
  }
  return '';
}

export function validatePassword(password = '') {
  if (!password) {
    return 'Password is required';
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters`;
  }
  return '';
}

export function validateConfirmPassword(confirmPassword = '', password = '') {
  if (!confirmPassword) {
    return 'Confirm password is required';
  }
  if (confirmPassword !== password) {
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
  if (!assetName || !assetName.trim()) {
    return 'Asset name is required';
  }
  return '';
}

export function validateAssetCategory(category = '') {
  if (!category) {
    return 'Please select a category';
  }
  return '';
}

export function validatePurchasePrice(purchasePrice = '') {
  const trimmed = String(purchasePrice).trim();
  if (!trimmed) {
    return 'Purchase price is required';
  }
  const price = Number(trimmed);
  if (!Number.isFinite(price) || price <= 0) {
    return 'Purchase price must be greater than 0';
  }
  return '';
}

export function validatePurchaseDate(purchaseDate = '') {
  const trimmed = purchaseDate.trim();
  if (!trimmed) return '';

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) {
    return 'Use YYYY-MM-DD format';
  }

  const [, year, month, day] = match;
  const parsed = new Date(Number(year), Number(month) - 1, Number(day));
  const isRealDate =
    parsed.getFullYear() === Number(year) &&
    parsed.getMonth() === Number(month) - 1 &&
    parsed.getDate() === Number(day);

  return isRealDate ? '' : 'Enter a valid calendar date';
}

export function validateAssetForm({
  assetName = '',
  category = '',
  purchasePrice = '',
  purchaseDate = '',
} = {}) {
  const errors = {
    assetName: validateAssetName(assetName),
    category: validateAssetCategory(category),
    purchasePrice: validatePurchasePrice(purchasePrice),
    purchaseDate: validatePurchaseDate(purchaseDate),
  };
  const isValid = Object.values(errors).every((error) => !error);
  return { errors, isValid };
}
