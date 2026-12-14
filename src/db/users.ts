import crypto from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { consentLogs, users } from './schema.ts';

export type DbUser = typeof users.$inferSelect;

export type SafeUserDto = Omit<DbUser, 'passwordHash'>;

export function toSafeUserDto(user: DbUser): SafeUserDto {
  const { passwordHash: _passwordHash, ...safe } = user;
  return safe;
}

function splitNameParts(displayName?: string, email?: string) {
  const clean = (displayName || '').trim();
  if (clean) {
    const parts = clean.split(/\s+/);
    return {
      firstName: parts[0] || '',
      lastName: parts.slice(1).join(' '),
    };
  }
  const local = (email || '').split('@')[0] || 'Citizen';
  return {
    firstName: local.slice(0, 40),
    lastName: '',
  };
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  try {
    const keyBuf = Buffer.from(keyHex, 'hex');
    const derived = crypto.scryptSync(password, salt, 64);
    if (keyBuf.length !== derived.length) return false;
    return crypto.timingSafeEqual(keyBuf, derived);
  } catch {
    return false;
  }
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string,
  authProvider: 'google' | 'neethi' = 'google'
): Promise<DbUser> {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const existingRows = await db.select().from(users).where(eq(users.uid, uid));
    const existing = existingRows[0];

    if (!existing) {
      const nameParts = splitNameParts(displayName, email);
      const inserted = await db
        .insert(users)
        .values({
          uid,
          email: (email || '').trim().toLowerCase(),
          displayName: (displayName || nameParts.firstName || '').trim(),
          firstName: nameParts.firstName,
          lastName: nameParts.lastName,
          authProvider,
          loginCount: 1,
          lastLoginAt: new Date(),
          lastTokenReset: today,
        })
        .onConflictDoUpdate({
          target: users.uid,
          set: {
            email: (email || '').trim().toLowerCase(),
            ...(displayName ? { displayName: displayName.trim() } : {}),
          },
        })
        .returning();
      return inserted[0];
    }

    const updates: Partial<typeof users.$inferInsert> = {};
    const normalizedEmail = (email || '').trim().toLowerCase();
    if (normalizedEmail && normalizedEmail !== existing.email) {
      updates.email = normalizedEmail;
    }
    if (displayName && !existing.displayName) {
      updates.displayName = displayName.trim();
    }
    if (!existing.firstName && (displayName || existing.displayName || email)) {
      const parts = splitNameParts(displayName || existing.displayName || '', email || existing.email);
      updates.firstName = parts.firstName;
      if (!existing.lastName && parts.lastName) {
        updates.lastName = parts.lastName;
      }
    }
    if (existing.lastTokenReset !== today) {
      updates.dailyTokensUsed = 0;
      updates.lastTokenReset = today;
    }

    if (Object.keys(updates).length > 0) {
      const updated = await db
        .update(users)
        .set(updates)
        .where(eq(users.uid, uid))
        .returning();
      return updated[0] || existing;
    }

    return existing;
  } catch (error) {
    console.error('Database query failed in getOrCreateUser:', error);
    throw new Error('Failed to synchronize user profile.', { cause: error });
  }
}

export async function recordUserLoginVisit(uid: string): Promise<DbUser | null> {
  try {
    const updated = await db
      .update(users)
      .set({
        loginCount: sql`${users.loginCount} + 1`,
        lastLoginAt: new Date(),
      })
      .where(eq(users.uid, uid))
      .returning();
    return updated[0] || null;
  } catch (error) {
    console.error('recordUserLoginVisit error:', error);
    return null;
  }
}

export async function getUserByUid(uid: string): Promise<DbUser | null> {
  try {
    const rows = await db.select().from(users).where(eq(users.uid, uid));
    return rows[0] || null;
  } catch (error) {
    console.error('Database query failed in getUserByUid:', error);
    throw new Error('Failed to fetch user profile.', { cause: error });
  }
}

export async function getUserByEmail(email: string): Promise<DbUser | null> {
  try {
    const normalized = email.trim().toLowerCase();
    const rows = await db
      .select()
      .from(users)
      .where(sql`LOWER(${users.email}) = ${normalized}`);
    return rows[0] || null;
  } catch (error) {
    console.error('Database query failed in getUserByEmail:', error);
    throw new Error('Failed to look up user account.', { cause: error });
  }
}

export async function registerNeethiUser(params: {
  firstName: string;
  lastName: string;
  email: string;
  contactPhone: string;
  contactAddress: string;
  permanentDistrict?: string;
  permanentLat?: number | null;
  permanentLng?: number | null;
  password: string;
  preferredLang: 'en' | 'si' | 'ta';
}): Promise<DbUser> {
  const email = params.email.trim().toLowerCase();
  const existing = await getUserByEmail(email);
  if (existing) {
    throw new Error('ACCOUNT_EXISTS');
  }

  const uid = `neethi_${crypto.randomUUID()}`;
  const firstName = params.firstName.trim().slice(0, 60);
  const lastName = params.lastName.trim().slice(0, 60);
  const displayName = `${firstName} ${lastName}`.trim();
  const today = new Date().toISOString().slice(0, 10);
  const now = new Date();

  const [created] = await db
    .insert(users)
    .values({
      uid,
      email,
      displayName,
      firstName,
      lastName,
      contactPhone: params.contactPhone.trim().slice(0, 40),
      contactAddress: params.contactAddress.trim().slice(0, 240),
      permanentDistrict: (params.permanentDistrict || 'Colombo').trim().slice(0, 80),
      permanentLat: typeof params.permanentLat === 'number' ? params.permanentLat : 6.9271,
      permanentLng: typeof params.permanentLng === 'number' ? params.permanentLng : 79.8612,
      passwordHash: hashPassword(params.password),
      authProvider: 'neethi',
      loginCount: 1,
      lastLoginAt: now,
      preferredLang: params.preferredLang,
      dailyTokensUsed: 0,
      lastTokenReset: today,
      pdpaConsentAt: now,
    })
    .returning();

  await db.insert(consentLogs).values({
    userUid: uid,
    consentType: 'neethi_native_registration_pdpa',
    language: params.preferredLang,
    granted: true,
  });

  return created;
}

export async function authenticateNeethiUser(
  email: string,
  password: string
): Promise<DbUser | null> {
  const normalized = email.trim().toLowerCase();
  const user = await getUserByEmail(normalized);
  if (!user || !user.passwordHash) {
    return null;
  }
  const ok = verifyPassword(password, user.passwordHash);
  if (!ok) {
    return null;
  }

  const today = new Date().toISOString().slice(0, 10);
  const [updated] = await db
    .update(users)
    .set({
      loginCount: sql`${users.loginCount} + 1`,
      lastLoginAt: new Date(),
      ...(user.lastTokenReset !== today ? { dailyTokensUsed: 0, lastTokenReset: today } : {}),
    })
    .where(eq(users.uid, user.uid))
    .returning();

  return updated || user;
}
