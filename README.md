# Spotify to YouTube Music

A polished Next.js web app that connects to Spotify and Google/YouTube, lists every available Spotify playlist with song counts, and transfers the selected playlist to YouTube Music while showing live progress.

## Features

- Spotify OAuth for owned, followed, and collaborative playlists.
- Google OAuth for YouTube playlist creation.
- Searchable playlist dashboard with artwork, owners, and track totals.
- Closest-match transfer engine for Spotify → YouTube Music.
- Live transfer progress with per-track result summaries.
- Deployable on Vercel or any Node-compatible host.

## Setup

1. Copy `.env.example` to `.env.local`.
2. Create a Spotify app and set the callback URL to:
   - `http://localhost:3000/api/auth/spotify/callback`
3. Create a Google Cloud OAuth client and YouTube Data API access with the callback URL:
   - `http://localhost:3000/api/auth/google/callback`
4. Install dependencies:

```bash
npm install
```

5. Start the development server:

```bash
npm run dev
```

## Environment variables

```bash
NEXT_PUBLIC_APP_URL=http://localhost:3000
SPOTIFY_CLIENT_ID=...
SPOTIFY_CLIENT_SECRET=...
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
```

## Notes

- The current transfer worker is implemented in-memory for a fast starter experience. For production scale, move jobs and progress updates to a durable queue such as Redis/BullMQ.
- Destination playlists are created via the supported YouTube Data API and open in YouTube Music using the resulting playlist ID.
