import { getAppUrl, getSpotifyEnv } from '@/lib/env';
import { readTokenCookie, writeTokenCookie } from '@/lib/auth';
import type { SpotifyPlaylist, SpotifyTrack } from '@/lib/types';

const SPOTIFY_SCOPES = ['playlist-read-private', 'playlist-read-collaborative'];

async function spotifyFetch<T>(path: string, accessToken: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`https://api.spotify.com/v1${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {})
    },
    cache: 'no-store'
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Spotify API error (${response.status}): ${text}`);
  }

  return response.json() as Promise<T>;
}

export function getSpotifyLoginUrl() {
  const { clientId } = getSpotifyEnv();
  if (!clientId) {
    throw new Error('Missing SPOTIFY_CLIENT_ID');
  }

  const url = new URL('https://accounts.spotify.com/authorize');
  url.searchParams.set('client_id', clientId);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('redirect_uri', `${getAppUrl()}/api/auth/spotify/callback`);
  url.searchParams.set('scope', SPOTIFY_SCOPES.join(' '));
  url.searchParams.set('show_dialog', 'true');
  return url.toString();
}

export async function exchangeSpotifyCode(code: string) {
  const { clientId, clientSecret } = getSpotifyEnv();
  if (!clientId || !clientSecret) {
    throw new Error('Missing Spotify OAuth environment variables');
  }

  const body = new URLSearchParams({
    code,
    grant_type: 'authorization_code',
    redirect_uri: `${getAppUrl()}/api/auth/spotify/callback`
  });

  const basic = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  const response = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basic}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body,
    cache: 'no-store'
  });

  if (!response.ok) {
    throw new Error(`Spotify token exchange failed: ${await response.text()}`);
  }

  const payload = await response.json();
  writeTokenCookie('spotify', {
    accessToken: payload.access_token,
    refreshToken: payload.refresh_token,
    expiresAt: Date.now() + payload.expires_in * 1000
  });
}

export async function getSpotifyAccessToken() {
  const token = readTokenCookie('spotify');
  if (!token?.accessToken) {
    throw new Error('Spotify is not connected');
  }

  if (!token.expiresAt || token.expiresAt > Date.now() + 60_000) {
    return token.accessToken;
  }

  if (!token.refreshToken) {
    return token.accessToken;
  }

  const { clientId, clientSecret } = getSpotifyEnv();
  if (!clientId || !clientSecret) {
    return token.accessToken;
  }

  const basic = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: token.refreshToken
  });

  const response = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basic}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body,
    cache: 'no-store'
  });

  if (!response.ok) {
    return token.accessToken;
  }

  const payload = await response.json();
  writeTokenCookie('spotify', {
    accessToken: payload.access_token,
    refreshToken: payload.refresh_token ?? token.refreshToken,
    expiresAt: Date.now() + payload.expires_in * 1000
  });

  return payload.access_token as string;
}

export async function listSpotifyPlaylists() {
  const accessToken = await getSpotifyAccessToken();
  const playlists: SpotifyPlaylist[] = [];
  let next = '/me/playlists?limit=50';

  while (next) {
    const payload = await spotifyFetch<{
      items: Array<{
        id: string;
        name: string;
        description: string;
        images: Array<{ url: string }>;
        owner: { display_name: string };
        collaborative: boolean;
        public: boolean | null;
        tracks: { total: number };
      }>;
      next: string | null;
    }>(next.replace('https://api.spotify.com/v1', ''), accessToken);

    playlists.push(
      ...payload.items.map((playlist) => ({
        id: playlist.id,
        name: playlist.name,
        description: playlist.description,
        imageUrl: playlist.images[0]?.url ?? null,
        owner: playlist.owner.display_name,
        collaborative: playlist.collaborative,
        public: playlist.public,
        tracksTotal: playlist.tracks.total
      }))
    );

    next = payload.next?.replace('https://api.spotify.com/v1', '') ?? '';
  }

  return playlists;
}

export async function getSpotifyPlaylistTracks(playlistId: string) {
  const accessToken = await getSpotifyAccessToken();
  const tracks: SpotifyTrack[] = [];
  let next = `/playlists/${playlistId}/tracks?limit=100`;

  while (next) {
    const payload = await spotifyFetch<{
      items: Array<{
        track: null | {
          id: string;
          name: string;
          artists: Array<{ name: string }>;
          album: { name: string };
          duration_ms: number;
        };
      }>;
      next: string | null;
    }>(next, accessToken);

    tracks.push(
      ...payload.items
        .map((item) => item.track)
        .filter((track): track is NonNullable<typeof track> => Boolean(track))
        .map((track) => ({
          id: track.id,
          name: track.name,
          artists: track.artists.map((artist) => artist.name),
          album: track.album.name,
          durationMs: track.duration_ms
        }))
    );

    next = payload.next?.replace('https://api.spotify.com/v1', '') ?? '';
  }

  return tracks;
}

export async function getSpotifyPlaylistMeta(playlistId: string) {
  const accessToken = await getSpotifyAccessToken();
  return spotifyFetch<{
    id: string;
    name: string;
    description: string;
  }>(`/playlists/${playlistId}?fields=id,name,description`, accessToken);
}
