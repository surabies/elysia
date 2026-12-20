import { Elysia } from 'elysia';
import { auth, type User, type Session } from "@cater/backend/lib/auth";
import {
  applyWilayahSelection,
  buildTestWilayahScope,
  resolveUserWilayahScope,
} from "@cater/backend/lib/auth/wilayah-scope";
import { db, userRoles, type AppRole } from '@cater/db';
import type { WilayahScopeContext } from '@cater/types';
import { eq } from 'drizzle-orm';

function getCookieValue(cookieHeader: string | null, name: string): string | undefined {
  const cookie = cookieHeader
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  return cookie?.slice(name.length + 1);
}

export const authPlugin = new Elysia({ name: 'auth-plugin' })
  .derive({ as: 'scoped' }, async ({ request }) => {
    try {
      const selectedWilayah = getCookieValue(request.headers.get('cookie'), 'cater_pw');
      if (process.env.NODE_ENV === 'test' && request.headers.get('x-test-role')) {
        const testRole = request.headers.get('x-test-role') as AppRole;
        const testUserId = request.headers.get('x-test-user-id') || 'test-admin';
        const testWilayah = request.headers.get('x-test-wilayah');
        const wilayahScope = applyWilayahSelection(
          buildTestWilayahScope([testRole], testWilayah, testUserId),
          selectedWilayah
        );
        return {
          session: { id: 'test-session', userId: testUserId } as any,
          user: { id: testUserId, name: 'Test User', email: 'test@example.com' } as any,
          userRoles: [testRole],
          wilayahScope,
        };
      }

      const sessionData = await auth.api.getSession({
        headers: request.headers,
      });

      const user = (sessionData?.user as User) ?? null;
      let roles: AppRole[] = [];
      let wilayahScope: WilayahScopeContext = {
        userId: null,
        roles: [],
        wilayahKerja: null,
        isCrossWilayah: false,
        allowedWilayah: [],
        primaryWilayah: null,
        selectedWilayah: undefined,
      };

      if (user?.id) {
        const userRolesList = await db
          .select({ role: userRoles.role })
          .from(userRoles)
          .where(eq(userRoles.userId, user.id));
        roles = userRolesList.map((r) => r.role);
        wilayahScope = applyWilayahSelection(
          await resolveUserWilayahScope(user.id, roles),
          selectedWilayah
        );
      }

      return {
        session: (sessionData?.session as Session) ?? null,
        user,
        userRoles: roles,
        wilayahScope,
      };
    } catch (err) {
      // Lempar ulang WilayahValidationError (mis. header x-test-wilayah tidak valid) agar ditangani errorHandler 400
      if ((err as { name?: string })?.name === 'WilayahValidationError') {
        throw err;
      }
      console.error('[AUTH_DERIVE_ERROR]', err);
      return {
        session: null,
        user: null,
        userRoles: [] as AppRole[],
        wilayahScope: {
          userId: null,
          roles: [],
          wilayahKerja: null,
          isCrossWilayah: false,
          allowedWilayah: [],
          primaryWilayah: null,
          selectedWilayah: undefined,
        } satisfies WilayahScopeContext,
      };
    }
  })
  .macro({
    requireAuth(enabled: boolean) {
      if (!enabled) return {};
      return {
        beforeHandle({ user, session, set }) {
          if (!user || !session) {
            set.status = 401;
            return {
              success: false,
              error: {
                code: 'UNAUTHORIZED',
                message: 'Authentication required to access this resource',
              },
            };
          }
          if ((user as { wajibGantiPassword?: boolean }).wajibGantiPassword) {
            set.status = 403;
            return {
              success: false,
              error: {
                code: 'PASSWORD_CHANGE_REQUIRED',
                message: 'Anda wajib mengganti password awal sebelum menggunakan sistem.',
              },
            };
          }
        },
      };
    },
    requireRole(allowedRoles: AppRole[]) {
      return {
        beforeHandle({ user, session, userRoles: currentRoles, set }) {
          if (!user || !session) {
            set.status = 401;
            return {
              success: false,
              error: {
                code: 'UNAUTHORIZED',
                message: 'Authentication required to access this resource',
              },
            };
          }

          if ((user as { wajibGantiPassword?: boolean }).wajibGantiPassword) {
            set.status = 403;
            return {
              success: false,
              error: {
                code: 'PASSWORD_CHANGE_REQUIRED',
                message: 'Anda wajib mengganti password awal sebelum menggunakan sistem.',
              },
            };
          }

          const roles = currentRoles ?? [];
          const isSuperAdmin = roles.includes('SUPERADMIN');
          const hasAccess = isSuperAdmin || allowedRoles.some((r) => roles.includes(r));

          if (!hasAccess) {
            set.status = 403;
            return {
              success: false,
              error: {
                code: 'FORBIDDEN',
                message: `Forbidden: requires one of role [${allowedRoles.join(', ')}]`,
              },
            };
          }
        },
      };
    },
  });
