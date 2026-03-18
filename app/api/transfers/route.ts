import { NextRequest, NextResponse } from 'next/server';

import { createTransferJob } from '@/lib/jobs';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const playlistId = body.playlistId as string | undefined;
    if (!playlistId) {
      return NextResponse.json({ error: 'playlistId is required' }, { status: 400 });
    }

    const job = await createTransferJob(playlistId);
    return NextResponse.json({ job });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to create transfer job' },
      { status: 500 }
    );
  }
}
