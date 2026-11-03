export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const USERNAME_RE = /^[A-Za-z0-9._-]{3,50}$/;

export function validateLogin({ identifier, password }) {
  const errors = {};
  const id = identifier.trim();

  if (!id) {
    errors.identifier = 'Enter your username or email.';
  } else if (id.length > 100) {
    errors.identifier = 'That is too long (max 100 characters).';
  } else if (id.includes('@') && !EMAIL_RE.test(id)) {
    errors.identifier = 'Enter a valid email address.';
  }

  if (!password) {
    errors.password = 'Enter your password.';
  }

  return errors;
}

export function validateSignup(form) {
  const errors = {};
  const first = form.first_name.trim();
  const last = form.last_name.trim();
  const username = form.username.trim();
  const email = form.email.trim();

  if (first.length > 50) errors.first_name = 'Keep it under 50 characters.';
  if (last.length > 50) errors.last_name = 'Keep it under 50 characters.';

  if (!username) {
    errors.username = 'Choose a username.';
  } else if (!USERNAME_RE.test(username)) {
    errors.username = '3-50 characters: letters, numbers, dot, dash or underscore.';
  }

  if (!email) {
    errors.email = 'Enter your email.';
  } else if (email.length > 100 || !EMAIL_RE.test(email)) {
    errors.email = 'Enter a valid email address.';
  }

  if (!form.password) {
    errors.password = 'Create a password.';
  } else if (form.password.length < 8) {
    errors.password = 'Use at least 8 characters.';
  } else if (!/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) {
    errors.password = 'Include at least one letter and one number.';
  }

  if (!form.confirm) {
    errors.confirm = 'Re-enter your password.';
  } else if (form.confirm !== form.password) {
    errors.confirm = 'Passwords do not match.';
  }

  return errors;
}

const STRENGTH_LABELS = ['Very weak', 'Weak', 'Fair', 'Good', 'Strong'];

export function passwordStrength(password) {
  if (!password) return { score: 0, label: STRENGTH_LABELS[0] };

  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  score = Math.min(score, 4);
  return { score, label: STRENGTH_LABELS[score] };
}
