import { NextRequest, NextResponse } from 'next/server';

import { getTransferJob } from '@/lib/jobs';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(_: NextRequest, { params }: { params: { id: string } }) {
  const job = getTransferJob(params.id);
  if (!job) {
    return NextResponse.json({ error: 'Transfer job not found' }, { status: 404 });
  }

  return NextResponse.json({ job });
}
