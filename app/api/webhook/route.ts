import { NextRequest, NextResponse } from 'next/server';
import { verifyWebhookSignature, enableTrustedIps } from '@/lib/vercel';

export async function POST(req: NextRequest): Promise<NextResponse> {
  const rawBody = await req.text();
  const signature = req.headers.get('x-vercel-signature') ?? '';
  const secret = process.env.VERCEL_WEBHOOK_SECRET ?? '';

  if (!secret) {
    console.error('VERCEL_WEBHOOK_SECRET is not set');
    return NextResponse.json(
      { error: 'Server misconfigured' },
      { status: 500 }
    );
  }

  if (!verifyWebhookSignature(rawBody, signature, secret)) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
  }

  let event: {
    type?: string;
    payload?: { project?: { id?: string; name?: string } };
  };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  if (event.type !== 'project.created') {
    return NextResponse.json({ ok: true });
  }

  const projectId = event.payload?.project?.id;
  const projectName = event.payload?.project?.name ?? projectId;

  if (!projectId) {
    return NextResponse.json(
      { error: 'Missing project ID in payload' },
      { status: 400 }
    );
  }

  console.log(
    `project.created: ${projectName} (${projectId}) — enabling Trusted IPs`
  );

  try {
    await enableTrustedIps(projectId);
  } catch (err) {
    console.error(
      `Failed to enable Trusted IPs for ${projectName} (${projectId}):`,
      err
    );
    return NextResponse.json(
      { error: 'Failed to enable Trusted IPs' },
      { status: 500 }
    );
  }

  console.log(`Trusted IPs enabled for ${projectName} (${projectId})`);

  return NextResponse.json({ ok: true });
}
