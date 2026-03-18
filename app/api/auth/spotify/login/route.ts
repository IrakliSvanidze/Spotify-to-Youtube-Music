import { NextResponse } from 'next/server';

import { getSpotifyLoginUrl } from '@/lib/spotify';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  return NextResponse.redirect(getSpotifyLoginUrl());
}
