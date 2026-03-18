const requiredPublicEnv = ['NEXT_PUBLIC_APP_URL'];

export function getAppUrl() {
  return process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000';
}

export function validateBaseEnv() {
  const missing = requiredPublicEnv.filter((key) => !process.env[key]);
  return {
    valid: missing.length === 0,
    missing
  };
}

export function getSpotifyEnv() {
  return {
    clientId: process.env.SPOTIFY_CLIENT_ID,
    clientSecret: process.env.SPOTIFY_CLIENT_SECRET
  };
}

export function getGoogleEnv() {
  return {
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET
  };
}
