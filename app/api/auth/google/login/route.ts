import { NextResponse } from 'next/server';

import { getGoogleLoginUrl } from '@/lib/google';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  return NextResponse.redirect(getGoogleLoginUrl());
}
