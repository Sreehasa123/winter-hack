import { Logger } from '@aws-lambda-powertools/logger';
import { Metrics, MetricUnit } from '@aws-lambda-powertools/metrics';
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { cryptoRandomInt } from './drawAlgorithm';
export { sanitizePlainText } from './sanitize';

export const logger = new Logger({ serviceName: 'secret-santa-sorted' });
export const metrics = new Metrics({
  namespace: 'SecretSantaSorted',
  serviceName: 'secret-santa-api',
});

export interface AuthCaller {
  userId: string;
  email: string;
}

/**
 * Extracts verified Cognito JWT claims injected by API Gateway HTTP API Authorizer.
 * Never trusts client-supplied user IDs in request bodies.
 */
export function getAuthenticatedCaller(event: APIGatewayProxyEventV2): AuthCaller | null {
  const ctx = event.requestContext as unknown as {
    authorizer?: { jwt?: { claims?: Record<string, unknown> } };
  };
  const claims = ctx.authorizer?.jwt?.claims;
  const sub = typeof claims?.sub === 'string' ? claims.sub : null;
  const email = typeof claims?.email === 'string' ? claims.email : '';
  if (!sub) return null;
  return { userId: sub, email };
}

const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/**
 * Generates a high-entropy 12-character invite code (60+ bits of entropy) using Web Crypto.
 */
export function generateInviteCode(): string {
  const chars: string[] = [];
  for (let i = 0; i < 12; i++) {
    chars.push(INVITE_ALPHABET[cryptoRandomInt(INVITE_ALPHABET.length)]!);
  }
  return `${chars.slice(0, 4).join('')}-${chars.slice(4, 8).join('')}-${chars.slice(8, 12).join('')}`;
}

const RIBBON_PALETTE = [
  '#B3202A',
  '#0F5132',
  '#F5C542',
  '#1D4ED8',
  '#9333EA',
  '#0E7490',
  '#BE185D',
] as const;

export function pickRibbonColor(seedIndex: number): string {
  return RIBBON_PALETTE[Math.abs(seedIndex) % RIBBON_PALETTE.length]!;
}

/**
 * Lightweight per-container token bucket rate limiter as defense-in-depth behind API Gateway throttling.
 */
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || now > entry.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) {
    return false;
  }
  entry.count += 1;
  return true;
}

export function jsonResponse(statusCode: number, body: unknown): APIGatewayProxyStructuredResultV2 {
  return {
    statusCode,
    headers: {
      'content-type': 'application/json',
      'cache-control': 'no-store',
    },
    body: JSON.stringify(body),
  };
}

export function recordBusinessMetric(name: string, value = 1): void {
  metrics.addMetric(name, MetricUnit.Count, value);
  metrics.publishStoredMetrics();
}

export function parseJsonBody(event: APIGatewayProxyEventV2): unknown {
  if (!event.body) return {};
  try {
    return JSON.parse(event.body) as unknown;
  } catch {
    return null;
  }
}
