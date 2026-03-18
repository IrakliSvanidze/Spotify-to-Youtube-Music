import { cookies } from 'next/headers';

type TokenCookie = {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number;
};

const COOKIE_KEYS = {
  spotify: 'stym_spotify',
  google: 'stym_google'
} as const;

function serialize(value: TokenCookie) {
  return Buffer.from(JSON.stringify(value), 'utf8').toString('base64url');
}

function deserialize(raw?: string): TokenCookie | null {
  if (!raw) return null;
  try {
    return JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as TokenCookie;
  } catch {
    return null;
  }
}

export function readTokenCookie(provider: keyof typeof COOKIE_KEYS) {
  return deserialize(cookies().get(COOKIE_KEYS[provider])?.value);
}

export function writeTokenCookie(provider: keyof typeof COOKIE_KEYS, value: TokenCookie) {
  cookies().set(COOKIE_KEYS[provider], serialize(value), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 30
  });
}

export function clearTokenCookie(provider: keyof typeof COOKIE_KEYS) {
  cookies().delete(COOKIE_KEYS[provider]);
}

export function getConnectionStatus() {
  return {
    spotifyConnected: Boolean(readTokenCookie('spotify')?.accessToken),
    googleConnected: Boolean(readTokenCookie('google')?.accessToken)
  };
}
