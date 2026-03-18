import { randomUUID } from 'crypto';

import { getSpotifyPlaylistMeta, getSpotifyPlaylistTracks } from '@/lib/spotify';
import type { TransferItemResult, TransferJob } from '@/lib/types';
import { wait } from '@/lib/utils';
import { addTrackToYoutubePlaylist, createYoutubePlaylist, findClosestYoutubeMatch } from '@/lib/youtube';

declare global {
  // eslint-disable-next-line no-var
  var __transferJobs: Map<string, TransferJob> | undefined;
}

const jobs = global.__transferJobs ?? new Map<string, TransferJob>();
global.__transferJobs = jobs;

function updateJob(id: string, updater: (current: TransferJob) => TransferJob) {
  const current = jobs.get(id);
  if (!current) {
    throw new Error('Transfer job not found');
  }
  jobs.set(id, updater(current));
}

export function getTransferJob(id: string) {
  return jobs.get(id) ?? null;
}

export async function createTransferJob(playlistId: string) {
  const playlist = await getSpotifyPlaylistMeta(playlistId);
  const tracks = await getSpotifyPlaylistTracks(playlistId);
  const id = randomUUID();
  const job: TransferJob = {
    id,
    playlistId,
    playlistName: playlist.name,
    status: 'queued',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    totalTracks: tracks.length,
    processedTracks: 0,
    matchedTracks: 0,
    skippedTracks: 0,
    results: []
  };

  jobs.set(id, job);
  void runTransfer(id, playlistId, playlist.name, playlist.description, tracks);
  return job;
}

async function runTransfer(id: string, playlistId: string, playlistName: string, playlistDescription: string, tracks: Awaited<ReturnType<typeof getSpotifyPlaylistTracks>>) {
  try {
    updateJob(id, (current) => ({
      ...current,
      status: 'running',
      updatedAt: new Date().toISOString()
    }));

    const youtubePlaylist = await createYoutubePlaylist(playlistName, playlistDescription);
    updateJob(id, (current) => ({
      ...current,
      youtubePlaylistId: youtubePlaylist.id,
      youtubePlaylistUrl: youtubePlaylist.url,
      updatedAt: new Date().toISOString()
    }));

    for (const track of tracks) {
      updateJob(id, (current) => ({
        ...current,
        currentTrack: `${track.name} — ${track.artists.join(', ')}`,
        updatedAt: new Date().toISOString()
      }));

      let item: TransferItemResult;
      try {
        const match = await findClosestYoutubeMatch(track);
        if (!match || match.confidence < 0.45) {
          item = {
            spotifyTrack: track,
            status: 'skipped',
            reason: 'No confident YouTube match found'
          };
        } else {
          await addTrackToYoutubePlaylist(youtubePlaylist.id, match.videoId);
          item = {
            spotifyTrack: track,
            youtubeVideoId: match.videoId,
            youtubeTitle: match.title,
            confidence: match.confidence,
            status: 'matched'
          };
        }
      } catch (error) {
        item = {
          spotifyTrack: track,
          status: 'failed',
          reason: error instanceof Error ? error.message : 'Unknown transfer error'
        };
      }

      updateJob(id, (current) => ({
        ...current,
        processedTracks: current.processedTracks + 1,
        matchedTracks: current.matchedTracks + (item.status === 'matched' ? 1 : 0),
        skippedTracks: current.skippedTracks + (item.status !== 'matched' ? 1 : 0),
        results: [...current.results, item],
        updatedAt: new Date().toISOString()
      }));

      await wait(250);
    }

    updateJob(id, (current) => ({
      ...current,
      status: 'completed',
      currentTrack: undefined,
      updatedAt: new Date().toISOString()
    }));
  } catch (error) {
    updateJob(id, (current) => ({
      ...current,
      status: 'failed',
      error: error instanceof Error ? error.message : 'Unknown transfer error',
      currentTrack: undefined,
      updatedAt: new Date().toISOString()
    }));
  }
}
