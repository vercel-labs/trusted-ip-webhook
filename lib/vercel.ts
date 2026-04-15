import { createHmac, timingSafeEqual } from 'crypto';

export function verifyWebhookSignature(
  rawBody: string,
  signature: string,
  secret: string
): boolean {
  const expected = createHmac('sha1', secret).update(rawBody).digest();
  const actual = Buffer.from(signature, 'hex');
  if (expected.length !== actual.length) return false;
  return timingSafeEqual(expected, actual);
}

export async function enableTrustedIps(projectId: string): Promise<void> {
  const token = process.env.VERCEL_API_TOKEN;
  const teamId = process.env.VERCEL_TEAM_ID;
  const rawIps = process.env.TRUSTED_IPS;

  if (!token) throw new Error('VERCEL_API_TOKEN is not set');
  if (!teamId) throw new Error('VERCEL_TEAM_ID is not set');
  if (!rawIps) throw new Error('TRUSTED_IPS is not set');

  const addresses = rawIps
    .split(',')
    .map((ip) => ip.trim())
    .filter(Boolean)
    .map((value) => ({ value }));

  const url = new URL(`https://api.vercel.com/v9/projects/${projectId}`);
  url.searchParams.set('teamId', teamId);

  const res = await fetch(url.toString(), {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      trustedIps: {
        deploymentType: 'all',
        protectionMode: 'additional',
        addresses,
      },
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Vercel API error ${res.status}: ${body}`);
  }
}
