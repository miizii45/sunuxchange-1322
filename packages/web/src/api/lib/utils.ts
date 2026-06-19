import { db } from "../database";
import { auditLogs, notifications, wallets } from "../database/schema";
import { eq } from "drizzle-orm";

export const id = () => crypto.randomUUID();

export const ref = (prefix: string) =>
  `${prefix}-${Date.now().toString(36).toUpperCase()}${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}`;

export const COMMISSION_RATE = 0.02;

export async function audit(
  actorId: string | null,
  action: string,
  entity?: string,
  entityId?: string,
  meta?: Record<string, unknown>,
) {
  await db.insert(auditLogs).values({
    id: id(),
    actorId,
    action,
    entity,
    entityId,
    meta: meta ? JSON.stringify(meta) : null,
  });
}

export async function notify(
  userId: string,
  type: string,
  title: string,
  body?: string,
  link?: string,
) {
  await db.insert(notifications).values({ id: id(), userId, type, title, body, link });
}

export async function ensureWallet(userId: string) {
  const existing = await db.select().from(wallets).where(eq(wallets.userId, userId));
  if (existing.length) return existing[0];
  const [w] = await db
    .insert(wallets)
    .values({ id: id(), userId, currency: "XOF", available: 0, locked: 0 })
    .returning();
  return w;
}
