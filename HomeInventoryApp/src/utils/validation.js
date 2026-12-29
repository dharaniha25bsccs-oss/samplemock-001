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
