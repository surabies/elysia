import { createAuthClient } from 'better-auth/react';
import { inferAdditionalFields } from 'better-auth/client/plugins';
import type { auth } from './auth';

function getAuthClientBaseUrl(): string {
  if (typeof window !== 'undefined') {
    return window.location.origin;
  }

  const isProduction = process.env.NODE_ENV === 'production';
  for (const candidate of [process.env.BETTER_AUTH_URL, process.env.NEXT_PUBLIC_APP_URL]) {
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

  return process.env.BETTER_AUTH_URL || 'http://localhost:3000';
}

export const authClient = createAuthClient({
  baseURL: getAuthClientBaseUrl(),
  plugins: [inferAdditionalFields<typeof auth>()],
});

export const { signIn, signUp, signOut, useSession } = authClient;

