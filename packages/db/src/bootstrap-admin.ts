import { hashPassword } from 'better-auth/crypto';
import { eq, sql } from 'drizzle-orm';
import { db } from './client';
import { account, user, userRoles } from './schema';

const MIN_ADMIN_PASSWORD_LENGTH = 16;

export interface BootstrapAdminInput {
  email: string;
  password: string;
  name: string;
}

export function validateBootstrapAdminInput(
  input: Partial<BootstrapAdminInput>,
): BootstrapAdminInput {
  const email = input.email?.trim().toLowerCase() ?? '';
  const password = input.password ?? '';
  const name = input.name?.trim() || 'Administrator';

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('BOOTSTRAP_ADMIN_EMAIL harus berisi alamat email yang valid.');
  }
  if (
    password.length < MIN_ADMIN_PASSWORD_LENGTH ||
    password.trim().length !== password.length ||
    /(change[-_ ]?me|example|password)/i.test(password)
  ) {
    throw new Error(
      `BOOTSTRAP_ADMIN_PASSWORD wajib minimal ${MIN_ADMIN_PASSWORD_LENGTH} karakter, tidak boleh berupa placeholder atau memiliki spasi di awal/akhir.`,
    );
  }

  return { email, password, name };
}

export async function createInitialAdmin(
  input: BootstrapAdminInput,
): Promise<{ created: boolean; email?: string }> {
  const admin = validateBootstrapAdminInput(input);
  const passwordHash = await hashPassword(admin.password);
  const userId = crypto.randomUUID();
  const now = new Date();

  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext('cater-bootstrap-admin'))`);

    const [existingAdmin] = await tx
      .select({ userId: userRoles.userId })
      .from(userRoles)
      .where(eq(userRoles.role, 'SUPERADMIN'))
      .limit(1);
    if (existingAdmin) return { created: false };

    const [existingUser] = await tx
      .select({ id: user.id })
      .from(user)
      .where(eq(user.email, admin.email))
      .limit(1);
    if (existingUser) {
      throw new Error(
        `Email ${admin.email} sudah digunakan. Pilih email admin lain atau minta admin yang ada menambahkan akses.`,
      );
    }

    await tx.insert(user).values({
      id: userId,
      name: admin.name,
      email: admin.email,
      emailVerified: true,
      wajibGantiPassword: true,
      createdAt: now,
      updatedAt: now,
    });
    await tx.insert(account).values({
      id: crypto.randomUUID(),
      accountId: admin.email,
      providerId: 'credential',
      userId,
      password: passwordHash,
      createdAt: now,
      updatedAt: now,
    });
    await tx.insert(userRoles).values({
      userId,
      role: 'SUPERADMIN',
      createdAt: now,
    });

    return { created: true, email: admin.email };
  });
}
