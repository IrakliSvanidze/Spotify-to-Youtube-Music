import { ConnectCard } from '@/app/components/ConnectCard';
import { PlaylistTransferApp } from '@/app/components/PlaylistTransferApp';
import { getConnectionStatus } from '@/lib/auth';
import { validateBaseEnv } from '@/lib/env';
import { listSpotifyPlaylists } from '@/lib/spotify';
import type { SpotifyPlaylist } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function Home({ searchParams }: { searchParams?: { error?: string } }) {
  const connectionStatus = getConnectionStatus();
  const baseEnv = validateBaseEnv();

  let playlists: SpotifyPlaylist[] = [];
  let initialError = searchParams?.error;

  if (connectionStatus.spotifyConnected) {
    try {
      playlists = await listSpotifyPlaylists();
    } catch (error) {
      initialError = error instanceof Error ? error.message : 'Failed to load Spotify playlists';
    }
  }

  return (
    <main className="shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Spotify → YouTube Music</p>
          <h1 className="brand">Playlist transfer studio</h1>
        </div>
        <div className="topbar__actions">
          <ConnectCard
            accent="spotify"
            connected={connectionStatus.spotifyConnected}
            description="Read owned, followed, and collaborative playlists with track counts."
            href="/api/auth/spotify/login"
            title="Spotify"
          />
          <ConnectCard
            accent="youtube"
            connected={connectionStatus.googleConnected}
            description="Create the destination playlist and add matched songs to YouTube Music."
            href="/api/auth/google/login"
            title="Google / YouTube"
          />
        </div>
      </header>

      <PlaylistTransferApp
        connectionStatus={connectionStatus}
        envMissing={baseEnv.missing}
        initialError={initialError}
        initialPlaylists={playlists}
      />
    </main>
  );
}
