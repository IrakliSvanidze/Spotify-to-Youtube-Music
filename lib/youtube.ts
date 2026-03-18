import { getGoogleAccessToken } from '@/lib/google';
import type { SpotifyTrack } from '@/lib/types';
import { normalize, similarity } from '@/lib/utils';

type YoutubeSearchItem = {
  id: { videoId: string };
  snippet: {
    title: string;
    channelTitle: string;
  };
};

type YoutubeVideoItem = {
  id: string;
  contentDetails: {
    duration: string;
  };
};

async function youtubeFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const accessToken = await getGoogleAccessToken();
  const response = await fetch(url, {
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
    throw new Error(`YouTube API error (${response.status}): ${text}`);
  }

  return response.json() as Promise<T>;
}

function parseDurationToMs(value: string) {
  const parts = value.match(/PT(?:(\d+)M)?(?:(\d+)S)?/);
  if (!parts) return 0;
  const minutes = Number(parts[1] ?? 0);
  const seconds = Number(parts[2] ?? 0);
  return (minutes * 60 + seconds) * 1000;
}

function buildQuery(track: SpotifyTrack) {
  return `${track.name} ${track.artists.join(' ')} official audio`;
}

function scoreCandidate(track: SpotifyTrack, title: string, channelTitle: string, durationMs: number) {
  const normalizedTitle = normalize(title);
  const titleScore = similarity(track.name, normalizedTitle);
  const artistScore = Math.max(...track.artists.map((artist) => similarity(artist, channelTitle) * 0.8 + similarity(artist, normalizedTitle)), 0);
  const durationPenalty = Math.min(Math.abs(track.durationMs - durationMs) / 30_000, 1);
  const officialBoost = /(official|topic|vevo|records|music)/i.test(channelTitle) ? 0.12 : 0;
  const lyricPenalty = /(slowed|reverb|nightcore|karaoke|8d|live|remix)/i.test(title) ? 0.25 : 0;
  const score = titleScore * 0.45 + artistScore * 0.4 + (1 - durationPenalty) * 0.15 + officialBoost - lyricPenalty;
  return Math.max(0, Math.min(1, score));
}

export async function createYoutubePlaylist(title: string, description: string) {
  const payload = await youtubeFetch<{ id: string }>('https://www.googleapis.com/youtube/v3/playlists?part=snippet,status', {
    method: 'POST',
    body: JSON.stringify({
      snippet: {
        title,
        description: description || 'Transferred from Spotify via Spotify to YouTube Music'
      },
      status: {
        privacyStatus: 'private'
      }
    })
  });

  return {
    id: payload.id,
    url: `https://music.youtube.com/playlist?list=${payload.id}`
  };
}

export async function findClosestYoutubeMatch(track: SpotifyTrack) {
  const searchQuery = buildQuery(track);
  const search = await youtubeFetch<{ items: YoutubeSearchItem[] }>(`https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoCategoryId=10&maxResults=5&q=${encodeURIComponent(searchQuery)}`);

  const ids = search.items.map((item) => item.id.videoId).filter(Boolean);
  if (ids.length === 0) {
    return null;
  }

  const details = await youtubeFetch<{ items: YoutubeVideoItem[] }>(`https://www.googleapis.com/youtube/v3/videos?part=contentDetails&id=${ids.join(',')}`);
  const durations = new Map(details.items.map((item) => [item.id, parseDurationToMs(item.contentDetails.duration)]));

  const best = search.items
    .map((item) => ({
      videoId: item.id.videoId,
      title: item.snippet.title,
      channelTitle: item.snippet.channelTitle,
      durationMs: durations.get(item.id.videoId) ?? 0,
      confidence: scoreCandidate(track, item.snippet.title, item.snippet.channelTitle, durations.get(item.id.videoId) ?? 0)
    }))
    .sort((a, b) => b.confidence - a.confidence)[0];

  return best ?? null;
}

export async function addTrackToYoutubePlaylist(playlistId: string, videoId: string) {
  await youtubeFetch('https://www.googleapis.com/youtube/v3/playlistItems?part=snippet', {
    method: 'POST',
    body: JSON.stringify({
      snippet: {
        playlistId,
        resourceId: {
          kind: 'youtube#video',
          videoId
        }
      }
    })
  });
}
