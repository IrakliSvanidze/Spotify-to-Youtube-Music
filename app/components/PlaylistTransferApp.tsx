'use client';

import { useEffect, useMemo, useState, type ChangeEvent } from 'react';

import type { ConnectionStatus, SpotifyPlaylist, TransferJob } from '@/lib/types';
import { formatCount, truncate } from '@/lib/utils';

type PlaylistTransferAppProps = {
  initialPlaylists: SpotifyPlaylist[];
  initialError?: string;
  connectionStatus: ConnectionStatus;
  envMissing: string[];
};

export function PlaylistTransferApp({
  initialPlaylists,
  initialError,
  connectionStatus,
  envMissing
}: PlaylistTransferAppProps) {
  const [playlists] = useState(initialPlaylists);
  const [selectedPlaylist, setSelectedPlaylist] = useState<SpotifyPlaylist | null>(initialPlaylists[0] ?? null);
  const [transfer, setTransfer] = useState<TransferJob | null>(null);
  const [transferError, setTransferError] = useState<string | null>(initialError ?? null);
  const [startingTransfer, setStartingTransfer] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!transfer || transfer.status === 'completed' || transfer.status === 'failed') {
      return;
    }

    const interval = window.setInterval(async () => {
      const response = await fetch(`/api/transfers/${transfer.id}`, { cache: 'no-store' });
      const payload = await response.json();
      if (response.ok) {
        setTransfer(payload.job);
      }
    }, 1200);

    return () => window.clearInterval(interval);
  }, [transfer]);

  const filteredPlaylists = useMemo(() => {
    if (!query) return playlists;
    const needle = query.toLowerCase();
    return playlists.filter((playlist) =>
      [playlist.name, playlist.owner, playlist.description].some((value) => value?.toLowerCase().includes(needle))
    );
  }, [playlists, query]);

  async function startTransfer() {
    if (!selectedPlaylist) return;
    setStartingTransfer(true);
    setTransferError(null);

    try {
      const response = await fetch('/api/transfers', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ playlistId: selectedPlaylist.id })
      });
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.error ?? 'Transfer failed to start');
      }

      setTransfer(payload.job);
    } catch (error) {
      setTransferError(error instanceof Error ? error.message : 'Transfer failed to start');
    } finally {
      setStartingTransfer(false);
    }
  }

  const progress = transfer && transfer.totalTracks > 0 ? Math.round((transfer.processedTracks / transfer.totalTracks) * 100) : 0;

  return (
    <div className="app-grid">
      <section className="hero card gradient-card">
        <div>
          <p className="eyebrow">Production-ready workflow</p>
          <h1>Move Spotify playlists to YouTube Music with live progress.</h1>
          <p className="hero-copy">
            Connect both accounts, browse every owned, followed, or collaborative Spotify playlist, then recreate it on
            YouTube Music with automatic closest-match search.
          </p>
        </div>
        <div className="hero-stats">
          <div>
            <span>{formatCount(playlists.length)}</span>
            <small>Spotify playlists ready</small>
          </div>
          <div>
            <span>{selectedPlaylist ? formatCount(selectedPlaylist.tracksTotal) : '0'}</span>
            <small>Tracks in selection</small>
          </div>
          <div>
            <span>{transfer ? `${progress}%` : 'Live'}</span>
            <small>Transfer progress</small>
          </div>
        </div>
      </section>

      {envMissing.length > 0 ? (
        <section className="card banner banner--warning">
          <strong>Missing environment variables:</strong> {envMissing.join(', ')}. Add them before using OAuth in a
          deployed environment.
        </section>
      ) : null}

      {transferError ? (
        <section className="card banner banner--error">
          <strong>Heads up:</strong> {transferError}
        </section>
      ) : null}

      <section className="dashboard-grid">
        <div className="card stack-lg">
          <div className="section-header">
            <div>
              <p className="eyebrow">Spotify library</p>
              <h2>Choose a playlist to transfer</h2>
            </div>
            <input
              aria-label="Search playlists"
              className="search-input"
              placeholder="Search playlists, owners, descriptions..."
              value={query}
              onChange={(event: ChangeEvent<HTMLInputElement>) => setQuery(event.target.value)}
            />
          </div>

          <div className="playlist-list">
            {filteredPlaylists.length === 0 ? (
              <div className="empty-state">
                <h3>No playlists available yet</h3>
                <p>Connect Spotify to load your library, including followed and collaborative playlists.</p>
              </div>
            ) : (
              filteredPlaylists.map((playlist) => (
                <button
                  key={playlist.id}
                  className={`playlist-card ${selectedPlaylist?.id === playlist.id ? 'playlist-card--active' : ''}`}
                  onClick={() => setSelectedPlaylist(playlist)}
                  type="button"
                >
                  <div className="playlist-card__art" style={{ backgroundImage: playlist.imageUrl ? `url(${playlist.imageUrl})` : undefined }}>
                    {!playlist.imageUrl ? playlist.name.slice(0, 1) : null}
                  </div>
                  <div className="playlist-card__content">
                    <div className="playlist-card__title-row">
                      <h3>{playlist.name}</h3>
                      <span>{formatCount(playlist.tracksTotal)} songs</span>
                    </div>
                    <p>{truncate(playlist.description || 'No description')}</p>
                    <div className="playlist-card__meta">
                      <span>{playlist.owner}</span>
                      {playlist.collaborative ? <span>Collaborative</span> : null}
                      {playlist.public === false ? <span>Private</span> : <span>Public/Followed</span>}
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="stack-lg">
          <div className="card stack-md">
            <div className="section-header">
              <div>
                <p className="eyebrow">Transfer controls</p>
                <h2>{selectedPlaylist?.name ?? 'Select a playlist'}</h2>
              </div>
              {selectedPlaylist ? <span className="pill">{formatCount(selectedPlaylist.tracksTotal)} tracks</span> : null}
            </div>
            <p className="muted">
              The app creates a new YouTube Music playlist with the same name, searches the closest match for each song,
              and streams progress while it works.
            </p>
            <button
              className="button button--large"
              disabled={!connectionStatus.spotifyConnected || !connectionStatus.googleConnected || !selectedPlaylist || startingTransfer}
              onClick={startTransfer}
              type="button"
            >
              {startingTransfer ? 'Starting transfer…' : 'Transfer playlist'}
            </button>
            <div className="requirements-grid">
              <div className={`requirement ${connectionStatus.spotifyConnected ? 'requirement--ok' : ''}`}>
                Spotify account {connectionStatus.spotifyConnected ? 'connected' : 'required'}
              </div>
              <div className={`requirement ${connectionStatus.googleConnected ? 'requirement--ok' : ''}`}>
                Google account {connectionStatus.googleConnected ? 'connected' : 'required'}
              </div>
            </div>
          </div>

          <div className="card stack-md">
            <div className="section-header">
              <div>
                <p className="eyebrow">Progress</p>
                <h2>{transfer ? transfer.status.toUpperCase() : 'Waiting to start'}</h2>
              </div>
              {transfer ? <span className="pill">{progress}%</span> : null}
            </div>
            <div className="progress-shell">
              <div className="progress-bar" style={{ width: `${progress}%` }} />
            </div>
            <div className="metrics-grid">
              <div>
                <strong>{transfer?.processedTracks ?? 0}</strong>
                <span>Processed</span>
              </div>
              <div>
                <strong>{transfer?.matchedTracks ?? 0}</strong>
                <span>Matched</span>
              </div>
              <div>
                <strong>{transfer?.skippedTracks ?? 0}</strong>
                <span>Skipped</span>
              </div>
            </div>
            <p className="muted">{transfer?.currentTrack ? `Now matching ${transfer.currentTrack}` : 'Start a transfer to see live updates.'}</p>
            {transfer?.youtubePlaylistUrl ? (
              <a className="inline-link" href={transfer.youtubePlaylistUrl} rel="noreferrer" target="_blank">
                Open created YouTube Music playlist ↗
              </a>
            ) : null}
          </div>

          <div className="card stack-md">
            <div className="section-header">
              <div>
                <p className="eyebrow">Track results</p>
                <h2>Closest-match decisions</h2>
              </div>
            </div>
            <div className="results-list">
              {transfer?.results.length ? (
                transfer.results.slice(-8).reverse().map((item, index) => (
                  <div key={`${item.spotifyTrack.id}-${index}`} className="result-row">
                    <div>
                      <strong>{item.spotifyTrack.name}</strong>
                      <p>{item.spotifyTrack.artists.join(', ')}</p>
                    </div>
                    <div className={`result-tag result-tag--${item.status}`}>
                      {item.status === 'matched' && item.confidence ? `${Math.round(item.confidence * 100)}% match` : item.status}
                    </div>
                  </div>
                ))
              ) : (
                <div className="empty-state empty-state--small">
                  <h3>No tracks processed yet</h3>
                  <p>The latest transfer decisions will appear here.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
