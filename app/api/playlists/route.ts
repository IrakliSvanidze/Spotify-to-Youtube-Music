import { NextResponse } from 'next/server';

import { listSpotifyPlaylists } from '@/lib/spotify';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  try {
    const playlists = await listSpotifyPlaylists();
    return NextResponse.json({ playlists });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to load playlists' },
      { status: 400 }
    );
  }
}
