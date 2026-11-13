export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const USERNAME_RE = /^[A-Za-z0-9._-]{3,50}$/;

/**
 * Validation helpers return translation keys (not sentences) so the caller can
 * render them in the active language. Use `localizeErrors(errors, t)` below.
 */
export function validateLogin({ identifier, password }) {
  const errors = {};
  const id = identifier.trim();

  if (!id) {
    errors.identifier = 'validation.enterIdentifier';
  } else if (id.length > 100) {
    errors.identifier = 'validation.tooLong100';
  } else if (id.includes('@') && !EMAIL_RE.test(id)) {
    errors.identifier = 'validation.validEmail';
  }

  if (!password) {
    errors.password = 'validation.enterPassword';
  }

  return errors;
}

export function validateSignup(form) {
  const errors = {};
  const first = form.first_name.trim();
  const last = form.last_name.trim();
  const username = form.username.trim();
  const email = form.email.trim();

  if (first.length > 50) errors.first_name = 'validation.under50';
  if (last.length > 50) errors.last_name = 'validation.under50';

  if (!username) {
    errors.username = 'validation.chooseUsername';
  } else if (!USERNAME_RE.test(username)) {
    errors.username = 'validation.usernameRule';
  }

  if (!email) {
    errors.email = 'validation.enterEmail';
  } else if (email.length > 100 || !EMAIL_RE.test(email)) {
    errors.email = 'validation.validEmail';
  }

  if (!form.password) {
    errors.password = 'validation.createPassword';
  } else if (form.password.length < 8) {
    errors.password = 'validation.min8';
  } else if (!/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) {
    errors.password = 'validation.letterAndNumber';
  }

  if (!form.confirm) {
    errors.confirm = 'validation.reenterPassword';
  } else if (form.confirm !== form.password) {
    errors.confirm = 'validation.passwordsNoMatch';
  }

  return errors;
}

export function localizeErrors(errors, t) {
  const next = {};
  Object.entries(errors).forEach(([key, value]) => {
    next[key] = value ? t(value) : value;
  });
  return next;
}

export function passwordRequirements(password = '') {
  const length = password.length >= 8;
  const letterNumber = /[A-Za-z]/.test(password) && /\d/.test(password);

  return {
    length,
    letterNumber,
    valid: length && letterNumber,
  };
}

const STRENGTH_KEYS = [
  'auth.strength.veryWeak',
  'auth.strength.weak',
  'auth.strength.fair',
  'auth.strength.good',
  'auth.strength.strong',
];

export function passwordStrength(password) {
  if (!password) return { score: 0, labelKey: STRENGTH_KEYS[0] };

  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  score = Math.min(score, 4);
  return { score, labelKey: STRENGTH_KEYS[score] };
}
