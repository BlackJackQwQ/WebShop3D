/**
 * Backend auth errors are English strings. These helpers map the known
 * messages and status codes onto translation keys so the UI can render
 * them in the active language.
 */

const FIELD_MESSAGE_KEYS = {
  'Enter your username or email.': 'validation.enterIdentifier',
  'Enter your password.': 'validation.enterPassword',
  '3-50 characters: letters, numbers, dot, dash or underscore.': 'validation.usernameRule',
  'That username is already taken.': 'validation.usernameTaken',
  'Enter a valid email address.': 'validation.validEmail',
  'Invalid email.': 'validation.validEmail',
  'Use at least 8 characters with a letter and a number.': 'validation.weakPassword',
  'Too weak.': 'validation.weakPassword',
  'Passwords do not match.': 'validation.passwordsNoMatch',
  'Incorrect password.': 'validation.currentPasswordIncorrect',
  'Max 50 characters.': 'validation.under50',
  'Username must be 3-50 characters.': 'validation.usernameRule',
  'That email is already registered.': 'auth.errorAccountExists',
};

const MESSAGE_KEYS = {
  'Incorrect username/email or password.': 'auth.errorInvalidCredentials',
  'This account has been deactivated.': 'auth.errorDeactivated',
  'Username or email already exists.': 'auth.errorAccountExists',
  'This account already exists.': 'auth.errorAccountExists',
  'Username already taken.': 'validation.usernameTaken',
  'That username is already taken.': 'validation.usernameTaken',
  'That email is already registered.': 'auth.errorAccountExists',
  'Username must be 3-50 characters.': 'validation.usernameRule',
  'Not authenticated.': 'auth.errorSessionExpired',
  'Not signed in.': 'auth.errorSessionExpired',
  'Account not found.': 'auth.errorSessionExpired',
  'Current password is incorrect.': 'validation.currentPasswordIncorrect',
  'Use at least 8 characters with a letter and a number.': 'validation.weakPassword',
  'Passwords do not match.': 'validation.passwordsNoMatch',
  'Please fix the highlighted fields.': 'auth.pleaseFix',
  'Failed to complete setup.': 'googleSetup.failed',
  'Invalid or missing CSRF token.': 'auth.errorCsrf',
  'Cross-site request blocked.': 'auth.errorCsrf',
  'Google credential is required.': 'auth.errorGoogle',
  'Google sign-in could not be verified.': 'auth.errorGoogle',
  'Google account email is not verified.': 'auth.errorGoogle',
  'Google sign-in is not configured.': 'auth.errorGoogle',
};

const STATUS_KEYS = {
  login: {
    401: 'auth.errorInvalidCredentials',
    403: 'auth.errorDeactivated',
    422: 'auth.pleaseFix',
  },
  register: {
    403: 'auth.errorDeactivated',
    409: 'auth.errorAccountExists',
    422: 'auth.pleaseFix',
  },
  setup: {
    401: 'auth.errorSessionExpired',
    409: 'validation.usernameTaken',
    422: 'auth.pleaseFix',
  },
  update: {
    401: 'auth.errorSessionExpired',
    409: 'validation.usernameTaken',
    422: 'auth.pleaseFix',
  },
};

export function fieldErrorsToKeys(fields) {
  if (!fields) return {};

  const next = {};
  Object.entries(fields).forEach(([field, message]) => {
    next[field] = FIELD_MESSAGE_KEYS[message] || 'validation.invalidField';
  });
  return next;
}

export function authErrorToKey(err, context = 'generic') {
  if (!err) return 'auth.errorGeneric';
  if (err.status === 0) return 'auth.errorNetwork';

  if (err.message && MESSAGE_KEYS[err.message]) {
    return MESSAGE_KEYS[err.message];
  }

  if (err.status === 429) return 'auth.errorRateLimited';

  const byStatus = STATUS_KEYS[context] || {};
  if (err.status && byStatus[err.status]) {
    return byStatus[err.status];
  }

  return 'auth.errorGeneric';
}
