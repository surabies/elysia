import { cache } from 'react';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth as betterAuthInstance } from '../auth';
import { resolveUserWilayahScope } from '@cater/backend/lib/auth/wilayah-scope';
import { db, userRoles, type AppRole } from '@cater/db';
import { eq } from 'drizzle-orm';

/**
 * Server-side Auth Session Resolver
 * Kompatibel dengan Next.js App Router (Server Components & Server Actions)
 * Menjembatani Better Auth & Drizzle userRoles ke UI/UX Layout & Navigation.
 * Dibungkus React.cache() agar pemanggilan berulang di Layout + Page dalam satu
 * request hanya mengeksekusi getSession & query userRoles satu kali.
 */
export const auth = cache(async function auth() {
  try {
    const headerList = await headers();
    const sessionData = await betterAuthInstance.api.getSession({
      headers: headerList,
    });

    if (!sessionData?.user) return null;

    let roles: AppRole[] = [];
    if (sessionData.user.id) {
      const userRolesList = await db
        .select({ role: userRoles.role })
        .from(userRoles)
        .where(eq(userRoles.userId, sessionData.user.id));
      roles = userRolesList.map((r) => r.role);
    }
    if (roles.length === 0) {
      roles = ['USER'];
    }

    const wilayahScope = await resolveUserWilayahScope(sessionData.user.id, roles);

    return {
      user: {
        id: sessionData.user.id,
        name: sessionData.user.name ?? 'Warga',
        email: sessionData.user.email ?? '',
        image: sessionData.user.image ?? null,
        nolg: (sessionData.user as { nolg?: string | null }).nolg ?? null,
        noTelp: (sessionData.user as { noTelp?: string | null }).noTelp ?? null,
        wajibGantiPassword: Boolean((sessionData.user as { wajibGantiPassword?: boolean }).wajibGantiPassword),
        role: roles[0] ?? 'USER',
        roles,
        wilayahKerja: wilayahScope.wilayahKerja,
        wilayahScope,
      },
      session: sessionData.session,
    };
  } catch (err: any) {
    if (
      err &&
      typeof err === 'object' &&
      (('digest' in err && (err as any).digest === 'DYNAMIC_SERVER_USAGE') ||
        (typeof (err as any).message === 'string' && (err as any).message.includes('Dynamic server usage')))
    ) {
      throw err;
    }
    console.error('[AUTH_RESOLVER_ERROR]', err);
    return null;
  }
});

/**
 * Server-side SignOut Action
 */
export async function signOut(opts?: { redirectTo?: string }) {
  try {
    const headerList = await headers();
    await betterAuthInstance.api.signOut({
      headers: headerList,
    });
  } catch (err) {
    console.error('[SIGN_OUT_ERROR]', err);
  }

  if (opts?.redirectTo) {
    redirect(opts.redirectTo);
  }
}
