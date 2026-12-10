import { OAuth2Client } from 'google-auth-library';
import { config } from './config.js';
import { ApiError } from './http.js';

/**
 * Verify a Google ID token ("credential") from Google Identity Services.
 *
 * The endpoint must never trust client-supplied profile fields: the email and
 * name are taken from the token after Google's signature, audience and expiry
 * checks. Fail closed when no client id is configured.
 */

let oauthClient = null;

function client() {
  if (!oauthClient) oauthClient = new OAuth2Client();
  return oauthClient;
}

function clean(value, max) {
  const text = String(value ?? '').trim();
  if (!text) return '';
  return Array.from(text).slice(0, max).join('');
}

export async function verifyGoogleCredential(credential) {
  const idToken = String(credential ?? '').trim();
  if (idToken === '') {
    throw new ApiError('Google credential is required.', 422, {
      credential: 'Sign in with Google again.',
    });
  }

  if (config.google.clientId === '') {
    throw new ApiError('Google sign-in is not configured.', 503);
  }

  let payload;
  try {
    const ticket = await client().verifyIdToken({
      idToken,
      audience: config.google.clientId,
    });
    payload = ticket.getPayload();
  } catch {
    // Do not leak signature/audience details to the client.
    throw new ApiError('Google sign-in could not be verified.', 401);
  }

  const emailVerified = payload?.email_verified === true || payload?.email_verified === 'true';
  if (!payload || !payload.sub || !payload.email || !emailVerified) {
    throw new ApiError('Google account email is not verified.', 401);
  }

  return {
    subject: String(payload.sub),
    email: String(payload.email).trim().toLowerCase(),
    firstName: clean(payload.given_name, 50),
    lastName: clean(payload.family_name, 50),
    picture: typeof payload.picture === 'string' ? payload.picture : null,
  };
}
