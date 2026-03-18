import { getAppUrl, getGoogleEnv } from '@/lib/env';
import { readTokenCookie, writeTokenCookie } from '@/lib/auth';

const GOOGLE_SCOPES = [
  'openid',
  'email',
  'profile',
  'https://www.googleapis.com/auth/youtube'
];

export function getGoogleLoginUrl() {
  const { clientId } = getGoogleEnv();
  if (!clientId) {
    throw new Error('Missing GOOGLE_CLIENT_ID');
  }

  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.searchParams.set('client_id', clientId);
  url.searchParams.set('redirect_uri', `${getAppUrl()}/api/auth/google/callback`);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('access_type', 'offline');
  url.searchParams.set('prompt', 'consent');
  url.searchParams.set('scope', GOOGLE_SCOPES.join(' '));
  return url.toString();
}

export async function exchangeGoogleCode(code: string) {
  const { clientId, clientSecret } = getGoogleEnv();
  if (!clientId || !clientSecret) {
    throw new Error('Missing Google OAuth environment variables');
  }

  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: `${getAppUrl()}/api/auth/google/callback`,
      grant_type: 'authorization_code'
    }),
    cache: 'no-store'
  });

  if (!response.ok) {
    throw new Error(`Google token exchange failed: ${await response.text()}`);
  }

  const payload = await response.json();
  writeTokenCookie('google', {
    accessToken: payload.access_token,
    refreshToken: payload.refresh_token,
    expiresAt: Date.now() + payload.expires_in * 1000
  });
}

export async function getGoogleAccessToken() {
  const token = readTokenCookie('google');
  if (!token?.accessToken) {
    throw new Error('Google is not connected');
  }

  if (!token.expiresAt || token.expiresAt > Date.now() + 60_000) {
    return token.accessToken;
  }

  if (!token.refreshToken) {
    return token.accessToken;
  }

  const { clientId, clientSecret } = getGoogleEnv();
  if (!clientId || !clientSecret) {
    return token.accessToken;
  }

  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: token.refreshToken,
      grant_type: 'refresh_token'
    }),
    cache: 'no-store'
  });

  if (!response.ok) {
    return token.accessToken;
  }

  const payload = await response.json();
  writeTokenCookie('google', {
    accessToken: payload.access_token,
    refreshToken: token.refreshToken,
    expiresAt: Date.now() + payload.expires_in * 1000
  });

  return payload.access_token as string;
}
