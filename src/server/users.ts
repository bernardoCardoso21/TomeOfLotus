import { eq } from 'drizzle-orm';
import { db } from '@/db/client';
import { user } from '@/db/schema';

export async function findUser(
  username: string,
): Promise<{ id: string; username: string } | null> {
  // Usernames are stored in lower case.
  const name = username.toLowerCase();
  const [found] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.username, name));
  return found ? { id: found.id, username: name } : null;
}
