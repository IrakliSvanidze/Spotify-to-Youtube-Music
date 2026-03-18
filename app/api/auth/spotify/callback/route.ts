import { NextRequest, NextResponse } from 'next/server';

import { exchangeSpotifyCode } from '@/lib/spotify';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code');
  const error = request.nextUrl.searchParams.get('error');

  if (error) {
    return NextResponse.redirect(new URL(`/?error=${encodeURIComponent(error)}`, request.url));
  }

  if (!code) {
    return NextResponse.redirect(new URL('/?error=missing_spotify_code', request.url));
  }

  try {
    await exchangeSpotifyCode(code);
    return NextResponse.redirect(new URL('/', request.url));
  } catch (callbackError) {
    const message = callbackError instanceof Error ? callbackError.message : 'spotify_callback_failed';
    return NextResponse.redirect(new URL(`/?error=${encodeURIComponent(message)}`, request.url));
  }
}
