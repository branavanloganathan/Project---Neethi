import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import { users } from './schema.ts';

export async function getOrCreateUser(uid: string, email: string, displayName?: string) {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const result = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: displayName || '',
        lastTokenReset: today,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          ...(displayName ? { displayName } : {}),
        },
      })
      .returning();

    const user = result[0];
    if (user && user.lastTokenReset !== today) {
      const updated = await db
        .update(users)
        .set({ dailyTokensUsed: 0, lastTokenReset: today })
        .where(eq(users.uid, uid))
        .returning();
      return updated[0] || user;
    }
    return user;
  } catch (error) {
    console.error('Database query failed in getOrCreateUser:', error);
    throw new Error('Failed to synchronize user profile.', { cause: error });
  }
}

export async function getUserByUid(uid: string) {
  try {
    const rows = await db.select().from(users).where(eq(users.uid, uid));
    return rows[0] || null;
  } catch (error) {
    console.error('Database query failed in getUserByUid:', error);
    throw new Error('Failed to fetch user profile.', { cause: error });
  }
}
