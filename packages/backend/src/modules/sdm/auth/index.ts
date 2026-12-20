import { Elysia } from 'elysia';
import { authPlugin } from '@/server/plugins/auth';
import { isInternalUser } from "@cater/backend/lib/auth/access-control";
import { listMasterWilayahPelayanan } from "@cater/backend/lib/auth/wilayah-scope";

export const authModule = new Elysia({ prefix: '/me' })
  .use(authPlugin)
  .get(
    '/',
    async ({ user, session, userRoles, wilayahScope }) => {
      const roles = userRoles && userRoles.length > 0 ? userRoles : (['USER'] as const);
      const internal = isInternalUser(roles);
      const allowedMasterWilayah = internal
        ? await listMasterWilayahPelayanan({
            scope: wilayahScope,
            onlyAllowedForScope: true,
          })
        : [];

      return {
        success: true,
        data: {
          user: user
            ? {
                id: user.id,
                name: user.name,
                email: user.email,
                image: user.image ?? null,
                nolg: (user as { nolg?: string | null }).nolg ?? null,
                role: roles[0] ?? 'USER',
                roles,
                isInternal: internal,
                wilayahKerja: wilayahScope.wilayahKerja,
                wilayahScope: {
                  isCrossWilayah: wilayahScope.isCrossWilayah,
                  allowedWilayah: wilayahScope.allowedWilayah,
                  primaryWilayah: wilayahScope.primaryWilayah,
                },
                wilayahOptions: allowedMasterWilayah,
              }
            : null,
          session,
        },
      };
    },
    {
      requireAuth: true,
    }
  );
