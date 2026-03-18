export type ConnectionStatus = {
  spotifyConnected: boolean;
  googleConnected: boolean;
};

export type SpotifyPlaylist = {
  id: string;
  name: string;
  description: string;
  imageUrl: string | null;
  owner: string;
  collaborative: boolean;
  public: boolean | null;
  tracksTotal: number;
};

export type SpotifyTrack = {
  id: string;
  name: string;
  artists: string[];
  album: string;
  durationMs: number;
};

export type TransferStatus = 'queued' | 'running' | 'completed' | 'failed';

export type TransferItemResult = {
  spotifyTrack: SpotifyTrack;
  youtubeVideoId?: string;
  youtubeTitle?: string;
  confidence?: number;
  status: 'matched' | 'skipped' | 'failed';
  reason?: string;
};

export type TransferJob = {
  id: string;
  playlistId: string;
  playlistName: string;
  status: TransferStatus;
  createdAt: string;
  updatedAt: string;
  totalTracks: number;
  processedTracks: number;
  matchedTracks: number;
  skippedTracks: number;
  currentTrack?: string;
  youtubePlaylistId?: string;
  youtubePlaylistUrl?: string;
  error?: string;
  results: TransferItemResult[];
};
