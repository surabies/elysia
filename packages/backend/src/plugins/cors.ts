import { cors } from '@elysiajs/cors';
import { env } from "@cater/backend/lib/env";

function resolveServerBaseUrl(): string {
  const isProduction = process.env.NODE_ENV === 'production';
  const rawBetterAuthUrl = process.env.BETTER_AUTH_URL;
  const rawPublicUrl = process.env.NEXT_PUBLIC_APP_URL;
  for (const candidate of [rawBetterAuthUrl, rawPublicUrl]) {
    const value = candidate?.trim();
    if (value && (!isProduction || !value.includes('localhost'))) {
      return value.replace(/\/+$/, '');
    }
  }

  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }

  if (
    isProduction &&
    process.env.NEXT_PHASE !== 'phase-production-build'
  ) {
    throw new Error(
      '[ENV_ERROR] Set BETTER_AUTH_URL or NEXT_PUBLIC_APP_URL to the public production domain.'
    );
  }

  return rawBetterAuthUrl ? rawBetterAuthUrl.replace(/\/$/, '') : 'http://localhost:3000';
}

const serverBaseUrl = resolveServerBaseUrl();

const configuredOrigins = env.CORS_ALLOWED_ORIGINS
  ? env.CORS_ALLOWED_ORIGINS.split(',').map((o) => o.trim().replace(/\/$/, ''))
  : [];

export const allowedOrigins = Array.from(
  new Set(
    [
      'http://localhost:3000',
      'http://localhost:3001',
      serverBaseUrl.replace(/\/$/, ''),
      ...(env.NEXT_PUBLIC_APP_URL ? [env.NEXT_PUBLIC_APP_URL.replace(/\/$/, '')] : []),
      ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []),
      ...(process.env.VERCEL_PROJECT_PRODUCTION_URL ? [`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`] : []),
      ...configuredOrigins,
    ].filter(Boolean)
  )
);

export const corsPlugin = cors({
  origin: allowedOrigins,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS', 'HEAD'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Cookie'],
});
